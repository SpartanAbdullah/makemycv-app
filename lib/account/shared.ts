/**
 * Pro accounts (2026-12-07): what the browser and the server both need to
 * agree on. Pure: no storage, no network, no clock.
 *
 * An account is an email address. A person proves it is theirs by typing the
 * six-digit code we email them; there is no password to forget or leak. What
 * the account holds today is the list of saved applications
 * (lib/applications.ts), so that list follows the person to any device.
 */
import type { SavedApplication } from "../applications";

export const ACCOUNT_LIMITS = {
  /** Saved applications kept per account. The oldest goes when one more is saved. */
  applications: 30,
  /** Records accepted in one request: the most a browser can hold. */
  uploadBatch: 12,
  /** Digits in a sign-in code. */
  codeLength: 6,
  /** Minutes a code works for. */
  codeMinutes: 10,
  /** Wrong tries before a code stops working. */
  codeAttempts: 5,
  /** Days a browser stays signed in. */
  sessionDays: 90,
  /**
   * Days without a sign-in after which an account is deleted, with everything
   * in it (24 months). The privacy policy on www states this period: change
   * the two together.
   */
  unusedDays: 730,
  /** Bytes of JSON one stored CV may take (a CV without its photo is far smaller). */
  cvBytes: 200_000,
} as const;

/**
 * The sentence above the "Email me a code" button. It is the notice the
 * person agrees to by signing in, so `ACCOUNT_DISCLOSURE_VERSION` is stored
 * with the account and MUST be bumped whenever this wording changes. Four
 * places say the same thing and change together: this sentence, its longer
 * version below, the privacy policy on www, and the privacy section of CLAUDE.md.
 */
export const ACCOUNT_DISCLOSURE =
  "Signing in stores your email address and your saved applications on our server in the EU, " +
  "so you can open them on any device. Each application is your CV as it was for that job, " +
  "without your photo, and the job ad. The CV you edit in the builder stays in this browser. " +
  "You can delete your account and everything in it at any time.";

export const ACCOUNT_DISCLOSURE_VERSION = "2026-12-07";

/** The same notice once credits can be bought: the account then holds more, and a payment record outlives it. */
export const ACCOUNT_DISCLOSURE_CREDITS =
  ACCOUNT_DISCLOSURE.replace(" You can delete", " If you buy credits, your account also keeps your credits, your purchases and the notes you make on each application. You can delete") +
  " We then keep a record of each payment for 5 years, without your email address.";
export const ACCOUNT_DISCLOSURE_CREDITS_VERSION = "2026-12-22";

/**
 * Which of the two is shown and stored. The caller passes the switch
 * (KARAK_CREDITS_ON): this file is read by the builder, which imports no
 * credits code.
 */
export const accountDisclosure = (credits: boolean): { text: string; version: string } =>
  credits ? { text: ACCOUNT_DISCLOSURE_CREDITS, version: ACCOUNT_DISCLOSURE_CREDITS_VERSION } : { text: ACCOUNT_DISCLOSURE, version: ACCOUNT_DISCLOSURE_VERSION };

/** The session cookie. HttpOnly: no script on the page can read it. */
export const SESSION_COOKIE = "mmcv_session";

// Deliberately simple, as lib/feedback/subscribe.ts: the emailed code is the
// real validation.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A typed address as it is stored (trimmed, lower case), or null. */
export function parseEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

/** A typed code as six digits (spaces and dashes are forgiven), or null. */
export function parseCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/[\s-]/g, "");
  return new RegExp(`^\\d{${ACCOUNT_LIMITS.codeLength}}$`).test(digits) ? digits : null;
}

const byNewest = (a: SavedApplication, b: SavedApplication) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

/**
 * The list a signed-in person sees: what is in the account, plus anything
 * still only in this browser (saved a moment ago, or while offline). One row
 * per id, the account's copy winning, newest first.
 */
export function mergeApplications(account: SavedApplication[], device: SavedApplication[]): SavedApplication[] {
  const seen = new Set<string>();
  const out: SavedApplication[] = [];
  for (const record of [...account, ...device]) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    out.push(record);
  }
  return out.sort(byNewest);
}

/** What GET /api/account answers. */
export type AccountInfo = { signedIn: false } | { signedIn: true; email: string; credits: number };

/** Why a request to an account route did not work, as the screens name it. */
export type AccountError =
  | "bad_request"
  | "wrong_code"
  | "expired_code"
  | "rate_limited"
  | "signed_out"
  | "unavailable"
  | "server_error"
  | "offline";

/**
 * The question before an account is deleted. `count` is the applications in
 * view; an account with none is not told that "0 applications" go with it.
 */
export function deleteAccountQuestion(count: number): string {
  const what =
    count <= 0 ? "" : count === 1 ? " and the application saved in it" : ` and the ${count} applications saved in it`;
  return `Delete your account${what}? This cannot be undone. The CV in your builder is not touched.`;
}

/**
 * Shown under "Sign in with email" after a sign-out the server did not hear
 * (no connection). True as written: the page shows nobody signed in, and the
 * next page this browser opens online ends the session before anything else.
 */
export const SIGN_OUT_PENDING_MESSAGE =
  "You are signed out on this page. We could not reach our server, so this browser will finish signing you out the next time it is online.";

/** One plain sentence per failure. Never the server's own text. */
export function accountErrorMessage(error: AccountError): string {
  switch (error) {
    case "bad_request":
      return "Check the email address and try again.";
    case "wrong_code":
      return "That code is not right. Check the email and try again.";
    case "expired_code":
      return "That code no longer works. Ask for a new one.";
    case "rate_limited":
      return "Too many tries. Wait a few minutes, then try again.";
    case "signed_out":
      return "You are signed out. Sign in again to reach your account.";
    case "unavailable":
      return "Sign-in is not available right now. Your applications in this browser are not affected.";
    case "offline":
      return "We could not reach your account. Check your connection and try again.";
    default:
      return "Something went wrong on our side. Please try again.";
  }
}
