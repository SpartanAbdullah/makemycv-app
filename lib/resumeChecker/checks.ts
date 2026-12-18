/**
 * The checks a person reads, and the fix queue made from them (checker 3A,
 * 2026-12-18).
 *
 * The score engine judges 44 small rules. Several of them look at the same
 * thing at two thresholds (action verbs at 50 % and at 70 %, figures at 25 %
 * and at 50 %, length at 150 and at 300 words, skills at 1, 5 and 10), and
 * the report used to print each as its own finding, so one weakness was
 * listed two or three times. It also printed at most two passing rules per
 * category beside a count of all of them ("28 strong", 8 named).
 *
 * This file groups the 44 rules into the topics below. Every rule belongs to
 * exactly one check (`checks.test.ts` reads the engine and fails otherwise),
 * a check's points are the sum of its rules' points, and the points of all
 * checks add up to the engine's total. So nothing here re-scores a CV: it is
 * the same arithmetic, said once per topic, with what was found.
 *
 * Rules that must hold (truthfulness, CLAUDE.md):
 *   - every figure in `evidence` is counted from the CV or is a threshold of
 *     the rubric; nothing is estimated or invented;
 *   - evidence describes the document ("no visa status found"), never the
 *     person, and never repeats a name, an address or a line of the CV;
 *   - a check the engine left out of the score for this CV is `na` with the
 *     reason, never a silent pass.
 *
 * Nationality is a check with no points: the brief asked for it beside visa
 * status and notice period, and adding points for it would move every score.
 */
import type { CvData } from "../types/cv";
import type { ParseSignals } from "./types";
import {
  cvWordCount,
  evaluateSignals,
  gradeFromTotal,
  hasQuantifiedMetric,
  startsWithActionVerb,
  totalFromPoints,
  withScoringDefaults,
  wordCount,
  type EvaluatedSignal,
} from "../scoreEngine";
import type { ScoreGrade } from "./types";
import { findWeakPhrases } from "../data/genericPhrases";
import { SUMMARY_GUIDANCE, SUMMARY_WORDS } from "../summaryGuidance";
import type { IssueCategory } from "./issueCategories";

export type CheckGroupId = "gulf" | "content" | "sections" | "atsEssentials" | "design";

export const CHECK_GROUP_LABELS: Record<CheckGroupId, string> = {
  gulf: "Gulf blockers",
  content: "Content",
  sections: "Section Structure",
  atsEssentials: "ATS Essentials",
  design: "Length & Formatting",
};

export { ISSUE_CATEGORIES, type IssueCategory } from "./issueCategories";

export type BuilderStepId =
  | "personal"
  | "uaeEssentials"
  | "summary"
  | "experience"
  | "education"
  | "skills";

/** Where in the builder a check is fixed: the step, and the form field's
 *  `name` (a prefix such as "experience.2." opens that role). */
export type FixTarget = { step: BuilderStepId; field?: string };

export const CHECK_IDS = [
  "visa",
  "notice",
  "nationality",
  "summary",
  "action_verbs",
  "metrics",
  "bullet_length",
  "bullet_count",
  "spelling",
  "filler",
  "experience",
  "education",
  "skills",
  "location",
  "links",
  "email",
  "phone",
  "headline",
  "dates",
  "layout",
  "emojis",
  "licence",
  "length",
] as const;
export type CheckId = (typeof CHECK_IDS)[number];

type CheckDef = {
  id: CheckId;
  group: CheckGroupId;
  /** Engine rules this check stands for. Empty = no points (nationality). */
  signals: string[];
  label: string;
  category: IssueCategory;
  /** A real "nice to have": said so on the card, and last in the queue. */
  optional?: boolean;
};

export const CHECK_DEFS: CheckDef[] = [
  { id: "visa", group: "gulf", signals: ["A12"], label: "Visa status", category: "gulf_field" },
  { id: "notice", group: "gulf", signals: ["A13"], label: "Notice period / availability", category: "gulf_field" },
  { id: "nationality", group: "gulf", signals: [], label: "Nationality", category: "gulf_field" },

  { id: "summary", group: "content", signals: ["C1", "C2", "C3", "C4"], label: "Professional summary", category: "summary" },
  { id: "action_verbs", group: "content", signals: ["C5", "C6"], label: "Bullets open with an action verb", category: "action_verbs" },
  { id: "metrics", group: "content", signals: ["C7", "C8"], label: "Bullets state a figure", category: "metrics" },
  { id: "bullet_length", group: "content", signals: ["C9", "C10"], label: "Bullet length", category: "bullets" },
  { id: "bullet_count", group: "content", signals: ["C11", "D9"], label: "Bullets per role", category: "bullets" },
  { id: "spelling", group: "content", signals: ["C12", "C13"], label: "Spelling", category: "wording" },
  { id: "filler", group: "content", signals: ["C14"], label: "Generic filler phrases", category: "wording" },

  { id: "experience", group: "sections", signals: ["S7", "S8", "S9", "A10", "A11"], label: "Work experience entries", category: "experience" },
  { id: "education", group: "sections", signals: ["S10", "D8"], label: "Education", category: "education" },
  { id: "skills", group: "sections", signals: ["S11", "D4", "D5", "D6", "D7"], label: "Skills", category: "skills" },
  { id: "location", group: "sections", signals: ["S4"], label: "Location", category: "contact" },
  { id: "links", group: "sections", signals: ["S5"], label: "LinkedIn or website", category: "links", optional: true },

  { id: "email", group: "atsEssentials", signals: ["A1"], label: "Email address", category: "contact" },
  { id: "phone", group: "atsEssentials", signals: ["A2"], label: "Phone number", category: "contact" },
  { id: "headline", group: "atsEssentials", signals: ["A9"], label: "Headline / job title", category: "contact" },
  { id: "dates", group: "atsEssentials", signals: ["A7", "A8"], label: "Experience dates", category: "dates" },
  { id: "layout", group: "atsEssentials", signals: ["A3", "A4", "A5"], label: "File layout", category: "layout" },
  { id: "emojis", group: "atsEssentials", signals: ["A6"], label: "Emojis", category: "layout" },
  { id: "licence", group: "atsEssentials", signals: ["A14"], label: "UAE driving licence", category: "gulf_field", optional: true },

  { id: "length", group: "design", signals: ["D1", "D2", "D3"], label: "CV length", category: "length" },
];

/** `waiting`: the check has nothing to read until another one is fixed (no
 *  roles means no bullets to judge). Its lost points are counted once, on
 *  the check it waits for, so a missing section is one finding and one fix. */
export type CheckStatus = "pass" | "partial" | "fail" | "na" | "waiting";

export type Check = {
  id: CheckId;
  group: CheckGroupId;
  label: string;
  category: IssueCategory;
  optional: boolean;
  status: CheckStatus;
  /** Points won and points possible for this CV (0 / 0 when not scored). */
  earned: number;
  max: number;
  /** What was found in the document. Always a sentence, for every status. */
  evidence: string;
  /** What to change. Empty when the check passes or is not scored. */
  fix: string;
  /** The check this one waits for, when `status` is "waiting". */
  waitsFor?: CheckId;
  /** Why a Gulf recruiter looks for it. Gulf blockers only. */
  why?: string;
  target: FixTarget;
  signals: string[];
};

export type ChecksOptions = {
  mode?: "builder" | "checker";
  parseSignals?: ParseSignals | null;
};

export type ChecksReport = {
  total: number;
  grade: ScoreGrade;
  earned: number;
  max: number;
  /** The CV's word count: the one figure every screen states. */
  words: number;
  checks: Check[];
  counts: { pass: number; improve: number; waiting: number; na: number };
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const GULF_WHY: Partial<Record<CheckId, string>> = {
  visa:
    "Many Gulf job ads state who can apply by visa status, and recruiters sort on it before reading anything else. A CV that does not say is often set aside rather than asked.",
  notice:
    "Employers here hire against a start date. A CV that says when you can join can be shortlisted for an urgent role; one that does not is a question the recruiter has to ask first.",
  nationality:
    "Gulf application forms ask for nationality, and some roles and quotas depend on it. It is your choice to state it; this report only says whether the CV does.",
};

/** Checks that read the roles, and checks that read the bullets. */
const NEEDS_ROLES: CheckId[] = ["action_verbs", "metrics", "bullet_length", "bullet_count", "dates"];
const NEEDS_BULLETS: CheckId[] = ["action_verbs", "metrics", "bullet_length"];

type Facts = ReturnType<typeof gatherFacts>;

function gatherFacts(input: CvData, parseSignals: ParseSignals | null | undefined) {
  const cv = withScoringDefaults(input);
  const p = cv.personal;
  const roles = cv.experience.filter((e) => e.company.trim() || e.role.trim());
  const roleIndex = (pred: (e: (typeof cv.experience)[number]) => boolean) =>
    cv.experience.findIndex((e) => (e.company.trim() || e.role.trim()) && pred(e));
  const bullets = roles.flatMap((e) => e.bullets).filter((b) => b.trim());
  const verbBullets = bullets.filter(startsWithActionVerb).length;
  const metricBullets = bullets.filter(hasQuantifiedMetric).length;
  const bulletWords = bullets.map(wordCount);
  const over40 = bulletWords.filter((n) => n > 40).length;
  const over60 = bulletWords.filter((n) => n > 60).length;
  const longest = bulletWords.reduce((a, b) => Math.max(a, b), 0);
  const rolesNoBullets = roles.filter((e) => e.bullets.filter((b) => b.trim()).length === 0).length;
  const summaryWords = wordCount(p.summary);
  const filler = findWeakPhrases([p.summary, ...bullets].join("\n")).length;
  const education = cv.education.filter((e) => e.school.trim() || e.degree.trim());
  const educationComplete = education.filter((e) => e.school.trim() && e.degree.trim()).length;
  const skills = cv.skills.filter((s) => s.name.trim());
  const longSkills = skills.filter((s) => s.name.trim().length > 40).length;
  const rolesIncomplete = roles.filter(
    (e) => !(e.role.trim() && e.company.trim() && e.startDate.trim()),
  ).length;
  const rolesUndated = roles.filter(
    (e) => !/\d{4}|present|current/i.test(e.startDate) && !/\d{4}|present|current/i.test(e.endDate),
  ).length;
  return {
    cv, p, roles, roleIndex, bullets, verbBullets, metricBullets, over40, over60, longest,
    rolesNoBullets, summaryWords, filler, education, educationComplete, skills, longSkills,
    rolesIncomplete, rolesUndated,
    words: cvWordCount(cv),
    spelling: parseSignals?.spellingIssues.length ?? 0,
    parseSignals: parseSignals ?? null,
  };
}

/** First role (index in cv.experience) matching, as a field prefix. */
function roleTarget(f: Facts, pred: Parameters<Facts["roleIndex"]>[0]): FixTarget {
  const i = f.roleIndex(pred);
  return { step: "experience", field: i >= 0 ? `experience.${i}.` : undefined };
}

type Told = { evidence: string; fix: string; target: FixTarget };

/** What was found and what to change, per check. `failed` holds the ids of
 *  the check's rules that did not pass, so the advice follows the engine's
 *  own verdict instead of re-deciding it here. */
function tell(id: CheckId, f: Facts, failed: Set<string>, status: CheckStatus): Told {
  const { p } = f;
  const ok = status === "pass";
  switch (id) {
    case "visa":
      return {
        evidence: p.visaStatus?.trim() ? "A visa status is stated." : "No visa status found in the CV.",
        fix: ok ? "" : "Choose your visa status. It prints as one short line under your contact details.",
        target: { step: "uaeEssentials", field: "visaStatus" },
      };
    case "notice":
      return {
        evidence: p.availability?.trim()
          ? "A notice period or availability is stated."
          : "No notice period or availability found in the CV.",
        fix: ok ? "" : "Choose when you can start: immediately, or your notice period.",
        target: { step: "uaeEssentials", field: "availability" },
      };
    case "nationality":
      return {
        evidence: p.nationality?.trim() ? "A nationality is stated." : "No nationality found in the CV.",
        fix: ok ? "" : "Add your nationality if you are happy to state it. It carries no points in the score.",
        target: { step: "uaeEssentials", field: "nationality" },
      };
    case "summary": {
      const target: FixTarget = { step: "summary", field: "summary" };
      if (f.summaryWords === 0) {
        return {
          evidence: "No summary found.",
          fix: `Write a summary of ${SUMMARY_GUIDANCE}: your experience, your field and one result with a figure.`,
          target,
        };
      }
      const hasFigure = !failed.has("C3");
      const evidence = `The summary is ${plural(f.summaryWords, "word")} (advised: ${SUMMARY_GUIDANCE}) and ${hasFigure ? "states a figure" : "states no figure"}.`;
      const fixes: string[] = [];
      if (failed.has("C2")) fixes.push(`Lengthen it to at least ${SUMMARY_WORDS.min} words.`);
      if (failed.has("C4")) fixes.push(`Shorten it to ${SUMMARY_GUIDANCE}.`);
      if (failed.has("C3")) fixes.push("Add one figure of your own: years, team size, a budget or a result.");
      return { evidence, fix: fixes.join(" "), target };
    }
    case "action_verbs": {
      if (f.bullets.length === 0) {
        return { evidence: "No bullets found under any role.", fix: "Add bullets to your roles first.", target: roleTarget(f, () => true) };
      }
      return {
        evidence: `${f.verbBullets} of ${plural(f.bullets.length, "bullet")} (${pct(f.verbBullets, f.bullets.length)}%) open with an action verb. Full marks from 70%.`,
        fix: ok ? "" : "Start more bullets with a verb such as Led, Built, Reduced or Delivered, in place of “Responsible for”.",
        target: roleTarget(f, (e) => e.bullets.some((b) => b.trim() && !startsWithActionVerb(b))),
      };
    }
    case "metrics": {
      if (f.bullets.length === 0) {
        return { evidence: "No bullets found under any role.", fix: "Add bullets to your roles first.", target: roleTarget(f, () => true) };
      }
      return {
        evidence: `${f.metricBullets} of ${plural(f.bullets.length, "bullet")} (${pct(f.metricBullets, f.bullets.length)}%) state a figure. Full marks from 50%.`,
        fix: ok ? "" : "Add a figure you can stand behind to more bullets: a count, an amount, a percentage or a time saved.",
        target: roleTarget(f, (e) => e.bullets.some((b) => b.trim() && !hasQuantifiedMetric(b))),
      };
    }
    case "bullet_length": {
      if (f.bullets.length === 0) {
        return { evidence: "No bullets to measure.", fix: "", target: { step: "experience" } };
      }
      return {
        evidence:
          f.over40 === 0
            ? `All ${plural(f.bullets.length, "bullet")} are 40 words or fewer. The longest is ${plural(f.longest, "word")}.`
            : `${plural(f.over40, "bullet")} of ${f.bullets.length} ${f.over40 === 1 ? "is" : "are"} over 40 words${f.over60 > 0 ? `, ${f.over60} of them over 60` : ""}. The longest is ${plural(f.longest, "word")}.`,
        fix: ok ? "" : "Split or trim the long bullets: one result per bullet, 40 words at most.",
        target: roleTarget(f, (e) => e.bullets.some((b) => wordCount(b) > 40)),
      };
    }
    case "bullet_count": {
      if (f.roles.length === 0) {
        return { evidence: "No roles found, so there are no bullets to count.", fix: "Add your work experience first.", target: { step: "experience" } };
      }
      const avg = f.bullets.length / f.roles.length;
      return {
        evidence: `${plural(f.bullets.length, "bullet")} across ${plural(f.roles.length, "role")} (${avg.toFixed(1)} per role; 3 or more advised). ${f.rolesNoBullets === 0 ? "Every role has at least one." : `${plural(f.rolesNoBullets, "role")} ${f.rolesNoBullets === 1 ? "has" : "have"} none.`}`,
        fix: ok ? "" : "Add bullets to the thinnest roles: what you did and what came of it.",
        target: roleTarget(f, (e) => e.bullets.filter((b) => b.trim()).length < 3),
      };
    }
    case "spelling":
      return {
        evidence:
          status === "na"
            ? "Spelling is checked on an uploaded file only."
            : f.spelling === 0
              ? "No suspected spelling issues found in the file."
              : `${plural(f.spelling, "suspected spelling issue")} found in the file.`,
        fix: ok || status === "na" ? "" : "Read the summary and bullets once more for typos. Names and trade terms can be flagged in error.",
        target: { step: "summary", field: "summary" },
      };
    case "filler":
      return {
        evidence:
          status === "na"
            ? "No summary or bullets to read."
            : f.filler === 0
              ? "No generic filler phrases found."
              : `${plural(f.filler, "generic filler phrase")} found in the summary or bullets.`,
        fix: ok || status === "na" ? "" : "Replace phrases such as “responsible for” or “team player” with what you did.",
        target: f.cv.experience.length > 0 ? roleTarget(f, () => true) : { step: "summary", field: "summary" },
      };
    case "experience": {
      if (f.roles.length === 0) {
        return { evidence: "No work experience entries found.", fix: "Add at least one role, with the job title, the employer and a start date.", target: { step: "experience" } };
      }
      const parts = [`${plural(f.roles.length, "role")} found`];
      parts.push(
        f.rolesIncomplete === 0
          ? "each has a job title, an employer and a start date"
          : `${f.rolesIncomplete} ${f.rolesIncomplete === 1 ? "is" : "are"} missing a job title, an employer or a start date`,
      );
      const fixes: string[] = [];
      if (failed.has("S9") || failed.has("A10")) fixes.push("Fill in the job title, employer and start date of each role.");
      if (failed.has("A11")) fixes.push("The role marked as current needs both its title and its employer.");
      if (failed.has("S8")) fixes.push("If you have held another role, add it: two or more entries show a track record.");
      return {
        evidence: `${parts.join("; ")}.`,
        fix: fixes.join(" "),
        target: roleTarget(f, (e) => !(e.role.trim() && e.company.trim() && e.startDate.trim())),
      };
    }
    case "education": {
      if (f.education.length === 0) {
        return { evidence: "No education entries found.", fix: "Add your highest qualification, with the school and the degree.", target: { step: "education" } };
      }
      const missing = f.education.length - f.educationComplete;
      const i = f.cv.education.findIndex((e) => (e.school.trim() || e.degree.trim()) && !(e.school.trim() && e.degree.trim()));
      return {
        evidence: `${plural(f.education.length, "education entry", "education entries")} found; ${missing === 0 ? "each names the school and the degree" : `${missing} ${missing === 1 ? "is" : "are"} missing the school or the degree`}.`,
        fix: ok ? "" : "Give each entry both the school and the degree.",
        target: { step: "education", field: i >= 0 ? `education.${i}.` : undefined },
      };
    }
    case "skills": {
      const n = f.skills.length;
      const target: FixTarget = { step: "skills", field: "skills" };
      if (n === 0) return { evidence: "No skills found.", fix: "Add 10 or more skills that the jobs you apply for name.", target };
      const fixes: string[] = [];
      if (failed.has("D4") || failed.has("D5")) fixes.push("Add skills the jobs you apply for name, up to 10 or more.");
      if (failed.has("D6")) fixes.push("Cut the list to fewer than 30: keep the ones the job asks for.");
      if (failed.has("D7")) fixes.push("Shorten the long entries to a phrase of 40 characters or fewer.");
      return {
        evidence: `${plural(n, "skill")} listed (10 or more advised, fewer than 30)${f.longSkills > 0 ? `; ${f.longSkills} ${f.longSkills === 1 ? "is" : "are"} longer than 40 characters` : ""}.`,
        fix: fixes.join(" "),
        target,
      };
    }
    case "location":
      return {
        evidence: p.location.trim() ? "A location is stated." : "No city or emirate found in the contact details.",
        fix: ok ? "" : "Add your city or emirate.",
        target: { step: "personal", field: "location" },
      };
    case "links":
      return {
        evidence: p.linkedin.trim() || p.website.trim() ? "A LinkedIn address or website is stated." : "No LinkedIn address or website found.",
        fix: ok ? "" : "Add your LinkedIn address if you have a profile you keep up to date.",
        target: { step: "uaeEssentials", field: "linkedin" },
      };
    case "email":
      return {
        evidence: ok ? "An email address is stated." : p.email.trim() ? "The email address does not read as a complete address." : "No email address found.",
        fix: ok ? "" : "Add the email address you use for applications.",
        target: { step: "personal", field: "email" },
      };
    case "phone":
      return {
        evidence: ok ? "A phone number is stated." : "No phone number found.",
        fix: ok ? "" : "Add your phone number with its country code.",
        target: { step: "personal", field: "phone" },
      };
    case "headline":
      return {
        evidence: p.headline.trim() ? "A headline is stated under the name." : "No headline or job title found under the name.",
        fix: ok ? "" : "Add the job title you are applying as.",
        target: { step: "personal", field: "headline" },
      };
    case "dates": {
      if (f.roles.length === 0) {
        return { evidence: "No roles found, so there are no dates to read.", fix: "Add your roles with their start and end dates.", target: { step: "experience" } };
      }
      const readable = f.roles.length - f.rolesUndated;
      return {
        evidence: `${readable} of ${plural(f.roles.length, "role")} ${readable === 1 ? "has" : "have"} a date a parser can read (a year, or “Present”).`,
        fix: ok ? "" : "Write each role's dates with the year, for example “Mar 2021” to “Present”.",
        target: roleTarget(f, (e) => !/\d{4}|present|current/i.test(e.startDate) && !/\d{4}|present|current/i.test(e.endDate)),
      };
    }
    case "layout": {
      if (status === "na") {
        return { evidence: "The file's layout is checked on an uploaded file only.", fix: "", target: { step: "personal" } };
      }
      const found: string[] = [];
      if (failed.has("A3")) found.push("the text reads as a table or as columns");
      if (failed.has("A4")) found.push("content appears to sit inside images");
      if (failed.has("A5")) found.push("unusual characters, wide gaps or a scrambled reading order");
      return {
        evidence: found.length === 0 ? "No tables, columns, image text or unusual characters found in the file." : `Found in the file: ${found.join("; ")}.`,
        fix: ok ? "" : "Rebuild the CV in a single-column layout. The templates in the builder print as plain, selectable text.",
        target: { step: "personal" },
      };
    }
    case "emojis":
      return {
        evidence: status === "na" ? "No summary or bullets to read." : ok ? "No emojis found in the summary or bullets." : "Emojis found in the summary or bullets.",
        fix: ok || status === "na" ? "" : "Remove the emoji characters.",
        target: p.summary.trim() ? { step: "summary", field: "summary" } : { step: "experience" },
      };
    case "licence":
      return {
        evidence:
          status === "na"
            ? "The CV says there is no driving licence, so this is not scored."
            : ok
              ? "A driving licence is stated."
              : "No driving licence found in the CV.",
        fix: ok || status === "na" ? "" : "If the job involves driving, say whether you hold a UAE licence. Choose “None” to leave it out of the score.",
        target: { step: "uaeEssentials", field: "drivingLicense" },
      };
    case "length": {
      const fixes: string[] = [];
      if (failed.has("D1") || failed.has("D2")) fixes.push("Add detail to your roles: 300 words or more reads as a full page.");
      if (failed.has("D3")) fixes.push("Cut it back to 1,200 words or fewer.");
      return {
        evidence: `The CV has about ${plural(f.words, "word")} of content (300 to 1,200 advised), counted from the summary, bullets, education and skills.`,
        fix: fixes.join(" "),
        target: roleTarget(f, () => true),
      };
    }
  }
}

/** Every check for this CV, in display order, with the score they add up to. */
export function buildChecks(cv: CvData, options: ChecksOptions = {}): ChecksReport {
  const signals = evaluateSignals(cv, {
    mode: options.mode,
    parseSignals: options.parseSignals ?? undefined,
  });
  const byId = new Map<string, EvaluatedSignal>(signals.map((s) => [s.id, s]));
  const facts = gatherFacts(cv, options.parseSignals);

  const checks = CHECK_DEFS.map<Check>((def) => {
    const mine = def.signals.map((id) => byId.get(id)).filter((s): s is EvaluatedSignal => Boolean(s));
    const counted = mine.filter((s) => s.counted);
    const earned = counted.reduce((sum, s) => sum + (s.pass ? s.points : 0), 0);
    const max = counted.reduce((sum, s) => sum + s.points, 0);
    const failed = new Set(counted.filter((s) => !s.pass).map((s) => s.id));
    let status: CheckStatus;
    if (def.id === "nationality") {
      status = facts.p.nationality?.trim() ? "pass" : "fail";
    } else if (counted.length === 0) {
      status = "na";
    } else if (failed.size === 0) {
      status = "pass";
    } else {
      status = failed.size === counted.length ? "fail" : "partial";
    }
    // Nothing to read until another check is fixed: say that, once.
    let waitsFor: CheckId | undefined;
    if (status === "fail" || status === "partial") {
      if (facts.roles.length === 0 && NEEDS_ROLES.includes(def.id)) waitsFor = "experience";
      else if (facts.bullets.length === 0 && NEEDS_BULLETS.includes(def.id)) waitsFor = "bullet_count";
    }
    if (waitsFor) {
      return {
        id: def.id, group: def.group, label: def.label, category: def.category,
        optional: def.optional === true, status: "waiting", earned, max, waitsFor,
        evidence:
          waitsFor === "experience"
            ? "Nothing to read yet: the CV has no work experience entries."
            : "Nothing to read yet: the roles have no bullets.",
        fix: "",
        target: { step: "experience" },
        signals: def.signals,
      };
    }
    const told = tell(def.id, facts, failed, status);
    return {
      id: def.id,
      group: def.group,
      label: def.label,
      category: def.category,
      optional: def.optional === true,
      status,
      earned,
      max,
      evidence: told.evidence,
      fix: status === "pass" || status === "na" ? "" : told.fix,
      why: GULF_WHY[def.id],
      target: told.target,
      signals: def.signals,
    };
  });

  const earned = checks.reduce((s, c) => s + c.earned, 0);
  const max = checks.reduce((s, c) => s + c.max, 0);
  const total = totalFromPoints(earned, max);
  return {
    total,
    grade: gradeFromTotal(total),
    earned,
    max,
    words: facts.words,
    checks,
    counts: {
      pass: checks.filter((c) => c.status === "pass").length,
      improve: checks.filter((c) => c.status === "fail" || c.status === "partial").length,
      waiting: checks.filter((c) => c.status === "waiting").length,
      na: checks.filter((c) => c.status === "na").length,
    },
  };
}

// ── The fix queue ───────────────────────────────────────────────────────

export type QueueItem = {
  id: CheckId;
  label: string;
  category: IssueCategory;
  group: CheckGroupId;
  optional: boolean;
  evidence: string;
  fix: string;
  why?: string;
  target: FixTarget;
  /** Points of the score (0 to 100) this fix is worth by itself, from the
   *  rubric's own points. 0 for a check that carries none. */
  points: number;
  /** The score after this fix and every fix above it in the queue. */
  projected: number;
};

/** One fix's worth on the 0 to 100 scale: the score with its lost points won
 *  back, minus the score now. */
function worth(c: Check, report: ChecksReport): number {
  return Math.max(0, totalFromPoints(report.earned + lost(c, report), report.max) - report.total);
}

/** Rubric points a check has lost, with those of the checks waiting for it. */
function lost(c: Check, report: ChecksReport): number {
  return report.checks
    .filter((o) => o.id === c.id || o.waitsFor === c.id)
    .reduce((sum, o) => sum + (o.max - o.earned), 0);
}

/**
 * The checks that are not passing, in the order to fix them: Gulf blockers
 * first (a recruiter screens on them before reading), then by points, with
 * the optional ones last. `projected` runs down the list.
 *
 * The figures are estimates in one honest sense only: a fix that other checks
 * wait for (work experience, when the CV has none) is credited with their
 * points too, and those are won only if what is added passes them. So the
 * score is read again after every fix rather than taken from here.
 */
export function buildFixQueue(report: ChecksReport): QueueItem[] {
  const open = report.checks.filter((c) => c.status === "fail" || c.status === "partial");
  const rank = (c: Check) => (c.optional ? 2 : c.group === "gulf" ? 0 : 1);
  const order = new Map(CHECK_IDS.map((id, i) => [id, i]));
  const sorted = [...open].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 0 ? 0 : worth(b, report) - worth(a, report)) ||
      (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
  );
  let earned = report.earned;
  return sorted.map((c) => {
    earned += lost(c, report);
    return {
      id: c.id,
      label: c.label,
      category: c.category,
      group: c.group,
      optional: c.optional,
      evidence: c.evidence,
      fix: c.fix,
      why: c.why,
      target: c.target,
      points: worth(c, report),
      projected: totalFromPoints(earned, report.max),
    };
  });
}

export function isCheckId(value: unknown): value is CheckId {
  return typeof value === "string" && (CHECK_IDS as readonly string[]).includes(value);
}
