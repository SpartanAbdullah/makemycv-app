/**
 * The gold thread: a word of a job ad, and the CV line it lands on
 * (23 Dec 2026).
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 *
 * Every MakeMyCV Pro place shows what Pro does instead of saying it: one word
 * from an ad, one line as it was, the same line after. Each place gets the
 * example nearest to the page it is on.
 *
 * All of it is made up and is drawn with "Made-up example" beside it. The
 * app's lib/pro/content.test.ts runs every pair through the checks the real
 * tailoring runs (lib/tailor/guards.ts): no new figure, tool, licence or
 * stronger claim, and never a change of one helping word. A new pair has to
 * pass too. No employer, no figure.
 */
export type ProThread = { ask: string; before: string; after: string };

export const PRO_THREADS = {
  office: {
    ask: "Call handling",
    before: "Answered the phone for the whole office and passed calls on.",
    after: "Call handling for the whole office: answered the phone and passed calls on.",
  },
  accountant: {
    ask: "Month-end close",
    before: "Closed the books and checked the ledgers when each month ended.",
    after: "Month-end close: closed the books and checked the ledgers.",
  },
  sales: {
    ask: "Cold calling",
    before: "Phoned new companies every day to offer our products.",
    after: "Cold calling: phoned new companies every day to offer our products.",
  },
  service: {
    ask: "Complaint resolution",
    before: "Listened to unhappy customers and fixed their problems by phone.",
    after: "Complaint resolution by phone: listened to customers and fixed their problems.",
  },
  nurse: {
    ask: "Patient triage",
    before: "Sorted patients by urgency when they came to the emergency unit.",
    after: "Patient triage by urgency in the emergency unit.",
  },
  engineer: {
    ask: "Site inspection",
    before: "Checked steel and formwork on site before each concrete pour.",
    after: "Site inspection of steel and formwork before each concrete pour.",
  },
  hr: {
    ask: "Onboarding",
    before: "Helped new staff with their papers, visas and first day.",
    after: "Onboarding of new staff: helped with papers, visas and the first day.",
  },
  logistics: {
    ask: "Customs clearance",
    before: "Sent import papers to customs and followed up until release.",
    after: "Customs clearance for imports: sent the papers and followed up until release.",
  },
  property: {
    ask: "Property viewings",
    before: "Took clients to see apartments and answered their questions.",
    after: "Property viewings: took clients to see apartments and answered their questions.",
  },
  hotel: {
    ask: "Guest check-in",
    before: "Welcomed guests at the front desk and gave them their keys.",
    after: "Guest check-in at the front desk: welcomed guests and gave them their keys.",
  },
  stock: {
    ask: "Inventory control",
    before: "Counted the stock every week and wrote down what was missing.",
    after: "Inventory control: counted the stock every week and recorded what was missing.",
  },
} as const satisfies Record<string, ProThread>;
export type ProThreadId = keyof typeof PRO_THREADS;

/**
 * The card in the home page's hero. Three words of one ad: two land on a line
 * of the CV, the third is not on the CV and is left out. The third is a tool:
 * tailoring never reports a missing language (lib/tailor/reply.ts in the app),
 * and the sample CV beside the card lists its languages.
 */
export const PRO_HERO_LOOM = {
  label: "Made-up example",
  adTitle: "Customer Service Agent, Dubai",
  asks: ["Call handling", "Complaint resolution", "Zendesk"],
  lines: [
    { ask: "Call handling", before: "Answered phone calls about online orders.", after: "Call handling by phone for online orders." },
    { ask: "Complaint resolution", before: "Listened to unhappy customers and fixed their problems.", after: "Complaint resolution: listened to customers and fixed their problems." },
  ],
  missing: { ask: "Zendesk", line: "Not on this CV, so Pro leaves it out and tells you." },
} as const;
