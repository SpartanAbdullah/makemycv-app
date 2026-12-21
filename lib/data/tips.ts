/**
 * UAE-specific tips surfaced on the builder via the Today's Tip card.
 *
 * Tips rotate daily by default (day-of-year mod tips.length) and can be cycled
 * manually with the chevrons in the card. Step-scoped tips ("stepId" set) are
 * preferred when the user is on that step; the rest are universal.
 *
 * What a tip may say (2026-12-21, owner + Muse):
 *
 *  - A tip is ADVICE in our own voice. It does not state what recruiters or
 *    software do as a measured fact ("scan in three seconds", "more
 *    callbacks", "penalise") unless a source a reader can open says so.
 *  - A citation is a LINK or nothing. `citation` holds the name of the page
 *    and its address; a source with no page to open ("a recruiter panel",
 *    "our review of listings") is not printed. Government guidance (TDRA,
 *    MOFA, DHA, DOH) is named and linked where the page exists.
 *  - Nothing is attributed to MakeMyCV's own observation. The one piece of
 *    research we have published is the job-ad study on www; a tip that rests
 *    on it would link to that page, and none does today.
 *  - Figures inside a tip are examples of how to write a bullet, never a
 *    statistic. `tips.test.ts` holds all of this.
 */
import type { RoleFamily } from "./roleFamily";

export type TipCitation = {
  /** Who published it and what it is, as the link's text. */
  label: string;
  /** The page itself: https, opened in a new tab. */
  url: string;
};

export type UaeTip = {
  id: string;
  quote: string;
  /** A source the reader can open, or nothing. */
  citation?: TipCitation;
  stepId?:
    | "personal"
    | "summary"
    | "experience"
    | "education"
    | "skills"
    | "languages"
    | "certifications"
    | "projects"
    | "review";
  /** Domain-scoped tip (Phase 3): shown when the user's confirmed
   *  settings.domain matches. Domain tips are field-general (no stepId) so they
   *  rotate alongside step tips on every step. */
  domain?: RoleFamily;
};

/** The pages tips link to. One place, so the test can check every address. */
export const TIP_SOURCES = {
  tdraPrefixes: {
    label: "TDRA, Porting Numbers (names the UAE mobile prefixes)",
    url: "https://tdra.gov.ae/en/consumer-tool-hub/topics/porting-numbers",
  },
  laddersEyeTracking: {
    label: "Ladders, eye-tracking study press release, 2018",
    url: "https://www.prnewswire.com/news-releases/ladders-updates-popular-recruiter-eye-tracking-study-with-new-key-insights-on-how-job-seekers-can-improve-their-resumes-300744217.html",
  },
  harvardResumes: {
    label: "Harvard FAS Mignone Center, Create Impactful Resumes and Cover Letters",
    url: "https://careerservices.fas.harvard.edu/resources/hes-create-impactful-resumes-and-cover-letters/",
  },
  uaePreparingToWork: {
    label: "UAE Government portal (u.ae), Preparing to work",
    url: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/preparing-to-work",
  },
  dhaSheryan: {
    label: "Dubai Health Authority, Sheryan licensing portal",
    url: "https://services.dha.gov.ae/sheryan/",
  },
} as const satisfies Record<string, TipCitation>;

export const tips: UaeTip[] = [
  {
    id: "visa-status-first",
    quote:
      "Put your visa status near the top of your CV, not at the bottom. It tells a UAE employer what has to be arranged before you can start.",
    stepId: "personal",
  },
  {
    id: "uae-mobile-format",
    quote:
      "UAE mobile numbers start 050, 052, 054, 055, 056 or 058. Write yours in international format: +971, then the number without its first 0.",
    citation: TIP_SOURCES.tdraPrefixes,
    stepId: "personal",
  },
  {
    id: "english-arabic-bilingual",
    quote:
      "If you work in both Arabic and English, list both with a level for each. Where an ad asks for Arabic, use the ad's own wording.",
    stepId: "languages",
  },
  {
    id: "summary-six-seconds",
    quote:
      "In an eye-tracking study by the job site Ladders, a recruiter's first look at a CV averaged 7.4 seconds. Open your summary with a fact about your work, not an adjective.",
    citation: TIP_SOURCES.laddersEyeTracking,
    stepId: "summary",
  },
  {
    id: "experience-quantify",
    quote:
      "‘Led a team’ says little. ‘Led 14 people across 3 sites’ shows what you did. Use figures from your own work that you can explain.",
    stepId: "experience",
  },
  {
    id: "experience-action-verbs",
    quote:
      "Start each bullet with an action verb, not passive wording. ‘Responsible for…’ describes a job posting, not a person.",
    citation: TIP_SOURCES.harvardResumes,
    stepId: "experience",
  },
  {
    id: "education-attestation",
    quote:
      "If your degree is from outside the UAE, say whether it is attested. Some jobs need attested certificates to complete residency and employment procedures.",
    citation: TIP_SOURCES.uaePreparingToWork,
    stepId: "education",
  },
  {
    id: "skills-ten-twenty",
    quote:
      "Ten to twenty focused skills is plenty. A very long list hides the ones the job asks for.",
    stepId: "skills",
  },
  {
    id: "skills-mirror-jd",
    quote:
      "For skills you really have, use the job description's own wording. Software that matches keywords may not treat ‘stakeholder management’ and ‘client liaison’ as the same skill.",
    stepId: "skills",
  },
  {
    id: "certs-recency",
    quote:
      "Put recent, relevant certifications first. For regulated work, name the licence and the authority that issued it, for example DHA or DOH in healthcare.",
    stepId: "certifications",
  },
  {
    id: "projects-tools",
    quote:
      "On project bullets, name the tools. ‘Built a dashboard in Power BI’ tells a reader, and a keyword search, more than ‘Built a dashboard’.",
    stepId: "projects",
  },
  {
    id: "review-length",
    quote:
      "One page is usually enough with under five years of experience, two pages with more. Keep a third page for academic and executive CVs.",
    stepId: "review",
  },
  {
    id: "review-pdf-first",
    quote:
      "Send a text-based PDF unless the employer asks for Word. Keep a Word copy for a recruiter who wants to edit or forward it.",
    stepId: "review",
  },
  {
    id: "photo-toggle",
    quote:
      "A photo is common on UAE CVs but not required. Switch it off where an employer asks for CVs without one.",
    // Scoped to the step that owns the photo control — as a universal tip it
    // was mathematically unreachable (personal has scoped tips that always
    // win the rotation; audit UX-10).
    stepId: "personal",
  },
  {
    id: "headline-mirror-role",
    quote:
      "Let your headline name the role you want next, in the words job ads use for it, not only the title you held last.",
    stepId: "personal",
  },
  {
    id: "summary-length",
    quote:
      "Aim for 40 to 80 words in the summary: long enough to say something, short enough to be read in full.",
    stepId: "summary",
  },
  {
    id: "experience-three-five",
    quote:
      "Three to five bullets per role is a good guide. Give your most recent role the most room and shrink older roles to one or two.",
    stepId: "experience",
  },
  {
    id: "skills-uae-favourites",
    quote:
      "Three things worth listing if you have them and the ad asks: Arabic, a UAE driving licence, and the ERP system you use (Oracle, SAP or Tally, for example).",
    stepId: "skills",
  },
  {
    id: "languages-cefr",
    quote:
      "Use words such as ‘Native’, ‘Fluent’, ‘Professional’ or ‘Conversational’ rather than a number scale. Words need no key to read.",
    stepId: "languages",
  },
  {
    id: "availability-immediate",
    quote:
      "If you can start within 30 days, say so: ‘Immediate’ or ‘30 days notice’. ‘Negotiable’ tells the employer nothing.",
    stepId: "personal",
  },

  // ── Domain-scoped tips (Phase 3) ──────────────────────────────────────────
  // Field-general advice tagged by domain; surfaces when settings.domain matches.
  {
    id: "domain-sales",
    quote:
      "In a sales CV, put the numbers first: revenue in AED and the share of target you reached, taken from your own records.",
    domain: "sales",
  },
  {
    id: "domain-marketing",
    quote:
      "Name the platforms you ran (GA4, Meta, Google Ads) and give reach and return figures you can explain line by line.",
    domain: "marketing",
  },
  {
    id: "domain-finance",
    quote:
      "If you have worked under IFRS or with UAE VAT, say so in those words where the ad asks for them.",
    domain: "finance",
  },
  {
    id: "domain-accounting",
    quote:
      "Show how many days your month-end close took and how many VAT returns you filed. Both speak to accuracy and compliance.",
    domain: "accounting",
  },
  {
    id: "domain-operations",
    quote:
      "Put team size, the budget you owned and one efficiency result on page one. They show the scale you worked at.",
    domain: "operations",
  },
  {
    id: "domain-logistics",
    quote:
      "If you have worked with Jebel Ali or JAFZA, customs clearance or a warehouse management system, name them.",
    domain: "logistics",
  },
  {
    id: "domain-hr",
    quote:
      "If you have handled MOHRE processes or WPS payroll, name them, and add a time-to-hire figure if you have one.",
    domain: "hr",
  },
  {
    id: "domain-admin",
    quote:
      "Name the government services you have used (Tasheel, Amer, GDRFA), your office software, and how many people you supported.",
    domain: "admin",
  },
  {
    id: "domain-engineering",
    quote:
      "For construction roles, put your safety certificates (NEBOSH, IOSH), project value in AED and the authority approvals you handled on page one.",
    domain: "engineering",
  },
  {
    id: "domain-it",
    quote:
      "List the exact stack (Python, AWS, Docker), not ‘software development’. A keyword search matches tool names.",
    domain: "it",
  },
  {
    id: "domain-hospitality",
    quote:
      "Name your property system (Opera, Micros) and a guest-satisfaction score if your hotel shared one with you.",
    domain: "hospitality",
  },
  {
    id: "domain-retail",
    quote:
      "Show sales against target, basket size and shrinkage: the store's numbers, not a list of duties.",
    domain: "retail",
  },
  {
    id: "domain-realestate",
    quote:
      "If you hold a RERA broker card, put it first, followed by the value of the deals you closed.",
    domain: "realestate",
  },
  {
    id: "domain-healthcare",
    quote:
      "Put your licence and the authority that issued it (DHA, DOH or MOHAP), or the stage you have reached, near the top. In Dubai, for example, healthcare professionals are registered and licensed through DHA.",
    citation: TIP_SOURCES.dhaSheryan,
    domain: "healthcare",
  },
  {
    id: "domain-education",
    quote:
      "Name the curriculum you teach (British, IB, American) and, where it applies, the regulator: KHDA in Dubai, ADEK in Abu Dhabi.",
    domain: "education",
  },
  {
    id: "domain-customerservice",
    quote:
      "Give your satisfaction score, your handling time and the languages you serve customers in.",
    domain: "customerservice",
  },
];

/**
 * Default tip index for a given calendar date — used as the initial rotation
 * before the user starts cycling. We use UTC day-of-year so the tip is stable
 * across devices for the same user/day.
 */
export const getDailyTipIndex = (date = new Date()): number => {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const now = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  const dayOfYear = Math.floor((now - startOfYear) / (1000 * 60 * 60 * 24));
  return dayOfYear % tips.length;
};

/**
 * Resolve the tip to show for a given step. If a step-scoped tip exists, the
 * rotation cycles through step-scoped tips first; otherwise we fall back to
 * the universal pool. Returns both the tip and a 1-based position string for
 * the "02 / 30" counter in the card header.
 */
export const resolveTipForStep = (
  stepId: UaeTip["stepId"] | undefined,
  userIndex: number,
  domain?: RoleFamily,
): { tip: UaeTip; positionLabel: string; pool: UaeTip[]; index: number } => {
  // Pool = tips for the current step PLUS tips for the user's confirmed domain,
  // so field-specific advice rotates alongside step advice. Falls back to the
  // universal pool when neither matches. With no domain this is identical to the
  // pre-Phase-3 behavior (step-scoped pool, else universal).
  const relevant = tips.filter(
    (t) =>
      (stepId ? t.stepId === stepId : false) ||
      (domain ? t.domain === domain : false),
  );
  const pool = relevant.length > 0 ? relevant : tips;
  const normalizedIndex = ((userIndex % pool.length) + pool.length) % pool.length;
  const tip = pool[normalizedIndex];
  const positionLabel = `${String(normalizedIndex + 1).padStart(2, "0")} / ${String(pool.length).padStart(2, "0")}`;
  return { tip, positionLabel, pool, index: normalizedIndex };
};
