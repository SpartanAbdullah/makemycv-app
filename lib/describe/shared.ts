/**
 * "Describe yourself in plain words": what the browser and the route share
 * (2026-12-08). The limits, the sentence shown above the button, and the one
 * function that decides what leaves the browser.
 *
 * What is sent is the text the person typed, with email addresses, phone
 * numbers and links taken out first. `stripContact()` does that in the
 * browser (the removed details fill the contact fields locally) and
 * `parseDescribeRequest()` does it again on the server, so a request that
 * did not come from our page is cleaned the same way before the model
 * sees it.
 *
 * Pure and dependency-free.
 */

export const DESCRIBE_LIMITS = {
  /** Fewer words than this cannot hold a job, a course or a skill. */
  minWords: 12,
  /** The textarea's cap; the server clips to it again. */
  maxChars: 4000,
} as const;

/**
 * The sentence above the button. It says what is sent and what is not;
 * `shared.test.ts` fails when it stops saying so, and the route test fails
 * when the route stores or logs the text. The privacy policy on www says the
 * same thing; the two change together.
 */
export const DESCRIBE_DISCLOSURE =
  "Uses AI: what you type here is sent securely to our AI provider to draft your CV. " +
  "Email addresses, phone numbers and links are removed in your browser first. " +
  "Not stored by MakeMyCV.";

/** A reply the route gives when the text holds nothing a CV could be drafted from. */
export const NOTHING_TO_DRAFT = "nothing_to_draft";
export const NOTHING_TO_DRAFT_MESSAGE =
  "We couldn't find a job, a course or a skill in what you typed. " +
  "Say where you worked and what you did there, then try again.";

export const DESCRIBE_TOO_SHORT_MESSAGE =
  "Write a little more: where you worked, what you did there, what you studied and what you are good at.";
export const DESCRIBE_NOT_ENGLISH_MESSAGE =
  "For now this works with English text. Write it in English, in your own simple words.";

export type DescribeContact = {
  email?: string;
  phone?: string;
  linkedin?: string;
  website?: string;
};

export type StrippedText = {
  /** The text without contact details. */
  text: string;
  /** The first of each kind that was removed, for the contact fields. */
  contact: DescribeContact;
  /** How many details were removed. */
  removed: number;
};

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const URL_RE =
  /\b(?:https?:\/\/|www\.)[^\s,;()<>]+|\b(?:[a-z0-9-]+\.)*(?:linkedin\.com|github\.com|behance\.net)\/[^\s,;()<>]+/gi;
/**
 * An address typed without "https://" or "www.": "sana.com",
 * "portfolio.sana.dev/work", "sana.co.uk". The first part has two characters
 * or more, so "B.Com" and "M.Com" stay degrees. The endings are the ones
 * people's own sites use; a country ending that is also a common word
 * ("in", "me", "co") counts only after "com.", "co.", "net." or "org.".
 */
const BARE_ADDRESS_RE =
  /(?<![\w@.-])[a-z0-9][a-z0-9-]+\.(?:[a-z0-9][a-z0-9-]*\.)*(?:com|net|org|io|ae|dev|app|info|biz|xyz|site|online|pk|uk|(?:com?|net|org)\.[a-z]{2})(?![\w-])(?!\.[a-z]{2}\b)(?:\/[^\s,;()<>]*)?/gi;

/**
 * Names that are written like an address: a tool or an employer, not the
 * person's own link. They are kept, because "I worked at Booking.com" has to
 * reach the draft with its employer. An address that is not on this list is
 * removed: a missing employer is typed in on the review screen, a personal
 * site that was sent cannot be taken back.
 */
const NAMES_LIKE_ADDRESSES = new Set([
  "asp.net", "vb.net", "ado.net", "ml.net", "dot.net", "socket.io", "draw.io", "monday.com", "make.com",
  "salesforce.com", "booking.com", "amazon.com", "souq.com", "noon.com", "namshi.com", "talabat.com",
  "bayt.com", "naukri.com", "naukrigulf.com", "dubizzle.com", "indeed.com", "cars24.com",
]);

/**
 * True when `match` is to be removed as a link. "Sales.Net profit" is two
 * sentences with a missing space, not an address: an ending written with a
 * capital first letter only is left alone.
 */
function looksLikeAddress(match: string): boolean {
  const host = match.split("/")[0];
  if (NAMES_LIKE_ADDRESSES.has(host.toLowerCase())) return false;
  const ending = host.slice(host.lastIndexOf(".") + 1);
  return !/^[A-Z][a-z]+$/.test(ending);
}

/** A run of nine or more digits, or a number that opens with + or 0 and is written in groups. */
const PHONE_RE = /(?<![\w+])(?:\+|00)?\d(?:[ \-()]{0,2}\d){7,16}(?!\w)/g;
const YEAR_RE = /(?<!\d)(?:19|20)\d{2}(?!\d)/g;

/** "2018 - 2020" and "05 2019 - 08 2021" are dates, not a phone number. */
function looksLikePhone(match: string): boolean {
  const digits = match.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return false;
  const grouped = /[ \-()]/.test(match.trim());
  if (!grouped) return true;
  if ((match.match(YEAR_RE) ?? []).length >= 2) return false;
  return /^(?:\+|0)/.test(match.trim());
}

/**
 * `raw` without email addresses, phone numbers and links. Each is replaced
 * by a space, so the words around it stay apart. A link is anything with
 * "https://" or "www.", a profile address, and an address typed bare
 * ("sana.com"): the sentence above the button promises all of them.
 */
export function stripContact(raw: string): StrippedText {
  const contact: DescribeContact = {};
  let removed = 0;

  let text = raw.replace(EMAIL_RE, (m) => {
    contact.email ??= m;
    removed += 1;
    return " ";
  });
  text = text.replace(URL_RE, (m) => {
    const url = m.replace(/[.!?]+$/, "");
    if (/linkedin\.com/i.test(url)) contact.linkedin ??= url;
    else contact.website ??= url;
    removed += 1;
    return " ";
  });
  text = text.replace(BARE_ADDRESS_RE, (m) => {
    if (!looksLikeAddress(m)) return m;
    contact.website ??= m.replace(/[.!?]+$/, "");
    removed += 1;
    return " ";
  });
  text = text.replace(PHONE_RE, (m) => {
    if (!looksLikePhone(m)) return m;
    contact.phone ??= m.trim();
    removed += 1;
    return " ";
  });

  return { text: tidy(text), contact, removed };
}

/** Control characters out, runs of spaces to one, at most one blank line. */
function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const wordCount = (text: string): number => (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;

/** Most of the letters are Latin: the checks behind the draft compare English words. */
export function isMostlyLatin(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const latin = letters.filter((ch) => /\p{Script=Latin}/u.test(ch)).length;
  return latin / letters.length >= 0.8;
}

export type DescribeProblem = "too_short" | "not_english";

/** Why this text cannot be sent, or null when it can. The page and the route ask the same question. */
export function describeProblem(strippedText: string): DescribeProblem | null {
  if (wordCount(strippedText) < DESCRIBE_LIMITS.minWords) return "too_short";
  if (!isMostlyLatin(strippedText)) return "not_english";
  return null;
}

export const describeProblemMessage = (problem: DescribeProblem): string =>
  problem === "too_short" ? DESCRIBE_TOO_SHORT_MESSAGE : DESCRIBE_NOT_ENGLISH_MESSAGE;

export type DescribeRequest = { text: string };

/**
 * The request as the route will use it: clipped, with contact details taken
 * out again. `null` for a body that is not a description at all; a
 * `DescribeProblem` for one that is too short or not in English.
 */
export function parseDescribeRequest(body: unknown): DescribeRequest | DescribeProblem | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const raw = (body as Record<string, unknown>).text;
  if (typeof raw !== "string") return null;
  const { text } = stripContact(raw.slice(0, DESCRIBE_LIMITS.maxChars));
  return describeProblem(text) ?? { text };
}
