/**
 * "Did MakeMyCV help?" The ask for an email or a public review (23 Dec 2026).
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 *
 * The rules (ask.test.ts, and scripts/feedback-smoke.mjs in the app):
 *   - It is asked after something useful happened, never before, and never in
 *     the way of a download, a payment or an error.
 *   - Everyone gets the same words and the same two buttons. Nothing here may
 *     read a score, a rating or an answer: asking only happy people for a
 *     public review is not honest, and review sites forbid it.
 *   - Nothing is offered in return for a review.
 *   - No form and no request. The email is written and sent by the person in
 *     their own email app; the draft holds four questions and nothing about
 *     them or their CV.
 *   - How often it is asked is kept in this browser only (one small record).
 */
import { track } from "../analytics";

export const FEEDBACK_EMAIL = "hello@makemycv.ae";

export const FEEDBACK_COPY = {
  title: "Did MakeMyCV help?",
  body: "Tell us what worked — and what annoyed you. We read every email.",
  email: "Email your experience",
  review: "Leave a review",
  /** Under the buttons once the email button was pressed: not everybody has an email app set up. */
  noApp: "Nothing opened? Write to us at",
  copy: "Copy address",
  copied: "Copied",
  /** Closed after a button was pressed. */
  thanks: "Thank you. We read every email.",
  closed: "No problem. If something comes to mind later, we are at",
} as const;

const SUBJECT = "My MakeMyCV experience";
const QUESTIONS = [
  "What were you trying to do?",
  "What worked?",
  "What was confusing or annoying?",
  "What should we build next?",
];

/** The draft: a subject and four questions with room to answer under each. */
export const FEEDBACK_MAILTO = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(
  QUESTIONS.map((q) => `${q}\r\n\r\n\r\n`).join(""),
)}`;

/** The public review page, or null (then no review button is drawn anywhere). https only. */
export function reviewUrl(raw: string | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
export const REVIEW_URL = reviewUrl(process.env.NEXT_PUBLIC_REVIEW_URL);

/* ── How often ──────────────────────────────────────────────────────────── */

const KEY = "mmcv_feedback_ask";
const VERSION = 1;
const DAY = 86_400_000;

/** What last happened to a card in this browser, and how many days it then stays away. */
export const QUIET_DAYS = { seen: 7, dismissed: 60, answered: 180 } as const;
export type AskState = keyof typeof QUIET_DAYS;
type AskRecord = { v: number; state: AskState; at: number };

/** Discards rather than guesses: anything that is not this shape reads as "never asked". */
export function parseAsk(raw: string | null, now: number): AskRecord | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as Partial<AskRecord> | null;
    if (!r || r.v !== VERSION || typeof r.at !== "number" || !Number.isFinite(r.at)) return null;
    if (typeof r.state !== "string" || !Object.keys(QUIET_DAYS).includes(r.state)) return null;
    // A date from a clock that was wrong must not keep the card away for years.
    return r.at > now + DAY ? null : (r as AskRecord);
  } catch {
    return null;
  }
}

export function mayAsk(raw: string | null, now: number): boolean {
  const last = parseAsk(raw, now);
  return !last || now - last.at >= QUIET_DAYS[last.state] * DAY;
}

/** One card on a page at a time, and one a page load, also where the browser refuses storage. */
let holder: object | null = null;
let spent = false;

/** Ask for the one place on this page. False: another card has it, or it is too soon. */
export function claimAsk(owner: object): boolean {
  if (holder === owner) return true;
  if (holder || spent) return false;
  try {
    if (!mayAsk(window.localStorage.getItem(KEY), Date.now())) return false;
  } catch {
    /* no storage: `spent` still holds it to one a page */
  }
  holder = owner;
  return true;
}

export function releaseAsk(owner: object): void {
  if (holder === owner) holder = null;
}

/** Write down what happened. "seen" never replaces an answer given on the same card. */
export function noteAsk(state: AskState): void {
  spent = true;
  const now = Date.now();
  try {
    const last = parseAsk(window.localStorage.getItem(KEY), now);
    if (last?.state === "answered" && state !== "answered" && !mayAsk(JSON.stringify(last), now)) return;
    window.localStorage.setItem(KEY, JSON.stringify({ v: VERSION, state, at: now }));
  } catch {
    /* private mode */
  }
}

/* ── Counting ───────────────────────────────────────────────────────────── */

/** Where the ask stands. The first six are cards, the last three one quiet line. */
export const FEEDBACK_SURFACES = [
  "post_download",
  "checker_report",
  "jd_match_result",
  "cover_letter_end",
  "linkedin_message_end",
  "dashboard",
  "about",
  "pro_page",
  "footer",
] as const;
export type FeedbackSurface = (typeof FEEDBACK_SURFACES)[number];

export const FEEDBACK_PAGE_TYPES = [
  "home", "about", "pro", "blog", "cv_examples", "free_tool", "builder", "checker",
  "checker_report", "jd_match", "cover_letter", "linkedin_message", "dashboard", "other",
] as const;
export type FeedbackPageType = (typeof FEEDBACK_PAGE_TYPES)[number];

const PAGES: readonly (readonly [RegExp, FeedbackPageType])[] = [
  [/^\/$/, "home"],
  [/^\/about$/, "about"],
  [/^\/pro$/, "pro"],
  [/^\/blog(\/|$)/, "blog"],
  [/^\/cv-examples-uae(\/|$)/, "cv_examples"],
  [/^\/(gratuity-calculator|notice-period-calculator|annual-leave-calculator|resignation-letter-generator)$/, "free_tool"],
  [/^\/builder$/, "builder"],
  [/^\/resume-checker\/report\//, "checker_report"],
  [/^\/resume-checker$/, "checker"],
  [/^\/jd-match$/, "jd_match"],
  [/^\/cover-letter$/, "cover_letter"],
  [/^\/linkedin-message$/, "linkedin_message"],
  [/^\/dashboard$/, "dashboard"],
];

/** The kind of page, one word from the list. Never the address: a report's holds an id. */
export function pageType(pathname: string): FeedbackPageType {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PAGES.find(([re]) => re.test(path))?.[1] ?? "other";
}

export type FeedbackAction = "email" | "review";
const known = (s: string) => (FEEDBACK_SURFACES as readonly string[]).includes(s);
const where = (surface: FeedbackSurface) => ({ surface, context: pageType(window.location.pathname) });
const viewed = new Set<string>();

/** Came into view: once a page load. `action` says which buttons were there. */
export function trackFeedbackView(surface: FeedbackSurface): void {
  if (typeof window === "undefined" || !known(surface) || viewed.has(surface)) return;
  viewed.add(surface);
  track("feedback_view", { ...where(surface), action: REVIEW_URL ? "email_review" : "email" });
}

export function trackFeedbackClick(surface: FeedbackSurface, action: FeedbackAction): void {
  if (typeof window === "undefined" || !known(surface) || (action !== "email" && action !== "review")) return;
  track("feedback_click", { ...where(surface), action });
}

export function trackFeedbackDismiss(surface: FeedbackSurface): void {
  if (typeof window === "undefined" || !known(surface)) return;
  track("feedback_dismiss", where(surface));
}
