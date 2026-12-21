// Career stage (seniority layer, 2026-12).
//
// The builder spoke to everyone as a mid-level professional: the example
// headlines, the summary advice, the suggested template and the page-length
// advice were one set. A graduate and a chief operating officer both got
// "Operations Executive". This is the one place that says what changes with
// the stage, so a screen never decides it for itself.
//
// Rules:
//  - The person's own choice (settings.seniority) always wins.
//  - With no choice, the stage is READ from the headline each time it is
//    needed, only when the headline says it plainly. Nothing is written to
//    the CV for a guess (an automatic write would end an import's Undo).
//  - With neither, the stage is "mid": what the builder did before.
//  - It stays in the browser with the CV. It is not an analytics parameter
//    and no AI route receives it (seniority.test.ts holds both).
//  - It changes ADVICE and EXAMPLES. It changes no score, no rule and
//    nothing that is printed.

import type { CvData, Seniority } from "./types/cv";

export const SENIORITIES: readonly Seniority[] = ["entry", "mid", "senior"];

export const SENIORITY_LABELS: Record<Seniority, string> = {
  entry: "Early career",
  mid: "Mid-level",
  senior: "Senior or executive",
};

/** One line under each choice, so the three are told apart by what they mean. */
export const SENIORITY_HINTS: Record<Seniority, string> = {
  entry: "Student, graduate or first few years",
  mid: "Some years in your field",
  senior: "Head of, director, C-level or board",
};

const ENTRY_RE = /\b(graduate|fresher|fresh graduate|intern|internship|trainee|junior|entry[- ]level|student|apprentice)\b/i;
const SENIOR_RE =
  /\b(chief|c[eofmt]o|cio|chro|director|vice president|vp|svp|evp|president|head of|general manager|managing director|country manager|partner|board member|chairman|chairwoman|chair)\b/i;

/** The stage a headline states plainly, or null. "Assistant Director" is senior; "Executive Assistant" is neither. */
export function inferSeniority(headline: string | undefined): Seniority | null {
  const h = (headline ?? "").trim();
  if (!h) return null;
  if (SENIOR_RE.test(h)) return "senior";
  if (ENTRY_RE.test(h)) return "entry";
  return null;
}

export type SeniorityReading = { seniority: Seniority; source: "chosen" | "headline" | "default" };

export function readSeniority(cv: Pick<CvData, "personal" | "settings">): SeniorityReading {
  if (cv.settings.seniority) return { seniority: cv.settings.seniority, source: "chosen" };
  const read = inferSeniority(cv.personal.headline);
  return read ? { seniority: read, source: "headline" } : { seniority: "mid", source: "default" };
}

/** Example headlines offered as chips while the field is empty. Examples to edit, never a claim. */
export const HEADLINE_EXAMPLES: Record<Seniority, readonly string[]> = {
  entry: ["Business Graduate", "Junior Accountant", "Customer Service Trainee"],
  mid: ["Operations Executive", "Sales Executive — Dubai", "Registered Nurse"],
  senior: ["Chief Operating Officer", "Finance Director", "Head of Operations — GCC"],
};

/** One sentence for the Summary step. */
export const STAGE_SUMMARY_GUIDANCE: Record<Seniority, string> = {
  entry:
    "Early in your career, say what you studied, one thing you built or ran (a project, an internship) and the role you want. Two or three sentences are enough.",
  mid: "Say your role and years in it, one result you can explain, and the kind of role you want next.",
  senior:
    "At senior level, lead with the scale you ran: the size of the business, the teams and the budget, in figures you can stand behind. Then the change you led, then the mandate you want.",
};

/** One sentence about length, for the Review step. Advice, not a rule: nothing is blocked or scored by it. */
export const LENGTH_GUIDANCE: Record<Seniority, string> = {
  entry: "For an early-career CV, one page is usually enough.",
  mid: "One page with under five years of experience, two with more.",
  senior: "For a senior CV, two pages is normal. A third is reasonable when you list board seats, advisory roles or publications.",
};

/** Templates worth a look at each stage, by id, in order. A suggestion: every template stays available. */
export const SUGGESTED_TEMPLATES: Record<Seniority, readonly string[]> = {
  entry: ["harvard", "ats-clean"],
  mid: ["classic", "professional"],
  senior: ["executive", "exec-split"],
};
