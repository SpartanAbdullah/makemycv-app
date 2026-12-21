// Unified scoring engine for MakeMyCV.
//
// One engine, one output shape, consumed by both /builder and /resume-checker.
// Input: CvData (and optionally ParseSignals from the Claude parser).
// Output: ScoreReport — 4 weighted categories, per-sub-signal issues with
// severity and actionable copy, per-category FAQs.
//
// Weight model (approved 2026-04-19):
//   Content 30 + Section Structure 25 + ATS Essentials 25 + Design 20 = 100
//   No sub-signal is worth more than 3 points.
//   10 points depend on ParseSignals (tables/images/formatting/spelling).
//   In builder mode without parseSignals those 10 pts are excluded from
//   numerator AND denominator — parity with checker mode is preserved when
//   the CV was imported with its parseSignals (see the import endpoint).

import type { CvData } from "./types/cv";
import { findWeakPhrases } from "./data/genericPhrases";
import { SUMMARY_WORDS } from "./summaryGuidance";
import type {
  ParseSignals,
  ScoreCategory,
  ScoreCategoryId,
  ScoreFaq,
  ScoreGrade,
  ScoreIssue,
  ScoreReport,
  ScoreSeverity,
} from "./resumeChecker/types";

export type ScoreMode = "builder" | "checker";

/**
 * Identifies the RUBRIC that produced a score — the set of sub-signals, their
 * points, and the grade thresholds.
 *
 * A stored score is only comparable to a live one if both came from the same
 * rubric. The TopBar delta pill compares an import-time baseline in
 * localStorage against a freshly computed total, so when the rubric changes,
 * every returning user's untouched CV appears to have moved: the 2026-08-24
 * pass removed the duplicate phone/summary signals (-6 raw points) and added
 * the UAE essentials (+4), and that alone would have shown a red "Down 4
 * points since you imported this CV" to people who had not edited a word.
 *
 * BUMP THIS whenever you add, remove, or re-point a sub-signal, or move a
 * grade threshold. Baselines carrying any other value are discarded on load
 * (lib/store/cvStore.ts) — no delta is better than a fabricated one. A missing
 * value means a pre-versioning baseline, which is likewise discarded.
 *
 * The characterization tests in scoreEngine.test.ts pin the signal set and the
 * golden totals, so a rubric change that forgets to bump this fails there.
 */
// 4 (2026-11): A14 no longer applies when the driving licence is "None".
export const SCORING_RUBRIC_VERSION = 4;

export type ScoreOptions = {
  mode?: ScoreMode;
  parseSignals?: ParseSignals;
};

// --- The ONE label table (audit §4, symptom b) ---
//
// Every consumer (Review hero, TopBar chip, any future surface) derives its
// label from `report.grade`, which is derived from `report.total` by
// gradeFromTotal below. Hardcoding thresholds anywhere else is how the
// 65–69 band ended up "Strong CV" on Review and amber "Fair" in the TopBar
// at the same time. Don't reintroduce a second table.

/** Long-form labels for hero/summary surfaces. Each one starts with the
 *  chip's word below, so one score never has two verdicts on one screen
 *  (detail sweep F07: "Excellent" in the top bar, "Outstanding CV" on the
 *  card). scoreEngine.test.ts pins this. */
export const GRADE_LABELS: Record<ScoreGrade, string> = {
  excellent: "Excellent CV",
  good: "Strong CV",
  "needs-work": "Almost there",
  poor: "Getting started",
};

/** Short labels for compact surfaces (TopBar chip). Same grade, same
 *  thresholds — only the wording is shorter. */
export const GRADE_CHIP_LABELS: Record<ScoreGrade, string> = {
  excellent: "Excellent",
  good: "Strong",
  "needs-work": "Almost there",
  poor: "Getting started",
};

// --- Derived stats (audit §4) ---
//
// The Review step used to re-implement these with subtly different rules
// (untrimmed bullets, its own digit test), so "X of Y measurable bullets"
// could disagree with what the engine actually scored. One implementation,
// engine-consistent trimming, and one shared definition of "measurable"
// (hasQuantifiedMetric, below).

export type ScoreDerivedStats = {
  totalBullets: number;
  measurableBullets: number;
  /** visaStatus / availability / drivingLicense filled, 0–3. */
  uaeFilledCount: number;
  expectedPages: 1 | 2;
};

/**
 * The rules below call `.trim()` on these fields directly, and the engine runs
 * on whatever the store holds: a payload from an older build, or an import
 * that left a field out. One missing `personal.firstName` was enough to throw
 * and take the builder to its error screen (Sentry MAKEMYCV-APP-J/K,
 * 2026-10). Fill the string fields and arrays the rules read with "" / [];
 * this is a read-side copy, nothing is written back to the CV.
 */
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function withScoringDefaults(cv: CvData): CvData {
  const p = cv.personal ?? ({} as CvData["personal"]);
  return {
    ...cv,
    personal: {
      ...p,
      firstName: str(p.firstName),
      lastName: str(p.lastName),
      headline: str(p.headline),
      summary: str(p.summary),
      email: str(p.email),
      phone: str(p.phone),
      location: str(p.location),
      linkedin: str(p.linkedin),
      website: str(p.website),
    },
    experience: list<CvData["experience"][number]>(cv.experience).map((e) => ({
      ...e,
      company: str(e?.company),
      role: str(e?.role),
      location: str(e?.location),
      startDate: str(e?.startDate),
      endDate: str(e?.endDate),
      bullets: list<unknown>(e?.bullets).map(str),
    })),
    education: list<CvData["education"][number]>(cv.education).map((e) => ({
      ...e,
      school: str(e?.school),
      degree: str(e?.degree),
      field: str(e?.field),
      startDate: str(e?.startDate),
      endDate: str(e?.endDate),
    })),
  };
}

export function computeDerivedStats(input: CvData): ScoreDerivedStats {
  const cv = withScoringDefaults(input);
  const bullets = cv.experience.flatMap((e) =>
    e.bullets.map((b) => b.trim()).filter(Boolean),
  );
  const measurableBullets = bullets.filter(hasQuantifiedMetric).length;
  const uaeFilledCount = [
    cv.personal.visaStatus,
    cv.personal.availability,
    cv.personal.drivingLicense,
  ].filter((v) => v && v.trim()).length;
  const expectedPages: 1 | 2 =
    cv.experience.length <= 2 && bullets.length <= 8 ? 1 : 2;
  return {
    totalBullets: bullets.length,
    measurableBullets,
    uaeFilledCount,
    expectedPages,
  };
}

// --- Quantification detection ---
//
// C3, C7, C8 and measurableBullets all used to ask `/\d/.test(text)` — "does
// this string contain a digit anywhere". That counted a bullet as quantified
// for a date ("Joined in 2019"), a version number ("migrated to Windows 10"),
// a standard ("audited to ISO 9001"), a phase label ("owned the Phase 2
// rollout") or a street address. None of those are performance metrics, so the
// engine congratulated CVs that measure nothing and the "X of Y measurable
// bullets" line on the Review step overstated the same way.
//
// Two stages, and the ORDER of the stages matters as much as the patterns:
//
//   1. STRONG patterns run on the RAW text. A percentage, a currency amount, a
//      multiplier or an explicit counted unit is unambiguous — nothing about a
//      date or a version number can fake one — so these must never be exposed
//      to the label strip. Running them second was a real regression: the year
//      rule deleted the digits of "Saved AED 2000 per month" and "Processed
//      2000 invoices" before the currency and unit patterns ever saw them, and
//      the "level"/"line" rule ate the number in "service level 98%".
//   2. WEAK heuristics — a bare magnitude, or a number followed by a plural
//      noun — run on the label-STRIPPED text, because those are exactly the
//      shapes a year, a standard or a phase label can imitate.

/**
 * Digit contexts that are labels rather than measurements. Removed before the
 * metric test so they can never satisfy it. Every rule is direction-sensitive:
 * "Phase 2" is a label, "2 phases" is a count, and only the former matches.
 */
const MONTH_WORDS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

/** Things a CV counts. Shared by the strong unit pattern and the year rule. */
const COUNTED_UNITS =
  "users?|clients?|projects?|teams?|staff|employees?|reports?|units?|orders?|leads?|deals?|accounts?|customers?|suppliers?|vendors?|stores?|sites?|branches|outlets?|countries|markets?|people|members?|tickets?|invoices?|shipments?|containers?|skus?|calls?|cases?|queries|visits?|audits?|inspections?|hours?|days?|weeks?|months?";

const NON_METRIC_CONTEXT_RE = new RegExp(
  [
    // Years — the single most common false positive. The lookahead keeps a
    // year-SHAPED magnitude that is actually counting something: "a portfolio
    // of 1980 active clients" is a scale, not a date, and stripping it left the
    // bullet reading as if it had no number at all. Restricted to the counted
    // vocabulary so an ordinary "the 2019 results" is still treated as a date.
    `\\b(?:19|20)\\d{2}\\b(?!\\s*\\+?\\s+(?:[a-z-]+\\s+){0,2}(?:${COUNTED_UNITS})\\b)`,
    // Standards and regulations: ISO 9001, IFRS 9, IAS 16.
    "\\b(?:iso|iec|ias|ifrs|osha|ansi|astm|nfpa|sae|gdpr|pci\\s*dss)\\s*[-:]?\\s*\\d+(?:[-:.]\\d+)*",
    // Product and version numbers: Windows 10, Odoo 17, SAP S/4, v2.1.
    "\\b(?:v|ver|version|windows|office|odoo|sap|oracle|excel|word|powerpoint|outlook|ios|android|python|java|php|node|angular|react|autocad|revit|primavera|p6|sql\\s*server)\\s*\\.?\\s*\\d+(?:\\.\\d+)*",
    // Ordinal position labels: Phase 2, Q3, Tier 1, Site 4, Level 2.
    "\\b(?:phase|stage|tier|level|grade|band|q|quarter|round|batch|site|zone|block|plot|building|floor|room|wave|line|category)\\s*[-#]?\\s*\\d+\\b",
    // Written ordinals: 3rd party, 2nd line support.
    "\\b\\d+(?:st|nd|rd|th)\\b",
    // Calendar dates in any of the forms a CV writes them. The year rule above
    // only removes the year, which left the DAY behind for the bare-magnitude
    // heuristic to credit — "Joined 15 March 2019" scored as quantified.
    //
    // The month alternation must be CLOSED (each name followed by \b), not a
    // "jan[a-z]*" prefix: "jun[a-z]*" happily ate the "4 junior" in "Trained 4
    // junior associates", turning a real headcount metric into a date.
    `\\b\\d{1,2}\\s+(?:${MONTH_WORDS})\\b\\.?`,
    `\\b(?:${MONTH_WORDS})\\b\\.?\\s+\\d{1,2}\\b`,
    "\\b\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}\\b",
  ].join("|"),
  "gi",
);

/** Spelled-out and abbreviated magnitudes, shared by the currency patterns. */
const MAGNITUDE = "(?:k|m|mn|bn|b|thousand|million|billion|lakh|crore)";
const CURRENCY_CODE =
  "(?:aed|usd|eur|gbp|sar|qar|omr|bhd|kwd|inr|pkr|dhs?|dirhams?|dollars?|riyals?|rupees?)";

/**
 * Unambiguous measurements. Run on the RAW text — a date or a version number
 * cannot imitate any of these, so they must not be exposed to the label strip.
 */
const STRONG_METRIC_PATTERNS: RegExp[] = [
  // Percentages.
  /\d+(?:\.\d+)?\s*%/,
  /\d+(?:\.\d+)?\s*per\s?cent/i,
  // Currency, symbol/code first — "AED 120M", "$1.2m", "₹40,000".
  new RegExp(`(?:${CURRENCY_CODE}|[$€£¥₹])\\s*\\d`, "i"),
  // Currency, code last — "5 million AED", "60m USD", "8 million dirhams".
  // This ordering is how a UAE candidate most often writes a contract value.
  new RegExp(`\\b\\d+(?:[.,]\\d+)?\\s*${MAGNITUDE}?\\s*${CURRENCY_CODE}\\b`, "i"),
  // A spelled-out magnitude is quantitative on its own: "grew to 5 million users".
  /\b\d+(?:[.,]\d+)?\s*(?:thousand|million|billion|lakh|crore)\b/i,
  // Multipliers: 3x, 2.5X, 5 times.
  /\b\d+(?:\.\d+)?\s*[xX]\b/,
  /\b\d+(?:\.\d+)?\s*times\b/i,
  // Counted things — the scale of the work.
  new RegExp(`\\b\\d+(?:[.,]\\d+)?\\s*\\+?\\s*(?:${COUNTED_UNITS})\\b`, "i"),
  // Physical quantities.
  /\b\d+(?:[.,]\d+)?\s*(?:kg|kgs|tons?|tonnes?|km|kms|m2|sqm|sqft|sq\s?ft|litres?|liters?|mw|kw|kwh)\b/i,
  // Headcount phrased the other way round: "a team of 5 engineers".
  /\bteams?\s+of\s+\d+/i,
  /\b\d+\s*(?:direct\s+reports?|fte|headcount)\b/i,
  // Direction of change.
  /\b\d+(?:\.\d+)?\s*\+?\s*(?:more|less|fewer|increase|decrease|reduction|growth|improvement|savings?)\b/i,
];

/**
 * Shapes a label can imitate. Run only on the label-STRIPPED text.
 */
const WEAK_METRIC_PATTERNS: RegExp[] = [
  // Generic count: a number followed by a plural noun, optionally with an
  // adjective or two in between — "4 junior associates", "3 legal entities".
  // This is what makes the explicit vocabulary above a shortcut rather than an
  // exhaustive list, and it is only safe here because the label contexts are
  // already gone: "Phase 2 deliverables" has no digit left by now.
  /\b\d+(?:\.\d+)?\s*\+?\s+(?:[a-z-]+\s+){0,2}[a-z-]{3,}s\b/i,
  // Anything left with two or more digits is a magnitude worth crediting.
  /\b\d{2,}\b/,
];

/**
 * True when the text states a measurable outcome, rather than merely
 * containing a digit. Exported so the check has exactly one definition and can
 * be tested directly.
 */
export function hasQuantifiedMetric(text: string): boolean {
  if (!text || !/\d/.test(text)) return false;
  if (STRONG_METRIC_PATTERNS.some((re) => re.test(text))) return true;
  const stripped = text.replace(NON_METRIC_CONTEXT_RE, " ");
  if (!/\d/.test(stripped)) return false;
  return WEAK_METRIC_PATTERNS.some((re) => re.test(stripped));
}

// --- Word / text helpers ---

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMOJI_REGEX =
  /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
const DATE_HINT_REGEX = /\d{4}|present|current/i;

const ACTION_VERBS = new Set([
  "led","managed","built","designed","developed","implemented","launched",
  "delivered","owned","drove","grew","increased","reduced","improved",
  "streamlined","optimised","optimized","automated","created","established",
  "founded","spearheaded","coordinated","orchestrated","executed","shipped",
  "architected","engineered","authored","negotiated","trained","mentored",
  "analysed","analyzed","researched","produced","rolled","scaled","migrated",
  "refactored","integrated","deployed","secured","audited","directed",
  "facilitated","generated","accelerated","introduced","resolved","eliminated",
  "supervised","oversaw","pioneered","transformed","supported","guided",
  "prepared","presented","conducted","evaluated","planned","reviewed",
]);

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * THE word count of a CV (checker 3A, 2026-12-18): the one figure every
 * screen states and the one the length checks (D1 to D3) score.
 *
 * It is the estimate those checks have always used: the words of the summary
 * and the bullets, plus 25 for each education entry and 2 for each skill. It
 * is exported so that no screen counts words its own way. Replacing it with
 * a true count of the page moves scores (two golden totals in
 * scoreEngine.test.ts), so that is a rubric change and was left out of 3A.
 * Say "about N words" wherever it is shown.
 */
export function cvWordCount(input: CvData): number {
  const cv = withScoringDefaults(input);
  const summaryWords = wordCount(cv.personal.summary);
  const bulletWords = cv.experience
    .flatMap((e) => e.bullets)
    .reduce((sum, b) => sum + wordCount(b), 0);
  const eduApprox =
    cv.education.filter((e) => e.school.trim() || e.degree.trim()).length * 25;
  const skillsApprox = cv.skills.length * 2;
  return summaryWords + bulletWords + eduApprox + skillsApprox;
}

export function startsWithActionVerb(bullet: string): boolean {
  const first = bullet.trim().replace(/^[-•*›\s]+/, "").split(/\s+/)[0];
  if (!first) return false;
  return ACTION_VERBS.has(first.toLowerCase().replace(/[^a-z]/g, ""));
}

// --- Sub-signal framework ---

type SubSignal = {
  id: string;
  category: ScoreCategoryId;
  points: number;
  /** Passes if the CV satisfies the sub-signal. */
  pass: boolean;
  /** True if this sub-signal depends on parseSignals. Excluded from both
   *  numerator and denominator when parseSignals is not supplied. */
  conditional: boolean;
  /** False when there is no input to judge (e.g. "summary ≤ 200 words"
   *  with no summary). Not-applicable signals are excluded from numerator
   *  AND denominator and emit no issue — a blank CV must not collect
   *  vacuous passes and green "what's working" rows (audit §4 symptom c). */
  applicable: boolean;
  /** Issue to attach to the output. When pass=true, severity='good'. */
  issue: ScoreIssue;
};

const CATEGORY_META: Record<
  ScoreCategoryId,
  { name: string; weight: number; faqs: ScoreFaq[] }
> = {
  content: {
    name: "Content",
    weight: 0.3,
    faqs: [
      {
        q: "Why does quantifying impact matter?",
        a: "Recruiters scan for measurable outcomes. 'Increased sales by 30%' beats 'improved sales' every time. UAE hiring managers in particular prioritise candidates who frame work as results.",
      },
      {
        q: "How many bullets per role?",
        a: "3–6 bullets per role. Focus on impact, not responsibilities. Your current role can run slightly longer; older roles should shrink.",
      },
      {
        q: "What's a strong action verb?",
        a: "Verbs that describe what you did: Led, Built, Delivered, Reduced, Negotiated. Avoid 'Responsible for' or 'Duties included' — they describe a job, not an achievement.",
      },
    ],
  },
  sections: {
    name: "Section Structure",
    weight: 0.25,
    faqs: [
      {
        q: "Which sections are actually required?",
        a: "Contact, Experience, Education, and Skills. Summary is strongly recommended. Certifications and Languages are optional but valued in the UAE market.",
      },
      {
        q: "Should I use creative section titles?",
        a: "No. 'Work Experience', 'Education', 'Skills' — plain labels are what ATS parsers look for. 'My Journey' or 'What I Bring' confuse the filter.",
      },
    ],
  },
  atsEssentials: {
    name: "ATS Essentials",
    weight: 0.25,
    faqs: [
      {
        q: "Why are tables flagged?",
        a: "Tables render fine in Word but most ATS engines read them column-by-column or skip them entirely. Key info ends up jumbled or missing from the parse.",
      },
      {
        q: "Should I include a photo?",
        a: "Some GCC employers still expect it. If you include one, keep it as a separate image in a header area — and make sure the text content reads fine without it.",
      },
      {
        q: "What date format should I use?",
        a: "'Jan 2023 – Present' or '2021 – 2024' both parse cleanly. Avoid date ranges written as sentences ('from spring of 2019 until late 2022').",
      },
    ],
  },
  design: {
    name: "Design & Formatting",
    weight: 0.2,
    faqs: [
      {
        q: "One page or two?",
        a: "Two pages is standard for 5+ years of experience in the UAE. One page works for early-career. Three pages is too long unless you're academic or executive.",
      },
      {
        q: "How many skills should I list?",
        a: "10–20 specific, relevant skills. More than 30 reads as keyword stuffing — ATS scoring models sometimes penalise it, and recruiters ignore it.",
      },
      {
        q: "Can I use colour?",
        a: "A single accent colour is fine. Avoid dense colour blocks or white text on dark — some ATS engines can't read white text and it'll be treated as blank.",
      },
    ],
  },
};

// Short helper to build a SubSignal in one line.
function sig(
  id: string,
  category: ScoreCategoryId,
  points: number,
  pass: boolean,
  severity: ScoreSeverity,
  issue: Omit<ScoreIssue, "id" | "severity" | "signal">,
  conditional = false,
  applicable = true,
): SubSignal {
  return {
    id,
    category,
    points,
    pass,
    conditional,
    applicable,
    issue: {
      id,
      severity,
      signal: id,
      title: issue.title,
      description: issue.description,
      actionable: issue.actionable,
    },
  };
}

// --- Sub-signal evaluation ---

function evaluateContent(
  cv: CvData,
  signals: ParseSignals | undefined,
  mode: ScoreMode,
): SubSignal[] {
  const p = cv.personal;
  const summary = p.summary.trim();
  const summaryWords = wordCount(summary);
  const allBullets = cv.experience.flatMap((e) =>
    e.bullets.map((b) => b.trim()).filter(Boolean),
  );
  const roleCount = cv.experience.filter(
    (e) => e.company.trim() || e.role.trim(),
  ).length;

  const out: SubSignal[] = [];

  // C1 Summary present (3) — the ONLY summary-presence signal. The former S6
  // in Sections ran the identical check and has been removed; its ATS-heading
  // rationale is folded into the copy here.
  {
    const pass = summary.length > 0;
    out.push(
      sig("C1", "content", 3, pass, pass ? "good" : "error", {
        title: pass
          ? "Summary present"
          : mode === "builder"
            ? "Add a professional summary"
            : "No summary section detected",
        description: pass
          ? "Your summary opens the CV with a positioning statement, not a job list."
          : "Recruiters read the summary first. Without one, the CV opens cold — and some ATS parsers rely on the 'Summary' heading to identify the professional profile at all.",
        actionable: pass
          ? ""
          : `Add a section titled 'Summary' or 'Professional Profile' above your experience, with ${SUMMARY_WORDS.min}–${SUMMARY_WORDS.max} words covering years of experience, industry, and one quantified result.`,
      }),
    );
  }

  // C2 Summary length ≥ 40 words (3)
  {
    const pass = summaryWords >= SUMMARY_WORDS.min;
    out.push(
      sig("C2", "content", 3, pass, pass ? "good" : summary ? "review" : "error", {
        title: pass
          ? "Summary is a healthy length"
          : summary
            ? `Summary is ${summaryWords} word${summaryWords === 1 ? "" : "s"} — expand to ${SUMMARY_WORDS.min}+`
            : "Summary too short to score",
        description: pass
          ? `${summaryWords} words — enough room for experience, specialism, and a proof point.`
          : `A short summary reads like a placeholder. ${SUMMARY_WORDS.min}–${SUMMARY_WORDS.max} words gives enough room for experience, specialism, and a proof point.`,
        actionable: pass
          ? ""
          : "Expand to include years of experience, industry focus, and one quantified outcome.",
      }),
    );
  }

  // C3 Summary contains number/metric (3)
  {
    const pass = summary.length > 0 && hasQuantifiedMetric(summary);
    out.push(
      sig("C3", "content", 3, pass, pass ? "good" : "review", {
        title: pass
          ? "Summary includes a concrete number"
          : "Summary has no measurable result",
        description: pass
          ? "Numbers signal outcomes. Recruiters read this first and it sets the tone."
          : "'Strong background in ops' is forgettable. 'Managed 25-person ops team, cut cost by 18%' is not.",
        actionable: pass
          ? ""
          : "Add one sentence with a specific metric (team size, revenue, project count, % improvement).",
      }),
    );
  }

  // C4 Summary ≤ 200 words (1) — N/A with no summary (an empty summary must
  // not earn a vacuous "concise" pass).
  {
    const pass = summaryWords <= SUMMARY_WORDS.hardMax;
    out.push(
      sig(
        "C4",
        "content",
        1,
        pass,
        pass ? "good" : "review",
        {
          title: pass ? "Summary is concise" : "Summary is too long",
          description: pass
            ? `Under ${SUMMARY_WORDS.hardMax} words keeps the summary scannable.`
            : `${summaryWords} words. Recruiters skim the first 10 seconds — long summaries get skipped.`,
          actionable: pass ? "" : `Trim to ${SUMMARY_WORDS.min}–${SUMMARY_WORDS.max} words. Keep the metric, drop the adjectives.`,
        },
        false,
        summary.length > 0,
      ),
    );
  }

  // C5 ≥ 50% bullets start with action verb (3)
  {
    const verbCount = allBullets.filter(startsWithActionVerb).length;
    const ratio = allBullets.length > 0 ? verbCount / allBullets.length : 0;
    const pass = allBullets.length > 0 && ratio >= 0.5;
    out.push(
      sig("C5", "content", 3, pass, pass ? "good" : "error", {
        title: pass
          ? "Bullets lead with action verbs"
          : allBullets.length === 0
            ? "No bullets to evaluate"
            : `${allBullets.length - verbCount} of ${allBullets.length} bullets don't start with action verbs`,
        description: pass
          ? `${verbCount} of ${allBullets.length} bullets start with a verb like 'Led', 'Built', 'Reduced'.`
          : "Bullets that start with 'Responsible for' or 'Duties included' read as job descriptions, not achievements.",
        actionable: pass
          ? ""
          : "Rewrite bullets to start with verbs like 'Led', 'Built', 'Delivered', 'Reduced'.",
      }),
    );
  }

  // C6 ≥ 70% bullets start with action verb (2) — stretch
  {
    const verbCount = allBullets.filter(startsWithActionVerb).length;
    const ratio = allBullets.length > 0 ? verbCount / allBullets.length : 0;
    const pass = allBullets.length > 0 && ratio >= 0.7;
    out.push(
      sig("C6", "content", 2, pass, pass ? "good" : "review", {
        title: pass
          ? "Nearly every bullet opens with action"
          : "Action-verb coverage could be higher",
        description: pass
          ? "70%+ of bullets lead with a strong verb. Recruiters can scan the first word and absorb the achievement."
          : "Some bullets still open passively. Tightening these lifts the whole CV.",
        actionable: pass ? "" : "Audit bullets that open with 'Was', 'Had', 'Responsible for' — rewrite each.",
      }),
    );
  }

  // C7 ≥ 25% bullets state a measurable outcome (3)
  {
    const numCount = allBullets.filter(hasQuantifiedMetric).length;
    const ratio = allBullets.length > 0 ? numCount / allBullets.length : 0;
    const pass = allBullets.length > 0 && ratio >= 0.25;
    out.push(
      sig("C7", "content", 3, pass, pass ? "good" : "error", {
        title: pass
          ? `${numCount} of ${allBullets.length} bullets quantify impact`
          : allBullets.length === 0
            ? "No bullets to evaluate"
            : `Only ${numCount} of ${allBullets.length} bullets quantify impact`,
        description: pass
          ? "Numbers, percentages, and currency anchor your bullets in outcomes."
          : "Recruiters scan for measurable outcomes. Bullets without metrics are easy to skip.",
        actionable: pass
          ? ""
          : "For each unquantified bullet, ask: how much? how many? by when? Add at least one number.",
      }),
    );
  }

  // C8 ≥ 50% bullets state a measurable outcome (2) — stretch
  {
    const numCount = allBullets.filter(hasQuantifiedMetric).length;
    const ratio = allBullets.length > 0 ? numCount / allBullets.length : 0;
    const pass = allBullets.length > 0 && ratio >= 0.5;
    out.push(
      sig("C8", "content", 2, pass, pass ? "good" : "review", {
        title: pass ? "Half your bullets have hard numbers" : "Metric coverage could be stronger",
        description: pass
          ? "50%+ of bullets land on a number. That's a strong signal of outcome-focus."
          : "Lifting past half gives the CV a consistent outcome tone.",
        actionable: pass ? "" : "Target half your bullets quantifying a result — revenue, team size, time saved.",
      }),
    );
  }

  // C9 All bullets ≤ 40 words (3)
  {
    const longBullets = allBullets.filter((b) => wordCount(b) > 40).length;
    const pass = allBullets.length > 0 && longBullets === 0;
    out.push(
      sig("C9", "content", 3, pass, pass ? "good" : "review", {
        title: pass
          ? "Bullets are scan-friendly"
          : `${longBullets} bullet${longBullets === 1 ? "" : "s"} read as paragraph${longBullets === 1 ? "" : "s"}`,
        description: pass
          ? "Every bullet is under 40 words — that's what makes bullet points work."
          : "Bullets over 40 words lose the scan-ability that makes bullet points work.",
        actionable: pass ? "" : "Split long bullets into two. Each bullet should be one sentence, under 25 words.",
      }),
    );
  }

  // C10 No bullet > 60 words (2) — N/A with zero bullets.
  {
    const hugeBullets = allBullets.filter((b) => wordCount(b) > 60).length;
    const pass = hugeBullets === 0;
    out.push(
      sig(
        "C10",
        "content",
        2,
        pass,
        pass ? "good" : "error",
        {
          title: pass
            ? "No paragraph-length bullets"
            : `${hugeBullets} bullet${hugeBullets === 1 ? " runs" : "s run"} past 60 words`,
          description: pass
            ? "Good — no bullets have drifted into paragraph territory."
            : "60+ words defeats the purpose of using bullets. Recruiters won't read them.",
          actionable: pass ? "" : "Rewrite each as a single crisp sentence. Two ideas = two bullets.",
        },
        false,
        allBullets.length > 0,
      ),
    );
  }

  // C11 ≥ 1 bullet per role (2)
  {
    const rolesWithBullets = cv.experience.filter(
      (e) => (e.company.trim() || e.role.trim()) && e.bullets.some((b) => b.trim()),
    ).length;
    const pass = roleCount > 0 && rolesWithBullets === roleCount;
    out.push(
      sig("C11", "content", 2, pass, pass ? "good" : roleCount === 0 ? "review" : "error", {
        title: pass
          ? "Every role has at least one bullet"
          : roleCount === 0
            ? "No experience entries to evaluate"
            : // "1 role has", "2 roles have": the verb follows the count.
              `${roleCount - rolesWithBullets} ${roleCount - rolesWithBullets === 1 ? "role has" : "roles have"} no bullets`,
        description: pass
          ? "Each role says what you did, not just that you were there."
          : "Roles without bullets read as a title-and-dates stub.",
        actionable: pass ? "" : "Add 3–6 bullets per role describing what you did and the result.",
      }),
    );
  }

  // C12 No spelling issues (2) — CONDITIONAL on parseSignals
  {
    const spellingIssues = signals?.spellingIssues ?? [];
    const pass = spellingIssues.length === 0;
    out.push(
      sig(
        "C12",
        "content",
        2,
        pass,
        pass ? "good" : "review",
        {
          title: pass ? "No spelling issues flagged" : `${spellingIssues.length} spelling issue${spellingIssues.length === 1 ? "" : "s"} flagged`,
          description: pass
            ? "The parser found no obvious typos."
            : spellingIssues
                .slice(0, 3)
                .map((s) => `"${s.word}" → ${s.suggestion}`)
                .join("; "),
          actionable: pass ? "" : "Review each flagged word. These are heuristic — confirm before changing.",
        },
        true,
      ),
    );
  }

  // C13 Fewer than 3 spelling issues (1) — CONDITIONAL
  {
    const count = signals?.spellingIssues.length ?? 0;
    const pass = count < 3;
    out.push(
      sig(
        "C13",
        "content",
        1,
        pass,
        pass ? "good" : "error",
        {
          title: pass ? "Spelling volume is manageable" : "Many possible spelling issues",
          description: pass
            ? ""
            : "Multiple flagged words. A CV with visible typos gets filtered out before a human sees it.",
          actionable: pass ? "" : "Run the CV through a spell checker. Pay attention to proper nouns and company names.",
        },
        true,
      ),
    );
  }

  // C14 No weak / generic filler phrases (2) — N/A when there is no text.
  // The universal cross-domain failure mode: "responsible for", "team player",
  // "proven track record" describe a job, not an achievement, and carry no ATS
  // signal (lib/data/genericPhrases.ts).
  {
    const weakText = [summary, ...allBullets].join(" ");
    const found = findWeakPhrases(weakText);
    const pass = found.length === 0;
    out.push(
      sig(
        "C14",
        "content",
        2,
        pass,
        pass ? "good" : "review",
        {
          title: pass
            ? "No generic filler phrases"
            : `${found.length} weak phrase${found.length === 1 ? "" : "s"} to rewrite`,
          description: pass
            ? "Your wording frames achievements, not job duties."
            : `Phrases like "${found.slice(0, 3).join('", "')}" describe a job, not an achievement, and carry no ATS signal.`,
          actionable: pass
            ? ""
            : "Swap each for a strong verb + result (e.g. 'Responsible for sales' → 'Grew sales 30% …').",
        },
        false,
        weakText.trim().length > 0,
      ),
    );
  }

  return out;
}

// No `mode` parameter: every signal in this category is now mode-neutral.
// S2/S3/S6 were the only ones that reworded for builder vs checker, and all
// three were duplicates that now live in A1/A2/C1 — which still carry the
// mode-specific copy.
function evaluateSections(cv: CvData): SubSignal[] {
  const p = cv.personal;
  const hasName = Boolean(p.firstName.trim() || p.lastName.trim());
  const expEntries = cv.experience.filter((e) => e.company.trim() || e.role.trim());
  const eduEntries = cv.education.filter((e) => e.school.trim() || e.degree.trim());

  const out: SubSignal[] = [];

  // S2 (Email present, 3) was REMOVED — the same duplicate-signal defect as S3
  // below, one step subtler. A1 in ATS Essentials tests presence AND format
  // (`Boolean(email) && EMAIL_REGEX.test(email)`), so it already fails on every
  // CV S2 failed: a missing email cost 6 points and printed two rows saying the
  // same thing ("Add your email address" / "No email address detected"). A1 is
  // strictly more informative — it also catches a present-but-garbled address —
  // so nothing is lost by folding S2 into it.
  //
  // This leaves both machine-readable contact fields, email and phone, scored
  // once each in ATS Essentials, which is where the rest of the parser-facing
  // contract already lives (dates, company names, headline).

  // S3 (Phone present, 3) was REMOVED — it was byte-identical to A2 in ATS
  // Essentials, so one empty phone field cost 6 points and produced two
  // near-identical issue rows on the report. A2 is the surviving home for the
  // signal and inherited S3's copy. IDs are deliberately NOT renumbered:
  // ScoreIssue.signal is documented as a stable key for weight tuning and
  // tests, so a gap is cheaper than a silent re-mapping.

  // S4 Location present (3)
  out.push(
    sig(
      "S4",
      "sections",
      3,
      Boolean(p.location.trim()),
      p.location.trim() ? "good" : "review",
      {
        title: p.location.trim() ? "Location present" : "No location detected",
        description: "Many UAE ATS systems filter by city or emirate. Missing location can deprioritise you in location-gated searches.",
        actionable: p.location.trim() ? "" : "Add your city or emirate (e.g. 'Dubai, UAE').",
      },
    ),
  );

  // S5 LinkedIn OR personal website (2)
  {
    const has = Boolean(p.linkedin.trim() || p.website.trim());
    out.push(
      sig("S5", "sections", 2, has, has ? "good" : "review", {
        title: has ? "Online presence linked" : "No LinkedIn or personal site",
        description: has
          ? "Your LinkedIn or website gives recruiters a second channel to vet your profile."
          : "Most UAE recruiters check LinkedIn before calling. Missing link = missing context.",
        actionable: has ? "" : "Add your LinkedIn URL (and a portfolio/website if relevant).",
      }),
    );
  }

  // S6 (Summary populated, 3) was REMOVED — same duplicate-signal problem as
  // S3: it tested `p.summary.trim()`, exactly what C1 already tests in
  // Content, so a missing summary was charged twice. C1 is the surviving home
  // and absorbed the ATS-heading rationale from this signal's copy.

  // S7 ≥ 1 experience entry (3)
  {
    const pass = expEntries.length >= 1;
    out.push(
      sig("S7", "sections", 3, pass, pass ? "good" : "error", {
        title: pass ? "Experience section populated" : "No work experience detected",
        description: pass
          ? `${expEntries.length} role${expEntries.length === 1 ? "" : "s"} listed.`
          : "Either experience is missing or the heading wasn't standard.",
        actionable: pass ? "" : "Use a clear 'Experience' or 'Work Experience' heading above your roles.",
      }),
    );
  }

  // S8 ≥ 2 experience entries (1)
  {
    const pass = expEntries.length >= 2;
    out.push(
      sig("S8", "sections", 1, pass, pass ? "good" : "review", {
        title: pass ? "Career progression visible" : "Only one experience entry",
        description: pass
          ? "Multiple roles show progression and specialism — recruiters like the pattern."
          : "One role reads as either early-career or thin. Either is fine if that's where you are; otherwise add the prior role.",
        actionable: pass ? "" : "Add the role before this one, even in brief, to show progression.",
      }),
    );
  }

  // S9 All experience entries complete (3)
  {
    if (expEntries.length === 0) {
      out.push(
        sig("S9", "sections", 3, false, "review", {
          title: "No experience to evaluate",
          description: "",
          actionable: "Add at least one experience entry with role, company, and start date.",
        }),
      );
    } else {
      const complete = expEntries.filter(
        (e) => e.role.trim() && e.company.trim() && e.startDate.trim(),
      ).length;
      const pass = complete === expEntries.length;
      out.push(
        sig("S9", "sections", 3, pass, pass ? "good" : "error", {
          title: pass
            ? "Every role has title, company, and dates"
            : `${expEntries.length - complete} of ${expEntries.length} roles are missing fields`,
          description: pass
            ? "Clean, complete entries — what the ATS expects."
            : "Each role needs a title, company, and start date. Missing any of those reads as a draft or parser miss.",
          actionable: pass ? "" : "Fill in the missing fields. If a date is unknown, use 'YYYY' — better than blank.",
        }),
      );
    }
  }

  // S10 ≥ 1 education entry (2)
  {
    const pass = eduEntries.length >= 1;
    out.push(
      sig("S10", "sections", 2, pass, pass ? "good" : "review", {
        title: pass ? "Education section present" : "No education entry",
        description: pass
          ? ""
          : "UAE employers typically expect an education block, even for senior roles.",
        actionable: pass ? "" : "Add an 'Education' section with your highest qualification first.",
      }),
    );
  }

  // S11 ≥ 1 skill (2)
  {
    const pass = cv.skills.length >= 1;
    out.push(
      sig("S11", "sections", 2, pass, pass ? "good" : "error", {
        title: pass ? "Skills section populated" : "No skills listed",
        description: pass
          ? ""
          : "Skills sections are where ATS keyword matches happen. Without one, you're likely filtered out.",
        actionable: pass ? "" : "Add a 'Skills' section with 8–15 specific, relevant skills.",
      }),
    );
  }

  // hasName is used only to shape messaging; no explicit sub-signal (dropped per approved weights).
  void hasName;

  return out;
}

function evaluateAts(
  cv: CvData,
  signals: ParseSignals | undefined,
  mode: ScoreMode,
): SubSignal[] {
  const p = cv.personal;
  const expEntries = cv.experience.filter((e) => e.company.trim() || e.role.trim());

  const out: SubSignal[] = [];

  // A1 Valid email format (3)
  {
    const email = p.email.trim();
    const pass = Boolean(email) && EMAIL_REGEX.test(email);
    out.push(
      sig("A1", "atsEssentials", 3, pass, pass ? "good" : "error", {
        title: pass
          ? "Email format is valid"
          : email
            ? "Email format looks invalid"
            : mode === "builder"
              ? "Add your email address"
              : "No email address detected",
        description: pass
          ? ""
          : email
            ? `"${email}" didn't match a standard email pattern — parser may have garbled it.`
            : "Every UAE ATS filters by email first. No email means no application.",
        actionable: pass
          ? ""
          : email
            ? "Confirm the email reads cleanly (e.g. name@domain.com)."
            : "Add a professional email in the contact section.",
      }),
    );
  }

  // A2 Phone present (3) — the ONLY phone signal. The former S3 in Sections
  // ran the identical check and has been removed; its copy lives here now.
  {
    const pass = Boolean(p.phone.trim());
    out.push(
      sig("A2", "atsEssentials", 3, pass, pass ? "good" : "error", {
        title: pass
          ? "Phone number present"
          : mode === "builder"
            ? "Add your phone number"
            : "No phone number detected",
        description: pass
          ? ""
          : "ATS systems treat phone as a required contact channel, and UAE recruiters call first — a missing number is a hard blocker.",
        actionable: pass ? "" : "Add a UAE-format phone number (+971 …) to the contact block.",
      }),
    );
  }

  // A3 No tables (3) — CONDITIONAL
  {
    const pass = !signals?.hasTables;
    out.push(
      sig(
        "A3",
        "atsEssentials",
        3,
        pass,
        pass ? "good" : "error",
        {
          title: pass ? "No tables detected" : "Tables detected",
          description: pass
            ? ""
            : "Tables look clean in Word but frequently get mangled by ATS parsers — columns get merged or skipped entirely.",
          actionable: pass ? "" : "Replace table layouts with a single-column format. Use bullets, not cells.",
        },
        true,
      ),
    );
  }

  // A4 No images (3) — CONDITIONAL
  {
    const pass = !signals?.hasImages;
    out.push(
      sig(
        "A4",
        "atsEssentials",
        3,
        pass,
        pass ? "good" : "error",
        {
          title: pass ? "No images detected" : "Images detected in CV",
          description: pass
            ? ""
            : "Most ATS engines skip images entirely. Information inside the image is invisible to the filter.",
          actionable: pass ? "" : "Remove decorative graphics. Keep a photo only if GCC employers require one.",
        },
        true,
      ),
    );
  }

  // A5 No unusual formatting (1) — CONDITIONAL
  {
    const pass = !signals?.hasUnusualFormatting;
    out.push(
      sig(
        "A5",
        "atsEssentials",
        1,
        pass,
        pass ? "good" : "review",
        {
          title: pass ? "Formatting looks standard" : "Unusual formatting detected",
          description: pass
            ? ""
            : "Multi-column layouts, decorative characters, or custom bullets may not parse cleanly.",
          actionable: pass ? "" : "Stick to a single column with standard bullets (•, -, *).",
        },
        true,
      ),
    );
  }

  // A6 No emojis (1) — N/A when there is no user text to scan.
  {
    const allUserText = [p.summary, ...cv.experience.flatMap((e) => e.bullets)].join(" ");
    const pass = !EMOJI_REGEX.test(allUserText);
    out.push(
      sig(
        "A6",
        "atsEssentials",
        1,
        pass,
        pass ? "good" : "error",
        {
          title: pass ? "No emojis in CV content" : "Emojis detected in CV content",
          description: pass
            ? ""
            : "ATS parsers treat emojis as junk characters — the surrounding text may get dropped.",
          actionable: pass ? "" : "Remove all emoji characters from bullets and summary.",
        },
        false,
        allUserText.trim().length > 0,
      ),
    );
  }

  // A7 ≥ 50% experience dates parseable (3)
  {
    if (expEntries.length === 0) {
      out.push(
        sig("A7", "atsEssentials", 3, false, "review", {
          title: "No experience dates to evaluate",
          description: "",
          actionable: "Add experience entries with start and end dates.",
        }),
      );
    } else {
      const parseable = expEntries.filter(
        (e) => DATE_HINT_REGEX.test(e.startDate) || DATE_HINT_REGEX.test(e.endDate),
      ).length;
      const ratio = parseable / expEntries.length;
      const pass = ratio >= 0.5;
      out.push(
        sig("A7", "atsEssentials", 3, pass, pass ? "good" : "error", {
          title: pass
            ? "Dates are recognisable"
            : `${expEntries.length - parseable} of ${expEntries.length} roles lack recognisable dates`,
          description: pass
            ? ""
            : "ATS systems sort by recency. Roles without dates fall out of the ranking.",
          actionable: pass ? "" : "Use 'MMM YYYY – MMM YYYY' or 'YYYY – Present'.",
        }),
      );
    }
  }

  // A8 100% dates parseable (1)
  {
    if (expEntries.length === 0) {
      out.push(
        sig("A8", "atsEssentials", 1, false, "review", {
          title: "No experience dates to evaluate",
          description: "",
          actionable: "Add dates to every experience entry.",
        }),
      );
    } else {
      const parseable = expEntries.filter(
        (e) => DATE_HINT_REGEX.test(e.startDate) || DATE_HINT_REGEX.test(e.endDate),
      ).length;
      const pass = parseable === expEntries.length;
      out.push(
        sig("A8", "atsEssentials", 1, pass, pass ? "good" : "review", {
          title: pass ? "Every role has parseable dates" : "Some roles still have unparseable dates",
          description: pass ? "" : "One missing date can push you down the ATS ranking.",
          actionable: pass ? "" : "Fill in dates on the remaining entries — 'YYYY' is fine if the month is unknown.",
        }),
      );
    }
  }

  // A9 Headline / job-title (2)
  {
    const pass = Boolean(p.headline.trim());
    out.push(
      sig("A9", "atsEssentials", 2, pass, pass ? "good" : "review", {
        title: pass ? "Headline populated" : mode === "builder" ? "Add a professional headline" : "No headline detected",
        description: pass
          ? ""
          : "A headline tells the ATS what job family you're targeting. Missing it weakens keyword matching.",
        actionable: pass ? "" : "Add a short headline under your name (e.g. 'Senior Operations Manager').",
      }),
    );
  }

  // A10 All experience entries have company (3)
  {
    if (expEntries.length === 0) {
      out.push(
        sig("A10", "atsEssentials", 3, false, "review", {
          title: "No experience to evaluate",
          description: "",
          actionable: "Add at least one experience entry with a company name.",
        }),
      );
    } else {
      const withCompany = expEntries.filter((e) => e.company.trim()).length;
      const pass = withCompany === expEntries.length;
      out.push(
        sig("A10", "atsEssentials", 3, pass, pass ? "good" : "error", {
          title: pass
            ? "Every role has a company name"
            : `${expEntries.length - withCompany} role${expEntries.length - withCompany === 1 ? "" : "s"} missing a company name`,
          description: pass
            ? ""
            : "ATS systems cross-reference employers. Missing company names trigger a parse warning.",
          actionable: pass ? "" : "Fill in the employer for every role.",
        }),
      );
    }
  }

  // A11 Current role populated (2) — flagged the real-world failure mode.
  // N/A on a CV with no experience content at all: a fully blank CV must
  // not earn a green "No current role marked — OK if you're between jobs".
  {
    const currentRoles = cv.experience.filter(
      (e) => e.isCurrent && (e.role.trim() || e.company.trim()),
    );
    const hasComplete = currentRoles.some(
      (e) => e.role.trim() && e.company.trim(),
    );
    const hasAny = cv.experience.some((e) => e.isCurrent);
    const hasExperienceContent = cv.experience.some(
      (e) => e.role.trim() || e.company.trim() || e.isCurrent,
    );
    // If any entry is marked current, it must have both role and company.
    const pass = hasAny ? hasComplete : currentRoles.length === 0;
    out.push(
      sig(
        "A11",
        "atsEssentials",
        2,
        pass,
        pass ? "good" : "error",
        {
          title: pass
            ? hasAny
              ? "Current role is complete"
              : "No current role marked — OK if you're between jobs"
            : "Current role is missing title or company",
          description: pass
            ? ""
            : "An ATS treats the current role as the signal of what you do today. Half-filled = ambiguous.",
          actionable: pass ? "" : "Fill in both role and company for the role marked 'Present'.",
        },
        false,
        hasExperienceContent,
      ),
    );
  }

  // --- UAE essentials (A12–A14, 4 pts) ---
  //
  // Visa status, notice period and UAE driving licence had ZERO score impact:
  // they fed computeDerivedStats and the builder's UAE step UI only, so the
  // engine rated a CV with all three filled identically to one with none. On a
  // UAE-focused builder that is the wrong answer — these are the first things
  // a Gulf recruiter looks for, and they are the cheapest points on the CV to
  // earn. Scored in ATS Essentials because that is where the recruiter-facing
  // contract fields already live (email, phone, dates, company names).
  //
  // Always applicable: a blank CV should be told these are missing, and the
  // builder targets the UAE market by definition. Severity is "review", not
  // "error" — an absent visa line doesn't break the parse, it costs ranking.

  // A12 Visa status (2)
  {
    const pass = Boolean(p.visaStatus?.trim());
    out.push(
      sig("A12", "atsEssentials", 2, pass, pass ? "good" : "review", {
        title: pass
          ? "Visa status stated"
          : mode === "builder"
            ? "Add your visa status"
            : "No visa status detected",
        description: pass
          ? ""
          : "UAE recruiters scan for visa status before reading your experience — an unstated status reads as an unknown sponsorship cost.",
        actionable: pass
          ? ""
          : "Add your visa status (e.g. 'Employment visa — transferable', 'Golden visa', 'Visit visa').",
      }),
    );
  }

  // A13 Availability / notice period (1)
  {
    const pass = Boolean(p.availability?.trim());
    out.push(
      sig("A13", "atsEssentials", 1, pass, pass ? "good" : "review", {
        title: pass
          ? "Availability stated"
          : mode === "builder"
            ? "Add your notice period"
            : "No availability or notice period detected",
        description: pass
          ? ""
          : "Gulf shortlists are built around start dates. Without a notice period the recruiter has to ask before they can rank you.",
        actionable: pass ? "" : "Add your availability (e.g. 'Immediate', '30 days notice').",
      }),
    );
  }

  // A14 UAE driving licence (1)
  //
  // "None" is an option in the builder's dropdown, and lib/utils/essentials.ts
  // deliberately drops the licence chip for that value — so a CV set to "None"
  // renders EXACTLY like one left blank. Scoring it as "stated" therefore
  // awarded a point for something that appears nowhere on the document. The
  // signal is "does the printed CV answer this", so it has to agree with what
  // getEssentialChips actually renders.
  //
  // Rubric 4 (2026-11, product audit A5, owner-approved): an explicit "None"
  // takes this signal OUT of the score instead of failing it. The point was
  // unearnable for anyone without a licence, so a complete CV from someone
  // who does not drive could never reach the total a driver's could — the
  // score was marking the person, not the document. "None" still earns
  // nothing: it is not counted as stated, it is not counted at all. A blank
  // field is unchanged (the CV has not answered the question).
  {
    const value = p.drivingLicense?.trim() ?? "";
    const saysNone = /^(?:none|n\/?a|no)$/i.test(value);
    const pass = Boolean(value) && !saysNone;
    out.push(
      sig(
        "A14",
        "atsEssentials",
        1,
        pass,
        pass ? "good" : "review",
        {
          title: pass
            ? "Driving licence stated"
            : "No UAE driving licence indicated",
          description: pass
            ? ""
            : "Sales, logistics and site roles in the UAE filter on this outright, so a licence shown on the CV is worth listing.",
          actionable: pass ? "" : "Add your licence if you hold one (e.g. 'UAE Light Vehicle').",
        },
        false,
        !saysNone,
      ),
    );
  }

  return out;
}

function evaluateDesign(cv: CvData): SubSignal[] {
  // One word count everywhere: the same function every screen states.
  const approxTotal = cvWordCount(cv);
  const skillsCount = cv.skills.length;

  const out: SubSignal[] = [];

  // D1 ≥ 150 words (2)
  {
    const pass = approxTotal >= 150;
    out.push(
      sig("D1", "design", 2, pass, pass ? "good" : "error", {
        title: pass ? "CV has enough content" : "CV content looks thin",
        description: pass
          ? `About ${approxTotal} words of content — comfortable minimum.`
          : `Only about ${approxTotal} words of content. Recruiters expect depth in experience and accomplishments.`,
        actionable: pass ? "" : "Expand bullets with context and results. Target 1 full page at minimum.",
      }),
    );
  }

  // D2 ≥ 300 words (2)
  {
    const pass = approxTotal >= 300;
    out.push(
      sig("D2", "design", 2, pass, pass ? "good" : "review", {
        title: pass ? "CV is substantive" : "CV could be more substantive",
        description: pass ? "" : `~${approxTotal} words. 300+ is a healthier baseline for mid-career CVs.`,
        actionable: pass ? "" : "Expand your strongest role with more context on scope and outcomes.",
      }),
    );
  }

  // D3 ≤ 1200 words (2) — N/A with no content (a blank CV is not "not
  // overstuffed", it's empty).
  {
    const pass = approxTotal <= 1200;
    out.push(
      sig(
        "D3",
        "design",
        2,
        pass,
        pass ? "good" : "review",
        {
          title: pass ? "CV isn't overstuffed" : "CV may spill to a 3rd page",
          description: pass ? "" : `~${approxTotal} words — risks bleeding onto a third page.`,
          actionable: pass ? "" : "Trim older roles to 2–3 bullets each. Keep the latest 2 roles detailed.",
        },
        false,
        approxTotal > 0,
      ),
    );
  }

  // D4 Skills ≥ 5 (2)
  {
    const pass = skillsCount >= 5;
    out.push(
      sig("D4", "design", 2, pass, pass ? "good" : "error", {
        title: pass ? "Minimum skill coverage met" : "Fewer than 5 skills listed",
        description: pass ? "" : `${skillsCount} skill${skillsCount === 1 ? "" : "s"} listed. Too few for ATS keyword matching.`,
        actionable: pass ? "" : "Add relevant tools, technologies, and methodologies — aim for 8–15.",
      }),
    );
  }

  // D5 Skills ≥ 10 (2)
  {
    const pass = skillsCount >= 10;
    out.push(
      sig("D5", "design", 2, pass, pass ? "good" : "review", {
        title: pass ? "Strong skill coverage" : "Skill list could be stronger",
        description: pass ? "" : `${skillsCount} skill${skillsCount === 1 ? "" : "s"}. 10+ improves keyword match density.`,
        actionable: pass ? "" : "Round out with adjacent tools and soft skills relevant to the role.",
      }),
    );
  }

  // D6 Skills < 30 (2) — N/A with zero skills.
  {
    const pass = skillsCount < 30;
    out.push(
      sig(
        "D6",
        "design",
        2,
        pass,
        pass ? "good" : "review",
        {
          title: pass ? "Skills aren't keyword-stuffed" : `${skillsCount} skills listed — likely too many`,
          description: pass
            ? ""
            : "30+ skills signals keyword stuffing. Recruiters (and ATS scoring models) penalise it.",
          actionable: pass ? "" : "Keep 10–20 highly relevant skills. Drop generic ones like 'Microsoft Office'.",
        },
        false,
        skillsCount > 0,
      ),
    );
  }

  // D7 Each skill ≤ 40 chars (2) — N/A with zero skills.
  {
    const longSkills = cv.skills.filter((s) => s.name.length > 40).length;
    const pass = longSkills === 0;
    out.push(
      sig(
        "D7",
        "design",
        2,
        pass,
        pass ? "good" : "review",
        {
          title: pass ? "Skills are short phrases" : `${longSkills} skill${longSkills === 1 ? " item looks" : " items look"} like sentences`,
          description: pass
            ? ""
            : "When skills are written as sentences instead of keywords, ATS keyword matching gets noisy.",
          actionable: pass ? "" : "Each skill should be a single term or short phrase (2–4 words), not a sentence.",
        },
        false,
        skillsCount > 0,
      ),
    );
  }

  // D8 Education entries have school AND degree (3)
  {
    const eduWithBoth = cv.education.filter(
      (e) => e.school.trim() && e.degree.trim(),
    ).length;
    const eduWithAny = cv.education.filter(
      (e) => e.school.trim() || e.degree.trim(),
    ).length;
    if (eduWithAny === 0) {
      out.push(
        sig("D8", "design", 3, false, "review", {
          title: "Education is missing or unformatted",
          description: "Education should appear with institution, degree, and dates in a consistent layout.",
          actionable: "Add at least one education entry with school and degree filled in.",
        }),
      );
    } else {
      const pass = eduWithBoth === eduWithAny;
      out.push(
        sig("D8", "design", 3, pass, pass ? "good" : "review", {
          title: pass
            ? "Every education entry is complete"
            : `${eduWithAny - eduWithBoth} education entr${eduWithAny - eduWithBoth === 1 ? "y is" : "ies are"} missing fields`,
          description: pass
            ? ""
            : "Partial education entries look like parser errors to a recruiter.",
          actionable: pass ? "" : "Fill in both school and degree for every entry.",
        }),
      );
    }
  }

  // D9 ≥ 3 bullets per role on average (3)
  {
    const expEntries = cv.experience.filter(
      (e) => e.company.trim() || e.role.trim(),
    );
    const totalBullets = expEntries.reduce(
      (sum, e) => sum + e.bullets.filter((b) => b.trim()).length,
      0,
    );
    const avg = expEntries.length > 0 ? totalBullets / expEntries.length : 0;
    const pass = expEntries.length > 0 && avg >= 3;
    out.push(
      sig("D9", "design", 3, pass, pass ? "good" : "review", {
        title: pass
          ? "Healthy bullet density per role"
          : expEntries.length === 0
            ? "No experience entries to evaluate"
            : `Average ${avg.toFixed(1)} bullets per role — aim for 3+`,
        description: pass
          ? `${totalBullets} bullets across ${expEntries.length} role${expEntries.length === 1 ? "" : "s"}.`
          : "Thin bullet density reads as a stub CV. 3–6 bullets per role is the sweet spot.",
        actionable: pass ? "" : "Add 1–2 more bullets to the thinnest roles. Focus on impact, not duties.",
      }),
    );
  }

  return out;
}

// --- Aggregation + public API ---

function gradeFromTotal(total: number): ScoreGrade {
  if (total >= 85) return "excellent";
  if (total >= 65) return "good";
  if (total >= 40) return "needs-work";
  return "poor";
}

function statusFromScore(score: number): ScoreSeverity {
  if (score >= 85) return "good";
  if (score >= 60) return "review";
  return "error";
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** One scored rule as the engine judged it: what lib/resumeChecker/checks.ts
 *  groups into the checks a person reads. */
export type EvaluatedSignal = {
  id: string;
  category: ScoreCategoryId;
  points: number;
  pass: boolean;
  /** False when the rule is left out of the score for this CV (nothing to
   *  judge, or it needs the file's layout signals and there are none). */
  counted: boolean;
};

/** Every rule of the rubric for this CV, in engine order. computeScore()'s
 *  total is exactly the counted rules' earned points over their points. */
export function evaluateSignals(
  input: CvData,
  options: ScoreOptions = {},
): EvaluatedSignal[] {
  const cv = withScoringDefaults(input);
  const mode = options.mode ?? "builder";
  const signals = options.parseSignals;
  return [
    ...evaluateContent(cv, signals, mode),
    ...evaluateSections(cv),
    ...evaluateAts(cv, signals, mode),
    ...evaluateDesign(cv),
  ].map((s) => ({
    id: s.id,
    category: s.category,
    points: s.points,
    pass: s.pass,
    counted: (!s.conditional || Boolean(signals)) && s.applicable,
  }));
}

/** 0 to 100 from earned and possible points: the one rounding rule. */
export function totalFromPoints(earned: number, max: number): number {
  return max > 0 ? clamp((earned / max) * 100) : 0;
}

export { gradeFromTotal };

/**
 * Primary scoring entry point.
 *
 * - `mode: 'builder'` (default) — imperative copy; parseSignals usually absent.
 * - `mode: 'checker'` — diagnostic copy; parseSignals expected.
 *
 * Sub-signals that depend on parseSignals (C12, C13, A3, A4, A5 — worth 10 pts
 * total) are excluded from both numerator and denominator when no parseSignals
 * are provided, keeping the 0–100 total comparable across modes.
 */
export function computeScore(
  input: CvData,
  options: ScoreOptions = {},
): ScoreReport {
  const cv = withScoringDefaults(input);
  const mode = options.mode ?? "builder";
  const signals = options.parseSignals;

  const allSignals: SubSignal[] = [
    ...evaluateContent(cv, signals, mode),
    ...evaluateSections(cv),
    ...evaluateAts(cv, signals, mode),
    ...evaluateDesign(cv),
  ];

  const applicable = allSignals.filter(
    (s) => (!s.conditional || signals) && s.applicable,
  );

  const totalEarned = applicable.reduce(
    (sum, s) => sum + (s.pass ? s.points : 0),
    0,
  );
  const totalMax = applicable.reduce((sum, s) => sum + s.points, 0);
  const total = totalFromPoints(totalEarned, totalMax);

  const categoryIds: ScoreCategoryId[] = [
    "content",
    "sections",
    "atsEssentials",
    "design",
  ];

  const categories: ScoreCategory[] = categoryIds.map((id) => {
    const catSignals = applicable.filter((s) => s.category === id);
    const earned = catSignals.reduce(
      (sum, s) => sum + (s.pass ? s.points : 0),
      0,
    );
    const maxPts = catSignals.reduce((sum, s) => sum + s.points, 0);
    const catScore = maxPts > 0 ? clamp((earned / maxPts) * 100) : 100;
    const meta = CATEGORY_META[id];

    // Issue ordering: errors first, then review, then a trimmed set of goods
    // (up to 2) so the card shows "what's working" without drowning the fixes.
    const issues: ScoreIssue[] = [];
    const bySeverity = (sev: ScoreSeverity) =>
      catSignals
        .filter((s) => s.issue.severity === sev)
        .map((s) => s.issue);
    issues.push(...bySeverity("error"));
    issues.push(...bySeverity("review"));
    issues.push(...bySeverity("good").slice(0, 2));

    return {
      id,
      name: meta.name,
      score: catScore,
      weight: meta.weight,
      status: statusFromScore(catScore),
      issues,
      faqs: meta.faqs,
    };
  });

  // issueCounts tallies ALL applicable issues (across all categories, including
  // goods we trimmed from the card display — the counter should reflect reality).
  const allIssues = applicable.map((s) => s.issue);
  const issueCounts = {
    error: allIssues.filter((i) => i.severity === "error").length,
    review: allIssues.filter((i) => i.severity === "review").length,
    good: allIssues.filter((i) => i.severity === "good").length,
  };

  return {
    total,
    grade: gradeFromTotal(total),
    issueCounts,
    categories,
  };
}

// Deprecated shims (calculateScore, computeCheckerScore) and their legacy
// types were deleted in the 2026-06 scoring consolidation — repo-wide grep
// confirmed zero production imports.

export type {
  ScoreCategory,
  ScoreCategoryId,
  ScoreFaq,
  ScoreGrade,
  ScoreIssue,
  ScoreReport,
  ScoreSeverity,
  ParseSignals,
};
