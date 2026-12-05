/**
 * A tailoring plan as staged changes on JD Match (2026-12-05, the
 * application pack). Pure.
 *
 * `planToPackItems` turns a plan into one reviewable item per change — the
 * summary, each bullet, the skill order — with the text before and after and
 * the `PendingChange` the page's existing staging list replays
 * (lib/jdMatch/applyFix.ts). Nothing here writes to the CV: an item is
 * staged, the user keeps or skips it, and only "Accept all" saves.
 *
 * It checks the plan against the CV once more, because the plan was read on
 * the server from an excerpt and the CV is here:
 *   - a bullet is offered only where the CV still has that bullet, word for
 *     word, at that position (never a blank one, never an appended one);
 *   - the summary is offered only where the CV has a summary that was sent
 *     whole — one cut at the excerpt's limit would lose its unseen end;
 *   - the skill order is offered only when it moves something, and it is the
 *     CV's own skills (reorderSkills never adds or drops one).
 * `plan.missing` is never turned into a change. The page lists it and the
 * user ticks what is true, through the page's own add path.
 */

import type { CvData } from "../types/cv";
import type { PendingChange } from "../jdMatch/applyFix";
import type { JdCategory, JdTerm } from "../jdMatch/types";
import { isCredentialTerm } from "../data/domainSkills";
import { credentialTermsIn } from "./guards";
import { TAILOR_LIMITS, clipText } from "./payload";
import { reorderSkills } from "./skillOrder";
import type { TailorPlan } from "./reply";

export type PackItemKind = "summary" | "bullet" | "skillOrder";

export type PackItem = {
  /** The staged change's id: what keep / skip adds to or removes from the list. */
  id: string;
  kind: PackItemKind;
  /** Where the change is, in words: "Summary", "Accountant · Example Trading LLC", "Skills order". */
  where: string;
  before: string;
  after: string;
  change: PendingChange;
};

const collapsed = (v: string | undefined) => clipText(v, Number.MAX_SAFE_INTEGER);

/** How a list of skills is shown before and after a reorder. */
export const SKILL_LIST_SEPARATOR = " · ";

export function planToPackItems(plan: TailorPlan, cv: CvData, makeId: () => string): PackItem[] {
  const items: PackItem[] = [];

  // ── Summary ──────────────────────────────────────────────────────────────
  const summaryBefore = collapsed(cv.personal.summary);
  const summaryAfter = (plan.summary ?? "").trim();
  if (
    summaryAfter &&
    summaryBefore &&
    summaryBefore.length <= TAILOR_LIMITS.summaryChars &&
    summaryAfter !== summaryBefore
  ) {
    const id = makeId();
    items.push({
      id,
      kind: "summary",
      where: "Summary",
      before: summaryBefore,
      after: summaryAfter,
      change: { id, kind: "summary", original: summaryBefore, text: summaryAfter },
    });
  }

  // ── Bullets, in the CV's own order ───────────────────────────────────────
  const seen = new Set<string>();
  const roleOrder = new Map(cv.experience.map((e, i) => [e.id, i] as const));
  const bullets = plan.bullets
    .filter((b) => roleOrder.has(b.roleId))
    .slice()
    .sort((a, b) => roleOrder.get(a.roleId)! - roleOrder.get(b.roleId)! || a.index - b.index);
  for (const b of bullets) {
    const slot = `${b.roleId}#${b.index}`;
    if (seen.has(slot)) continue;
    const role = cv.experience[roleOrder.get(b.roleId)!];
    const current = role.bullets[b.index];
    const text = (b.text ?? "").trim();
    if (current === undefined || !current.trim() || !text) continue;
    // The CV has to say what the rewrite was written from, in full.
    if (collapsed(current) !== b.original || text === collapsed(current)) continue;
    seen.add(slot);
    const id = makeId();
    items.push({
      id,
      kind: "bullet",
      where: [role.role.trim(), role.company.trim()].filter(Boolean).join(" · ") || "Experience",
      before: collapsed(current),
      after: text,
      change: { id, kind: "bullet", experienceId: b.roleId, bulletIndex: b.index, text, original: b.original },
    });
  }

  // ── Skill order: one change, and only when it moves something ────────────
  const reordered = reorderSkills(cv.skills, plan.skillOrder);
  if (reordered.some((s, i) => s !== cv.skills[i])) {
    const id = makeId();
    const names = (list: typeof cv.skills) => list.map((s) => s.name.trim()).filter(Boolean);
    items.push({
      id,
      kind: "skillOrder",
      where: "Skills order",
      before: names(cv.skills).join(SKILL_LIST_SEPARATOR),
      after: names(reordered).join(SKILL_LIST_SEPARATOR),
      change: { id, kind: "skillOrder", order: reordered.map((s) => s.name) },
    });
  }

  return items;
}

/** The staged changes of `items`, in order: what goes onto the page's pending list. */
export const packChanges = (items: PackItem[]): PendingChange[] => items.map((i) => i.change);

/** How many of `items` are still staged (not skipped). */
export function keptCount(items: PackItem[], pending: PendingChange[]): number {
  const staged = new Set(pending.map((c) => c.id));
  return items.filter((i) => staged.has(i.id)).length;
}

/** Words that make a term a licence or a qualification even when the bank does not know its name. */
const CREDENTIAL_WORD_RE =
  /\b(?:licen[cs]e[ds]?|licensing|certifi\w*|accredit\w*|chartered|registration|registered|qualification|qualified)\b/i;

/**
 * Which bucket a "missing" term is added through. The page's add path takes a
 * JD Match category: `certifications` adds a certification and always asks
 * "do you hold it?" first; anything else adds a skill, and still asks when
 * the bank knows the term as a credential (lib/jdMatch/credentialGuard.ts).
 *
 * The advert's own reading wins when JD Match extracted the same term. A term
 * it did not extract is treated as a credential when it names one or reads
 * like one — the guarded path is the safe side to be wrong on.
 */
export function missingTermCategory(term: string, jdTerms: JdTerm[]): JdCategory {
  const key = collapsed(term).toLowerCase();
  const known = jdTerms.find((t) => collapsed(t.term).toLowerCase() === key);
  if (known) return known.category;
  if (isCredentialTerm(term) || credentialTermsIn(term).length > 0 || CREDENTIAL_WORD_RE.test(term)) {
    return "certifications";
  }
  return "hardSkills";
}

/**
 * True when a "missing" term names alternatives or several things at once
 * ("ACCA, CPA or CA", "SAP or Oracle ERP", "ACCA/CPA"). Ticking it would put
 * the whole phrase on the CV as one skill or one certification, which is not
 * a claim anyone can hold. The page lists such a term without a tick and
 * leaves the choice of the true one to the user, in the builder.
 */
export function isCompoundTerm(term: string): boolean {
  return /[,;/]|\b(?:or|and\/or)\b/i.test(term);
}
