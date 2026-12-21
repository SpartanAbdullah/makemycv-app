/**
 * THE sample score (checker 3A, 2026-12-18). Every picture of "a report"
 * shows this one number and the label the engine gives it: the example on
 * /resume-checker here, and the hero card on www.makemycv.ae/resume-checker
 * (components/resume-checker/HeroVisual.tsx in the site repo, which repeats
 * the number because it cannot import this file). Until this date the app
 * showed 82 "Good" and the site 87 "Good", and a real 82 reads "Strong".
 */
import { GRADE_CHIP_LABELS, gradeFromTotal } from "../scoreEngine";

export const SAMPLE_SCORE = 82;
export const SAMPLE_LABEL = GRADE_CHIP_LABELS[gradeFromTotal(SAMPLE_SCORE)];

/** The example's breakdown, in the report's own groups: checks passing of
 *  checks scored. 18 pass and 5 to fix, of the 23 checks a report lists. */
export const SAMPLE_GROUPS = [
  { name: "Gulf blockers", pass: 2, of: 3 },
  { name: "Content", pass: 5, of: 7 },
  { name: "Section Structure", pass: 4, of: 5 },
  { name: "ATS Essentials", pass: 6, of: 7 },
  { name: "Length & Formatting", pass: 1, of: 1 },
] as const;
