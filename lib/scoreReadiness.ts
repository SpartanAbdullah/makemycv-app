// When the CV score is worth showing (guided start, 2026-12-21).
//
// The score rubric (lib/scoreEngine.ts) is not touched and is still worked
// out on every change. What this decides is whether the NUMBER is drawn. A
// visitor who has typed a first name saw "12 · Needs work" in red beside a
// page they had just opened: a verdict on a CV that does not exist yet.
// Until four basics are in, the builder shows which of them are there
// instead ("2 of 4"), and then one number, the report's own total.
//
// Someone who arrives with a score already (an import, or a CV carried over
// from a checker report: both set a baseline) always sees the number: they
// have been shown one, and hiding it would look like it was taken away.

import type { CvData } from "./types/cv";
import type { BuilderStep } from "./utils/steps";

export type BasicKey = "name" | "contact" | "background" | "skills";

export type ScoreBasic = {
  key: BasicKey;
  /** What the list says. About the CV, never the person. */
  label: string;
  done: boolean;
  /** The step where it is added. */
  step: BuilderStep["id"];
};

export type ScoreReadiness = {
  basics: ScoreBasic[];
  done: number;
  total: number;
  /** Draw the number. */
  ready: boolean;
};

const has = (v: unknown) => typeof v === "string" && v.trim() !== "";

/** Skills needed before a score says anything about them. */
export const SKILLS_FOR_SCORE = 3;

export function scoreReadiness(cv: CvData, opts: { hasBaseline?: boolean } = {}): ScoreReadiness {
  const p = cv.personal;
  const job = (cv.experience ?? []).some((e) => has(e.role) && has(e.company));
  const study = (cv.education ?? []).some((e) => has(e.degree) || has(e.school));
  const skills = (cv.skills ?? []).filter((s) => has(s.name)).length;
  const basics: ScoreBasic[] = [
    { key: "name", label: "First and last name", done: has(p.firstName) && has(p.lastName), step: "personal" },
    { key: "contact", label: "An email address or a phone number", done: has(p.email) || has(p.phone), step: "personal" },
    { key: "background", label: "One job, or one qualification", done: job || study, step: job || !study ? "experience" : "education" },
    { key: "skills", label: "Three skills", done: skills >= SKILLS_FOR_SCORE, step: "skills" },
  ];
  const done = basics.filter((b) => b.done).length;
  return { basics, done, total: basics.length, ready: done === basics.length || opts.hasBaseline === true };
}

/** "2 of 4" for the chip and the Review step. */
export const formatBasics = (r: Pick<ScoreReadiness, "done" | "total">) => `${r.done} of ${r.total}`;
