import { SUMMARY_WORDS } from "./summaryGuidance";
// ─── SANITIZERS ───
// Each field has two variants:
//   sanitizeXxxLive(value)  — runs on every keystroke; strips invalid characters
//                             only. Preserves trailing space and consecutive
//                             spaces so the user can type naturally.
//   sanitizeXxx(value)      — runs on blur / submit; full clean (trim + collapse
//                             consecutive whitespace + strip invalid chars).
//
// What a field keeps (detail sweep 2026-12, F04). These filters exist to keep
// stray symbols, emoji and markup out of a CV, not to edit what a person
// means. Until 2026-12 they also removed characters people type on purpose,
// with no message: "Staff Nurse (ICU)" lost its brackets, "C# / C++ Developer"
// its # and +, "B.Sc. (Hons)" its brackets, "Filipino/Canadian (dual)" its
// slash, and a name typed on a phone lost its apostrophe (phones type the
// curly one). Every name-like field now keeps the punctuation people use in
// it; a character joins a list below with a line in sanitize.test.ts. A file
// imported into the builder never went through these filters, so the
// templates, the PDF and the Word file already print all of these characters.

const tidy = (value: string) => value.replace(/\s{2,}/g, " ").trim();
/**
 * Remove what `notAllowed` matches. \p{M} is in every list so that names in
 * Devanagari, Thai or vowelled Arabic keep their marks; the variation
 * selectors an emoji leaves behind are marks too, so they go first.
 */
const strip = (value: string, notAllowed: RegExp) =>
  value.replace(/[\uFE00-\uFE0F]/g, "").replace(notAllowed, "");

export function sanitizeEmail(value: string): string {
  return value.replace(/\s/g, "").toLowerCase();
}
export const sanitizeEmailLive = sanitizeEmail;

/** A person's name: "Al-Mansoori", "O’Brien", "Maria (Mary)", "Smith, RN", "John 3rd". */
export function sanitizeNameLive(value: string): string {
  return strip(value, /[^\p{L}\p{M}\d\s\-'’.,()]/gu);
}
export function sanitizeName(value: string): string {
  return tidy(sanitizeNameLive(value));
}

/** Nationality: "Filipino/Canadian (dual)", "Trinidad & Tobago". No digits. */
export function sanitizeNationalityLive(value: string): string {
  return strip(value, /[^\p{L}\p{M}\s\-'’.,()/&]/gu);
}
export function sanitizeNationality(value: string): string {
  return tidy(sanitizeNationalityLive(value));
}

export function sanitizePhoneLive(value: string): string {
  return value.replace(/[^0-9+() \-]/g, "");
}
export function sanitizePhone(value: string): string {
  return sanitizePhoneLive(value).trim();
}

/**
 * Job title, headline, degree, field of study: "Staff Nurse (ICU) - Level 2",
 * "C# / C++ Developer", "B.Sc. (Hons)", "Accountant | ACCA", "Master’s: Finance".
 */
export function sanitizeJobTitleLive(value: string): string {
  return strip(value, /[^\p{L}\p{M}\d\s\-'’.,()&/#+:|–—]/gu);
}
export function sanitizeJobTitle(value: string): string {
  return tidy(sanitizeJobTitleLive(value));
}

/** Employer or school: "A/S Care+ Group #2", "Yahoo!", "Moody’s". */
export function sanitizeCompanyNameLive(value: string): string {
  return strip(value, /[^\p{L}\p{M}\d\s\-'’.,()&/#+:|–—!]/gu);
}
export function sanitizeCompanyName(value: string): string {
  return tidy(sanitizeCompanyNameLive(value));
}

/** City, country: "Ras Al Khaimah (RAK)", "Dubai / Abu Dhabi", "Xi’an". */
export function sanitizeLocationLive(value: string): string {
  return strip(value, /[^\p{L}\p{M}\d\s\-'’.,()/&]/gu);
}
export function sanitizeLocation(value: string): string {
  return tidy(sanitizeLocationLive(value));
}

export function sanitizeURL(value: string): string {
  const trimmed = value.replace(/\s/g, "");
  if (trimmed && !/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}
export const sanitizeURLLive = (value: string) => value.replace(/\s/g, "");

export function sanitizeSkillLive(value: string): string {
  return value.replace(/[^\p{L}\d\s\-+#.&()/]/gu, "");
}
export function sanitizeSkill(value: string): string {
  return sanitizeSkillLive(value).replace(/\s{2,}/g, " ").trim();
}

export function sanitizePlainTextLive(value: string): string {
  return value
    .replace(/[^\S\n\t]/g, " ")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}
export function sanitizePlainText(value: string): string {
  return sanitizePlainTextLive(value).replace(/\n{3,}/g, "\n\n").trim();
}

export function sanitizeYear(value: string): string {
  return value.replace(/[^0-9]/g, "").slice(0, 4);
}
export const sanitizeYearLive = sanitizeYear;

export function sanitizeGrade(value: string): string {
  let result = "";
  let hasDecimal = false;
  for (const ch of value) {
    if (ch >= "0" && ch <= "9") {
      result += ch;
    } else if (ch === "." && !hasDecimal) {
      hasDecimal = true;
      result += ch;
    }
  }
  return result;
}
export const sanitizeGradeLive = sanitizeGrade;

/** A language: "Arabic (Gulf)", "Hindi/Urdu". No digits. */
export function sanitizeLanguageNameLive(value: string): string {
  return strip(value, /[^\p{L}\p{M}\s\-'’.,()/&]/gu);
}
export function sanitizeLanguageName(value: string): string {
  return tidy(sanitizeLanguageNameLive(value));
}

// ─── VALIDATORS (return error string or null) ───

export function validateEmail(value: string): string | null {
  if (!value) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return "Please enter a valid email address";
  }
  return null;
}

export function validateURL(value: string): string | null {
  if (!value) return null;
  if (!/^https?:\/\/.+\..+/.test(value)) {
    return "This should look like www.yourportfolio.com";
  }
  return null;
}

export function validateLinkedIn(value: string): string | null {
  if (!value) return null;
  if (!value.includes("linkedin.com/in/")) {
    return "This should look like linkedin.com/in/yourname";
  }
  return null;
}

export function validateYear(value: string): string | null {
  if (!value) return null;
  if (!/^\d{4}$/.test(value)) {
    return "Please enter a valid year (e.g. 2019)";
  }
  const year = parseInt(value, 10);
  const maxYear = new Date().getFullYear() + 2;
  if (year < 1950 || year > maxYear) {
    return "Please enter a valid year (e.g. 2019)";
  }
  return null;
}

export function validateYearRange(
  startYear: string,
  endYear: string,
): string | null {
  if (!startYear || !endYear) return null;
  if (parseInt(endYear, 10) < parseInt(startYear, 10)) {
    return "End year cannot be before start year";
  }
  return null;
}

export function validateGrade(value: string): string | null {
  if (!value) return null;
  const num = parseFloat(value);
  if (isNaN(num) || num < 0 || num > 100) {
    return "Please enter a valid grade or GPA";
  }
  return null;
}

export function validateSummaryLength(value: string): string | null {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length > 0 && words.length < SUMMARY_WORDS.min) {
    return `Your summary is quite short. Aim for at least ${SUMMARY_WORDS.min} words.`;
  }
  if (words.length > SUMMARY_WORDS.max) {
    return `Your summary is too long. UAE recruiters prefer under ${SUMMARY_WORDS.max} words.`;
  }
  return null;
}
