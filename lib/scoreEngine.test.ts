/**
 * Characterization tests for the unified scoring engine (lib/scoreEngine.ts).
 *
 * There is no test framework in package.json — these use only the Node 18+
 * built-in `node:test` + `node:assert`, mirroring lib/jdMatch/match.test.ts.
 *
 * Run via the npm script (compiles to CommonJS, then runs node --test):
 *
 *   npm run test:score
 *
 * DUMP=1 npm run test:score   prints every fixture's report summary.
 *
 * These are CHARACTERIZATION tests: the golden totals/grades below were
 * OBSERVED from the engine as of 2026-07 and then locked in. They are not
 * claims that these numbers are "right" — they pin today's behavior so any
 * future change to weights, thresholds, or sub-signals fails loudly and has
 * to update the goldens consciously. Three layers:
 *
 *  1. Golden scores/grades for 7 representative CvData fixtures.
 *  2. Monotonicity invariants — adding a strong quantified bullet never
 *     lowers the total; clearing visa status never raises uaeFilledCount;
 *     dirty parseSignals never beat clean ones.
 *  3. Grade-threshold consistency with the tier table ScoreChip renders
 *     (components/builder/ScoreChip.tsx derives its tier from report.grade).
 */

import { test, describe } from "node:test";
import * as fs from "node:fs";
import * as path from "node:path";
import { strict as assert } from "node:assert";

import {
  computeDerivedStats,
  computeScore,
  hasQuantifiedMetric,
  GRADE_CHIP_LABELS,
  GRADE_LABELS,
  SCORING_RUBRIC_VERSION,
} from "./scoreEngine";
import type { ParseSignals, ScoreGrade } from "./resumeChecker/types";
import type { CvData, CvExperience } from "./types/cv";

// --- Fixture helpers -------------------------------------------------------

function blankCv(): CvData {
  return {
    personal: {
      firstName: "",
      lastName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      linkedin: "",
      summary: "",
    },
    experience: [],
    education: [],
    skills: [],
    languages: [],
    certifications: [],
    projects: [],
    settings: { templateId: "classic" },
  };
}

function exp(
  id: string,
  company: string,
  role: string,
  startDate: string,
  endDate: string,
  isCurrent: boolean,
  bullets: string[],
): CvExperience {
  return { id, company, role, location: "Dubai", startDate, endDate, isCurrent, bullets };
}

function skills(names: string[]): CvData["skills"] {
  return names.map((name, i) => ({ id: `sk-${i}`, name }));
}

const clone = (cv: CvData): CvData => structuredClone(cv);

// --- Fixtures ---------------------------------------------------------------

/** 1. Completely empty CV — the floor. */
const EMPTY: CvData = blankCv();

/** 2. Personal/contact details only — no experience, education, or skills. */
const MINIMAL: CvData = (() => {
  const cv = blankCv();
  cv.personal = {
    ...cv.personal,
    firstName: "Ayesha",
    lastName: "Khan",
    headline: "Sales Executive",
    email: "ayesha.khan@example.com",
    phone: "+971 50 123 4567",
    location: "Dubai, UAE",
    linkedin: "linkedin.com/in/ayeshakhan",
  };
  return cv;
})();

/** 3. Mid-quality CV — real content, but weak phrases and almost no metrics. */
const MID_WEAK: CvData = (() => {
  const cv = blankCv();
  cv.personal = {
    ...cv.personal,
    firstName: "Ayesha",
    lastName: "Khan",
    headline: "Sales Executive",
    email: "ayesha.khan@example.com",
    phone: "+971 50 123 4567",
    location: "Dubai, UAE",
    linkedin: "linkedin.com/in/ayeshakhan",
    summary:
      "Sales professional responsible for business development in the UAE market. " +
      "Hardworking team player with experience across retail and distribution channels.",
  };
  cv.experience = [
    exp("e1", "Gulf Retail LLC", "Sales Executive", "2021", "", true, [
      "Responsible for managing key accounts and daily sales operations",
      "Handled customer complaints and processed product returns",
      "Increased monthly sales by 15% through consistent upselling",
      "Prepared weekly sales reports for the regional office",
      "Trained new joiners on point of sale systems",
    ]),
    exp("e2", "Desert Mart", "Sales Assistant", "2019", "2021", false, [
      "Duties included stocking shelves and assisting walk-in customers",
      "Supported the store manager with weekly inventory counts",
    ]),
  ];
  cv.education = [
    {
      id: "edu1",
      school: "University of Karachi",
      degree: "BBA",
      field: "Marketing",
      startDate: "2015",
      endDate: "2019",
    },
  ];
  cv.skills = skills([
    "Sales",
    "Negotiation",
    "CRM",
    "Customer Service",
    "Merchandising",
    "Excel",
  ]);
  return cv;
})();

/** 4. Strong finance CV — quantified verb-led bullets, complete sections,
 *  UAE-essentials all filled. Characterizes the builder-mode ceiling. */
const STRONG_FINANCE: CvData = (() => {
  const cv = blankCv();
  cv.personal = {
    ...cv.personal,
    firstName: "Imran",
    lastName: "Sheikh",
    headline: "Senior Financial Analyst",
    email: "imran.sheikh@example.com",
    phone: "+971 55 987 6543",
    location: "Dubai, UAE",
    linkedin: "linkedin.com/in/imransheikh",
    summary:
      "Senior financial analyst with 9 years of experience across banking and FMCG in the GCC. " +
      "Led budgeting and forecasting for a AED 120M portfolio, cut reporting cycle time by 30%, " +
      "and partnered with leadership on IFRS-compliant statements. Skilled in SAP FICO, Power BI, " +
      "and advanced financial modelling. Known for turning messy ledgers into decision-ready " +
      "insight for regional leadership teams.",
    nationality: "Pakistani",
    visaStatus: "Employment visa",
    availability: "Immediate",
    drivingLicense: "Light Vehicle",
  };
  cv.experience = [
    exp("e1", "Emirates NBD", "Senior Financial Analyst", "2021-03", "", true, [
      "Led annual budgeting and quarterly forecasting for a AED 120M retail banking portfolio across 4 business lines",
      "Reduced month-end close from 8 days to 5 by automating reconciliations and journal validation in SAP FICO",
      "Built Power BI dashboards adopted by 40+ stakeholders across finance, operations, and the executive committee",
      "Delivered IFRS 9 impairment models that cut provisioning variance by 12% year over year",
      "Presented monthly performance packs to the CFO, translating variance drivers into 3 clear action items",
      "Streamlined intercompany reconciliation workflows, eliminating 30+ manual journal entries each quarter",
    ]),
    exp("e2", "Unilever Gulf", "Financial Analyst", "2017-01", "2021-02", false, [
      "Managed rolling forecasts covering AED 60M in annual trade spend across 5 FMCG categories",
      "Improved forecast accuracy by 18% by introducing driver-based planning models in Anaplan",
      "Automated weekly sales flash reporting in Power Query, saving 12 analyst hours every month",
      "Coordinated the annual external audit with PwC across 3 legal entities with zero overdue deliverables",
      "Negotiated a revised credit policy with sales leadership, reducing overdue receivables by 22%",
    ]),
    exp("e3", "KPMG Lower Gulf", "Audit Associate", "2015-09", "2016-12", false, [
      "Executed statutory audits for 15 clients across banking, insurance, and real estate",
      "Reviewed IFRS financial statements and flagged 20+ control gaps adopted into management letters",
      "Prepared audit working papers to firm methodology standards with zero review reopens",
      "Trained 4 junior associates on sampling methodology and audit documentation tools",
    ]),
  ];
  cv.education = [
    {
      id: "edu1",
      school: "University of Sharjah",
      degree: "BSc Accounting and Finance",
      field: "Accounting",
      startDate: "2011",
      endDate: "2015",
    },
  ];
  cv.skills = skills([
    "Financial Modelling",
    "Budgeting & Forecasting",
    "SAP FICO",
    "Power BI",
    "IFRS Reporting",
    "Variance Analysis",
    "Cash Flow Management",
    "Advanced Excel",
    "VAT Compliance",
    "Stakeholder Reporting",
    "Data Visualisation",
    "Cost Control",
  ]);
  cv.languages = [
    { id: "l1", name: "English", level: "professional" },
    { id: "l2", name: "Urdu", level: "native" },
  ];
  cv.certifications = [{ id: "c1", name: "CMA", issuer: "IMA", date: "2019" }];
  return cv;
})();

/** 5. Overlong CV — paragraph bullets, 200+ word summary, 30+ skills.
 *  Exercises every "too much" ceiling (C4, C9, C10, D3, D6, D7). */
const OVERLONG: CvData = (() => {
  const cv = blankCv();
  const filler = (n: number, seed: string) =>
    Array.from({ length: n }, () => seed).join(" ");
  cv.personal = {
    ...cv.personal,
    firstName: "Rashid",
    lastName: "Al Marri",
    headline: "Operations Director",
    email: "rashid.almarri@example.com",
    phone: "+971 52 111 2233",
    location: "Abu Dhabi, UAE",
    linkedin: "linkedin.com/in/rashidalmarri",
    // 8 + 7×43 = 309 words — over the 200-word C4 ceiling, digits present.
    summary:
      "Operations director with 18 years of regional experience. " +
      filler(301, "delivering") + " outcomes.",
  };
  // Each role: one quantified 45-word bullet + three unquantified 45-word
  // bullets; role 1 also carries a 65-word paragraph bullet (C10).
  const longQuantified =
    "Managed 12 concurrent regional initiatives " + filler(41, "spanning");
  const longPlain = "Coordinated cross functional programmes " + filler(41, "spanning");
  const hugeBullet = "Directed enterprise wide transformation " + filler(61, "covering");
  cv.experience = [
    exp("e1", "Etihad Logistics", "Operations Director", "2019", "", true, [
      longQuantified,
      longPlain,
      longPlain,
      hugeBullet,
    ]),
    exp("e2", "Gulf Freight Co", "Head of Operations", "2014", "2019", false, [
      longQuantified,
      longPlain,
      longPlain,
      longPlain,
    ]),
    exp("e3", "Emirates Cargo", "Operations Manager", "2009", "2014", false, [
      longQuantified,
      longPlain,
      longPlain,
      longPlain,
    ]),
    exp("e4", "Dubai Ports", "Shift Supervisor", "2005", "2009", false, [
      longQuantified,
      longPlain,
      longPlain,
      longPlain,
    ]),
  ];
  cv.education = [
    {
      id: "edu1",
      school: "UAE University",
      degree: "BSc Industrial Engineering",
      field: "Engineering",
      startDate: "2001",
      endDate: "2005",
    },
  ];
  cv.skills = skills([
    ...Array.from({ length: 32 }, (_, i) => `Operations skill ${i + 1}`),
    "End-to-end supply chain transformation programme leadership",
    "Large-scale multi-site logistics network optimisation initiatives",
  ]);
  return cv;
})();

/** 6 & 7. UAE-essentials pair — identical strong CV with and without the
 *  visa/availability/licence trio. */
const UAE_COMPLETE: CvData = clone(STRONG_FINANCE);
const UAE_MISSING: CvData = (() => {
  const cv = clone(STRONG_FINANCE);
  delete cv.personal.visaStatus;
  delete cv.personal.availability;
  delete cv.personal.drivingLicense;
  return cv;
})();

const FIXTURES: Record<string, CvData> = {
  EMPTY,
  MINIMAL,
  MID_WEAK,
  STRONG_FINANCE,
  OVERLONG,
  UAE_COMPLETE,
  UAE_MISSING,
};

// --- Optional dump (DUMP=1 npm run test:score) ------------------------------

if (process.env.DUMP === "1") {
  for (const [name, cv] of Object.entries(FIXTURES)) {
    const r = computeScore(cv);
    const cats = r.categories.map((c) => `${c.id}=${c.score}`).join(" ");
    console.log(
      `${name}: total=${r.total} grade=${r.grade} ` +
        `issues(e/r/g)=${r.issueCounts.error}/${r.issueCounts.review}/${r.issueCounts.good} ${cats}`,
    );
  }
  const clean: ParseSignals = {
    hasTables: false,
    hasImages: false,
    hasUnusualFormatting: false,
    spellingIssues: [],
    extractionConfidence: "high",
  };
  const dirty: ParseSignals = {
    hasTables: true,
    hasImages: true,
    hasUnusualFormatting: true,
    spellingIssues: [
      { word: "recieve", context: "", suggestion: "receive" },
      { word: "seperate", context: "", suggestion: "separate" },
      { word: "occured", context: "", suggestion: "occurred" },
    ],
    extractionConfidence: "medium",
  };
  for (const [label, signals] of [["clean", clean], ["dirty", dirty]] as const) {
    const r = computeScore(STRONG_FINANCE, { mode: "checker", parseSignals: signals });
    console.log(`STRONG_FINANCE checker/${label}: total=${r.total} grade=${r.grade}`);
  }
}

// --- 1. Golden scores (observed 2026-07, then locked) -----------------------

// grade thresholds the engine used when these were captured: >=85 excellent,
// >=65 good, >=40 needs-work, else poor (gradeFromTotal).
// Re-captured twice, both consciously:
//   * S3/A2 (phone) + S6/C1 (summary) duplicate-signal removal: -6 raw pts;
//   * A12–A14 UAE essentials (visa 2, availability 1, licence 1): +4 raw pts.
//   * S2/A1 (email) duplicate-signal removal: -3 raw pts.
// Builder-mode denominator: 92 -> 86 -> 90 -> 87. Checker: 102 -> 96 -> 100 -> 97.
const GOLDEN: Record<string, { total: number; grade: ScoreGrade }> = {
  EMPTY: { total: 0, grade: "poor" },
  MINIMAL: { total: 18, grade: "poor" },
  MID_WEAK: { total: 71, grade: "good" },
  STRONG_FINANCE: { total: 100, grade: "excellent" },
  // 82/"good" now, down from 87/"excellent". Two independent reasons: the
  // engine still only docks C4/C9/C10/D3/D6/D7 for verbosity (13 pts of 87),
  // but OVERLONG also carries none of the UAE essentials, so it now forfeits
  // all 4 of those points and falls under the 85 "excellent" line. Locked in
  // on purpose — if verbosity weighting is ever tightened, this golden should
  // fail and be updated consciously.
  OVERLONG: { total: 82, grade: "good" },
  UAE_COMPLETE: { total: 100, grade: "excellent" },
  // 96, not 100 — the whole point of A12–A14. 4 raw points of 90.
  UAE_MISSING: { total: 95, grade: "excellent" },
};

describe("golden scores (characterization)", () => {
  for (const [name, cv] of Object.entries(FIXTURES)) {
    test(`${name} total + grade are stable`, () => {
      const r = computeScore(cv);
      assert.equal(r.total, GOLDEN[name].total, `${name} total drifted`);
      assert.equal(r.grade, GOLDEN[name].grade, `${name} grade drifted`);
    });
  }

  test("MID_WEAK category subscores + issue counts are stable", () => {
    const r = computeScore(MID_WEAK);
    const byId = Object.fromEntries(r.categories.map((c) => [c.id, c.score]));
    assert.deepEqual(byId, {
      content: 48, // weak phrases, no metrics in summary, thin quantification
      sections: 100,
      atsEssentials: 82, // no visa / notice period / licence (A12–A14)
      design: 70, // < 10 skills, < 300 words
    });
    // good 27, not 30: MID_WEAK passed all three removed duplicate signals
    // (S2 email, S3 phone, S6 summary), so it loses three "good" rows and no
    // fixes. review 10, not 7: the three unfilled UAE essentials are new rows.
    assert.deepEqual(r.issueCounts, { error: 2, review: 10, good: 27 });
  });

  test("report shape: 4 categories in canonical order, weights sum to 1", () => {
    const r = computeScore(MID_WEAK);
    assert.deepEqual(
      r.categories.map((c) => c.id),
      ["content", "sections", "atsEssentials", "design"],
    );
    const weightSum = r.categories.reduce((s, c) => s + c.weight, 0);
    assert.ok(Math.abs(weightSum - 1) < 1e-9);
  });

  test("derived stats characterize the strong fixture", () => {
    const s = computeDerivedStats(STRONG_FINANCE);
    assert.equal(s.totalBullets, 15);
    assert.equal(s.measurableBullets, 14); // one KPMG bullet has no digits
    assert.equal(s.uaeFilledCount, 3);
    assert.equal(s.expectedPages, 2); // 3 roles > 2-role single-page heuristic
    assert.equal(computeDerivedStats(MINIMAL).expectedPages, 1);
  });
});

// --- 1z. Rubric version tripwire --------------------------------------------
//
// SCORING_RUBRIC_VERSION stamps every stored baseline so a stale one can be
// discarded instead of producing a fabricated delta (lib/store/cvStore.ts).
// That only works if the constant is actually bumped when the rubric moves, so
// this pins the signal set. The golden totals above cover re-pointing; this
// covers adding or removing a signal.

describe("scoring rubric version", () => {
  // Every non-conditional signal is applicable on a blank CV and none are
  // trimmed (a blank CV has no "good" rows), so EMPTY surfaces the full set.
  // Rubric 4 (2026-11) kept the set and re-pointed A14 ("None" → not
  // applicable), which is why the version moved while this list did not.
  const RUBRIC_4_SIGNALS = [
    "A1", "A10", "A12", "A13", "A14", "A2", "A7", "A8", "A9",
    "C1", "C11", "C2", "C3", "C5", "C6", "C7", "C8", "C9",
    "D1", "D2", "D4", "D5", "D8", "D9",
    // No S2/S3/S6 — email, phone and summary presence are each scored once,
    // in A1, A2 and C1 respectively.
    "S10", "S11", "S4", "S5", "S7", "S8", "S9",
  ];

  test("the builder-mode signal set matches the declared rubric version", () => {
    const ids = computeScore(EMPTY)
      .categories.flatMap((c) => c.issues)
      .map((i) => i.signal)
      .sort();
    assert.deepEqual(
      ids,
      RUBRIC_4_SIGNALS,
      "The sub-signal set changed. That makes every stored ScoreBaseline " +
        "incomparable to a live score, so bump SCORING_RUBRIC_VERSION in " +
        "lib/scoreEngine.ts (and update this list) — otherwise returning " +
        "users see a delta pill for a CV they never touched.",
    );
    assert.equal(SCORING_RUBRIC_VERSION, 4, "bump me with the list above");
  });
});

// --- 1a. Quantification means a metric, not merely a digit ------------------
//
// C3, C7, C8 and measurableBullets used to test `/\d/` — "is there a digit
// anywhere" — which credited dates, version numbers, standards and phase
// labels as quantified impact.

describe("hasQuantifiedMetric", () => {
  const yes = [
    "Reduced procurement lead time by 40%",
    "Managed a team of 25 engineers",
    "Led a team of 5 engineers",
    "Negotiated AED 12M in annual supplier contracts",
    "Cut spend by $1.2M across the portfolio",
    "Grew digital revenue 3x in two years",
    "Coordinated 200+ monthly shipments across the GCC",
    "Trained 4 junior associates on sampling methodology",
    "Coordinated the annual external audit across 3 legal entities",
    "Improved forecast accuracy by 18 percent",
    "Lifted CSAT to 94% over two years",
    "Handled 15 clients across banking and insurance",
  ];

  const no = [
    "Responsible for the Phase 2 rollout",
    "Joined in 2019",
    "Migrated the estate to Windows 10",
    "Audited the plant to ISO 9001",
    "Prepared statements under IFRS 9",
    "Delivered 2nd line support for the regional desk",
    "Owned the Q3 planning cycle",
    "Administered Odoo 17 across sales and purchase",
    "Deployed version 2.1 of the internal portal",
    "Worked from Office 5, Tier 1 building",
    "Prepared audit working papers with zero review reopens",
    "Responsible for managing key accounts and daily sales operations",
  ];

  for (const text of yes) {
    test(`quantified: ${text}`, () => {
      assert.equal(hasQuantifiedMetric(text), true);
    });
  }
  for (const text of no) {
    test(`NOT quantified: ${text}`, () => {
      assert.equal(hasQuantifiedMetric(text), false);
    });
  }

  // Regressions found by the adversarial pass over this fix and reproduced
  // against the shipped build. All of these counted under the old /\d/ test,
  // so rejecting them was a straight loss, not a tightening.
  test("the label strip never destroys an unambiguous metric", () => {
    const cases = [
      // Year-shaped magnitudes — the round figures a UAE candidate writes.
      "Saved AED 2000 per month on courier costs",
      "Processed 2000 invoices per month for the Dubai branch",
      "Trained 2000 employees on the new ERP",
      "Handled 2000+ calls per month for the service desk",
      "Cut waste by 1975 kg per shift",
      "Managed a portfolio of 1980 active clients",
      // "level" / "line" labels sitting right before the percentage.
      "Achieved service level 98% on supplier deliveries",
      "Reduced stock level 30% below target",
      "Grew top line 12% while holding headcount flat",
    ];
    for (const text of cases) {
      assert.equal(hasQuantifiedMetric(text), true, text);
    }
  });

  test("currency written code-last is a metric", () => {
    for (const text of [
      "Managed a budget of 5 million AED",
      "Saved 3 million AED annually through renegotiation",
      "Negotiated 2 million SAR of supplier contracts",
      "Negotiated contracts worth 8 million dirhams",
      "Delivered a 5 million AED fit-out project",
    ]) {
      assert.equal(hasQuantifiedMetric(text), true, text);
    }
  });

  test("a calendar date is still not a metric, day included", () => {
    for (const text of [
      "Joined 15 March 2019 as a graduate trainee",
      "Joined on March 15 2019 as a graduate trainee",
      "Started the role on 15/03/2019",
    ]) {
      assert.equal(hasQuantifiedMetric(text), false, text);
    }
  });

  test("empty and digit-free text are not quantified", () => {
    assert.equal(hasQuantifiedMetric(""), false);
    assert.equal(hasQuantifiedMetric("Led the regional operations team"), false);
  });

  test("a label and a real metric in one bullet still counts", () => {
    assert.equal(
      hasQuantifiedMetric("Delivered IFRS 9 impairment models that cut variance by 12%"),
      true,
    );
    assert.equal(
      hasQuantifiedMetric("Owned the Phase 2 rollout, cutting lead time 40%"),
      true,
    );
  });
});

// --- 1b. No signal is charged twice -----------------------------------------
//
// Phone was checked identically by S3 (Sections) and A2 (ATS), and summary
// presence by S6 (Sections) and C1 (Content). One empty field cost 6 points
// and produced two near-identical rows on the report. S3 and S6 were removed;
// these tests pin the single-charge behaviour so a duplicate can't creep back.

describe("duplicate signals are charged once", () => {
  const RAW_MAX_BUILDER = 87; // sum of applicable sub-signal points, builder mode

  const expectedAfterLosing = (points: number) =>
    Math.round(((RAW_MAX_BUILDER - points) / RAW_MAX_BUILDER) * 100);

  test("clearing ONLY the phone costs one 3-point signal, not two", () => {
    const noPhone = clone(STRONG_FINANCE);
    noPhone.personal.phone = "";
    // 3 points of 87 => 97. Before the dedupe this was 6 of 92 => 93.
    assert.equal(computeScore(noPhone).total, expectedAfterLosing(3));
    assert.equal(computeScore(noPhone).total, 97);
  });

  test("clearing ONLY the summary costs one 3-point presence signal", () => {
    const noSummary = clone(STRONG_FINANCE);
    noSummary.personal.summary = "";
    // C1 (presence, 3) is the only presence charge now. C2/C3 also fail, and
    // C4 goes not-applicable — so this asserts the phone-style single charge
    // via the issue list rather than the total.
    const r = computeScore(noSummary);
    const summaryPresenceIssues = r.categories
      .flatMap((c) => c.issues)
      .filter((i) => /no summary section|add a professional summary/i.test(i.title));
    assert.equal(
      summaryPresenceIssues.length,
      1,
      `a missing summary should raise exactly one presence issue, got ${summaryPresenceIssues
        .map((i) => `${i.signal}:${i.title}`)
        .join(" | ")}`,
    );
  });

  test("clearing ONLY the email costs one 3-point signal, not two", () => {
    const noEmail = clone(STRONG_FINANCE);
    noEmail.personal.email = "";
    // Before the dedupe this was 6 of 92 => 93.
    assert.equal(computeScore(noEmail).total, expectedAfterLosing(3));
    assert.equal(computeScore(noEmail).total, 97);
  });

  test("a missing email raises exactly one issue row", () => {
    const noEmail = clone(STRONG_FINANCE);
    noEmail.personal.email = "";
    const emailIssues = computeScore(noEmail)
      .categories.flatMap((c) => c.issues)
      .filter((i) => /email/i.test(i.title));
    assert.equal(emailIssues.length, 1, "one empty field, one row");
    assert.equal(emailIssues[0].signal, "A1", "ATS is the surviving home");
  });

  test("a malformed email is still caught, and still costs 3", () => {
    // A1 is strictly more informative than the S2 it replaced: it also fails
    // on a present-but-garbled address, which S2 passed.
    const bad = clone(STRONG_FINANCE);
    bad.personal.email = "imran.sheikh(at)example.com";
    const r = computeScore(bad);
    assert.equal(r.total, expectedAfterLosing(3));
    const emailIssues = r.categories
      .flatMap((c) => c.issues)
      .filter((i) => /email/i.test(i.title));
    assert.equal(emailIssues.length, 1);
    assert.match(emailIssues[0].title, /looks invalid/);
  });

  test("a missing phone raises exactly one issue row", () => {
    const noPhone = clone(STRONG_FINANCE);
    noPhone.personal.phone = "";
    const phoneIssues = computeScore(noPhone)
      .categories.flatMap((c) => c.issues)
      .filter((i) => /phone/i.test(i.title));
    assert.equal(phoneIssues.length, 1, "one empty field, one row");
    assert.equal(phoneIssues[0].signal, "A2", "ATS is the surviving home");
  });
});

// --- 2. Monotonicity invariants ---------------------------------------------

/** A bullet that satisfies every per-bullet signal: action verb first,
 *  quantified, < 40 words, no weak phrase, no emoji. */
const GOOD_BULLET =
  "Reduced procurement costs by 14% across 6 supplier categories";

function withExtraBullet(cv: CvData): CvData {
  const next = clone(cv);
  next.experience[0].bullets.push(GOOD_BULLET);
  return next;
}

describe("monotonicity invariants", () => {
  for (const name of ["MID_WEAK", "STRONG_FINANCE", "OVERLONG"] as const) {
    test(`adding a quantified action-verb bullet never lowers ${name}`, () => {
      const before = computeScore(FIXTURES[name]).total;
      const after = computeScore(withExtraBullet(FIXTURES[name])).total;
      assert.ok(
        after >= before,
        `${name}: total dropped ${before} -> ${after} after adding a strong bullet`,
      );
    });
  }

  test("clearing visa status lowers the UAE-completeness count, never raises it", () => {
    const complete = computeDerivedStats(UAE_COMPLETE);
    assert.equal(complete.uaeFilledCount, 3);

    const noVisa = clone(UAE_COMPLETE);
    delete noVisa.personal.visaStatus;
    const after = computeDerivedStats(noVisa);
    assert.ok(after.uaeFilledCount <= complete.uaeFilledCount);
    assert.equal(after.uaeFilledCount, 2);

    assert.equal(computeDerivedStats(UAE_MISSING).uaeFilledCount, 0);
    // Clearing a field that is already absent keeps the count unchanged.
    const stillMissing = clone(UAE_MISSING);
    delete stillMissing.personal.visaStatus;
    assert.equal(computeDerivedStats(stillMissing).uaeFilledCount, 0);
  });

  test("UAE-essentials fields DO move the 0-100 total (A12–A14)", () => {
    // Was the inverse assertion until A12–A14 were added: visa/availability/
    // licence used to feed computeDerivedStats and the builder's UAE step UI
    // only, so the engine scored a fully-filled UAE CV identically to one with
    // none. On a UAE-focused builder that was simply wrong.
    const complete = computeScore(UAE_COMPLETE).total;
    const missing = computeScore(UAE_MISSING).total;
    assert.ok(complete > missing, `${complete} should beat ${missing}`);
    assert.equal(complete, 100);
    assert.equal(missing, 95); // 4 raw points of the 87-point builder max
  });

  test("each UAE essential is worth its stated points, independently", () => {
    const total = (mutate: (cv: CvData) => void) => {
      const cv = clone(UAE_COMPLETE);
      mutate(cv);
      return computeScore(cv).total;
    };
    const full = computeScore(UAE_COMPLETE).total;
    const RAW_MAX = 87;
    const drop = (points: number) =>
      full - Math.round(((RAW_MAX - points) / RAW_MAX) * 100);

    // visa 2, availability 1, licence 1.
    assert.equal(full - total((cv) => delete cv.personal.visaStatus), drop(2));
    assert.equal(full - total((cv) => delete cv.personal.availability), drop(1));
    assert.equal(full - total((cv) => delete cv.personal.drivingLicense), drop(1));
  });

  test("a driving licence of 'None' is left out of the score, not marked down", () => {
    // Rubric 4 (2026-11). Until then "None" scored exactly like a blank field:
    // one point lost that a person without a licence could never earn back.
    // It is now not applicable — out of the numerator AND the denominator.
    const none = clone(UAE_COMPLETE);
    none.personal.drivingLicense = "None";
    const blank = clone(UAE_COMPLETE);
    delete blank.personal.drivingLicense;

    const noneReport = computeScore(none);
    assert.equal(noneReport.total, 100, "a complete CV from a non-driver can reach the top");
    assert.ok(
      noneReport.total > computeScore(blank).total,
      "saying 'None' must not cost what leaving the field blank costs",
    );
    // It is not counted as stated either: no A14 row, good or bad.
    const rows = noneReport.categories.flatMap((c) => c.issues).map((i) => i.signal);
    assert.equal(rows.includes("A14"), false, "'None' must not appear as a scored licence row");
  });

  test("'None' is worth nothing by itself: it cannot lift an incomplete CV past a licence", () => {
    const held = clone(UAE_MISSING);
    held.personal.drivingLicense = "Light Vehicle";
    const none = clone(UAE_MISSING);
    none.personal.drivingLicense = "None";
    assert.ok(
      computeScore(none).total <= computeScore(held).total,
      "an actual licence never scores below 'None'",
    );
  });

  test("filling a UAE essential never lowers the total", () => {
    const base = computeScore(UAE_MISSING).total;
    for (const field of ["visaStatus", "availability", "drivingLicense"] as const) {
      const cv = clone(UAE_MISSING);
      cv.personal[field] = "Yes";
      assert.ok(
        computeScore(cv).total >= base,
        `filling ${field} lowered the total ${base} -> ${computeScore(cv).total}`,
      );
    }
  });

  test("dirty parseSignals never beat clean ones (checker mode)", () => {
    const clean = computeScore(STRONG_FINANCE, {
      mode: "checker",
      parseSignals: {
        hasTables: false,
        hasImages: false,
        hasUnusualFormatting: false,
        spellingIssues: [],
        extractionConfidence: "high",
      },
    });
    const dirty = computeScore(STRONG_FINANCE, {
      mode: "checker",
      parseSignals: {
        hasTables: true,
        hasImages: true,
        hasUnusualFormatting: true,
        spellingIssues: [
          { word: "recieve", context: "", suggestion: "receive" },
          { word: "seperate", context: "", suggestion: "separate" },
          { word: "occured", context: "", suggestion: "occurred" },
        ],
        extractionConfidence: "medium",
      },
    });
    assert.ok(dirty.total < clean.total);
    // Golden checker-mode totals (observed, then locked). The 10 conditional
    // points (C12 C13 A3 A4 A5) all pass on clean signals and all fail on
    // dirty ones: 97/97 -> 100 vs 87/97 -> 90. (The checker max moved
    // 102 -> 96 -> 100 -> 97 across the three dedupes and the UAE essentials;
    // the two totals happen to land on the same numbers they had before.)
    assert.equal(clean.total, 100);
    assert.equal(dirty.total, 90);
  });
});

// --- 3. Grade thresholds ↔ ScoreChip tiers ----------------------------------

// Mirror of gradeFromTotal (lib/scoreEngine.ts) at capture time.
function expectedGrade(total: number): ScoreGrade {
  if (total >= 85) return "excellent";
  if (total >= 65) return "good";
  if (total >= 40) return "needs-work";
  return "poor";
}

// Mirror of TIER_BY_GRADE in components/builder/ScoreChip.tsx — the chip
// derives its color tier from report.grade, so the engine's grade set and
// thresholds ARE the chip contract.
const TIER_BY_GRADE: Record<ScoreGrade, "danger" | "warn" | "ok" | "great"> = {
  poor: "danger",
  "needs-work": "warn",
  good: "ok",
  excellent: "great",
};

describe("grade thresholds map to the ScoreChip tiers", () => {
  test("every fixture's grade matches the 85/65/40 threshold table", () => {
    for (const [name, cv] of Object.entries(FIXTURES)) {
      const r = computeScore(cv);
      assert.equal(
        r.grade,
        expectedGrade(r.total),
        `${name}: grade ${r.grade} disagrees with total ${r.total}`,
      );
    }
  });

  test("chip tier derived from grade equals tier derived from total", () => {
    for (const [name, cv] of Object.entries(FIXTURES)) {
      const r = computeScore(cv);
      assert.equal(
        TIER_BY_GRADE[r.grade],
        TIER_BY_GRADE[expectedGrade(r.total)],
        `${name}: ScoreChip would color-code a different tier than the total implies`,
      );
    }
  });

  test("label tables cover exactly the four grades the chip knows", () => {
    const grades = Object.keys(TIER_BY_GRADE).sort();
    assert.deepEqual(Object.keys(GRADE_LABELS).sort(), grades);
    assert.deepEqual(Object.keys(GRADE_CHIP_LABELS).sort(), grades);
    for (const g of grades as ScoreGrade[]) {
      assert.ok(GRADE_LABELS[g].length > 0);
      assert.ok(GRADE_CHIP_LABELS[g].length > 0);
      // One score, one word: the card's label starts with the chip's.
      assert.ok(
        GRADE_LABELS[g].startsWith(GRADE_CHIP_LABELS[g]),
        `${g}: "${GRADE_LABELS[g]}" does not start with "${GRADE_CHIP_LABELS[g]}"`,
      );
    }
  });
});

// --- Missing fields (Sentry MAKEMYCV-APP-J/K, 2026-10) -----------------------
// A CV restored from an older backup or import can lack fields the rules call
// .trim() on. The engine must score it as blank, not throw: a throw here takes
// the whole builder to its error screen.

describe("missing fields never throw", () => {
  const holey = {
    ...blankCv(),
    personal: { email: "a@b.co" },
    experience: [{ id: "e1", company: "DIFC Bank" }, { id: "e2", bullets: [undefined, "Did a thing"] }],
    education: [{ id: "d1" }],
  } as unknown as CvData;

  test("computeScore scores a CV with missing personal, experience and education fields", () => {
    const r = computeScore(holey);
    assert.equal(typeof r.total, "number");
    assert.ok(Number.isFinite(r.total));
  });

  test("checker mode and derived stats survive the same CV", () => {
    assert.doesNotThrow(() => computeScore(holey, { mode: "checker" }));
    assert.doesNotThrow(() => computeDerivedStats(holey));
  });

  test("filling the gaps does not change the score of a complete CV", () => {
    for (const [name, cv] of Object.entries(FIXTURES)) {
      assert.equal(computeScore(clone(cv)).total, GOLDEN[name].total, name);
    }
  });

  test("the caller's CV is not modified", () => {
    const before = JSON.stringify(holey);
    computeScore(holey);
    assert.equal(JSON.stringify(holey), before);
  });
});

// --- One score, one number on screen (2026-12-13) ---------------------------
//
// The chip and the Review step each drew the score through a count-up, while
// the label read out, the ring and the sentence beside it used the real
// total: two numbers for one score, for as long as the count-up ran (and for
// good where the browser held back animation frames). Every place a score is
// drawn now reads the report's total directly. These read the sources, like
// capabilities.test.ts: there is no browser in this suite.
describe("every drawn score is the report's total", () => {
  const src = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
  const chip = src("components", "builder", "ScoreChip.tsx");
  const review = src("components", "builder", "steps", "ReviewStep.tsx");

  test("no score component counts up to its number", () => {
    for (const [name, text] of [["ScoreChip", chip], ["ReviewStep", review]] as const) {
      assert.doesNotMatch(text, /useAnimatedNumber|requestAnimationFrame/, name);
      assert.doesNotMatch(text, /animated(Score)?\b/, name);
    }
    assert.equal(fs.existsSync(path.join(process.cwd(), "hooks", "useAnimatedNumber.ts")), false);
  });

  test("the chip's number, its label read out and its popover use report.total", () => {
    // Since the guided start the number is drawn only once the basics are
    // in (lib/scoreReadiness.ts); when it is drawn it is report.total.
    assert.match(chip, /\{ready \? report\.total : formatBasicsShort\(readiness\)\}/);
    assert.match(chip, /CV Score: \$\{report\.total\} out of 100/);
    assert.match(chip, /CV SCORE · \{report\.total\}\/100/);
  });

  test("the Review step's live-score line and its sentence use score.total", () => {
    assert.match(review, /Live score · \{score\.total\}\/100/);
    assert.match(review, /Your CV scores \{score\.total\}\/100/);
    assert.match(review, /<ScoreDonut total=\{score\.total\} \/>/);
  });
});
