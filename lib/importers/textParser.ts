// Heuristic plain-text → ParsedDocument parser.
// Shared by PDF adapter (after text extraction) and LinkedIn paste adapter.
//
// Design goals
// ------------
// 1. Round-trip our own exports cleanly. The PDF and DOCX exports produced by
//    makemycv.ae must re-import with no data loss when the user uploads them
//    back into the builder. That is the user-trust commitment.
// 2. Best-effort on third-party CVs. Heuristics handle common layouts but
//    can't beat a Claude-grade parser for arbitrary input — that's a
//    deliberate trade-off to keep imports instant and free.
//
// Strategy
// --------
// * Section detection is a single keyword regex per section name, applied to
//   short lines only (section headings are never long sentences).
// * Contact data is harvested in a sweep over the first ~30 lines, in any
//   order — email/phone/url patterns are unambiguous enough to spot anywhere
//   in the header block.
// * Experience and education use a state machine that walks the section's
//   lines and folds dates, locations and bullet markers into entries.

import type {
  ParsedDocument,
  ParsedExperience,
  ParsedEducation,
  ParsedCertification,
  ParsedLanguage,
  ParsedProject,
  ParsedUaeFields,
} from "./adapter";
import type { CanonicalLanguageLevel } from "../store/migrate";
import {
  normalizeAvailability,
  normalizeDrivingLicence,
  normalizeVisaStatus,
} from "../data/uaeOptions";

// ── Token patterns ───────────────────────────────────────────────────────────

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?:\+?\d[\d\s\-().]{6,}\d)/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([\w%-]+)/i;
// URL with explicit protocol/www. Used for stricter detection (e.g. when
// deciding whether a line is "mostly a URL").
const GENERIC_URL_RE = /\b(?:https?:\/\/|www\.)[\w./%?=&#-]+\b/i;
// Bare-domain pattern — our templates strip http/www from displayed URLs.
// Matches "example.com", "my-portfolio.io", "linkedin.com/in/me" etc.
const BARE_DOMAIN_RE =
  /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}\b(?:\/[\w./%?=&#-]*)?/i;

const MONTH_NAMES =
  "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
// Word boundaries around month names are load-bearing: without them "Mar"
// matched inside "Marketing", so "Marketing Director" parsed as "keting
// Director" and the phantom date stole the entry's startDate slot
// (baseline bug exposed by __fixtures__/two-column-interleaved.txt).
// Numeric month/year forms ("01/2024", "01-2024", ISO "2024-01") are as common
// on real CVs as "Jan 2024", and matching only the bare year threw the month
// away — "01/2024 - 12/2024" collapsed to two indistinguishable "2024" tokens.
// ORDER IS LOAD-BEARING: alternation is first-match-wins at each position, so
// both numeric forms must precede the bare-year alternative or "2024-01" would
// match as the year "2024" and strand the month.
//
// A plain year RANGE is untouched by the numeric alternatives: "2019-2024"
// can't start the MM form (neither `0?[1-9]` nor `1[0-2]` consumes "2019"
// before a separator) and can't start the ISO form (nothing follows "2019"
// but a separator and another 4-digit year), so it still yields two years.
const ISO_MONTH = "\\b(?:19|20)\\d{2}-(?:0[1-9]|1[0-2])\\b";
const NUMERIC_MONTH_YEAR = "\\b(?:0?[1-9]|1[0-2])[/-](?:19|20)\\d{2}\\b";
// Session 7: Arabic month names, Gregorian (يناير … ديسمبر, with the common
// spelling variants) and Levantine / Iraqi (كانون الثاني … كانون الأول), each
// only WITH a year — "آب" or "أيار" alone is too short to trust. `\b` is
// ASCII-only, so the boundary is "no Arabic letter before / after". The
// token is kept as written; the builder's date field is free text.
const ARABIC_MONTH_NAMES =
  "يناير|فبراير|مارس|أبريل|ابريل|إبريل|مايو|يونيو|يونيه|يوليو|يوليه|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر" +
  "|كانون الثاني|شباط|آذار|اذار|نيسان|أيار|ايار|حزيران|تموز|آب|اب|أيلول|ايلول|تشرين الأول|تشرين الاول|تشرين الثاني|كانون الأول|كانون الاول";
const ARABIC_LETTER = "\\u0621-\\u064A\\u0671-\\u06D3";
const ARABIC_MONTH_YEAR =
  `(?<![${ARABIC_LETTER}])(?:${ARABIC_MONTH_NAMES})(?![${ARABIC_LETTER}])` +
  `[\\s،,]*(?:\\d{4}|[\\u0660-\\u0669]{4}|[\\u06F0-\\u06F9]{4})`;
const DATE_TOKEN_RE = new RegExp(
  `${ARABIC_MONTH_YEAR}` +
    `|\\b(?:${MONTH_NAMES})\\b[\\s.,]*\\d{4}` +
    `|${ISO_MONTH}` +
    `|${NUMERIC_MONTH_YEAR}` +
    `|\\b(?:${MONTH_NAMES})\\b` +
    `|\\b(?:19|20)\\d{2}\\b`,
  "gi",
);
// "to date" (two words) is how UAE CVs most often write an open-ended role —
// "Jan 2020 – to date", "March 2022 to date" — and it was the one spelling this
// pattern missed, so those entries imported with isCurrent: false. The
// negative lookbehind keeps "up to date" out: an unmarked bullet like "Kept
// inventory records up to date" can reach the header path on two-column PDFs
// (where pdf.js drops the bullet glyph), and must not mark the role current.
//
// Session 7: the Arabic open-ended forms — "حتى الآن" / "إلى الآن" / "لغاية
// الآن" ("until now"), "حتى تاريخه" ("to date"), "حالياً" ("currently"). Bare
// "الآن" ("now") is left out: it is an ordinary word in a bullet.
const PRESENT_RE =
  /\b(?:present|current|now|ongoing|till\s+date|(?<!\bup\s)to\s+date|todate)\b|(?<![ء-ي])(?:(?:حتى|إلى|الى|لغاية)\s+(?:الآن|الان|تاريخه)|حالياً|حاليًا|حاليا)(?![ء-ي])/i;

const BULLET_PREFIX_RE = /^[\s]*[•·●◦▪■*\-–—›▸▶►★▎]\s+/;
const NUMBERED_BULLET_RE = /^\s*\d+[.)]\s+/;

const DEGREE_KEYWORDS_RE =
  /\b(bachelor|master|m\.?b\.?a|b\.?b\.?a|b\.?sc|m\.?sc|b\.?eng|m\.?eng|ph\.?d|doctorate|associate|diploma|certificate|hnd|gcse|a[-\s]?levels?|b\.?a\b|m\.?a\b|b\.?s\b|m\.?s\b|llb|llm|md|engineer(ing)?)\b/i;

const COUNTRY_HINTS = [
  "uae",
  "united arab emirates",
  "ksa",
  "saudi",
  "egypt",
  "jordan",
  "lebanon",
  "qatar",
  "bahrain",
  "kuwait",
  "oman",
  "india",
  "pakistan",
  "bangladesh",
  "sri lanka",
  "philippines",
  "nepal",
  "uk",
  "united kingdom",
  "usa",
  "united states",
  "canada",
  "australia",
];

/**
 * A whole line that is a Gulf / Levant city in Arabic, optionally followed by
 * its country ("دبي", "أبوظبي، الإمارات"). Whole-line only — unlike the Latin
 * hints, which match inside a line — so an Arabic bullet that mentions Dubai
 * is never taken for a location. Session 7 (E11.R2): our own Arabic-first
 * export prints the role's city on its own line, and it became a bullet.
 */
const ARABIC_CITIES =
  "دبي|أبو ?ظبي|ابو ?ظبي|الشارقة|عجمان|الفجيرة|رأس الخيمة|راس الخيمة|أم القيوين|ام القيوين|العين|الرياض|جدة|الدمام|الخبر|الدوحة|الكويت|المنامة|مسقط|عمّان|عمان|بيروت|القاهرة|الإسكندرية|دمشق|بغداد";
const ARABIC_COUNTRIES =
  "الإمارات(?: العربية المتحدة)?|الامارات(?: العربية المتحدة)?|السعودية|المملكة العربية السعودية|قطر|الكويت|البحرين|عُمان|عمان|الأردن|لبنان|مصر|سوريا|العراق";
const ARABIC_LOCATION_RE = new RegExp(
  `^(?:${ARABIC_CITIES})(?:\\s*[،,]\\s*(?:${ARABIC_COUNTRIES}))?$`,
);

const CITY_HINTS = [
  "dubai",
  "abu dhabi",
  "sharjah",
  "ajman",
  "fujairah",
  "ras al khaimah",
  "umm al quwain",
  "al ain",
  "riyadh",
  "jeddah",
  "doha",
  "kuwait city",
  "manama",
  "muscat",
  "amman",
  "beirut",
  "cairo",
  "alexandria",
  "karachi",
  "lahore",
  "islamabad",
  "mumbai",
  "delhi",
  "new delhi",
  "bangalore",
  "bengaluru",
  "chennai",
  "hyderabad",
  "kolkata",
  "london",
  "manchester",
  "birmingham",
  "edinburgh",
  "new york",
  "san francisco",
  "los angeles",
  "boston",
  "chicago",
  "seattle",
  "toronto",
  "vancouver",
  "montreal",
  "sydney",
  "melbourne",
];

// ── Section header detection ─────────────────────────────────────────────────

const SECTION_PATTERNS: Array<{ key: string; re: RegExp }> = [
  {
    key: "summary",
    // "Personal Profile" / "Personal Summary" are summary headings, and until
    // now they matched NOTHING — only "personal statement" was listed — so the
    // summary underneath fell into the previous section (or, at the top of a
    // CV, into unplaced). Listed here so the summary pattern claims them
    // BEFORE the "personal" pattern below is reached.
    re: /^(?:professional\s+)?(?:summary|profile|objective|about(?:\s*me)?|personal\s+(?:statement|profile|summary)|career\s+(?:summary|objective|profile))$/i,
  },
  {
    key: "experience",
    re: /^(?:work\s+|professional\s+|career\s+)?(?:experience|employment(?:\s+history)?|work\s+history|career\s+history|professional\s+background)$/i,
  },
  {
    key: "education",
    re: /^(?:education(?:al\s+background)?|academic(?:\s+background|\s+history|\s+qualifications?)?|qualifications?)$/i,
  },
  {
    key: "skills",
    re: /^(?:skills|key\s+skills|technical\s+skills|core\s+(?:competenc(?:ies|y)|skills)|competenc(?:ies|y)|expertise|areas?\s+of\s+expertise|professional\s+skills)$/i,
  },
  { key: "languages", re: /^languages?(?:\s+spoken|\s+known)?$/i },
  {
    key: "certifications",
    // "Licences and Certifications" (British spelling, joined pairs) was not a
    // heading until 5A: its lines fell into the section above it.
    re: /^(?:(?:professional\s+)?(?:certif(?:ications?|icates?)|licen[sc](?:es?|ures?)|accreditations?|trainings?)(?:\s*(?:and|&|\/)\s*(?:certif(?:ications?|icates?)|licen[sc](?:es?|ures?)|accreditations?|trainings?|courses?))?|professional\s+development|courses?\s*(?:and|&)\s*certifications?)$/i,
  },
  {
    key: "projects",
    re: /^(?:projects?|portfolio|side\s+projects?|key\s+projects?|notable\s+projects?)$/i,
  },
  // UAE / South Asian CVs almost always carry this block (DOB, nationality,
  // marital status, visa, licence). It matched no pattern, so `currentSection`
  // stayed on whatever came before it — usually Skills — and every line under
  // it became a phantom skill ("Nationality: Indian"). Labeled lines are
  // consumed by harvestUaeFields; the rest goes to `unplaced` for the review
  // screen rather than polluting a content section.
  //
  // Deliberately NOT "personal profile"/"personal statement"/"personal
  // summary": those are summary headings, claimed by the summary pattern
  // above (which is matched first).
  {
    key: "personal",
    re: /^(?:additional\s+)?personal\s+(?:details?|information|info|data|particulars)$/i,
  },
  // A sidebar's "Contact" heading (5B, 2026-12-20). Until it was a section,
  // the email, phone and city under it went to whatever section came before:
  // read column by column, a sidebar after Education became two more
  // "schools". Its lines are read as contact details wherever they stand
  // (harvestContactSections); what is left goes to `unplaced`.
  {
    key: "contact",
    re: /^(?:contact(?:\s+(?:details?|information|info|me))?|get\s+in\s+touch|reach\s+me)$/i,
  },
];

/** Section keys whose heading does NOT end the contact block. "Personal
 *  Details" often sits directly under the name with the email/phone lines
 *  beneath it, so treating it as a hard stop would truncate contact
 *  harvesting — the exact behaviour that existed before it became a section
 *  at all. Every other heading still ends the header block. */
const CONTACT_TRANSPARENT_SECTIONS = new Set(["personal", "contact"]);

function normalizeHeader(line: string): string {
  return line.trim().replace(/[:\-_=*•·]+$/, "").trim();
}

/**
 * Collapse letter-spaced headings so tracked/spaced section titles still
 * match SECTION_PATTERNS. Designed CV templates — including our own PDF
 * export — render headings with letter-spacing, which pdf.js re-emits as
 * "E X P E R I E N C E" / "S U M M A RY" (glyph gaps become spaces, and
 * kerning makes the splits uneven: "E D U C AT I O N"). Without this,
 * every section of our own exported PDF landed in `unplaced` and imports
 * shrank to contact-only (Part 5 funnel audit, 2026-08-04).
 *
 * The collapsed form is ONLY tested against the known heading patterns, so
 * a false collapse of a genuine content line can never misfile text — it
 * simply fails the match like any other non-heading.
 */
function despaceIfLetterSpaced(line: string): string | null {
  const tokens = line.split(/\s+/);
  if (tokens.length < 3) return null;
  const avg = tokens.reduce((n, t) => n + t.length, 0) / tokens.length;
  if (avg > 2.6) return null;
  if (!tokens.every((t) => /^[A-Za-z&]+$/.test(t))) return null;
  return tokens.join("");
}

/**
 * A line that marks a column of a CV: a section heading, an email address, a
 * phone number or a LinkedIn address. pdfColumns.ts splits a page only when
 * each side of the gutter has one (5B).
 */
export function isColumnAnchorLine(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 60) return false;
  if (detectSection(t) !== null) return true;
  if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(t)) return true;
  if (/linkedin\.com\/in\//i.test(t) && !/\s/.test(t)) return true;
  return t.replace(/\D/g, "").length >= 9 && /^\+?\d[\d\s()-]+\d$/.test(t);
}

function detectSection(line: string): string | null {
  const trimmed = normalizeHeader(line);
  // Section headers are rarely longer than ~50 chars. Also reject lines with
  // sentence-ending punctuation — they're almost certainly body text.
  if (trimmed.length === 0 || trimmed.length > 50) return null;
  if (/[.!?]$/.test(trimmed)) return null;
  for (const { key, re } of SECTION_PATTERNS) {
    if (re.test(trimmed)) return key;
  }
  const despaced = despaceIfLetterSpaced(trimmed);
  if (despaced) {
    for (const { key, re } of SECTION_PATTERNS) {
      if (re.test(despaced)) return key;
    }
  }
  return null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function extractDates(text: string): string[] {
  const matches = text.match(DATE_TOKEN_RE) ?? [];
  return matches.map((d) => d.trim()).filter(Boolean);
}

function isBulletLine(line: string): boolean {
  return BULLET_PREFIX_RE.test(line) || NUMBERED_BULLET_RE.test(line);
}

function stripBulletPrefix(line: string): string {
  return line.replace(BULLET_PREFIX_RE, "").replace(NUMBERED_BULLET_RE, "").trim();
}

let placeHintRe: RegExp | null = null;
const PLACE_HINT_RE = {
  test(line: string): boolean {
    placeHintRe ??= new RegExp(
      `(?<![A-Za-z])(?:${[...CITY_HINTS, ...COUNTRY_HINTS].map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|")})(?![A-Za-z])`,
      "i",
    );
    return placeHintRe.test(line);
  },
};

function looksLikeLocation(line: string): boolean {
  if (!line || line.length > 80) return false;
  if (extractDates(line).length > 0) return false;
  // Whole words only (5B, 2026-12-20). As a bare substring, "uk" made a
  // place of "Omar Farouk" and "Mukesh Kumar", and "oman" of "Roman": the
  // name went into Location and the CV had no name.
  if (PLACE_HINT_RE.test(line)) return true;
  if (ARABIC_LOCATION_RE.test(line)) return true;
  // Generic "City, Country" / "City, ST" pattern with no obvious title words.
  if (/^[A-Za-z .'-]+,\s*[A-Za-z .'-]{2,}$/.test(line) && !/\b(at|the)\b/i.test(line)) {
    return true;
  }
  return false;
}

// Words that only ever JOIN two dates in a range. Stripped from the residue so
// "03-2019 to 07-2021" still reads as a date-only line.
const RANGE_CONNECTOR_RE =
  /\b(?:to|till|until|thru|through|and)\b|(?<![ء-ي])(?:إلى|الى|حتى|لغاية)(?![ء-ي])/gi;

function isDateOnlyLine(line: string): boolean {
  const dates = extractDates(line);
  if (dates.length === 0 && !PRESENT_RE.test(line)) return false;
  // Strip dates + range separators + "present" tokens — if very little is
  // left, the line is just a date.
  const residue = line
    .replace(DATE_TOKEN_RE, " ")
    .replace(PRESENT_RE, " ")
    .replace(RANGE_CONNECTOR_RE, " ")
    .replace(/[\s.,()\-–—|/]+/g, " ")
    .trim();
  // The length test alone is not enough once numeric dates are consumed whole.
  // "FAB 09/2019 - 05/2021" leaves the residue "FAB" — 3 chars — and would be
  // classed as a pure date line, which DELETES the employer: the header is
  // dropped, its bullets fold into the previous role, and its dates land on
  // the NEXT one via pendingDates. Short company and role abbreviations are
  // everywhere in UAE CVs (FAB, du, GE, PwC, IBM, HR, IT), so any surviving
  // word is proof the line carries more than a date.
  if (/[A-Za-zÀ-ɏ؀-ۿ]{2,}/.test(residue)) return false;
  return residue.length <= 3;
}

/**
 * Remove a separator left dangling at the end of a header line once the date
 * tail has been stripped out.
 *
 * "Senior Accountant – Al Futtaim Group – Jan 2020 to date" loses everything
 * after the final dash, and splitHeaderParts' SPACED_SEP needs whitespace on
 * BOTH sides of a dash — so the orphaned separator can no longer be split off
 * and rides into the company name as "Al Futtaim Group –". Same for a trailing
 * "at" ("Nurse at NMC Royal Hospital at Jan 2020 to date").
 */
function trimTrailingSeparator(text: string): string {
  return text.replace(/[\s]*(?:[|·•—–]+|-{1,2}|\bat\b)[\s]*$/i, "").trim();
}

// Pipe / middot / bullet are pure separators — they never appear inside a real
// word, so we split on them even when glued to adjacent text. PDF text
// extraction frequently drops the space before a pipe ("Role| Company"), which
// previously left role+company fused in one field (and seeded a broken
// headline). Dash and the word "at" still require surrounding whitespace so
// hyphenated words ("Co-founder") and "at" inside words stay intact.
const GLUED_SEP = /[|·•]/;
const SPACED_SEP = /\s+(?:—|–|-{1,2}|at)\s+/i;
// Combined splitter: pipe/middot/bullet with optional surrounding space, OR a
// space-delimited dash / "at".
const HEADER_SPLIT_RE = /\s*[|·•]\s*|\s+(?:—|–|-{1,2}|at)\s+/i;

function splitHeaderParts(text: string): string[] {
  let parts: string[];
  if (GLUED_SEP.test(text) || SPACED_SEP.test(text)) {
    parts = text.split(HEADER_SPLIT_RE);
    // DOCX-style "Role  Company" inside a part: also break on 2+ spaces.
    parts = parts.flatMap((p) => p.split(/[ \t]{2,}/));
  } else if (/[ \t]{2,}/.test(text)) {
    parts = text.split(/[ \t]{2,}/);
  } else {
    parts = [text];
  }
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

function looksLikeRole(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (t.length === 0) return false;
  // Role words common in UAE / global market.
  return /\b(manager|engineer|developer|designer|consultant|analyst|director|executive|officer|administrator|coordinator|specialist|associate|lead|head\s+of|chief|president|vice\s+president|vp\b|founder|owner|architect|supervisor|operator|technician|assistant|intern|trainee|sales|marketing|finance|hr|accountant|nurse|doctor|teacher|professor|driver|chef|writer|editor|producer|advisor)\b/i.test(
    t,
  );
}

function looksLikeCompany(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  // Common company suffixes in UAE / globally.
  return /\b(LLC|L\.L\.C|FZE|FZ\s?LLC|Ltd\.?|Limited|Inc\.?|Co\.?|Corp\.?|Company|Group|Holding|Trading|Enterprises|Solutions|Services|Technologies|Tech|Systems|Industries|International|Pvt\.?|Private)\b/i.test(
    t,
  );
}

// Brackets left empty once their dates are stripped: "(2018 - 2020)" became
// "(  -  )", whose " - " splitHeaderParts then read as a field separator, so
// the school came back as ")" and the degree as "…, Heriot-Watt University ("
// (D3, session 5 production matrix).
const EMPTY_BRACKETS_RE =
  /[([]\s*(?:[-–—/,.]+|to|till|until|thru|through)?\s*[)\]]/gi;

/** A header line with its dates, "present" token and the brackets that held
 *  them removed. Collapses 3+ whitespace to 2 so the DOCX-style two-space
 *  field separator survives for splitHeaderParts. */
function stripHeaderDates(line: string): string {
  return line
    .replace(DATE_TOKEN_RE, " ")
    .replace(PRESENT_RE, " ")
    .replace(EMPTY_BRACKETS_RE, " ")
    .replace(/[ \t]{3,}/g, "  ")
    .trim();
}

/** A header part with something readable in it — drops the "-" / "(" debris a
 *  stripped date range can leave between separators. */
function hasWordChar(part: string): boolean {
  // Any script: Arabic arrives as presentation forms (U+FB50–U+FEFF) from
  // our own PDF export, which the usual [؀-ۿ] range does not cover.
  return /[\p{L}\p{N}]/u.test(part);
}

/**
 * D1 (session 5): fold a dated line into the role above it when that role is
 * still only a title — no dates, no bullets yet. The line is then the tail of
 * the header ("Company · City · Mar 2021 - Present" or "City | dates"), so
 * its dates go onto the role, a place goes to `location`, and the rest fills
 * an empty `company`. Returns false (caller starts a new entry as before)
 * when the line carries something that cannot be placed — a second role
 * title, more names than there are empty fields, or a sentence.
 */
function mergeDatedTail(entry: ParsedExperience, line: string): boolean {
  if (!(entry.role?.trim() || entry.company?.trim())) return false;
  if (entry.startDate || entry.endDate || entry.isCurrent) return false;
  if (entry.bullets && entry.bullets.length > 0) return false;
  const dates = extractDates(line);
  if (dates.length === 0) return false;

  const parts = splitHeaderParts(trimTrailingSeparator(stripHeaderDates(line))).filter(
    hasWordChar,
  );
  const places: string[] = [];
  const names: string[] = [];
  for (const p of parts) (looksLikeLocation(p) ? places : names).push(p);
  // A job title in the tail means this line opens the next role.
  if (names.some((p) => looksLikeRole(p) && !looksLikeCompany(p))) return false;
  if (names.some((p) => p.length > 70 || /[.!?]$/.test(p))) return false;

  let company = entry.company?.trim() ? entry.company : undefined;
  let location = entry.location?.trim() ? entry.location : undefined;
  for (const n of names) {
    if (!company) company = n;
    else if (!location) location = n;
    else return false;
  }
  for (const p of places) {
    if (!location) location = p;
    else if (!company) company = p;
    else return false;
  }

  const hasPresent = PRESENT_RE.test(line);
  entry.company = company;
  entry.location = location;
  entry.startDate = dates[0];
  entry.endDate = dates[1] ?? (hasPresent ? "Present" : undefined);
  entry.isCurrent = hasPresent;
  return true;
}

/**
 * D2 (session 5): does `line` read as the wrapped second half of the marked
 * bullet above it (which has no closing punctuation)? Yes when it starts in
 * lower case, or with a number that is not a date ("140 technicians…"), or
 * starts upper case but ends a sentence and carries none of the marks of a
 * new role (dates, a separator, a job title). A short capitalised line with
 * no full stop ("Procurement Officer", "Acme LLC") stays a header — bullets
 * without full stops are common and the next role must not be swallowed.
 */
function isBulletContinuation(line: string): boolean {
  if (isBulletLine(line)) return false;
  if (detectSection(line)) return false;
  if (/^[a-z]/.test(line)) return true;
  const hasDates = extractDates(line).length > 0 || PRESENT_RE.test(line);
  if (/^[\d(&%+]/.test(line)) return !hasDates;
  if (hasDates) return false;
  if (splitHeaderParts(line).length >= 2) return false;
  if (looksLikeRole(line) && line.length < 60) return false;
  return /[.!?]["')\]]?$/.test(line);
}

/** Words a wrapped line can end on but a finished sentence or a header cannot. */
const DANGLING_END_RE =
  /(?:[,&/–-]|\b(?:a|an|the|of|in|on|at|to|for|with|and|or|by|from|into|across|over|under|per|via|as|its|their|our|his|her|my|this|that|these|those))$/i;

/**
 * Session 6 (E11 "remaining"): is `line` the next physical line of the
 * unmarked paragraph whose last physical line was `prev`? Only for PDF text
 * (`wrapWidth` > 0), and only when `prev` ran to the right margin (so the
 * renderer broke it) without closing punctuation. Then the line continues it
 * when it starts lower case, or when `prev` stopped on a word no sentence
 * ends on ("…archived in the" / "CAFM system. …") and the line carries no
 * dates and no header separator (a new role is never swallowed).
 */
function isParagraphContinuation(prev: string, line: string, wrapWidth: number): boolean {
  if (!reachesMargin(prev, wrapWidth)) return false;
  if (/[.!?:;]["')\]]?$/.test(prev)) return false;
  if (isBulletLine(line) || detectSection(line)) return false;
  if (/^[a-z]/.test(line)) return true;
  if (!DANGLING_END_RE.test(prev)) return false;
  const hasDates = extractDates(line).length > 0 || PRESENT_RE.test(line);
  return !hasDates && splitHeaderParts(line).length < 2;
}

const ARABIC_SCRIPT_GLOBAL_RE = /[؀-ۿݐ-ݿ]/g;
const LATIN_LETTER_GLOBAL_RE = /[A-Za-zÀ-ɏ]/g;

/** Mostly Arabic-script letters (Arabic, Urdu, Persian), Latin at most a third. */
function isMostlyArabicScript(line: string): boolean {
  const ar = line.match(ARABIC_SCRIPT_GLOBAL_RE)?.length ?? 0;
  const lat = line.match(LATIN_LETTER_GLOBAL_RE)?.length ?? 0;
  return ar >= 3 && ar >= 0.7 * (ar + lat);
}

/** Lines that are mostly Latin vs mostly Arabic script: a Latin block has at
 *  least twice as many (and at least two) Latin lines. */
function isLatinMajorityBlock(lines: string[]): boolean {
  let latin = 0;
  let arabic = 0;
  for (const l of lines) {
    if (isMostlyArabicScript(l)) arabic++;
    else if ((l.match(LATIN_LETTER_GLOBAL_RE)?.length ?? 0) >= 3) latin++;
  }
  return latin >= 2 && latin >= 2 * arabic;
}

// ── Experience block parser ──────────────────────────────────────────────────

/**
 * Walk a block of lines from the Experience section and reconstruct
 * entries. Tolerant of three common layouts:
 *
 *   A. Single-line header with dates trailing (our Classic PDF export):
 *        "Operations Manager | Acme LLC                Jan 2024 – Present"
 *        "Dubai, UAE"
 *        "• Built ops team from scratch"
 *
 *   B. Two-line header — dates on their own line (our DOCX export):
 *        "Operations Manager  Acme LLC · Dubai"
 *        "Jan 2024 – Present"
 *        "• Built ops team from scratch"
 *
 *   C. LinkedIn-style — company line, then role line:
 *        "Acme LLC"
 *        "Operations Manager"
 *        "Jan 2024 - Present · Dubai, UAE"
 *        "Built ops team from scratch"
 */
// ── A sentence is not a role header (2026-12-13) ─────────────────────────────
//
// mammoth drops Word's list markers, and a PDF can lose its bullet glyphs, so
// a role's bullets arrive as plain lines. Until this date any such line under
// 80 characters with no full stop opened a new role once the role above had a
// bullet, and a year anywhere in a line made it a dated header: one role with
// six bullets was imported as three roles, with sentences as the job title
// and the company. Now a line opens a role only on positive evidence (a
// title, a company or a date pattern), and a sentence never does.
// `npm run test:phantom-roles` is the guard.

/** First words that open a sentence about work, never a job title. Past
 *  tense that does not end in -ed, and the usual sentence openers. */
const SENTENCE_OPENER_RE =
  /^(?:Also|Am|An?|As|Became|Began|Bought|Brought|Built|Chose|Cut|Dealt|Did|Drew|Drove|During|Gave|Got|Grew|Had|Held|I|In|Kept|Led|Made|Met|My|On|Our|Oversaw|Paid|Put|Ran|Rebuilt|Rose|Saw|Sent|Set|Since|Sold|Spent|Spoke|Stood|Taught|The|This|Told|Took|Undertook|Was|We|Went|While|With|Won|Wrote)$/;

/** Present-tense verbs a current role's bullets open with. Some are also job
 *  title words ("Lead Engineer", "Support Officer"), so they count only when
 *  a lower-case word follows and the line is four words or longer. */
const PRESENT_VERB_RE =
  /^(?:Advise|Answer|Arrange|Assist|Book|Carry|Check|Coach|Collect|Coordinate|Create|Deal|Deliver|Develop|Drive|Ensure|Handle|Help|Keep|Lead|Liaise|Maintain|Make|Manage|Monitor|Operate|Organise|Organize|Oversee|Perform|Plan|Prepare|Process|Provide|Receive|Report|Review|Run|Schedule|Serve|Supervise|Support|Take|Teach|Track|Train|Update|Work|Write)$/;

/** -ed words that open a job title or an employer's name, not a sentence. */
const ED_TITLE_WORDS = new Set([
  "accredited", "advanced", "allied", "applied", "associated", "certified",
  "chartered", "consolidated", "federated", "integrated", "licensed",
  "limited", "qualified", "registered", "retired", "seconded", "skilled",
  "specialised", "specialized", "unified", "united",
]);

/** Small words that stay lower case inside a Title Case name. */
const TITLE_CONNECTORS = new Set([
  "a", "al", "an", "and", "at", "by", "de", "el", "for", "in", "of", "on",
  "the", "to", "with",
]);

/** Job-title nouns beyond looksLikeRole's list. Used only to accept a short
 *  lower-case line as a title, never to choose between role and company. */
const EXTRA_TITLE_WORD_RE =
  /\b(?:agent|apprentice|attendant|auditor|banker|barista|buyer|captain|cashier|cleaner|clerk|controller|cook|crew|dispatcher|draftsman|electrician|estimator|fitter|foreman|freelancer?|graduate|guard|helper|hostess|housekeeper|inspector|instructor|labourer|leader|lecturer|mechanic|merchandiser|pharmacist|photographer|planner|plumber|programmer|promoter|receptionist|recruiter|representative|researcher|scientist|secretary|steward|storekeeper|superintendent|surveyor|teller|therapist|trainer|tutor|waiter|waitress|welder)\b/i;

const LATIN_WORD_RE = /^[A-Za-zÀ-ɏ]/;

type LineShape = {
  /** Words with a letter or a digit in them. */
  words: number;
  /** Share of the words after the first that start in lower case, small
   *  connecting words aside. 0 for Title Case and capitals, 1 for a sentence. */
  lowerShare: number;
  /** Opens like a sentence: a verb or a sentence opener, then a lower-case
   *  word or a number; or starts in lower case and runs on. */
  opensAsSentence: boolean;
};

function lineShape(text: string): LineShape {
  const tokens = text
    .replace(/[()[\]"“”,;:]/g, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w));
  const first = tokens[0] ?? "";
  const second = tokens[1] ?? "";
  const rest = tokens
    .slice(1)
    .filter((w) => LATIN_WORD_RE.test(w) && !TITLE_CONNECTORS.has(w.toLowerCase()));
  const lower = rest.filter((w) => /^[a-zà-ÿ]/.test(w)).length;
  const lowerShare = rest.length ? lower / rest.length : 0;

  const secondRunsOn = /^[a-zà-ÿ0-9]/.test(second);
  const pastVerb =
    /^[A-Z][a-z]+ed$/.test(first) && !ED_TITLE_WORDS.has(first.toLowerCase());
  const opensAsSentence =
    ((pastVerb || SENTENCE_OPENER_RE.test(first)) && secondRunsOn) ||
    (PRESENT_VERB_RE.test(first) && secondRunsOn && tokens.length >= 4) ||
    (/^[a-z]/.test(first) && tokens.length >= 5);
  return { words: tokens.length, lowerShare, opensAsSentence };
}

/** Lines with no Latin letters (Arabic CVs) keep the rules they had: the
 *  shape tests below read capital letters, which Arabic does not have. */
function hasLatinLetters(text: string): boolean {
  return /[A-Za-zÀ-ɏ]/.test(text);
}

/**
 * Does this text read as a sentence about the work, not as a title, an
 * employer or a place? Yes when it opens like one ("Made follow-up calls…",
 * "Trained four new joiners…", "In 2023 the team…"), or when it is six words
 * or longer and mostly lower case. "Customer Service Officer", "Light vehicle
 * driver" and "Marble Arch Building Co." are not.
 */
function readsAsSentence(text: string): boolean {
  if (!hasLatinLetters(text)) return false;
  const shape = lineShape(text);
  if (shape.opensAsSentence) return true;
  return shape.words >= 6 && shape.lowerShare >= 0.6;
}

/**
 * Does a one-part line with no dates read as a job title or an employer?
 * Title Case or capitals up to eight words ("Junior Site Engineer", "Marble
 * Arch Building Co."), or up to four words in lower case with a title or
 * company word in them ("delivery team leader", "Light vehicle driver").
 */
function readsAsTitle(text: string): boolean {
  if (!hasLatinLetters(text)) return true;
  if (readsAsSentence(text)) return false;
  const shape = lineShape(text);
  if (shape.words === 0 || shape.words > 8) return false;
  if (shape.lowerShare <= 0.34 && /^[\p{Lu}\p{N}]/u.test(text.trim())) return true;
  return (
    shape.words <= 4 &&
    (looksLikeRole(text) || looksLikeCompany(text) || EXTRA_TITLE_WORD_RE.test(text))
  );
}

/**
 * Are this line's dates the dates of a role, not a year inside a sentence?
 * "Moved to the priority desk in 2022 - handled escalations" and "Won the
 * branch safety award in 2021" are sentences. A range ("2016 - 2018",
 * "Mar 2020 - Present") is a role's dates unless the words around it open
 * like a sentence; a single date needs a title beside it.
 */
function hasRoleDates(line: string): boolean {
  const dates = extractDates(line);
  if (dates.length === 0) return false;
  if (!hasLatinLetters(line)) return true;
  const rest = trimTrailingSeparator(stripHeaderDates(line));
  if (!hasWordChar(rest)) return true;
  const parts = splitHeaderParts(rest).filter(hasWordChar);
  const isRange = dates.length >= 2 || PRESENT_RE.test(line);
  if (lineShape(rest).opensAsSentence) return false;
  if (isRange) return !parts.every((p) => readsAsSentence(p));
  return parts.some((p) => readsAsTitle(p)) && !parts.some((p) => readsAsSentence(p));
}

/**
 * A line of two or more parts ("Role | Company", "Role - Company") is a
 * header unless it is a sentence with a dash in it ("Moved to the priority
 * desk - handled escalations for premium clients").
 */
function partsReadAsHeader(line: string, parts: string[]): boolean {
  if (!hasLatinLetters(line)) return true;
  if (lineShape(line).opensAsSentence) return false;
  return !parts.some((p) => readsAsSentence(p));
}


function parseExperienceBlock(
  lines: string[],
  wrapWidth = 0,
  /** Lines kept out of the entries; the caller shows them as unplaced. */
  leftovers: string[] = [],
): ParsedExperience[] {
  // Session 6 (rtl-mixed.docx): bilingual English CVs repeat a role in Arabic
  // ("أخصائية مشتريات أولى — فالكون لإدارة المرافق، أبوظبي (مارس 2021 - حتى
  // الآن)"). The bare year made it a dated header, so it became a third card
  // with Company "…أبوظبي (مارس" (the Arabic month and "until now" are not
  // date tokens). In a Latin-majority block, an Arabic line that would START
  // a role after a Latin role goes to "We couldn't place this" instead.
  // Arabic bullets inside a role, and Arabic-majority CVs, are untouched.
  const latinBlock = isLatinMajorityBlock(lines);
  const entries: ParsedExperience[] = [];
  let current: ParsedExperience | null = null;
  let pendingDates: string[] | null = null;
  let pendingPresent = false;
  // True while the last line handled was a marked bullet (or a wrapped line
  // appended to one). See isBulletContinuation.
  let bulletOpen = false;
  // The physical line last stored as (or appended to) an UNMARKED bullet,
  // while that paragraph may still continue. See isParagraphContinuation.
  let paragraphTail: string | null = null;
  // How many of the current role's bullets came with NO marker (a Word list,
  // or a PDF that lost its glyphs). While it is 0 the role's bullets are all
  // marked, and an unmarked line after them is the next header as before.
  let unmarkedBullets = 0;

  /** Is one of the next two lines a line of dates alone? Then this line is
   *  the title (or the title and the employer) stacked above them. */
  const datesFollow = (from: number): boolean => {
    let seen = 0;
    for (let j = from + 1; j < lines.length && seen < 2; j++) {
      const next = lines[j].trim();
      if (!next) continue;
      seen++;
      if (isBulletLine(next) || detectSection(next)) return false;
      if (isDateOnlyLine(next)) return true;
      if (readsAsSentence(next)) return false;
    }
    return false;
  };

  const pushCurrent = () => {
    if (!current) return;
    // Only keep entries that have ANY identifying info.
    if (
      (current.role && current.role.trim()) ||
      (current.company && current.company.trim()) ||
      (current.bullets && current.bullets.length > 0)
    ) {
      entries.push(current);
    }
    current = null;
    unmarkedBullets = 0;
  };

  const applyPendingDates = (entry: ParsedExperience) => {
    if (pendingDates && pendingDates.length > 0) {
      if (!entry.startDate) entry.startDate = pendingDates[0];
      if (!entry.endDate && pendingDates[1]) entry.endDate = pendingDates[1];
    }
    if (pendingPresent) {
      entry.isCurrent = true;
      if (!entry.endDate) entry.endDate = "Present";
    }
    pendingDates = null;
    pendingPresent = false;
  };

  const startEntryFromLine = (line: string) => {
    const dates = extractDates(line);
    const hasPresent = PRESENT_RE.test(line);
    // Strip dates, the "present" token and the brackets that held them.
    const cleaned = stripHeaderDates(line);
    const parts = splitHeaderParts(trimTrailingSeparator(cleaned)).filter(hasWordChar);

    let role: string | undefined;
    let company: string | undefined;
    let location: string | undefined;

    if (parts.length === 1) {
      // Could be either; bias toward role.
      role = parts[0];
    } else if (parts.length >= 2) {
      // Decide which part is the role vs company.
      const [a, b, c] = parts;
      if (looksLikeRole(a) && !looksLikeRole(b)) {
        role = a;
        company = b;
      } else if (!looksLikeRole(a) && looksLikeRole(b)) {
        company = a;
        role = b;
      } else if (looksLikeCompany(b) && !looksLikeCompany(a)) {
        role = a;
        company = b;
      } else if (looksLikeCompany(a) && !looksLikeCompany(b)) {
        company = a;
        role = b;
      } else {
        // Fall back to convention: "Role | Company".
        role = a;
        company = b;
      }
      if (c && looksLikeLocation(c)) location = c;
    }

    const entry: ParsedExperience = {
      role,
      company,
      location,
      startDate: dates[0],
      endDate: dates[1] ?? (hasPresent ? "Present" : undefined),
      isCurrent: hasPresent,
      bullets: [],
    };
    applyPendingDates(entry);
    return entry;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) continue;

    if (isBulletLine(line)) {
      if (!current) {
        // Bullet before any header — bind to a new empty entry rather than drop.
        current = { bullets: [] };
        applyPendingDates(current);
      }
      current.bullets = current.bullets ?? [];
      current.bullets.push(stripBulletPrefix(line));
      bulletOpen = true;
      paragraphTail = null;
      continue;
    }

    // D2 (session 5): a marked bullet that wraps in a PDF arrives as two
    // lines, and the second half became the role's Company ("supervisors.")
    // or a bullet of its own. While the last marked bullet has no closing
    // punctuation, a line that reads as its continuation is appended to it.
    const wasOpen = bulletOpen;
    bulletOpen = false;
    if (
      wasOpen &&
      current?.bullets?.length &&
      !/[.!?]["')\]]?$/.test(current.bullets[current.bullets.length - 1]) &&
      isBulletContinuation(line)
    ) {
      const last = current.bullets.length - 1;
      current.bullets[last] = `${current.bullets[last]} ${line}`;
      bulletOpen = true;
      continue;
    }

    // Session 6: an UNMARKED paragraph in a PDF wraps too, and arrived as one
    // bullet per physical line ("…with weekly" / "steering reviews, …" /
    // "CAFM system. Lessons learned…"). PDF text only (wrapWidth > 0): in a
    // DOCX every line is a paragraph of its own, and mammoth drops list
    // markers, so lower-case bullets there would wrongly merge.
    const tail = paragraphTail;
    paragraphTail = null;
    if (
      tail !== null &&
      current?.bullets?.length &&
      isParagraphContinuation(tail, line, wrapWidth)
    ) {
      const last = current.bullets.length - 1;
      current.bullets[last] = `${current.bullets[last]} ${line}`;
      paragraphTail = line;
      continue;
    }

    if (isDateOnlyLine(line)) {
      const dates = extractDates(line);
      const hasPresent = PRESENT_RE.test(line);
      if (current && !current.startDate) {
        current.startDate = dates[0];
        current.endDate = dates[1] ?? (hasPresent ? "Present" : current.endDate);
        if (hasPresent) current.isCurrent = true;
      } else {
        pendingDates = dates;
        pendingPresent = hasPresent;
      }
      continue;
    }

    // Header-like line. Decide: new entry, or a detail line for the current?
    const headerParts = splitHeaderParts(line);
    // A year inside a sentence is not a role's date (2026-12-13).
    const hasInlineDates = hasRoleDates(line);
    // Lines that begin with a strong action verb are almost always bullets,
    // not job-title rows (avoids "Led teams - delivered X" being misread as
    // "Role | Company").
    const startsWithActionVerb =
      /^(?:Achieved|Architected|Authored|Built|Collaborated|Conducted|Coordinated|Created|Cut|Delivered|Designed|Developed|Directed|Drove|Established|Evaluated|Executed|Expanded|Generated|Grew|Hired|Implemented|Improved|Increased|Initiated|Introduced|Launched|Led|Maintained|Managed|Mentored|Negotiated|Onboarded|Optimized|Optimised|Orchestrated|Organised|Organized|Oversaw|Owned|Partnered|Pioneered|Planned|Presented|Produced|Reduced|Reorganised|Reorganized|Researched|Resolved|Scaled|Secured|Shaped|Spearheaded|Streamlined|Supervised|Supported|Trained|Transformed)\s/i.test(
        line,
      );
    const looksLikeRoleHeader =
      headerParts.length >= 2 &&
      line.length < 100 &&
      !startsWithActionVerb &&
      partsReadAsHeader(line, headerParts);
    const hasBullets = !!(current?.bullets && current.bullets.length > 0);
    const lineIsSentence = readsAsSentence(line);

    // After bullets, a short line with no full stop may be the next header.
    // When every bullet above carried a marker, an unmarked line is the next
    // header unless it opens like a sentence (a wrapped bullet's tail). When
    // bullets above came with no marker, this line may be one more of them:
    // it opens a role only when it reads as a title, or when a line of dates
    // follows it.
    const shortOpenLine =
      hasBullets && line.length < 80 && !/[.!?]$/.test(line) && !startsWithActionVerb;
    const headerAfterBullets =
      shortOpenLine &&
      (unmarkedBullets === 0
        ? !lineShape(line).opensAsSentence || !hasLatinLetters(line)
        : readsAsTitle(line) ||
          (!lineShape(line).opensAsSentence && lineShape(line).words <= 6 && datesFollow(i)));

    const looksLikeNewHeader =
      !current || hasInlineDates || looksLikeRoleHeader || headerAfterBullets;

    // D1 (2026-10-31): the dated line UNDER a title is the tail of that
    // header, not a second role. "Senior Procurement Specialist" /
    // "Falcon FM · Abu Dhabi · Mar 2021 - Present" and "Role - Company" /
    // "Dubai | Mar 2021 - Present" used to become two cards (card 2's Role =
    // the city, and in DOCX its Company = the first unmarked bullet).
    if (looksLikeNewHeader && current && hasInlineDates && mergeDatedTail(current, line)) {
      continue;
    }

    if (
      looksLikeNewHeader &&
      latinBlock &&
      current &&
      (current.role || current.company) &&
      !isMostlyArabicScript(`${current.role ?? ""} ${current.company ?? ""}`) &&
      isMostlyArabicScript(line)
    ) {
      leftovers.push(line);
      continue;
    }

    if (looksLikeNewHeader) {
      pushCurrent();
      current = startEntryFromLine(line);
      continue;
    }

    // Continuation line for current entry. A sentence is never the place,
    // the employer or the title ("Managed two warehouses in Dubai" used to
    // become the location): it is a bullet that lost its marker.
    if (current) {
      if (!lineIsSentence && !current.location && looksLikeLocation(line)) {
        current.location = line;
      } else if (!lineIsSentence && !current.company) {
        current.company = line;
      } else if (!lineIsSentence && !current.role) {
        current.role = line;
      } else {
        // All header fields set. Treat as an implicit bullet — mammoth's DOCX
        // text extraction drops list markers, so the only signal we have is
        // structural position (after role/company/location).
        current.bullets = current.bullets ?? [];
        current.bullets.push(line);
        unmarkedBullets++;
        paragraphTail = line;
      }
    }
  }

  pushCurrent();

  // Clean up: drop empty bullets array if it's just [""]
  for (const e of entries) {
    if (e.bullets) {
      e.bullets = e.bullets.map((b) => b.trim()).filter(Boolean);
    }
  }
  return entries;
}

// ── Attestation detection ────────────────────────────────────────────────────
//
// UAE CVs list degree attestation under the relevant education entry ("Attested
// — MOFA"), and the builder models it as `attested` + `attestingBody` on the
// education record (not a separate block). We fold any attestation line into the
// preceding entry rather than letting it spawn a phantom degree.
//
// The labels below MUST stay byte-identical to ATTESTING_BODIES in
// components/builder/steps/EducationStep.tsx (en dash "–", curly quote "’") so
// an imported value selects an existing dropdown option instead of free text.
const ATTESTING_BODY_OPTIONS: Array<{ re: RegExp; label: string }> = [
  { re: /\bmofaic\b/i, label: "MOFAIC – Ministry of Foreign Affairs & Int’l Cooperation" },
  { re: /\bmofa\b|ministry of foreign affairs/i, label: "MOFA – UAE Ministry of Foreign Affairs" },
  { re: /\bhec\b|higher education commission/i, label: "HEC – Higher Education Commission (Pakistan)" },
  { re: /\bwes\b|world education services/i, label: "WES – World Education Services (Canada)" },
  { re: /\bnaric\b|uk enic/i, label: "NARIC – UK ENIC National Recognition" },
  { re: /\bnoosr\b/i, label: "NOOSR – Australia" },
  { re: /\bdataflow\b|\bdha\b|\bhaad\b/i, label: "DATAFLOW – Healthcare / DHA / HAAD Verification" },
  { re: /embassy attestation/i, label: "Embassy Attestation – Home Country" },
  { re: /\bnotar/i, label: "Notary / Legal Attestation" },
];

function isAttestationLine(line: string): boolean {
  return (
    /\battest(?:ed|ation|s)?\b/i.test(line) ||
    /\bmofaic?\b/i.test(line) ||
    /ministry of foreign affairs/i.test(line) ||
    /\bequivalen(?:cy|ce)\b/i.test(line) ||
    /\b(?:dataflow|naric|noosr)\b/i.test(line) ||
    /embassy attestation/i.test(line)
  );
}

function matchAttestingBody(line: string): string {
  for (const { re, label } of ATTESTING_BODY_OPTIONS) {
    if (re.test(line)) return label;
  }
  return "";
}

// ── Education block parser ───────────────────────────────────────────────────

const INSTITUTION_RE =
  /\b(?:university|college|institute|institution|school|academy|polytechnic|conservatoire)\b/i;

/**
 * D3 (session 5): "MSc Facilities Management, Heriot-Watt University Dubai"
 * is degree + school joined by a comma, which splitHeaderParts never splits.
 * Split a part that names a degree at the LAST comma whose right-hand side
 * names an institution (and whose left-hand side does not); anything else is
 * returned unchanged.
 */
function splitDegreeSchool(part: string): string[] {
  if (!DEGREE_KEYWORDS_RE.test(part) || !part.includes(",")) return [part];
  for (let i = part.lastIndexOf(","); i > 0; i = part.lastIndexOf(",", i - 1)) {
    const left = part.slice(0, i).trim();
    const right = part.slice(i + 1).trim();
    if (left && right && INSTITUTION_RE.test(right) && !INSTITUTION_RE.test(left)) {
      return [left, right];
    }
  }
  return [part];
}

function parseEducationBlock(lines: string[]): ParsedEducation[] {
  const entries: ParsedEducation[] = [];
  let current: ParsedEducation | null = null;
  let pendingDates: string[] | null = null;

  const pushCurrent = () => {
    if (!current) return;
    if (
      (current.school && current.school.trim()) ||
      (current.degree && current.degree.trim())
    ) {
      entries.push(current);
    }
    current = null;
  };

  const applyPendingDates = (entry: ParsedEducation) => {
    if (pendingDates && pendingDates.length > 0) {
      if (!entry.startDate) entry.startDate = pendingDates[0];
      if (!entry.endDate && pendingDates[1]) entry.endDate = pendingDates[1];
    }
    pendingDates = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Attestation lines fold into the current (or most recent) education entry's
    // attested + attestingBody fields instead of spawning a fake degree entry.
    // We only fold when there is an entry to attach to — otherwise we let the
    // line fall through to normal parsing so nothing is silently dropped.
    if (isAttestationLine(line)) {
      const target = current ?? entries[entries.length - 1];
      if (target) {
        target.attested = true;
        if (!target.attestingBody) {
          const body = matchAttestingBody(line);
          if (body) target.attestingBody = body;
        }
        continue;
      }
    }

    if (isBulletLine(line)) {
      // Bullet inside education = notes / coursework. Append to current notes.
      if (current) {
        const text = stripBulletPrefix(line);
        current.notes = current.notes
          ? `${current.notes} ${text}`.trim()
          : text;
      }
      continue;
    }

    if (isDateOnlyLine(line)) {
      const dates = extractDates(line);
      if (current && !current.startDate) {
        current.startDate = dates[0];
        current.endDate = dates[1] ?? current.endDate;
      } else {
        pendingDates = dates;
      }
      continue;
    }

    const dates = extractDates(line);
    const looksLikeNewHeader =
      !current ||
      // Heuristic: lines with separators or degree keywords are headers.
      /\s(?:\||·|—|–|-{1,2}|,)\s/i.test(line) ||
      DEGREE_KEYWORDS_RE.test(line) ||
      dates.length > 0;

    if (looksLikeNewHeader) {
      pushCurrent();

      const cleaned = stripHeaderDates(line);
      const parts = splitHeaderParts(trimTrailingSeparator(cleaned))
        .filter(hasWordChar)
        .flatMap(splitDegreeSchool);

      let school: string | undefined;
      let degree: string | undefined;
      let field: string | undefined;

      if (parts.length === 1) {
        // Could be either; decide by degree-keyword content.
        if (DEGREE_KEYWORDS_RE.test(parts[0])) degree = parts[0];
        else school = parts[0];
      } else {
        // Find a part that contains degree keywords.
        const degreeIdx = parts.findIndex((p) => DEGREE_KEYWORDS_RE.test(p));
        if (degreeIdx >= 0) {
          degree = parts[degreeIdx];
          // Everything else: first non-degree = school, then field/notes.
          const rest = parts.filter((_, idx) => idx !== degreeIdx);
          if (rest[0]) school = rest[0];
          if (rest[1]) field = rest[1];
        } else {
          // No degree keyword found — fall back to convention: school | degree.
          school = parts[0];
          degree = parts[1];
          if (parts[2]) field = parts[2];
        }
      }

      current = {
        school,
        degree,
        field,
        startDate: dates[0],
        endDate: dates[1],
      };
      applyPendingDates(current);
      continue;
    }

    // Continuation line: detail for current entry.
    if (current) {
      if (!current.field && !DEGREE_KEYWORDS_RE.test(line)) {
        current.field = line;
      } else if (!current.notes) {
        current.notes = line;
      } else {
        current.notes = `${current.notes} ${line}`.trim();
      }
    }
  }
  pushCurrent();
  return entries;
}

// ── Certifications block parser ──────────────────────────────────────────────

function parseCertificationsBlock(lines: string[]): ParsedCertification[] {
  const out: ParsedCertification[] = [];
  for (const raw of lines) {
    const line = stripBulletPrefix(raw.trim());
    if (!line) continue;
    // Common separators: " — ", " - ", " | ", " · ", ","
    const parts = line
      .split(/\s*(?:\||·|—|–|-{1,2}|,)\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) continue;
    const entry: ParsedCertification = { name: parts[0] };
    // Issuer is usually the next non-date part.
    const remaining = parts.slice(1);
    const dateIdx = remaining.findIndex(
      (p) => extractDates(p).length > 0 && isDateOnlyLine(p),
    );
    if (dateIdx >= 0) {
      entry.date = remaining[dateIdx];
      const others = remaining.filter((_, i) => i !== dateIdx);
      if (others[0]) entry.issuer = others[0];
    } else if (remaining[0]) {
      entry.issuer = remaining[0];
      if (remaining[1] && extractDates(remaining[1]).length > 0) {
        entry.date = remaining[1];
      }
    }
    out.push(entry);
  }
  return out;
}

// ── Skills / Languages block parsing ─────────────────────────────────────────

const LIST_SEP_RE = /[,;|·•]/;
const LIST_SEP_GLOBAL_RE = /[,;|·•]/g;

/** Options for text that comes from a PDF text layer. */
export type ParseTextOptions = {
  /**
   * The text was laid out by a renderer that wraps lines at the right margin
   * (a PDF). Only then can two physical lines be halves of one item; DOCX
   * text (mammoth) has one paragraph per line and never wraps.
   */
  softWrapped?: boolean;
};

/** A physical line at least this share of the widest line ran to the margin. */
const WRAP_FILL_RATIO = 0.75;

/**
 * Widest line in the document, in characters: the stand-in for the text
 * column when the source is soft-wrapped; 0 (= never treat a line as
 * wrapped) otherwise. A single over-long line only makes the test stricter.
 */
function wrapWidthOf(lines: string[], opts: ParseTextOptions): number {
  if (!opts.softWrapped) return 0;
  return lines.reduce((m, l) => Math.max(m, l.length), 0);
}

/** Did this physical line run to the right margin (so the renderer wrapped it)? */
function reachesMargin(line: string, wrapWidth: number): boolean {
  return wrapWidth > 0 && line.length >= wrapWidth * WRAP_FILL_RATIO;
}

/**
 * D9 (session 5): a separator list that wraps in a PDF splits the item at the
 * wrap ("… · SLA Reporting · Budget" / "Control · Civil Defence …" gave the
 * skills "Budget" and "Control"). Join a line to the next when ALL hold:
 *  - the line is a list (≥2 separators) and does not end with a separator;
 *  - it ran to the right margin (so the break is the renderer's, not the
 *    author's: an author-broken list stops short of the margin);
 *  - the next line does not start with a separator, a bullet, or a "Label:";
 *  - the item the join produces is still item-sized (≤4 words, ≤40 chars).
 * Two real skills on either side of an author's line break fail the margin
 * test; a run-on fails the size test. No-op unless `wrapWidth` > 0.
 */
function joinWrappedListLines(lines: string[], wrapWidth: number): string[] {
  if (wrapWidth <= 0) return lines;
  const out: string[] = [];
  let prevPhysical: string | undefined;
  for (const line of lines) {
    if (prevPhysical !== undefined && isWrappedListPair(prevPhysical, line, wrapWidth)) {
      out[out.length - 1] = `${out[out.length - 1]} ${line}`;
    } else {
      out.push(line);
    }
    prevPhysical = line;
  }
  return out;
}

/** `prev` and `next` are consecutive PHYSICAL lines of one list block. */
function isWrappedListPair(prev: string, next: string, wrapWidth: number): boolean {
  if ((prev.match(LIST_SEP_GLOBAL_RE)?.length ?? 0) < 2) return false;
  if (/[,;|·•]\s*$/.test(prev)) return false;
  if (!reachesMargin(prev, wrapWidth)) return false;
  if (/^\s*[,;|·•]/.test(next) || isBulletLine(next)) return false;
  const head = next.split(LIST_SEP_RE)[0].trim();
  if (!head || head.includes(":")) return false;
  const tail = prev.split(LIST_SEP_RE).pop()?.trim() ?? "";
  if (!tail) return false;
  const joined = `${tail} ${head}`;
  return joined.length <= 40 && joined.split(/\s+/).length <= 4;
}

function flattenList(lines: string[]): string[] {
  return lines
    .flatMap((l) => l.split(/[,;|·•]/))
    .map((s) =>
      stripBulletPrefix(s)
        .replace(/^[-–—]\s*/, "")
        .trim(),
    )
    .filter(Boolean);
}

// ── Language proficiency levels ──────────────────────────────────────────────
//
// CvLanguage.level has always existed; imports just never filled it, so every
// imported CV lost the qualifier the candidate wrote. UAE recruiters screen on
// Arabic proficiency specifically, so "Arabic (Native)" collapsing to "Arabic"
// threw away the single most-screened signal in the section.
//
// Only the FIVE canonical values may be emitted. lib/language.ts is explicit:
// "A level that cannot be selected here must never be stored, or it renders as
// a raw token on the CV" — and LANGUAGE_LEVELS / CANONICAL_LANGUAGE_LEVELS are
// elementary | conversational | professional | full_professional | native. The
// legacy words (fluent, advanced, intermediate, beginner) are INPUT spellings
// we recognise, mapped through the app's own equivalence table in
// lib/store/migrate.ts: beginner = elementary, intermediate = conversational,
// advanced = fluent = professional. The type annotation enforces this.
//
// ORDER IS LOAD-BEARING — first match wins, most specific first:
//   * "full professional" (C2) must beat plain "professional";
//   * "limited working" is LinkedIn's rung BELOW professional, so it has to be
//     tested before anything that could match the word "working" — otherwise
//     the candidate's second-lowest rung inflates two rungs to "Professional
//     Working (C1)" on a CV they submit;
//   * bare "working" is deliberately NOT a professional token for that reason;
//     only "professional"/"business"/C1 are.
//   * "native or bilingual" is one rung, so "bilingual" resolves to native.
// CEFR bands are included because two-column exports often render only those.
const LANGUAGE_LEVEL_PATTERNS: Array<{
  re: RegExp;
  level: CanonicalLanguageLevel;
}> = [
  { re: /\b(?:mother\s*-?\s*tongue|mothertongue|native|bilingual)\b/i, level: "native" },
  { re: /\bfull(?:y)?\s+professional\b|\bc2\b/i, level: "full_professional" },
  { re: /\b(?:elementary|basic|beginner|a1|a2)\b/i, level: "elementary" },
  { re: /\b(?:limited|conversational|conversation|intermediate|b1|b2)\b/i, level: "conversational" },
  { re: /\b(?:professional|business|fluent|fluency|proficient|advanced|c1)\b/i, level: "professional" },
];

/** The proficiency stated for a language entry, or undefined when the CV
 *  listed it bare. Only the qualifier tail is scanned — the language name
 *  itself is stripped first so a name can never be read as a level. */
function detectLanguageLevel(
  entry: string,
  name: string,
): CanonicalLanguageLevel | undefined {
  const qualifier = name && entry.startsWith(name) ? entry.slice(name.length) : entry;
  for (const { re, level } of LANGUAGE_LEVEL_PATTERNS) {
    if (re.test(qualifier)) return level;
  }
  return undefined;
}

/** Split one raw languages-section entry into name + level. */
function parseLanguageEntry(raw: string): ParsedLanguage {
  const entry = raw.trim();
  const name = stripLanguageLevel(entry);
  const level = detectLanguageLevel(entry, name);
  return level ? { name, level } : { name };
}

function stripLanguageLevel(name: string): string {
  // Drop trailing parenthetical or dash-separated level qualifier.
  // Examples:
  //   "English (Native)"  → "English"
  //   "Arabic - Fluent"   → "Arabic"
  //   "French — Conversational" → "French"
  return name
    .replace(/\s*[(\[].*?[)\]]\s*$/, "")
    .replace(/\s*[-–—]\s*(native|fluent|professional|advanced|conversational|intermediate|basic|elementary|beginner).*$/i, "")
    .replace(/\s*\b(?:native|fluent|professional|advanced|conversational|intermediate|basic|elementary|beginner)\b.*$/i, "")
    .trim();
}

// ── Mis-bucket rescue (two-column header merges) ─────────────────────────────
//
// pdf.js linearises two-column layouts so side-by-side section headers can land
// on ONE text line — e.g. "Languages Certifications" — which detectSection
// (anchored to a whole-line heading) misses. The section boundary is lost and
// the interleaved languages + certifications fall into the Skills bucket
// (founder bug report 2026-06: languages & certs imported as skills). Reading
// order can't be un-interleaved reliably, so we re-route by CONTENT: a Skills
// entry that is clearly a language or a certification is moved to the right
// field, and pure header / date / domain artifacts are dropped. Conservative
// by design — anything ambiguous stays a skill for the user to fix on the
// review screen, and a correctly-parsed CV is left untouched.

const KNOWN_LANGUAGES = new Set<string>([
  "english", "arabic", "urdu", "hindi", "punjabi", "pashto", "persian", "farsi",
  "dari", "malayalam", "tamil", "telugu", "kannada", "bengali", "bangla",
  "marathi", "gujarati", "sinhala", "nepali", "tagalog", "filipino", "cebuano",
  "french", "spanish", "german", "italian", "portuguese", "dutch", "russian",
  "ukrainian", "polish", "romanian", "greek", "turkish", "mandarin", "chinese",
  "cantonese", "japanese", "korean", "vietnamese", "thai", "indonesian", "malay",
  "swahili", "amharic", "tigrinya", "somali", "hausa", "yoruba", "igbo",
  "afrikaans", "hebrew", "kurdish", "azerbaijani", "uzbek", "kazakh", "sindhi",
]);

// Only true SECTION-NAME words — deliberately NOT generic skill-ish words like
// "professional", "development", "training", "expertise", so a real skill made
// of those (e.g. "Professional Development") is never dropped. A column-merged
// header is always a pair of section names ("Languages Certifications").
const HEADING_WORD_RE =
  /^(?:skills?|languages?|certif(?:ications?|icates?|s)?|certs?|licen[cs]es?|accreditations?|education|experience|projects?|summary|profile|objective|references?|interests?|hobbies|awards?|achievements?|publications?|portfolio|memberships?|volunteering)$/i;

/** A line made up ONLY of section-name words — i.e. a column-merged header pair
 *  like "Languages Certifications" that leaked into a content bucket. Requires
 *  ≥2 such words so a single legitimately-named entry isn't dropped. */
function isHeadingOnlyLine(s: string): boolean {
  const cleaned = normalizeHeader(s);
  if (!cleaned || cleaned.length > 50) return false;
  const tokens = cleaned.split(/\s+/);
  return tokens.length >= 2 && tokens.length <= 4 && tokens.every((t) => HEADING_WORD_RE.test(t));
}

/** A single token that is just a cert issuer's website (e.g. "mckinsey.org").
 *  The TLD allowlist is deliberately narrow — only issuer-style TLDs — so it
 *  never eats tech-skill tokens like "ASP.NET", "Socket.io", "Node.js". */
function isBareDomain(s: string): boolean {
  return /^[\w-]{2,}\.(?:com|org|edu|gov)(?:\.[a-z]{2})?$/i.test(s.trim());
}

/** If the entry begins with a known language name (before any level/qualifier
 *  delimiter), return that name in its original casing; else null. Requires the
 *  HEAD to equal a known language, so multi-word skills like "English Teaching"
 *  are left alone. */
function knownLanguageName(s: string): string | null {
  const head = s.split(/[([:/\-–—]/)[0].trim();
  return head && KNOWN_LANGUAGES.has(head.toLowerCase()) ? head : null;
}

/** A proficiency qualifier — only reclassify a language-named Skills entry when
 *  it carries one (e.g. "English (C1)", "Arabic – Native"), so a bare "Arabic"
 *  or "Mandarin" listed as a skill is never moved. Two-column language blocks
 *  almost always show a level, so the real bug case still matches. */
function hasLevelQualifier(s: string): boolean {
  return (
    /[([]/.test(s) ||
    /\b(?:native|fluent|professional|conversational|elementary|intermediate|advanced|basic|beginner|bilingual|proficient|working)\b/i.test(s) ||
    /\bmother\s*tongue\b/i.test(s) ||
    /\b[abc][12]\b/i.test(s)
  );
}

/** Conservative certification signal: an explicit credential KEYWORD as a whole
 *  word. Deliberately NOT "license" (would catch "License Plate Recognition")
 *  and NOT a trailing "program" (would catch "Affiliate Program" / "Loyalty
 *  Program") — those broke real skills. A borderline "X Program" stays a skill
 *  for the user to move on the review screen. */
function looksLikeCertEntry(s: string): boolean {
  return /\b(?:certif(?:icate|ication|ied)|diplomas?|accreditation|credential|nanodegree)\b/i.test(
    s,
  );
}

/** Normalised key for cert de-dupe: lowercased, trailing "certificate/
 *  certification" stripped, so "PMP Certification" (rescued) doesn't duplicate
 *  a "PMP" already parsed from a real Certifications section. */
function certKey(name: string): string {
  return name.toLowerCase().replace(/\s*certif(?:icate|ication)s?\s*$/i, "").trim();
}

/** Re-route languages/certifications that fell into Skills and drop header /
 *  date / domain artifacts. Mutates `result`. See block comment above.
 *
 *  GATED: runs ONLY when a column-merged section header ("Languages
 *  Certifications") actually leaked into Skills — the signature of the
 *  two-column boundary loss this targets. A cleanly-parsed CV has no such line,
 *  so its Skills are left exactly as the user wrote them (a skill literally
 *  named "Arabic" or "Affiliate Program" is never touched). */
function rescueMisbucketedSkills(result: ParsedDocument): void {
  const skills = result.skills ?? [];
  if (!skills.some(isHeadingOnlyLine)) return;

  const languages = result.languages ?? [];
  const languageDetails = result.languageDetails ?? [];
  const certifications = result.certifications ?? [];
  const langSeen = new Set(languages.map((l) => l.toLowerCase()));
  const certSeen = new Set(certifications.map((c) => certKey(c.name ?? "")));
  const kept: string[] = [];
  const keptSeen = new Set<string>();

  for (const raw of skills) {
    const s = raw.trim();
    if (!s) continue;
    if (isHeadingOnlyLine(s) || isDateOnlyLine(s) || isBareDomain(s)) continue;

    const lang = knownLanguageName(s);
    if (lang && hasLevelQualifier(s)) {
      const key = lang.toLowerCase();
      if (!langSeen.has(key)) {
        languages.push(lang);
        // The rescue only fires on entries that CARRY a qualifier, so the
        // level is the whole reason we recognised this as a language — keep it
        // rather than re-flattening to a bare name.
        const level = detectLanguageLevel(s, lang);
        languageDetails.push(level ? { name: lang, level } : { name: lang });
        langSeen.add(key);
      }
      continue;
    }

    if (looksLikeCertEntry(s)) {
      const cert = parseCertificationsBlock([s])[0];
      const key = cert?.name ? certKey(cert.name) : "";
      if (cert && key && !certSeen.has(key)) {
        certifications.push(cert);
        certSeen.add(key);
      }
      continue;
    }

    const key = s.toLowerCase();
    if (!keptSeen.has(key)) {
      kept.push(s);
      keptSeen.add(key);
    }
  }

  result.skills = kept;
  result.languages = languages;
  result.languageDetails = languageDetails;
  result.certifications = certifications;
}

// ── UAE labeled-field harvesting ─────────────────────────────────────────────
//
// GCC CVs routinely carry labeled personal-detail lines ("Visa Status:
// Employment visa", "Nationality: Indian", "Notice Period: 30 days").
// These were ignored before the 2026-06 wave-3 work; now they map straight
// into the builder's UAE Essentials fields.
//
// 2026-10-24 (audit F17/F24, WP-2): two things changed.
//  1. COMPOUND LINES. Our own templates print all four essentials on ONE line
//     ("Visa: Employment visa · Available: 30 days notice · DL: Light Vehicle ·
//     Nationality: Pakistani"), and so do many Word CVs ("Visa: X | Notice: Y").
//     The old code matched a label only at line start, so a builder-made CV was
//     told by the checker that it had no notice period and no licence, and the
//     report import stuffed the whole line into `visaStatus`. Lines are now
//     split on · • | before matching, and the templates' own labels (Available,
//     DL) are aliases.
//  2. ENUM VALUES. visaStatus / availability / drivingLicense are select fields
//     in the builder. A value the select cannot show must not be stored — it
//     would print on every template while the step shows "Select…". Values go
//     through lib/data/uaeOptions.ts; anything unmappable is returned as a
//     leftover so it lands in the review screen's "couldn't place" bucket
//     instead of a field. Nationality stays free text.

const UAE_LABEL_PATTERNS: Array<{
  key: keyof ParsedUaeFields;
  re: RegExp;
}> = [
  { key: "nationality", re: /^nationality\s*[:\-–]\s*(.+)$/i },
  // DOB sits in the same labeled block as nationality/visa on UAE and South
  // Asian CVs and was never consumed, so the line fell through to whatever
  // section was open. Kept as free text — CvPersonal.dateOfBirth is an
  // unparsed string, and CVs write it every way ("15 Mar 1990", "15/03/1990").
  {
    key: "dateOfBirth",
    re: /^(?:d\.?\s*o\.?\s*b\.?|date\s+of\s+birth|birth\s*date|born)\s*[:\-–]\s*(.+)$/i,
  },
  {
    key: "visaStatus",
    re: /^(?:visa\s*status|visa|residenc[ey]\s*status|residence\s*visa)\s*[:\-–]\s*(.+)$/i,
  },
  {
    key: "availability",
    re: /^(?:notice\s*period|notice|availability|available\s*(?:from|to\s*join)?|joining(?:\s*time)?)\s*[:\-–]\s*(.+)$/i,
  },
  {
    key: "drivingLicense",
    // "DL" is what our own templates print. A bare "Licence:" is deliberately
    // NOT matched — on UAE CVs that line is usually a professional licence
    // (DHA, RERA) that belongs with certifications, not here.
    re: /^(?:(?:valid\s+)?(?:uae\s+)?driving\s*licen[sc]e|driver'?s\s*licen[sc]e|dl)\s*[:\-–]\s*(.+)$/i,
  },
];

/** Separators that join several labeled fields on one printed line. */
const UAE_SEGMENT_SPLIT = /\s*[·•|]\s*/;

function normalizeUaeValue(
  key: keyof ParsedUaeFields,
  raw: string,
): string | null {
  switch (key) {
    case "visaStatus":
      return normalizeVisaStatus(raw);
    case "availability":
      return normalizeAvailability(raw);
    case "drivingLicense":
      return normalizeDrivingLicence(raw);
    default:
      return raw.trim() || null;
  }
}

/**
 * The next line, when it is the wrapped tail of the labelled value that ends
 * `line` ("Driving Licence: UAE," / "valid"), else null. The value must end
 * mid-list (",", "&", "and"); the tail must be short, label-free and not a
 * bullet or a heading.
 */
function wrappedUaeTail(line: string, next: string | undefined): string | null {
  if (!next) return null;
  const segments = line.split(UAE_SEGMENT_SPLIT).map((s) => s.trim()).filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last) return null;
  const labelled = UAE_LABEL_PATTERNS.some(({ re }) => {
    const m = last.match(re);
    return !!m && /(?:[,&]|\band)\s*$/i.test(m[1]);
  });
  if (!labelled) return null;
  const tail = next.trim();
  if (!tail || tail.length > 40 || tail.split(/\s+/).length > 4) return null;
  if (/[:|·•]/.test(tail) || isBulletLine(tail) || !/\p{L}/u.test(tail)) return null;
  if (/^[A-Z][A-Z\s&]+$/.test(tail)) return null; // a heading ("SUMMARY")
  return tail;
}

function harvestUaeFields(lines: string[]): {
  uae: ParsedUaeFields;
  consumedLines: Set<number>;
  /** Labeled segments the parser recognised but could not map to a select
   *  option (e.g. "Driving Licence: Valid"), plus unlabeled segments sharing a
   *  consumed line. Surfaced in MappingReview — never silently dropped. */
  leftovers: string[];
  /** The file's own words for a field whose value was changed to a list
   *  option (5A): shown beside the option in the review. */
  raw: Partial<Record<keyof ParsedUaeFields, string>>;
} {
  const raw: Partial<Record<keyof ParsedUaeFields, string>> = {};
  const uae: ParsedUaeFields = {};
  const consumed = new Set<number>();
  const leftovers: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (!line) continue;
    // Session 7 (import matrix case 1): a PDF wraps "… | Driving Licence: UAE,"
    // / "valid" across two lines, and both halves landed in "We couldn't place
    // this" as separate entries. A labelled value that ends mid-list (",", "&",
    // "and") takes a short, label-free next line as its tail.
    const wrapped = wrappedUaeTail(line, lines[i + 1]);
    if (wrapped !== null) {
      line = `${line} ${wrapped}`;
      consumed.add(i + 1);
    }
    const segments = line
      .split(UAE_SEGMENT_SPLIT)
      .map((s) => s.trim())
      .filter(Boolean);
    let matchedAny = false;
    const unmatched: string[] = [];
    for (const seg of segments) {
      let hit = false;
      for (const { key, re } of UAE_LABEL_PATTERNS) {
        const m = seg.match(re);
        if (!m) continue;
        hit = true;
        const mapped = normalizeUaeValue(key, m[1]);
        if (mapped && !uae[key]) {
          uae[key] = mapped;
          const written = m[1].trim();
          if (written.toLowerCase() !== mapped.toLowerCase()) raw[key] = written;
        } else if (!mapped) leftovers.push(seg);
        break;
      }
      if (hit) matchedAny = true;
      else unmatched.push(seg);
    }
    if (matchedAny) {
      consumed.add(i);
      // Only on a COMPOUND line: a single unlabeled line is not ours to claim.
      if (segments.length > 1) leftovers.push(...unmatched);
    }
  }
  return { uae, consumedLines: consumed, leftovers, raw };
}

/**
 * Do these lines read like two columns woven together? (5A, 2026-12-20.)
 *
 * pdf.js reads a page line by line across its full width, so a sidebar beside
 * a main column comes out as alternating lines: "SKILLS", "EXPERIENCE",
 * "AutoCAD", "Site Engineer", … The section parsers then file a skill as a job
 * title. This does not untangle anything (that is the column engine, 5B). It
 * only notices, from the headings, that the order cannot be trusted, so the
 * review can say so before the person reads a single field.
 *
 * Three signs, each rare in a one-column CV:
 *   - two section headings back to back, nothing between them;
 *   - an email address or a phone number under a heading that is not about
 *     contact or personal details (the sidebar's line fell into the profile);
 *   - two headings on one line ("EXPERIENCE SKILLS").
 * One merged line is enough; the other two need a file with four or more
 * headings. A section with a single line under it is NOT a sign: a skills
 * list on one line is ordinary. A missed two-column file is the cheap error
 * (the review reads as it did before); a false alarm on a tidy CV would teach
 * people to ignore the warning.
 */
export function looksInterleaved(lines: readonly string[]): boolean {
  const content = lines.map((l) => l.trim()).filter(Boolean);
  const sections = content.map((l) => detectSection(l));
  const headingCount = sections.filter((k) => k !== null).length;

  // Two headings on one line: every word run is itself a heading.
  const merged = content.some((line, i) => {
    if (line.length > 60 || sections[i] !== null) return false;
    // Split at wide gaps first ("WORK EXPERIENCE    TECHNICAL SKILLS"), then
    // word by word ("Languages Certifications").
    for (const parts of [line.split(/\s{2,}/), line.split(/\s+/)]) {
      const words = parts.map((w) => w.trim()).filter(Boolean);
      if (words.length < 2 || words.length > 3) continue;
      const keys = new Set(words.map((w) => detectSection(w)));
      if (!keys.has(null) && keys.size === words.length) return true;
    }
    return false;
  });
  if (merged) return true;
  if (headingCount < 4) return false;

  let current: string | null = null;
  let previousWasHeading = false;
  for (let i = 0; i < content.length; i++) {
    const key = sections[i];
    if (key !== null) {
      if (previousWasHeading) return true;
      current = key;
      previousWasHeading = true;
      continue;
    }
    const firstUnderHeading = previousWasHeading;
    previousWasHeading = false;
    if (current === null || current === "personal" || current === "contact") continue;
    const line = content[i];
    // The first line of a profile is a sentence, not a bare place name: a
    // "Abu Dhabi, UAE" there is the sidebar's address.
    if (firstUnderHeading && current === "summary" && line.split(/\s+/).length <= 4 && looksLikeLocation(line)) return true;
    // A line that is only an email address or only a phone number.
    // (Nine digits or more: "2011 - 2015" is a pair of years, not a phone.)
    const digits = line.replace(/\D/g, "").length;
    if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(line) || (digits >= 9 && /^\+?\d[\d\s()-]+\d$/.test(line))) return true;
  }
  return false;
}

// ── Phone normalization ──────────────────────────────────────────────────────

/**
 * Normalize UAE phone formats toward "+971 5X XXX XXXX". "00971…" and bare
 * "971…"/"05X…" forms are common in Word CVs; ATS systems and recruiters
 * expect the +971 form. Non-UAE numbers pass through untouched.
 */
function normalizePhone(raw: string): string {
  const original = raw.trim();
  const digits = original.replace(/\D/g, "");
  let local: string | null = null;
  if (digits.startsWith("00971")) local = digits.slice(5);
  else if (digits.startsWith("971") && digits.length >= 11 && digits.length <= 12)
    local = digits.slice(3);
  else if (digits.startsWith("05") && digits.length === 10) local = digits.slice(1);
  else if (original.startsWith("+971")) local = digits.slice(3);
  if (local === null) return original;
  const grouped =
    local.length === 9
      ? `${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`
      : local;
  return `+971 ${grouped}`.trim();
}

// ── Projects block parser ────────────────────────────────────────────────────

function parseProjectsBlock(lines: string[]): ParsedProject[] {
  const out: ParsedProject[] = [];
  let current: ParsedProject | null = null;
  const push = () => {
    if (current && ((current.name ?? "").trim() || current.bullets?.length)) {
      out.push(current);
    }
    current = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (isBulletLine(line)) {
      if (!current) current = { bullets: [] };
      current.bullets = current.bullets ?? [];
      current.bullets.push(stripBulletPrefix(line));
      continue;
    }
    // New project header. "Name — detail" puts the detail into the first
    // bullet so nothing the user wrote is dropped.
    push();
    // Detect a link anywhere in the header: an explicit URL first, else a bare
    // domain ("usehisaab.com") — our exports strip http/www, so project links
    // arrive as bare domains and used to get stranded inside the name.
    const urlMatch = line.match(GENERIC_URL_RE) ?? line.match(BARE_DOMAIN_RE);
    const link = urlMatch
      ? urlMatch[0].replace(/[.,;:)]+$/, "")
      : undefined;
    // Split on glued/spaced separators (pipe/middot/bullet glue-safe), then
    // drop the link token so it doesn't double up as the name or a bullet.
    const parts = line
      .split(/\s*[|·•]\s*|\s+(?:—|–)\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const nonLink = parts.filter((p) => !link || p !== link);
    current = {
      name: nonLink[0] ?? parts[0] ?? "",
      link,
      bullets: nonLink.slice(1).filter(Boolean),
    };
  }
  push();
  return out;
}

// ── Contact harvesting ───────────────────────────────────────────────────────

const CONTACT_SCAN_DEPTH = 30;

/** A letter's salutation line — never a name or a headline. */
const SALUTATION_RE =
  /^(?:dear|to\s+whom\s+it\s+may\s+concern|hello|hi|greetings|good\s+(?:morning|afternoon|day))\b/i;

/** Base Arabic-script letters (after the PDF adapter's NFKC). */
const ARABIC_LETTER_RE = /[ؠ-يٱ-ۓ]/;

/**
 * True when the document's Arabic reads in VISUAL order (letters reversed),
 * which is how pdf.js returns Chrome-printed Arabic: "ليلى حداد" arrives as
 * "اددح ىليل". Our own react-pdf export extracts in logical order. Signal:
 * ة / ى only ever END a word and "ال" STARTS one, so in reversed text words
 * begin with ة / ى and end with "لا". Reversed Arabic must not be adopted as
 * the name or headline — an empty field is honest, a mirrored name is not.
 */
function arabicLooksVisualOrder(lines: string[]): boolean {
  let logical = 0;
  let visual = 0;
  for (const line of lines) {
    if (!line || !ARABIC_LETTER_RE.test(line)) continue;
    for (const raw of line.split(/\s+/)) {
      const w = raw.replace(/[^ؠ-يٱ-ۓ]/g, "");
      if (w.length < 3) continue;
      if (/[ةى]$/.test(w) || /^ال/.test(w)) logical++;
      if (/^[ةى]/.test(w) || /لا$/.test(w)) visual++;
    }
  }
  return visual >= 2 && visual > logical;
}

function harvestContact(lines: string[]): {
  contact: NonNullable<ParsedDocument["contact"]>;
  nameLine: number;
  consumedLines: Set<number>;
} {
  const contact: NonNullable<ParsedDocument["contact"]> = {};
  const consumed = new Set<number>();
  let nameLine = -1;

  const depth = Math.min(lines.length, CONTACT_SCAN_DEPTH);

  for (let i = 0; i < depth; i++) {
    const line = lines[i];
    if (!line) continue;
    const sec = detectSection(line);
    if (sec && CONTACT_TRANSPARENT_SECTIONS.has(sec)) continue;
    if (sec) break;

    let matchedSomething = false;

    const emailMatch = line.match(EMAIL_RE);
    if (emailMatch && !contact.email) {
      contact.email = emailMatch[0];
      matchedSomething = true;
    }

    const liMatch = line.match(LINKEDIN_RE);
    if (liMatch && !contact.linkedin) {
      contact.linkedin = `https://linkedin.com/in/${liMatch[1]}`;
      matchedSomething = true;
    }

    // Find a non-LinkedIn URL on the same line. Used for website.
    // Use the bare-domain matcher because our templates strip http/www from
    // displayed links — "interior-360.com", not "https://interior-360.com".
    // Mask out emails first so their domain doesn't leak as a website hit.
    if (!contact.website) {
      const masked = line.replace(new RegExp(EMAIL_RE.source, "g"), " ");
      const urls = masked.match(new RegExp(BARE_DOMAIN_RE.source, "gi")) ?? [];
      const nonLi = urls.find((u) => !/linkedin\.com/i.test(u));
      if (nonLi) {
        contact.website = nonLi.replace(/[.,;:)]+$/, "");
        matchedSomething = true;
      }
    }

    const phoneMatch = line.match(PHONE_RE);
    if (phoneMatch && !contact.phone) {
      // Reject false positives (date ranges, stray years) — phones must have
      // 8 ≤ digit-count ≤ 15.
      const digits = phoneMatch[0].replace(/\D/g, "");
      if (digits.length >= 8 && digits.length <= 15) {
        contact.phone = normalizePhone(phoneMatch[0]);
        matchedSomething = true;
      }
    }

    // Location: check the whole line, AND each segment of a multi-field
    // contact bar like "email | phone | Dubai | linkedin | website".
    if (!contact.location) {
      const segments = line.split(/\s+\|\s+|\s+·\s+|\s+•\s+/);
      for (const seg of segments) {
        // Strip any leading emoji/icon prefix used in our PDF templates
        // (📍, ✉️, 📞, etc.) so the saved value is plain text, and drop a
        // leading "Location:" / "Address:" / "City:" label — Word CVs label
        // their contact lines, and the label used to leak into the value.
        const s = seg
          .replace(/^[^A-Za-zÀ-ɏ0-9]+/, "")
          .replace(/^(?:location|address|city)\s*[:\-–]\s*/i, "")
          .trim();
        if (!s) continue;
        if (s.match(EMAIL_RE)) continue;
        if (s.match(BARE_DOMAIN_RE)) continue;
        if (s.match(PHONE_RE)) {
          const digits = s.replace(/\D/g, "");
          if (digits.length >= 8 && digits.length <= 15) continue;
        }
        if (looksLikeLocation(s)) {
          contact.location = s;
          matchedSomething = true;
          break;
        }
      }
    }

    if (matchedSomething) consumed.add(i);
  }

  const arabicVisual = arabicLooksVisualOrder(lines);

  // Name: the first non-consumed, short, alphabetic line in the top depth
  // that doesn't look like a section header or contact value.
  for (let i = 0; i < depth; i++) {
    if (consumed.has(i)) continue;
    const line = lines[i]?.trim();
    if (!line) continue;
    const sec = detectSection(line);
    // Skip (never adopt as the name) a contact-transparent heading; any other
    // heading means the header block is over.
    if (sec && CONTACT_TRANSPARENT_SECTIONS.has(sec)) continue;
    if (sec) break;
    if (line.length > 70) continue;
    if (line.match(EMAIL_RE) || line.match(GENERIC_URL_RE) || line.match(PHONE_RE)) continue;
    // D4 (session 5): a name is never a bullet and never carries a number.
    // On an Arabic PDF the first line the letter test accepted was a bullet,
    // so First name became "•" and Last name a whole sentence.
    if (isBulletLine(line) || /^[•·●◦▪■*›▸▶►★]/.test(line) || /\d/.test(line)) continue;
    if (arabicVisual && ARABIC_LETTER_RE.test(line)) continue;
    if (SALUTATION_RE.test(line)) continue;
    // Must contain at least one alphabetic char and not look like a headline / sentence.
    if (!/[A-Za-zÀ-ɏ؀-ۿ]/.test(line)) continue;
    // Likely headline if it's a known job title.
    if (looksLikeRole(line)) {
      // Could still be the name on the same line; but typically headline.
      // Treat as headline, not name.
      continue;
    }
    contact.name = line;
    consumed.add(i);
    nameLine = i;
    break;
  }

  // Headline / tagline: the title line that sits with the name in the header
  // block (e.g. "Senior Operations Manager", "Odoo Administrator"). The parser
  // used to drop this into the unplaced bucket; we now lift it into the contact
  // so it seeds the builder's headline directly. We look just below the name,
  // skip any already-consumed contact lines, and accept a line that reads like a
  // job title or carries a title separator ("Accountant | CMA Candidate").
  if (nameLine >= 0 && !contact.headline) {
    // D4 (session 5): an Arabic CV's headline is the Arabic line right under
    // an Arabic name — the English role-word test can never accept it, and
    // the scan used to run on into the (unrecognised) Arabic sections and
    // take a dated role line as the headline because it held an em dash.
    const arabicName = ARABIC_LETTER_RE.test(contact.name ?? "");
    let firstCandidate = true;
    for (let i = nameLine + 1; i < depth; i++) {
      if (consumed.has(i)) continue;
      const line = lines[i]?.trim();
      if (!line) continue;
      const sec = detectSection(line);
      if (sec && CONTACT_TRANSPARENT_SECTIONS.has(sec)) continue;
      if (sec) break;
      if (line.length > 90) continue;
      // Skip contact-value lines — those aren't the headline.
      if (
        line.match(EMAIL_RE) ||
        line.match(GENERIC_URL_RE) ||
        line.match(BARE_DOMAIN_RE) ||
        line.match(PHONE_RE)
      ) {
        continue;
      }
      const wasFirst = firstCandidate;
      firstCandidate = false;
      if (
        wasFirst &&
        arabicName &&
        ARABIC_LETTER_RE.test(line) &&
        !/[A-Za-z\d]/.test(line) &&
        !isBulletLine(line) &&
        line.length <= 60
      ) {
        contact.headline = line;
        consumed.add(i);
        break;
      }
      // D8 (session 5): a cover letter's "Dear Hiring Manager," was taken as
      // the headline (it holds the role word "manager").
      if (SALUTATION_RE.test(line)) continue;
      // A headline carries no dates; a dated line is a role or a degree.
      if (extractDates(line).length > 0) continue;
      const titleish = looksLikeRole(line) || /\s[|·•—–]\s/.test(line);
      if (titleish) {
        contact.headline = line;
        consumed.add(i);
        break;
      }
    }
  }

  return { contact, nameLine, consumedLines: consumed };
}

/**
 * Contact details under a "Contact" heading anywhere in the file (5B). The
 * header scan above stops at the first real heading, so a sidebar that is
 * read after the main column never reached it. Fills only what is still
 * empty, never the name or the headline, and returns the lines it used.
 */
function harvestContactSections(
  lines: string[],
  contact: NonNullable<ParsedDocument["contact"]>,
): Set<number> {
  const used = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (detectSection(lines[i]) !== "contact") continue;
    let end = i + 1;
    while (end < lines.length && end - i <= 12 && (!lines[end] || detectSection(lines[end]) === null)) end++;
    const found = harvestContact(lines.slice(i + 1, end));
    for (const key of ["email", "phone", "location", "linkedin", "website"] as const) {
      if (!contact[key] && found.contact[key]) contact[key] = found.contact[key];
    }
    for (const k of found.consumedLines) {
      const line = lines[i + 1 + k];
      if (k === found.nameLine || line === found.contact.headline) continue;
      used.add(i + 1 + k);
    }
  }
  return used;
}

// ── Public entry point ───────────────────────────────────────────────────────

export function parseTextToDocument(
  text: string,
  opts: ParseTextOptions = {},
): ParsedDocument {
  // Normalise: split, trim, drop empty. We keep an index-aligned array so the
  // contact harvester can mark lines as consumed.
  const rawLines = text.split(/\r?\n/);
  const lines = rawLines.map((l) => l.replace(/ /g, " ").trim());

  const result: ParsedDocument = {
    contact: {},
    summary: "",
    experience: [],
    education: [],
    skills: [],
    languages: [],
    certifications: [],
    projects: [],
    uae: {},
  };

  const { contact, consumedLines } = harvestContact(lines);
  for (const i of harvestContactSections(lines, contact)) consumedLines.add(i);
  result.contact = contact;

  // UAE labeled fields can appear anywhere (header block or a "Personal
  // Details" section) — sweep the whole document and consume the lines so
  // they don't pollute the section buffers.
  const {
    uae,
    consumedLines: uaeConsumed,
    leftovers: uaeLeftovers,
    raw: uaeRaw,
  } = harvestUaeFields(lines);
  result.uae = uae;
  if (Object.keys(uaeRaw).length > 0) result.uaeRaw = uaeRaw;
  if (looksInterleaved(lines)) result.layout = { interleaved: true };
  for (const i of uaeConsumed) consumedLines.add(i);

  // Section routing — start AFTER the first section header (so headline /
  // tagline lines in the header block don't accidentally land in "summary").
  let currentSection: string | null = null;
  const buffers: Record<string, string[]> = {
    summary: [],
    experience: [],
    education: [],
    skills: [],
    languages: [],
    certifications: [],
    projects: [],
    // "Personal Details" has no content parser of its own — harvestUaeFields
    // already took the labeled lines document-wide, so this buffer only ever
    // holds the leftovers (marital status, gender, religion, father's name).
    // They land in `unplaced`; before this section existed they were appended
    // to whatever section preceded them.
    personal: [],
    // The same for a "Contact" section: harvestContactSections took the
    // email, phone and city; anything else under it is shown, not guessed.
    contact: [],
  };

  // Find the first section header — everything before it is the contact /
  // headline block.
  let firstSectionIdx = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (detectSection(lines[i])) {
      firstSectionIdx = i;
      break;
    }
  }

  // Header-block lines we couldn't harvest (headlines, taglines, column
  // labels) used to be silently dropped. Collect them so the review screen
  // can show a copyable "we couldn't place this" bucket (audit Wave 3).
  const unplaced: string[] = [];
  for (let i = 0; i < firstSectionIdx; i++) {
    const line = lines[i];
    if (!line) continue;
    if (consumedLines.has(i)) continue;
    unplaced.push(line);
  }
  // Labeled UAE values the select fields cannot show (see harvestUaeFields).
  unplaced.push(...uaeLeftovers);
  result.unplaced = unplaced;

  for (let i = firstSectionIdx; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    if (consumedLines.has(i)) continue;
    const sec = detectSection(line);
    if (sec) {
      currentSection = sec;
      continue;
    }
    if (currentSection && buffers[currentSection] !== undefined) {
      buffers[currentSection].push(line);
    }
  }

  // Personal-details leftovers surface as "we couldn't place this" rather than
  // being dropped — same contract as the header block above.
  if (buffers.personal.length > 0 || buffers.contact.length > 0) {
    result.unplaced = [...unplaced, ...buffers.personal, ...buffers.contact];
  }

  // PDF text column width in characters (0 for DOCX / pasted text), used to
  // tell a renderer's line wrap from an author's line break.
  const wrapWidth = wrapWidthOf(lines, opts);

  result.summary = buffers.summary.join(" ").replace(/\s{2,}/g, " ").trim();
  const experienceLeftovers: string[] = [];
  result.experience = parseExperienceBlock(
    buffers.experience,
    wrapWidth,
    experienceLeftovers,
  );
  if (experienceLeftovers.length > 0) {
    result.unplaced = [...(result.unplaced ?? []), ...experienceLeftovers];
  }
  result.education = parseEducationBlock(buffers.education);
  result.certifications = parseCertificationsBlock(buffers.certifications);
  // A detected Projects section used to be buffered and then silently
  // dropped — nothing the parser detects gets discarded any more.
  result.projects = parseProjectsBlock(buffers.projects);

  // D9: rejoin list items the PDF renderer wrapped across two lines (PDF only,
  // see joinWrappedListLines for the guards).
  result.skills = flattenList(joinWrappedListLines(buffers.skills, wrapWidth));

  // Languages: `languages` stays the plain name list (its consumers all read
  // names), and `languageDetails` carries the same entries with the stated
  // proficiency mapped to CvLanguage.level. The two are index-aligned.
  const parsedLanguages = flattenList(joinWrappedListLines(buffers.languages, wrapWidth))
    .map(parseLanguageEntry)
    .filter((l) => l.name);
  result.languages = parsedLanguages.map((l) => l.name);
  result.languageDetails = parsedLanguages;

  // Two-column PDFs merge section headers onto one line, so languages and
  // certifications can land in Skills — re-route them by content (see
  // rescueMisbucketedSkills). No-op on cleanly-parsed CVs.
  rescueMisbucketedSkills(result);

  return result;
}
