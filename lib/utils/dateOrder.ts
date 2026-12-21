/**
 * "Is this end date before this start date?" for the builder's date fields
 * (detail sweep F14, 2026-12-10).
 *
 * The date fields are free text on purpose: people write "Mar 2023", "2023",
 * "03/2023", "Summer 2019", "Present", and the CV prints what they typed. So
 * this never corrects a date and never blocks one. It only answers the one
 * question that is always a slip: a job or a course that ends before it
 * starts ("Mar 2023 – Jan 2021").
 *
 * It answers yes only when it is sure. A date it cannot read is not a date
 * it can compare, and a year on its own covers the whole year: "2021" is not
 * before "Mar 2021". A false "this is wrong" on a correct CV is the costly
 * error here; a slip that goes unflagged prints exactly as it did before.
 */

const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** The months a typed date may mean, counted from year 0 (year × 12 + month). */
export type MonthSpan = { first: number; last: number };

const span = (year: number, month?: number): MonthSpan | null => {
  if (year < 1900 || year > 2100) return null;
  if (month === undefined) return { first: year * 12, last: year * 12 + 11 };
  if (month < 0 || month > 11) return null;
  return { first: year * 12 + month, last: year * 12 + month };
};

/** "mar", "sept", "March" → 2, 8, 2. Two letters or a non-month → -1. */
const monthIndex = (word: string): number => {
  const w = word.toLowerCase();
  if (w.length < 3) return -1;
  return MONTH_NAMES.findIndex((name) => name.startsWith(w));
};

/**
 * Reads the formats people use in these fields. Anything else ("Present",
 * "soon", "Summer 2019", a full day/month/year whose order is a guess) is
 * null: not comparable.
 */
export const readMonthSpan = (value?: string | null): MonthSpan | null => {
  const raw = (value ?? "").trim().replace(/\.$/, "");
  if (!raw) return null;

  // 2021
  if (/^\d{4}$/.test(raw)) return span(Number(raw));

  // 2021-03, 2021/03, 2021.03
  const yearMonth = raw.match(/^(\d{4})\s*[-/.]\s*(\d{1,2})$/);
  if (yearMonth) return span(Number(yearMonth[1]), Number(yearMonth[2]) - 1);

  // 03-2021, 3/2021, 1.2021
  const monthYear = raw.match(/^(\d{1,2})\s*[-/.]\s*(\d{4})$/);
  if (monthYear) return span(Number(monthYear[2]), Number(monthYear[1]) - 1);

  // Mar 2021, March 2021, Mar. 2021, March, 2021, Mar-2021, Sept 2021
  const named = raw.match(/^([A-Za-z]+)\.?\s*[\s,\-/]\s*(\d{4})$/);
  if (named) {
    const month = monthIndex(named[1]);
    return month < 0 ? null : span(Number(named[2]), month);
  }

  // 2021 Mar, 2021 March
  const yearNamed = raw.match(/^(\d{4})\s*[\s,\-/]\s*([A-Za-z]+)\.?$/);
  if (yearNamed) {
    const month = monthIndex(yearNamed[2]);
    return month < 0 ? null : span(Number(yearNamed[1]), month);
  }

  return null;
};

/**
 * True only when both dates can be read and the latest month the end can
 * mean is earlier than the earliest month the start can mean.
 */
export const endsBeforeStart = (start?: string | null, end?: string | null): boolean => {
  const s = readMonthSpan(start);
  const e = readMonthSpan(end);
  if (!s || !e) return false;
  return e.last < s.first;
};

/** The one sentence the Experience and Education steps show under "End". */
export const END_BEFORE_START_HINT = "This is earlier than the start. Check both.";

/* ── Month and year, for the Experience step's date control (4A, 2026-12-20) ── */

/** The three-letter names the control writes and the CV prints. */
export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** A date as the control holds it. `month` is 0 to 11, or null for a year alone. */
export type MonthYear = { month: number | null; year: number };

/**
 * A stored date as a month and a year, when it is one. "Mar 2021", "03/2021"
 * and "2021-03" are March 2021; "2021" is the year alone. Anything else
 * ("Summer 2019", "Present", "soon") is null: the control then shows the text
 * as it was typed and leaves it alone.
 */
export const readMonthYear = (value?: string | null): MonthYear | null => {
  const read = readMonthSpan(value);
  if (!read) return null;
  const year = Math.floor(read.first / 12);
  return read.first === read.last ? { month: read.first % 12, year } : { month: null, year };
};

/**
 * What the control stores: "Mar 2021", or "2021" with no month. An unfinished
 * year ("20") or one outside 1900 to 2100 is "": half a date is never stored,
 * so it can never be printed.
 */
export const writeMonthYear = (month: number | null, yearText: string): string => {
  const digits = yearText.trim();
  if (!/^\d{4}$/.test(digits)) return "";
  const year = Number(digits);
  if (year < 1900 || year > 2100) return "";
  if (month === null || month < 0 || month > 11) return String(year);
  return `${MONTH_SHORT[month]} ${year}`;
};

/** "Present", "current", "now", "to date", "till date", "ongoing": an end that means "still there". */
export const isPresentWord = (value?: string | null): boolean =>
  /^(present|current|currently|now|ongoing|to date|till date|till now|to present)$/i.test((value ?? "").trim());
