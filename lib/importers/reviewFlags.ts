/**
 * "Check this": what the import review should point at (5A, 2026-12-20).
 *
 * The parser reads a CV by rules and is sometimes wrong. Until now a wrong
 * field looked exactly like a right one: on a made-up two-column CV a skill
 * became a job title and nothing on the screen said to doubt it. Import is
 * the path people finish most often (86% keep going), so what it gets wrong
 * goes out under their name.
 *
 * This module never changes a value. It reads what was imported and says
 * where it is not sure, each time with a reason a person can act on. Two
 * kinds of flag:
 *
 *   field flags  on one field or one entry ("experience.0.role"), drawn
 *                beside it as "Check this" with the reason;
 *   file flags   about the whole file (two columns woven together, a scan,
 *                a lot of text that could not be placed), drawn first.
 *
 * Rules for a new flag:
 *   - It describes the DOCUMENT ("this line reads like a page title"), never
 *     the person, and never claims the value is wrong: it asks for a look.
 *   - It needs a sign that is rare in a correct import. A flag on every field
 *     is no flag; `scripts/import-accuracy.cjs` counts false flags.
 *   - Its reason is a code on the closed list below. The code, never the
 *     text, is what analytics may count.
 *
 * Pure: no store, no DOM. `reviewFlags.test.ts` and the accuracy script run it.
 */
import type { CvData } from "../types/cv";
import type { ParsedDocument } from "./adapter";
import { endsBeforeStart } from "../utils/dateOrder";

export const FIELD_FLAG_REASONS = [
  "name_is_page_title",
  "name_unusual",
  "email_malformed",
  "phone_not_a_number",
  "read_from_scan",
  "reworded_to_list",
  "headline_from_job",
  "one_of_two_missing",
  "title_reads_like_sentence",
  "employer_is_a_label",
  "no_dates",
  "end_before_start",
  "month_may_be_filled_in",
  "no_achievements",
  "school_and_degree_swapped",
  "reads_like_a_sentence",
  "from_two_columns",
  "employer_has_place",
  "name_missing",
] as const;
export type FieldFlagReason = (typeof FIELD_FLAG_REASONS)[number];

export const FILE_FLAG_REASONS = ["two_columns", "scan", "much_unplaced", "sections_not_found"] as const;
export type FileFlagReason = (typeof FILE_FLAG_REASONS)[number];

export type FieldFlag = {
  /** "personal.email", "experience.0" (the whole entry), "experience.0.role", "skills.3". */
  path: string;
  reason: FieldFlagReason;
  /** One sentence for the person. Says what was seen and what to do. */
  message: string;
};

export type FileFlag = { reason: FileFlagReason; title: string; message: string };

export type ReviewFlags = { fields: FieldFlag[]; file: FileFlag[] };

type Mapped = Partial<CvData>;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);

const PAGE_TITLE_RE = /^(curriculum\s+vitae|resume|résumé|c\.?\s?v\.?|bio[-\s]?data|personal\s+(profile|details)|profile)$/i;
const LABEL_RE = /^(responsibilities|duties|key\s+(responsibilities|achievements)|achievements|role|job\s+description|tasks)\s*:?$/i;
const SCHOOL_WORD_RE = /\b(university|college|school|institute|academy|polytechnic)\b/i;
const DEGREE_WORD_RE = /\b(bachelor|master|diploma|degree|b\.?\s?sc|m\.?\s?sc|b\.?\s?a|m\.?\s?a|b\.?\s?com|m\.?\s?com|b\.?\s?tech|m\.?\s?tech|mba|bba|phd|matric|certificate|higher\s+secondary|intermediate|iti)\b/i;

/** A date the checker's AI filled in as "2019-01" where the CV may have said only "2019". */
const ISO_JANUARY_RE = /^\d{4}-01$/;

export function reviewFlags(parsed: ParsedDocument, cv: Mapped): ReviewFlags {
  const fields: FieldFlag[] = [];
  const file: FileFlag[] = [];
  const add = (path: string, reason: FieldFlagReason, message: string) => {
    if (!fields.some((f) => f.path === path && f.reason === reason)) fields.push({ path, reason, message });
  };

  const interleaved = parsed.layout?.interleaved === true;
  const unplaced = (parsed.unplaced ?? []).filter((l) => l.trim());

  /* ── The whole file ───────────────────────────────────────────────────── */
  if (interleaved) {
    file.push({
      reason: "two_columns",
      title: "This CV looks like it has two columns",
      message:
        "The file's lines came out with the two columns mixed together, so some text may be under the wrong heading: a skill as a job title, a date beside the wrong job. Check each entry against your CV, move anything that is in the wrong section, and copy what is missing from the list of text we could not place.",
    });
  }
  if (parsed.viaOcr) {
    file.push({
      reason: "scan",
      title: "This PDF was a scan",
      message:
        "The text was read from the page images, so a letter or a digit can be misread (l and 1, O and 0). Check every field against your CV, your email address and phone number first.",
    });
  }
  const placedSomething =
    (cv.experience?.length ?? 0) + (cv.education?.length ?? 0) + (cv.skills?.length ?? 0) + (cv.languages?.length ?? 0) > 0;
  if (unplaced.length >= 6 || (unplaced.length >= 3 && !placedSomething)) {
    file.push({
      reason: "much_unplaced",
      title: `${unplaced.length} lines of this file could not be placed`,
      message:
        "They are listed under “Text we could not place” and will not be imported. Copy what you need and add it in the builder.",
    });
  }

  // Nearly every CV has work, education and skills. One of them coming out
  // empty while the others were found usually means its heading was not
  // recognised and its lines went somewhere else.
  const found = {
    "work experience": (cv.experience?.length ?? 0) > 0,
    education: (cv.education?.length ?? 0) > 0,
    skills: (cv.skills?.length ?? 0) > 0,
  };
  const missing = Object.entries(found).filter(([, has]) => !has).map(([name]) => name);
  if (missing.length > 0 && missing.length < 3 && !parsed.viaDescription) {
    const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} or ${missing[missing.length - 1]}`;
    file.push({
      reason: "sections_not_found",
      title: `No ${list} found in this file`,
      message: `If your CV has ${missing.length === 1 ? "that section" : "those sections"}, its heading was not recognised: the lines may be inside another entry below, or in the text we could not place. Move them to the right section, or add them in the builder.`,
    });
  }

  /* ── Name and contact ─────────────────────────────────────────────────── */
  const p = cv.personal;
  if (p) {
    const name = [p.firstName, p.lastName].filter(Boolean).join(" ").trim();
    if (!name) {
      add("personal.firstName", "name_missing", "No name was read from this file. Type your name here; if another box below holds it, clear that box.");
    } else if (PAGE_TITLE_RE.test(name)) {
      add("personal.firstName", "name_is_page_title", `“${name}” reads like the page's title, not a name. Type your name here.`);
    } else if (name && (/[\d@]/.test(name) || words(name).length > 5)) {
      add("personal.firstName", "name_unusual", "This does not read like a name (it has a digit, an @ or more than five words). Check it.");
    } else if (parsed.viaOcr && !/(^|\s)\p{Lu}/u.test(name)) {
      // 5C checks: the English model turns a name line in Arabic (or any
      // script it does not know) into a few lower-case letters, and that
      // line became the name. A name read correctly starts with a capital.
      add("personal.firstName", "read_from_scan", "Read from a scan, and this does not look like a name. A name written in Arabic or another script cannot be read from a scan: type yours here.");
    }
    const email = (p.email ?? "").trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      add("personal.email", "email_malformed", "This is not a complete email address. Check it against your CV.");
    }
    const phone = (p.phone ?? "").trim();
    if (phone) {
      const digits = phone.replace(/\D/g, "");
      const yearPair = /^(19|20)\d{2}\s*[-–—]\s*(19|20)\d{2}$/.test(phone);
      if (digits.length < 7 || yearPair || /[A-Za-z]{3,}/.test(phone)) {
        add("personal.phone", "phone_not_a_number", `“${phone}” does not read like a phone number. Replace it with yours.`);
      }
    }
    if (parsed.viaOcr) {
      if (email) add("personal.email", "read_from_scan", "Read from a scan: check every letter and dot.");
      if (phone) add("personal.phone", "read_from_scan", "Read from a scan: check every digit.");
    }
    // A UAE detail put into the builder's own words.
    const labels: Record<string, string> = {
      visaStatus: "visa status",
      availability: "notice period",
      drivingLicense: "driving licence",
    };
    for (const [key, written] of Object.entries(parsed.uaeRaw ?? {})) {
      const now = (p as unknown as Record<string, string | undefined>)[key];
      if (!written || !now || !labels[key]) continue;
      // "30 days" → "30 days notice", "UAE light vehicle" → "Light Vehicle":
      // the same words with one added or dropped is not a rewording worth a
      // flag. "Husband's visa" → "Family sponsorship" is.
      const tokens = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]+/g) ?? []);
      const a = tokens(written);
      const b = tokens(now);
      const within = (x: Set<string>, y: Set<string>) => [...x].every((t) => y.has(t));
      if (within(a, b) || within(b, a)) continue;
      add(
        `personal.${key}`,
        "reworded_to_list",
        `Your CV says “${written}”. We matched it to “${now}” from the builder's list. Change it if that is not what you meant.`,
      );
    }
    // A headline the file did not have.
    if ((p.headline ?? "").trim() && !(parsed.contact?.headline ?? "").trim()) {
      add(
        "personal.headline",
        "headline_from_job",
        "Your CV has no headline, so we used your most recent job title. Change it to the job you want next, or clear it.",
      );
    }
  }

  /* ── Work experience ──────────────────────────────────────────────────── */
  (cv.experience ?? []).forEach((e, i) => {
    const at = `experience.${i}`;
    const role = (e.role ?? "").trim();
    const company = (e.company ?? "").trim();
    if (interleaved) {
      add(at, "from_two_columns", "From a two-column file: check that the title, employer, dates and achievements belong together.");
    }
    if (Boolean(role) !== Boolean(company)) {
      add(
        role ? `${at}.company` : `${at}.role`,
        "one_of_two_missing",
        role ? "No employer was read for this role. Add it, or use “Role ↔ Company” if the title is really the employer." : "No job title was read for this employer. Add it.",
      );
    }
    if (role && (words(role).length >= 9 || role.length > 70 || /\(\s*from\b|\b(19|20)\d{2}\b/i.test(role) || /,.*,/.test(role))) {
      add(`${at}.role`, "title_reads_like_sentence", "This is long for a job title and may hold the employer, the city or the dates as well. Keep only the title here.");
    }
    if (company && !(e.location ?? "").trim() && /,\s*[A-Z][a-z]{2,}(?:\s[A-Z][a-z]+)?$/.test(company) && !/,\s*(LLC|Ltd|Inc|FZE|FZCO|FZ|Co|Group|PJSC|WLL)\.?$/i.test(company)) {
      add(`${at}.company`, "employer_has_place", "The employer's name ends with what may be a city. If it is, move it to the City box.");
    }
    if (company && LABEL_RE.test(company)) {
      add(`${at}.company`, "employer_is_a_label", `“${company}” is a label from the file, not an employer. Replace it with the employer's name.`);
    }
    if (!(e.startDate ?? "").trim()) {
      add(`${at}.startDate`, "no_dates", "No dates were read for this role. Add when it started.");
    } else if (!e.isCurrent && endsBeforeStart(e.startDate, e.endDate)) {
      add(`${at}.endDate`, "end_before_start", "The end is earlier than the start. Check both dates.");
    }
    for (const key of ["startDate", "endDate"] as const) {
      if (ISO_JANUARY_RE.test((e[key] ?? "").trim())) {
        add(`${at}.${key}`, "month_may_be_filled_in", "This date has January in it. If your CV gives only the year, delete the month: it will be printed.");
      }
    }
    if (!(e.bullets ?? []).some((b) => b.trim())) {
      add(at, "no_achievements", "No achievements were read under this role. If your CV has some, they may be under another role or in the text we could not place.");
    }
  });

  /* ── Education ────────────────────────────────────────────────────────── */
  (cv.education ?? []).forEach((e, i) => {
    const at = `education.${i}`;
    const degree = (e.degree ?? "").trim();
    const school = (e.school ?? "").trim();
    if (interleaved) add(at, "from_two_columns", "From a two-column file: check that the qualification, the school and the years belong together.");
    if (Boolean(degree) !== Boolean(school)) {
      // On the entry, not on the empty box: the one line that was read may
      // itself be in the wrong box.
      add(at, "one_of_two_missing", degree ? "Only a qualification was read here, no school. Add the school, and check that the qualification is not the school's name." : "Only a school was read here, no qualification. Check that this is the school and not the qualification, and add the other.");
    } else if (degree && school && SCHOOL_WORD_RE.test(degree) && !SCHOOL_WORD_RE.test(school) && !DEGREE_WORD_RE.test(degree)) {
      add(at, "school_and_degree_swapped", "The qualification reads like a school's name. If the two are the wrong way round, use “School ↔ Degree”.");
    }
    for (const key of ["startDate", "endDate"] as const) {
      if (ISO_JANUARY_RE.test((e[key] ?? "").trim())) {
        add(`${at}.${key}`, "month_may_be_filled_in", "This date has January in it. If your CV gives only the year, delete the month.");
      }
    }
    if (endsBeforeStart(e.startDate, e.endDate)) add(`${at}.endDate`, "end_before_start", "The end is earlier than the start. Check both years.");
  });

  /* ── Lists ────────────────────────────────────────────────────────────── */
  (cv.skills ?? []).forEach((s, i) => {
    const name = (s.name ?? "").trim();
    if (words(name).length > 6 || name.length > 60 || /[.!?]$/.test(name)) {
      add(`skills.${i}`, "reads_like_a_sentence", "This reads like a sentence, not a skill. Shorten it, move it or remove it.");
    }
  });
  (cv.languages ?? []).forEach((l, i) => {
    const name = (l.name ?? "").trim();
    if (words(name).length > 3 || /\d/.test(name)) {
      add(`languages.${i}`, "reads_like_a_sentence", "This does not read like a language. Move it or remove it.");
    }
  });
  (cv.certifications ?? []).forEach((c, i) => {
    const name = (c.name ?? "").trim();
    if (words(name).length > 14 || /[.!?]$/.test(name)) {
      add(`certifications.${i}`, "reads_like_a_sentence", "This reads like a sentence, not a certificate's name. Shorten it, move it or remove it.");
    }
  });

  return { fields, file };
}

/** The flags for one field, or for an entry and the fields inside it. */
export function flagsAt(flags: ReviewFlags, path: string): FieldFlag[] {
  return flags.fields.filter((f) => f.path === path);
}

/** The whole-entry flags plus how many of its fields are flagged ("experience.0"). */
export function flagsUnder(flags: ReviewFlags, path: string): FieldFlag[] {
  return flags.fields.filter((f) => f.path === path || f.path.startsWith(`${path}.`));
}

/**
 * The UAE details the FILE held, as the banner lists them: exactly what was
 * mapped, in the review's own field names, nothing else. A detail the person
 * has since cleared in the review is not on the list.
 */
export function uaeDetailsFound(personal: Mapped["personal"]): string[] {
  if (!personal) return [];
  return [
    personal.visaStatus?.trim() && `Visa status: ${personal.visaStatus.trim()}`,
    personal.availability?.trim() && `Notice period: ${personal.availability.trim()}`,
    personal.drivingLicense?.trim() && `Driving licence: ${personal.drivingLicense.trim()}`,
    personal.nationality?.trim() && `Nationality: ${personal.nationality.trim()}`,
    personal.dateOfBirth?.trim() && `Date of birth: ${personal.dateOfBirth.trim()}`,
  ].filter((x): x is string => Boolean(x));
}
