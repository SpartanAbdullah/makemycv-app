/**
 * MakeMyCV Pro: every word and number of the campaign (22 Dec 2026).
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 * The app's lib/pro/content.test.ts compares every price, credit amount,
 * spend, validity and refund day here with lib/credits/pricing.ts and
 * policy.ts, so the two sites can never quote a price the shop does not
 * charge. A price is typed here and there, and in no component.
 *
 * NAMING. "MakeMyCV Pro" is the product. "Powered by Karak Credits" is the
 * small line under it: credits are how it is paid for, not what it is.
 *
 * WHAT THE COPY MAY SAY
 *  - The builder, every template, the downloads, the ATS checker and the
 *    match against a job ad are free and stay free.
 *  - Until packs are on sale (`open` false) it says so, plainly.
 *  - No "was" price. The launch offer is named only when its first day is
 *    set, with both dates (`launchOffer`); otherwise nothing is said, not even
 *    that one may come. The owner sets no date before the UAE promotion
 *    permit is confirmed (his decision, 23 Dec 2026).
 *  - No promise of an interview or a job, no hurry, no claim about what
 *    other people buy ("Recommended", never "Most popular").
 *  - A pack is sold as a number of fitted CVs and job packs (owner, 24 Dec
 *    2026). Credits are how it is paid for and come after that, and nothing
 *    says or suggests "every job": a pack holds a number of them.
 *  - Every example is made up and says so.
 *
 * Pure data and pure functions. The words the small pieces share are in
 * ./words.ts, so a card can have them without this price list.
 */
export { markAdWords, PRO_NAV_LINE, PRO_SOON_LABEL } from "./words";

export const PRO_NAME = "MakeMyCV Pro";
export const PRO_POWERED_BY = "Powered by Karak Credits";

/** The one line of the campaign (owner, 24 Dec 2026): the top of /pro and the home hero card. It says what Pro does, never what comes of it. */
export const PRO_HEADLINE = { first: "One CV gets you seen.", second: "Pro fits it to each job." } as const;
/** The section further down the home page, which has the line above in its first screen already. */
export const PRO_HOME_TITLE = "A fitted CV for the jobs you choose.";
export const PRO_SUB =
  "Paste a job ad. Pro rewords your CV for that one job, using only what your CV already says, then writes the cover letter and the recruiter message to match.";
export const PRO_NO_PROMISE = "No tool can promise an interview. Pro makes the match between your CV and the ad easy to see.";

export const PRO_CTA = { tailor: "Try your first tailor free", packs: "See packs", how: "See how Pro works" } as const;

/** What is true today about paying. One line, used wherever the page asks for a click. */
export const proStatus = (open: boolean): string =>
  open
    ? "Your first tailored CV is free. After that, tailoring uses credits. One payment, no subscription."
    : "Packs are not on sale yet. Until they are, every fitted CV is free within a daily limit.";

// ── Packs and spends ────────────────────────────────────────────────────

/**
 * "Pro" is the product, never a pack: the largest pack is Career Marathon
 * (owner, 24 Dec 2026). Its id stays "pro", which is what the payments table
 * accepts; nobody reads an id.
 */
export type ProPack = { id: "starter" | "job_hunter" | "pro"; name: string; credits: number; aed: number; bestFor: string; recommended?: true };
export const PRO_PACKS: readonly ProPack[] = [
  { id: "starter", name: "Starter", credits: 3000, aed: 29, bestFor: "A few jobs you really want" },
  { id: "job_hunter", name: "Job Hunter", credits: 12000, aed: 59, bestFor: "An active search, with a CV for each job", recommended: true },
  { id: "pro", name: "Career Marathon", credits: 30000, aed: 99, bestFor: "A long search, or applying every week" },
];

export type ProSpend = { id: "tailor" | "job_pack" | "cover_letter" | "linkedin_message" | "bullet_fix_session"; label: string; detail: string; credits: number; later?: true };
export const PRO_SPENDS: readonly ProSpend[] = [
  { id: "tailor", label: "Fitted CV", detail: "Your CV reworded for one job ad. You keep or skip each change.", credits: 1000 },
  { id: "job_pack", label: "Full job pack", detail: "The fitted CV with a cover letter and a recruiter message that do not count against your free daily ones.", credits: 1200 },
  { id: "cover_letter", label: "Extra cover letter", detail: "When the free ones for the day are used up.", credits: 300 },
  { id: "linkedin_message", label: "Extra recruiter message", detail: "When the free ones for the day are used up.", credits: 200 },
  { id: "bullet_fix_session", label: "Bullet-fix session", detail: "More AI rewrites from your ATS report's fix list, past the free ones. The bullet rewriter in the builder stays free.", credits: 100, later: true },
];
/** The heading over a `later` line, which stands apart from the price list until its own switch is on (PRO_FIXES_OPEN in lib/config/proState.ts). */
export const PRO_SPEND_LATER = "Coming later";
/** The price list as it is: what can be had at launch, and what cannot. */
export const proSpends = (fixesOpen: boolean): { now: readonly ProSpend[]; later: readonly ProSpend[] } => ({
  now: PRO_SPENDS.filter((s) => fixesOpen || !s.later),
  later: fixesOpen ? [] : PRO_SPENDS.filter((s) => s.later),
});

export const PRO_VALID_MONTHS = 12;
export const PRO_REFUND = { fullDays: 30, lastDay: 60 } as const;
/** Years a payment record is kept after its account is deleted; days the free tailoring is remembered with no account (policy.ts, RETENTION). */
export const PRO_RETENTION = { paymentYears: 5, trialDays: 90 } as const;
/** The packs in the order they are shown: the largest first, so that the others are read against it. */
export const PRO_PACKS_SHOWN: readonly ProPack[] = [...PRO_PACKS].reverse();
/** What a pack is, in the words of the person who needs one. */
export const PRO_PACKS_TITLE = "How many jobs are you going for?";
export const PRO_PACKS_SUB = "Made for serious UAE job hunters. A pack is a number of CVs, each fitted to one job ad you choose.";

/** Three plain facts under the packs. The refund line is REFUND_POLICY in one breath; the whole rule is in the questions. */
export const PRO_PACK_FACTS: readonly { title: string; body: string }[] = [
  { title: "Paid once", body: "No subscription. Nothing renews and no card is charged again." },
  { title: `Valid for ${PRO_VALID_MONTHS} months`, body: "Credits last from the day you buy them, for one busy week or a long search." },
  { title: "Changed your mind?", body: `Full price back within ${PRO_REFUND.fullDays} days if you have used none of it. Up to day ${PRO_REFUND.lastDay}, we refund the part you have not used.` },
];

/** Where a person already stands: two of the three steps cost nothing. True for everybody, so nothing is asked or guessed about the reader. */
export const PRO_STEPS_TITLE = "Two of the three steps are free";
export const proSteps = (open: boolean): readonly { title: string; body: string; tag: string }[] => [
  { title: "Your CV", body: "Build it here or bring your own. The builder, the ATS checker and the downloads stay free.", tag: "Free" },
  { title: "Your first fitted CV", body: "Paste one job ad and keep the changes you like.", tag: "Free" },
  {
    title: "The jobs after that",
    body: "Take a pack if you want more. If not, carry on with the free tools.",
    tag: open ? `From AED ${Math.min(...PRO_PACKS.map((p) => p.aed))}` : `At launch, from AED ${Math.min(...PRO_PACKS.map((p) => p.aed))}`,
  },
];

/** What credits are not. On the pack list, in the terms and on the credits page. */
export const PRO_CREDITS_ARE = "Credits only work here, for your own applications. They cannot be exchanged for cash or moved to another account.";

const spend = (id: ProSpend["id"]): number => PRO_SPENDS.find((s) => s.id === id)!.credits;
export const tailorsIn = (credits: number): number => Math.floor(credits / spend("tailor"));
export const jobPacksIn = (credits: number): number => Math.floor(credits / spend("job_pack"));
export const count = (n: number): string => n.toLocaleString("en-US");
/** "AED 4.92": the price of a pack shared over the tailored CVs it pays for. */
export const perTailor = (pack: ProPack): string => `AED ${(pack.aed / tailorsIn(pack.credits)).toFixed(2)}`;
/** "AED 5.90": the same price shared over the full job packs it pays for instead. */
export const perJobPack = (pack: ProPack): string => `AED ${(pack.aed / jobPacksIn(pack.credits)).toFixed(2)}`;
/** The recommended pack in three facts: "12 fitted CVs", "AED 59 once", "no subscription". Never without `anchorLead` before it. */
export const priceAnchor = (): readonly string[] => {
  const pack = PRO_PACKS.find((p) => p.recommended)!;
  return [`${tailorsIn(pack.credits)} fitted CVs`, `AED ${pack.aed} once`, "no subscription"];
};
/** Said before the price: while packs are not on sale it is a price of later. */
export const anchorLead = (open: boolean): string => `${PRO_PACKS.find((p) => p.recommended)!.name} pack${open ? "" : ", at launch"}:`;

// ── The launch offer: named only when it has a date ─────────────────────

export const PRO_OFFER = { percentOff: 50, days: 28 } as const;

const isDay = (v: string | undefined): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const longDay = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * The one sentence about the offer. `start` is NEXT_PUBLIC_KARAK_LAUNCH_START
 * ("YYYY-MM-DD", Dubai time). A date: both dates. After the last day:
 * nothing at all (null). No date: nothing at all either. Once packs are on
 * sale, a first day that is still ahead is not announced: nobody is told
 * that a better price may follow.
 */
export function launchOffer(start: string | undefined, now: Date, open = false): string | null {
  if (!isDay(start)) return null;
  const end = new Date(Date.parse(`${start}T00:00:00Z`) + (PRO_OFFER.days - 1) * 86_400_000).toISOString().slice(0, 10);
  // Dubai is UTC+4 all year.
  const today = new Date(now.getTime() + 4 * 3_600_000).toISOString().slice(0, 10);
  if (today > end || (open && today < start)) return null;
  return `Launch offer: ${PRO_OFFER.percentOff}% off every pack from ${longDay(start)} to ${longDay(end)}. After that, the prices are the ones shown here.`;
}

// ── Before and after: a made-up example ─────────────────────────────────
// The app's test runs both lines through the checks the real tailoring runs
// (lib/tailor/guards.ts): no new figure, tool, licence or stronger claim.

export const PRO_EXAMPLE = {
  label: "Made-up example. The ad and the CV are not real.",
  ad: { title: "Accounts Payable Accountant, Dubai", asks: ["Supplier reconciliation", "SAP", "VAT returns", "Accounts payable", "Oracle"] },
  before: {
    title: "Same CV for every job",
    headline: "Accountant",
    skills: ["Excel", "VAT returns", "SAP", "Accounts payable"],
    bullets: ["Checked supplier statements and invoices in SAP for about 40 vendors every month.", "Did the papers for VAT returns each quarter."],
  },
  after: {
    title: "Tailored to this ad",
    // The same headline: tailoring rewords the summary and the bullets and puts
    // the skills in a new order (lib/tailor/applyPlan.ts). It never changes a title.
    headline: "Accountant",
    skills: ["Accounts payable", "SAP", "VAT returns", "Excel"],
    bullets: ["Supplier reconciliation and invoice checks in SAP for about 40 vendors every month.", "Prepared the papers for quarterly VAT returns."],
  },
  /** On the ad, not on the CV: the honest half of the example. */
  notAdded: "Oracle",
  notAddedLine: "The ad also asks for Oracle. It is not on this CV, so Pro does not add it. It tells you instead.",
} as const;

// ── Free and Pro ────────────────────────────────────────────────────────

/** true = included. A string = what that column gives. null = not in it. */
export type ProCell = true | null | string;
/** "3, 12 or 30": the column says "With any pack", so the cell may promise no more than the packs hold. */
const packTailors = PRO_PACKS.map((p) => tailorsIn(p.credits));
const TAILORS_BY_PACK = `Up to ${packTailors.slice(0, -1).join(", ")} or ${packTailors.at(-1)}, by pack`;

export const FREE_VS_PRO: ReadonlyArray<{ label: string; free: ProCell; pro: ProCell }> = [
  { label: "CV builder with every template", free: true, pro: true },
  { label: "PDF and Word download, no watermark", free: true, pro: true },
  { label: "ATS checker and fix list", free: true, pro: true },
  { label: "Match your CV to a job ad and see the gaps", free: true, pro: true },
  { label: "AI bullet rewriter in the builder", free: "Free within a daily limit", pro: "Free within a daily limit" },
  { label: "CV fitted to a job ad", free: "Your first one", pro: TAILORS_BY_PACK },
  { label: "Cover letters and recruiter messages", free: "Free within a daily limit", pro: "Free daily, then credits" },
  { label: "Full job pack: CV, letter and message together", free: null, pro: true },
  { label: "Applications dashboard, with a status for each job", free: "With a free account", pro: true },
];
/** The same table for today: what is not open yet says so in its own cell, not only under the table. */
export const freeVsPro = (open: boolean): typeof FREE_VS_PRO =>
  open
    ? FREE_VS_PRO
    : FREE_VS_PRO.map((row) => (row.label.startsWith("Applications dashboard") ? { ...row, free: "At launch, with a free account", pro: "At launch" } : row));

/** Under the table while packs are not on sale. */
export const PRO_COMPARE_SOON =
  "This is how it works once packs are on sale. Until then, tailoring and the full job pack are free within a daily limit.";
/** Beside the dashboard preview. The two sentences and the table's cell say one thing: it opens at launch, and it needs an account, not a pack. */
export const dashboardNote = (open: boolean): string =>
  open
    ? "A free account is enough: you do not need to buy a pack."
    : "It opens when Pro does, and a free account will be enough. Until then, the CVs you tailor are saved under \u201cYour applications\u201d on JD Match.";

/** How many applications an account keeps (the app's ACCOUNT_LIMITS.applications). */
export const PRO_APPLICATIONS_KEPT = 30;

// ── Dashboard preview: made-up data ─────────────────────────────────────

export const PRO_DASHBOARD = {
  label: "Preview with made-up data",
  balance: 9600,
  jobs: [
    { title: "Accounts Payable Accountant", company: "Rimal Motors Group", status: "Applied" },
    { title: "Senior Accountant", company: "Dhow Line Logistics", status: "Applied" },
    { title: "Finance Officer", company: "Qantara Malls", status: "No status yet" },
  ],
  spends: [
    { label: "Full job pack", credits: -1200 },
    { label: "Full job pack", credits: -1200 },
    { label: "Job Hunter pack", credits: 12000 },
  ],
} as const;

// ── Benefits: the four things one job gives you ─────────────────────────

export type ProBenefit = { id: "fit" | "pack" | "dashboard" | "honest"; title: string; body: string };
export const proBenefits = (open: boolean): readonly ProBenefit[] => [
  { id: "fit", title: "Your CV, in the ad's words", body: "Your lines reworded for one job, wherever your CV backs them. You keep or skip each change." },
  { id: "pack", title: "The full job pack", body: "The fitted CV, a cover letter and a recruiter message, all for the same job." },
  { id: "dashboard", title: "Every application in one place", body: open ? "The CV you sent, the ad it was for and where it stands." : "The CV you sent, the ad it was for and where it stands. Opens at launch." },
  { id: "honest", title: "Nothing made up", body: "If the ad asks for something your CV does not show, Pro tells you. It is built not to add it." },
];

// ── Questions ───────────────────────────────────────────────────────────

export type ProFaq = { q: string; a: string };

export const proFaqs = (open: boolean): ProFaq[] => [
  {
    q: "Does the free CV builder stay free?",
    a: "Yes. Building your CV, every template, the PDF and Word downloads, the ATS checker and matching your CV to a job ad are free and stay free, with no sign-up and no watermark. Pro is only for the extra AI work on a job application.",
  },
  {
    q: "Is MakeMyCV Pro a subscription?",
    a: "No. You buy a pack of credits once. Nothing renews and no card is charged again. When the credits run out you can buy another pack or carry on with the free tools.",
  },
  open
    ? {
        q: "What do I pay to try it?",
        a: `Nothing. Your first tailored CV is free. After that, a tailored CV uses ${count(spend("tailor"))} credits and a full job pack uses ${count(spend("job_pack"))}. There is one free tailoring for each internet connection, so on a shared one, such as an office or a flat, it may already be used.`,
      }
    : {
        q: "Can I buy a pack today?",
        a: "Not yet. MakeMyCV Pro is launching soon and no pack can be bought today. Until packs are on sale, tailoring your CV to a job ad is free within a daily limit.",
      },
  {
    q: "Do credits expire?",
    a: `Credits are valid for ${PRO_VALID_MONTHS} months from the day you buy them. If something you paid for fails to generate, its credits go back to your balance by themselves.`,
  },
  {
    q: "Can I get a refund?",
    a: `${open ? "If you change your mind, yes," : "Yes,"} for ${PRO_REFUND.lastDay} days after you buy a pack. In the first ${PRO_REFUND.fullDays} days you get the full price back if you have not used any of its credits. Otherwise you are refunded for the credits you have not used, in proportion to what you paid. After ${PRO_REFUND.lastDay} days there is no refund, and your credits stay yours to use until they expire.${open ? " If something does not work or is not as described, write to us at any time." : ""}`,
  },
  ...(open
    ? [
        {
          q: "Can I turn credits into cash or give them to someone else?",
          a: `No. ${PRO_CREDITS_ARE} If you change your mind about a pack, ask for a refund instead.`,
        },
      ]
    : []),
  {
    q: "Will Pro add things to my CV that are not true?",
    a: "It works from what your CV already says and is built not to add a figure, tool, licence or employer. AI can make mistakes, so you see each change before and after, and keep or skip each one.",
  },
  {
    q: "What is sent when I tailor my CV?",
    a: "Your headline, summary, job history, skills, certifications, visa status and availability, plus the job ad, are sent to our AI service. Your name, contact details and photo are not sent.",
  },
  {
    q: "Will Pro get me an interview?",
    a: "No tool can promise that. Employers decide. Pro makes it easier for the person reading your CV to see where it fits the job.",
  },
];
