/**
 * Applying a tailoring plan to a CV (2026-12, library only). Pure, immutable.
 *
 * `applyTailorPlan` returns a NEW CvData and never touches its input, so a
 * screen can keep the user's CV as the base, show the result as staged
 * changes and throw it away on "Discard".
 *
 * Nothing is added to the CV. The summary replaces an existing summary, a
 * bullet rewrite replaces the bullet it was written from (through
 * `applyBulletRewrite`, the replace-only helper JD Match uses), and the skill
 * order moves skills that are already there. `plan.missing` is not read here
 * at all: it is a list for the user, never an edit.
 *
 * A rewrite is applied only while the CV still says what the rewrite was
 * written from. If the user edited or reordered that bullet in the meantime,
 * the change is skipped rather than written over their new text.
 */

import type { CvData, CvSkill } from "../types/cv";
import { applyBulletRewrite } from "../jdMatch/applyFix";
import { TAILOR_LIMITS, clipText } from "./payload";
import type { TailorPlan } from "./reply";

const skillKey = (name: string) => clipText(name, TAILOR_LIMITS.skillChars).toLowerCase();

/** The CV's own skill objects in the plan's order; any the plan does not name keep their order at the end. */
function reorderSkills(skills: CvSkill[], order: string[]): CvSkill[] {
  const left = skills.map((skill) => ({ skill, used: false }));
  const out: CvSkill[] = [];
  for (const name of order) {
    const hit = left.find((s) => !s.used && skillKey(s.skill.name) === skillKey(name));
    if (!hit) continue; // not a skill of this CV: never added
    hit.used = true;
    out.push(hit.skill);
  }
  for (const s of left) if (!s.used) out.push(s.skill);
  return out;
}

export function applyTailorPlan(cv: CvData, plan: TailorPlan): CvData {
  let next: CvData = { ...cv };

  const summary = (plan.summary ?? "").trim();
  if (summary && (cv.personal.summary ?? "").trim()) {
    next = { ...next, personal: { ...next.personal, summary } };
  }

  for (const change of plan.bullets) {
    const current = next.experience.find((e) => e.id === change.roleId)?.bullets[change.index];
    // A blank bullet is never filled in: that would be adding one.
    if (current === undefined || !current.trim()) continue;
    // Compared in full, not clipped: a bullet longer than the excerpt's limit
    // was never seen whole, so it is never replaced.
    if (clipText(current, Number.MAX_SAFE_INTEGER) !== change.original) continue;
    next = applyBulletRewrite(next, change.roleId, change.index, change.text);
  }

  return { ...next, skills: reorderSkills(next.skills, plan.skillOrder) };
}
