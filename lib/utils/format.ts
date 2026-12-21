import { endsBeforeStart } from "./dateOrder";
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const normalizeDatePart = (value?: string) => {
  const raw = value?.trim();
  if (!raw) return "";

  const yearOnly = raw.match(/^\d{4}$/);
  if (yearOnly) return raw;

  const yearMonth = raw.match(/^(\d{4})[-/](\d{1,2})$/);
  if (yearMonth) {
    const [, year, month] = yearMonth;
    const monthIndex = Number(month) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${MONTHS[monthIndex]} ${year}`;
    }
  }

  const monthYear = raw.match(/^(\d{1,2})[-/](\d{4})$/);
  if (monthYear) {
    const [, month, year] = monthYear;
    const monthIndex = Number(month) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${MONTHS[monthIndex]} ${year}`;
    }
  }

  const namedMonth = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (namedMonth) {
    const [, monthName, year] = namedMonth;
    const monthIndex = MONTHS.findIndex(
      (month) => month.toLowerCase() === monthName.slice(0, 3).toLowerCase()
    );
    if (monthIndex >= 0) {
      return `${MONTHS[monthIndex]} ${year}`;
    }
  }

  return raw;
};

export const formatDateRange = (
  start?: string,
  end?: string,
  isCurrent?: boolean
) => {
  const safeStart = normalizeDatePart(start);
  const safeEnd = normalizeDatePart(end);
  if (!safeStart && !safeEnd) return "";
  if (isCurrent) return `${safeStart || ""} – Present`.trim();
  // A range is never printed backwards (4A, 2026-12-20). Every template, the
  // PDF and the Word file print through this function. When the end is
  // certainly earlier than the start ("Mar 2023" to "Jan 2021": both dates
  // readable, no reading of them in order, see dateOrder.ts) the two are the
  // same dates entered in the wrong boxes, so the earlier one is printed
  // first. The builder asks the person to fix the boxes; this is what a
  // recruiter sees until they do. Dates that cannot be read print as typed.
  if (safeStart && safeEnd && endsBeforeStart(start, end)) return `${safeEnd} – ${safeStart}`;
  if (safeStart && safeEnd) return `${safeStart} – ${safeEnd}`;
  return safeStart || safeEnd || "";
};

export const compactContact = (items: Array<string | undefined | null>) =>
  items
    .map((item) => item?.trim())
    .filter((item): item is string => Boolean(item))
    .join(" • ");

/**
 * Users often store URLs without a scheme ("linkedin.com/in/x", "www.site.com").
 * A PDF/HTML link with a scheme-less href is dead or treated as relative —
 * prepend https:// unless an explicit scheme is already present.
 */
export const normalizeHref = (value?: string): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};
