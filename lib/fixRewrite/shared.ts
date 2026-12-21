// Guided fixing with AI, per issue (checker 3B, 2026-12-20). Pure: shared by
// the page, the route and the tests.
//
// 3A's fix queue walks the report's findings and sends the person to the
// field. 3B adds, for the findings that are about WORDING, an offer to
// reword the person's own text: one bullet at a time, or the summary.
//
// What may leave the browser, and nothing else (FIX_DISCLOSURE says it, and
// fixRewrite.test.ts holds the two together):
//   bullet    that one bullet, and the job title of its role
//   summary   the summary, the headline, the job titles with their years,
//             and up to 12 skill names
// Never the name, contact details, employers, the photo, or any other bullet.
//
// The rewrite may only re-say what it was given. Where a figure would help
// and none was given it leaves {{number}}, which the screen turns into a
// "How many?" box (lib/ai/placeholders.ts); the person may leave it empty.

import type { CvData } from "../types/cv";
import { hasQuantifiedMetric, startsWithActionVerb, wordCount } from "../scoreEngine";
import { findWeakPhrases } from "../data/genericPhrases";

/** The findings a rewrite is offered for. A closed list: it is also the analytics value. */
export const FIX_KINDS = ["action_verbs", "metrics", "bullet_length", "filler", "summary"] as const;
export type FixKind = (typeof FIX_KINDS)[number];
export const isFixKind = (v: unknown): v is FixKind => typeof v === "string" && (FIX_KINDS as readonly string[]).includes(v);

export const FIX_LIMITS = {
  bulletChars: 600,
  roleChars: 120,
  summaryChars: 1200,
  headlineChars: 120,
  roles: 6,
  skills: 12,
  skillChars: 60,
  replyChars: 700,
  /** Bullets offered for one finding: enough to clear it, few enough to read. */
  targets: 6,
} as const;

/** Same threshold as the score's rule C9: a bullet over this many words is long. */
export const LONG_BULLET_WORDS = 40;

/**
 * Room for one reply. The model thinks before it answers and the thinking
 * counts against this number: with 400 and 600 (the first build) all three
 * summaries of the real-model run on 20 Dec came back cut off, and one
 * bullet in fifteen did. The answer itself is 30 to 120 tokens; what is not
 * used is not paid for.
 */
export const FIX_MAX_TOKENS = { bullet: 1500, summary: 3000 } as const;

export type BulletTarget = {
  roleId: string;
  roleIndex: number;
  bulletIndex: number;
  /** The job title, sent as context for tone only. */
  role: string;
  text: string;
};

const flags: Record<Exclude<FixKind, "summary">, (bullet: string) => boolean> = {
  action_verbs: (b) => !startsWithActionVerb(b),
  metrics: (b) => !hasQuantifiedMetric(b),
  bullet_length: (b) => wordCount(b) > LONG_BULLET_WORDS,
  filler: (b) => findWeakPhrases(b).length > 0,
};

/** The person's own bullets that a finding is about, in CV order. */
export function bulletTargets(cv: CvData, kind: FixKind): BulletTarget[] {
  if (kind === "summary") return [];
  const out: BulletTarget[] = [];
  cv.experience.forEach((role, roleIndex) => {
    (role.bullets ?? []).forEach((text, bulletIndex) => {
      const t = (text ?? "").trim();
      if (t.length >= 8 && flags[kind](t)) out.push({ roleId: role.id, roleIndex, bulletIndex, role: (role.role ?? "").trim(), text: t });
    });
  });
  return out.slice(0, FIX_LIMITS.targets);
}

export type FixRequest =
  | { kind: Exclude<FixKind, "summary">; bullet: string; role: string }
  | { kind: "summary"; summary: string; headline: string; roles: Array<{ title: string; years: string }>; skills: string[] };

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const yearsOf = (start: string, end: string, current: boolean) => {
  const y = (s: string) => (s.match(/\b(19|20)\d{2}\b/) ?? [""])[0];
  const a = y(start);
  const b = current ? "present" : y(end);
  return [a, b].filter(Boolean).join(" to ");
};

/** What is sent for one bullet. */
export const bulletRequest = (kind: Exclude<FixKind, "summary">, t: BulletTarget): FixRequest => ({
  kind,
  bullet: clip(t.text, FIX_LIMITS.bulletChars),
  role: clip(t.role, FIX_LIMITS.roleChars),
});

/** What is sent for the summary: the facts it may be rewritten from. */
export function summaryRequest(cv: CvData): FixRequest {
  return {
    kind: "summary",
    summary: clip(cv.personal.summary, FIX_LIMITS.summaryChars),
    headline: clip(cv.personal.headline, FIX_LIMITS.headlineChars),
    roles: cv.experience
      .filter((e) => (e.role ?? "").trim())
      .slice(0, FIX_LIMITS.roles)
      .map((e) => ({ title: clip(e.role, FIX_LIMITS.roleChars), years: yearsOf(e.startDate ?? "", e.endDate ?? "", Boolean(e.isCurrent)) })),
    skills: cv.skills.map((s) => clip(s.name, FIX_LIMITS.skillChars)).filter(Boolean).slice(0, FIX_LIMITS.skills),
  };
}

/** Everything a request carries, as one text: the only source a rewrite may draw on. */
export function requestSource(req: FixRequest): string {
  return req.kind === "summary"
    ? [req.summary, req.headline, ...req.roles.map((r) => `${r.title} ${r.years}`), ...req.skills].join("\n")
    : `${req.bullet}\n${req.role}`;
}

/** The text being rewritten. */
export const requestOriginal = (req: FixRequest): string => (req.kind === "summary" ? req.summary : req.bullet);

/** A request body as the route accepts it, or null. Unknown keys are dropped, lengths are cut. */
export function parseFixRequest(body: unknown): FixRequest | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (!isFixKind(b.kind)) return null;
  if (b.kind === "summary") {
    const roles = (Array.isArray(b.roles) ? b.roles : [])
      .slice(0, FIX_LIMITS.roles)
      .map((r) => ({ title: clip((r as { title?: unknown })?.title, FIX_LIMITS.roleChars), years: clip((r as { years?: unknown })?.years, 24) }))
      .filter((r) => r.title);
    const skills = (Array.isArray(b.skills) ? b.skills : []).map((s) => clip(s, FIX_LIMITS.skillChars)).filter(Boolean).slice(0, FIX_LIMITS.skills);
    const summary = clip(b.summary, FIX_LIMITS.summaryChars);
    const headline = clip(b.headline, FIX_LIMITS.headlineChars);
    // A summary is rewritten from facts: with none sent there is nothing to write from.
    if (!summary && !headline && roles.length === 0) return null;
    return { kind: "summary", summary, headline, roles, skills };
  }
  const bullet = clip(b.bullet, FIX_LIMITS.bulletChars);
  if (bullet.length < 8) return null;
  return { kind: b.kind, bullet, role: clip(b.role, FIX_LIMITS.roleChars) };
}

/** Said above the first rewrite, before anything is sent. One sentence per kind of request. */
export const FIX_DISCLOSURE = {
  bullet:
    "This sends that one bullet and the job title of its role to our AI service to be reworded. Nothing else from your CV is sent, and nothing is stored.",
  summary:
    "This sends your summary, your headline, your job titles with their years and up to 12 skill names to our AI service. Not your name, contact details or employers. Nothing is stored.",
} as const;

export const NOTHING_TO_REWRITE = "nothing_to_rewrite";
export const NOTHING_TO_REWRITE_MESSAGE =
  "No rewrite this time: nothing could be reworded without adding something you did not write. Edit it yourself, or skip it.";

/** The mark that the person has agreed to send text for AI fixes in this browser. Never an id. */
export const FIX_CONSENT_KEY = "mmcv_ai_fix_consent";
