/**
 * A year stays a year (2026-12-20).
 *
 * Until this date the checker's parse prompt said "If only a year is given,
 * use YYYY-01". A CV that read "2019 - 2021" came back as "2019-01" to
 * "2021-01": a January nobody wrote, shown on the report and carried into
 * the builder, where it was printed on the CV. The prompt now asks for the
 * year alone. This is the second net: whatever the model returns, a date of
 * the form YYYY-01 is kept only when the CV's own text states January for
 * that year. Otherwise it becomes YYYY.
 *
 * Only January is judged. It is the month the old rule invented, and a
 * month that IS in the text is the cheaper thing to lose than a month that
 * is not is to print: the check is deliberately one-sided. A date in any
 * other shape, or whose year the text never writes in full (a CV that says
 * "Jan '19"), is left exactly as the model gave it.
 */
import type { ParsedDocument } from "../importers/adapter";

const JANUARY_DATE = /^(\d{4})-0?1$/;

/** Does `rawText` state January for `year`? "Jan 2019", "January, 2019", "01/2019", "2019-01", "1.2019". */
export function statesJanuary(rawText: string, year: string): boolean {
  const y = year;
  const named = new RegExp(`\\bjan(?:uary)?\\b[\\s.,'’/-]{0,4}(?:of\\s+)?${y}\\b|\\b${y}\\b[\\s.,/-]{0,3}jan(?:uary)?\\b`, "i");
  if (named.test(rawText)) return true;
  // Numeric: 01/2019, 1-2019, 01.2019, and 2019-01, 2019/1. Not part of a
  // longer number, and not a day-month-year with another month ("01/03/2019").
  const before = new RegExp(`(?<![\\d/.-])0?1\\s?[/.-]\\s?${y}(?!\\d)`);
  const after = new RegExp(`(?<!\\d)${y}\\s?[/.-]\\s?0?1(?![\\d])(?!\\s?[/.-]\\s?\\d{3,})`);
  return before.test(rawText) || after.test(rawText);
}

/** One date as the checker may keep it. */
export function statedPrecision(date: string | undefined, rawText: string): string | undefined {
  if (!date) return date;
  const m = JANUARY_DATE.exec(date.trim());
  if (!m) return date;
  const year = m[1];
  // The text never writes this year in full: nothing to judge by, so leave it.
  if (!new RegExp(`(?<!\\d)${year}(?!\\d)`).test(rawText)) return date;
  return statesJanuary(rawText, year) ? date : year;
}

/** The parsed CV with every invented January taken back to its year. Counts what it changed. */
export function keepStatedPrecision(parsed: ParsedDocument, rawText: string): { parsed: ParsedDocument; changed: number } {
  let changed = 0;
  const fix = (date: string | undefined): string | undefined => {
    const next = statedPrecision(date, rawText);
    if (next !== date) changed++;
    return next;
  };
  const next: ParsedDocument = {
    ...parsed,
    experience: (parsed.experience ?? []).map((e) => ({ ...e, startDate: fix(e.startDate), endDate: fix(e.endDate) })),
    education: (parsed.education ?? []).map((e) => ({ ...e, startDate: fix(e.startDate), endDate: fix(e.endDate) })),
    certifications: (parsed.certifications ?? []).map((c) => ({ ...c, date: fix(c.date) })),
  };
  return { parsed: changed ? next : parsed, changed };
}
