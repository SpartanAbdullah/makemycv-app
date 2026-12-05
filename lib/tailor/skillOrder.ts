/**
 * Putting a CV's own skills in a given order (2026-12). Shared by
 * applyPlan.ts and the JD Match staging replay (lib/jdMatch/applyFix.ts), so
 * a skill order can never add, drop or rename a skill on either path.
 *
 * Pure and dependency-free.
 */

import type { CvSkill } from "../types/cv";
import { TAILOR_LIMITS, clipText } from "./payload";

const skillKey = (name: string) => clipText(name, TAILOR_LIMITS.skillChars).toLowerCase();

/** The CV's own skill objects in `order`; any the order does not name keep their place at the end. */
export function reorderSkills(skills: CvSkill[], order: string[]): CvSkill[] {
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
