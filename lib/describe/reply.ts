/**
 * Reading one Messages API reply for "describe yourself in plain words"
 * (2026-12-08), and enforcing the truthfulness rules on it in code.
 *
 *   draft     a document the import review screen can show. Everything in
 *             it has passed lib/describe/guards.ts; `dropped` says what did
 *             not.
 *   declined  the model chose not to answer, or nothing it wrote could be
 *             matched to the person's own words. An honest "nothing to
 *             draft": asking again is pointless.
 *   unusable  the reply could not be read (cut off, prose, not an object).
 *             Usually a one-off; the route asks once more.
 *
 * What a draft may contain, whatever the model wrote:
 *   - every name (employer, job title, school, degree, subject, skill,
 *     language, certificate, place, nationality, visa status, date) is made
 *     of words the person typed, spelling and capitals aside;
 *   - every bullet and the summary add no figure, tool, licence or
 *     capitalised name, use no word of charge, result or level the person
 *     did not use, and are made mostly of the person's own words;
 *   - a language level is kept only when the person stated it beside that
 *     language; a job is "current" only when they say they still work;
 *   - no email address, phone number, link or date of birth: the model is
 *     not asked for them and this reader has no field for them.
 * A piece that fails is dropped, never repaired, and the person fills the
 * gap on the review screen.
 *
 * Server-side only (it imports lib/server).
 */
import { responseText } from "../server/anthropic";
import { countPlaceholders, normalizePlaceholders } from "../ai/placeholders";
import { parseObject } from "../tailor/reply";
import type {
  ParsedCertification,
  ParsedDocument,
  ParsedEducation,
  ParsedExperience,
  ParsedLanguage,
} from "../importers/adapter";
import type { LanguageLevel } from "../types/cv";
import {
  currentRoles,
  isDrivingLicence,
  isOwnName,
  mentionsDrivingLicence,
  proseProblem,
  readSource,
  statesLevel,
  statesNationality,
  unfinishedStudies,
  type ProseProblem,
} from "./guards";
import { DRAFT_LIMITS } from "./prompt";

/** What the guards removed, as counts only. Returned for the eval and the review note. */
export type DescribeDropped = {
  /** Every piece removed, of any kind. */
  total: number;
  /** Names and labels that held a word the person did not type. */
  names: number;
  /** Bullets and summaries, by the check that removed them. */
  prose: Record<ProseProblem | "placeholders", number>;
  /** Jobs and courses left with neither a title nor a place. */
  entries: number;
  /**
   * Pieces that passed the checks, or were never read, because a list was
   * full (more jobs, bullets, skills than a draft holds). Not part of
   * `total`: nothing was wrong with them, so the review says so separately.
   */
  cut: number;
};

export type DescribeReply =
  | { kind: "draft"; parsed: ParsedDocument; dropped: DescribeDropped }
  | { kind: "declined" }
  | { kind: "unusable" };

const DRAFT_KEYS = ["experience", "education", "skills"] as const;

const LEVELS: readonly LanguageLevel[] = [
  "native", "fluent", "full_professional", "professional", "advanced",
  "intermediate", "conversational", "elementary", "beginner",
];

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();
const text = (v: unknown): string => (typeof v === "string" ? collapse(v) : "");
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const record = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** "Present" in a date field is a statement about the job, not a date. */
const PRESENT_RE = /^(?:present|current|now|to date|till date|ongoing|today)$/i;

export function readDescribeReply(data: unknown, sourceText: string): DescribeReply {
  const stopReason = (data as { stop_reason?: unknown } | null)?.stop_reason;
  if (stopReason === "refusal") return { kind: "declined" };

  const reply = parseObject(responseText(data));
  if (reply === null) return { kind: "unusable" };
  // An object with none of the sections is some other answer, not a draft.
  if (!DRAFT_KEYS.some((k) => k in reply)) return { kind: "unusable" };

  const source = readSource(sourceText);
  const dropped: DescribeDropped = {
    total: 0,
    names: 0,
    prose: {
      tooLong: 0, numbers: 0, products: 0, credentials: 0, strongerClaim: 0,
      names: 0, ungrounded: 0, placeholders: 0,
    },
    entries: 0,
    cut: 0,
  };

  /** At most `max` items of a list; what is past the cap is counted, not lost in silence. */
  const capped = (v: unknown, max: number): unknown[] => {
    if (Array.isArray(v) && v.length > max) dropped.cut += v.length - max;
    return list(v, max);
  };

  /** A name or label made of the person's own words, or "". */
  const name = (v: unknown, maxChars: number = DRAFT_LIMITS.nameChars): string => {
    const value = text(v);
    if (!value) return "";
    if (value.length > maxChars || !isOwnName(value, source)) {
      dropped.names += 1;
      dropped.total += 1;
      return "";
    }
    return value;
  };

  /** A date as the person wrote it, or "". "Present" is not a date. */
  const date = (v: unknown): string => (PRESENT_RE.test(text(v)) ? "" : name(v, DRAFT_LIMITS.dateChars));

  /** A sentence that passed the checks, or "". */
  const prose = (v: unknown, maxChars: number, blanks: number): string => {
    const value = normalizePlaceholders(text(v));
    if (!value) return "";
    const problem: ProseProblem | "placeholders" | null =
      countPlaceholders(value) > blanks ? "placeholders" : proseProblem(value, source, maxChars);
    if (problem) {
      dropped.prose[problem] += 1;
      dropped.total += 1;
      return "";
    }
    return value;
  };

  const dropEntry = () => {
    dropped.entries += 1;
    dropped.total += 1;
  };

  // ── Experience ─────────────────────────────────────────────────────────
  const experience: ParsedExperience[] = [];
  /** What the model said about each kept job being the current one. */
  const markedCurrent: boolean[] = [];
  for (const item of capped(reply.experience, DRAFT_LIMITS.roles)) {
    const e = record(item);
    if (!e) continue;
    const role = name(e.role);
    const company = name(e.company);
    if (!role && !company) {
      dropEntry();
      continue;
    }
    const seen = new Set<string>();
    const bullets: string[] = [];
    for (const b of capped(e.bullets, DRAFT_LIMITS.bullets * 2)) {
      const bullet = prose(b, DRAFT_LIMITS.bulletChars, 1);
      if (!bullet || seen.has(bullet.toLowerCase())) continue;
      if (bullets.length >= DRAFT_LIMITS.bullets) {
        dropped.cut += 1;
        continue;
      }
      seen.add(bullet.toLowerCase());
      bullets.push(bullet);
    }
    markedCurrent.push(e.isCurrent === true || PRESENT_RE.test(text(e.endDate)));
    experience.push({
      role,
      company,
      location: name(e.location),
      startDate: date(e.startDate),
      endDate: date(e.endDate),
      isCurrent: false,
      // No bullets is left undefined: the mapper then gives the card one
      // empty line to type in.
      ...(bullets.length > 0 ? { bullets } : {}),
    });
  }
  // "Current" is the person's statement about one job, not about the text
  // as a whole: with two jobs in the draft, the one they still hold is the
  // one their own words tie it to, whichever the model marked.
  const stillHeld = currentRoles(experience.map((e) => ({ role: e.role ?? "", company: e.company ?? "" })), source);
  experience.forEach((e, i) => {
    if (!markedCurrent[i] || !stillHeld[i]) return;
    e.isCurrent = true;
    e.endDate = "";
  });

  // ── Education ──────────────────────────────────────────────────────────
  const studies: ParsedEducation[] = [];
  for (const item of capped(reply.education, DRAFT_LIMITS.education)) {
    const e = record(item);
    if (!e) continue;
    const degree = name(e.degree);
    const school = name(e.school);
    if (!degree && !school) {
      dropEntry();
      continue;
    }
    studies.push({
      degree,
      school,
      field: name(e.field),
      startDate: date(e.startDate),
      endDate: date(e.endDate),
    });
  }
  // A course the person says they did not finish would print as a degree:
  // the CV has no field that says otherwise. Dropped, and counted.
  const notFinished = unfinishedStudies(
    studies.map((s) => ({ degree: s.degree ?? "", field: s.field ?? "", school: s.school ?? "" })),
    source,
  );
  const education = studies.filter((_, i) => {
    if (notFinished[i]) dropEntry();
    return !notFinished[i];
  });

  // ── Skills ─────────────────────────────────────────────────────────────
  const skills: string[] = [];
  const seenSkills = new Set<string>();
  for (const item of capped(reply.skills, DRAFT_LIMITS.skills * 2)) {
    const skill = name(item, DRAFT_LIMITS.skillChars);
    if (!skill || seenSkills.has(skill.toLowerCase())) continue;
    if (skills.length >= DRAFT_LIMITS.skills) {
      dropped.cut += 1;
      continue;
    }
    seenSkills.add(skill.toLowerCase());
    skills.push(skill);
  }

  // ── Languages ──────────────────────────────────────────────────────────
  const languageDetails: ParsedLanguage[] = [];
  const seenLanguages = new Set<string>();
  for (const item of capped(reply.languages, DRAFT_LIMITS.languages * 2)) {
    const l = record(item);
    const language = name(l ? l.name : item, DRAFT_LIMITS.skillChars);
    if (!language || seenLanguages.has(language.toLowerCase())) continue;
    if (languageDetails.length >= DRAFT_LIMITS.languages) {
      dropped.cut += 1;
      continue;
    }
    seenLanguages.add(language.toLowerCase());
    const asked = l ? text(l.level) : "";
    // The model's word for the level is only a hint that there is one
    // ("basic", "beginner" and "elementary" are one idea to it). The level
    // kept is the one the person's own text states beside this language;
    // with none there, the language stays and the level is left out.
    const level = asked ? LEVELS.find((lv) => statesLevel(language, lv, source)) : undefined;
    if (asked && !level) {
      dropped.names += 1;
      dropped.total += 1;
    }
    languageDetails.push(level ? { name: language, level } : { name: language });
  }

  // ── Driving licence ────────────────────────────────────────────────────
  const licence = text(reply.drivingLicense);
  const drivingLicense = licence && mentionsDrivingLicence(source) ? name(licence, 60) : "";
  if (licence && !mentionsDrivingLicence(source)) {
    dropped.names += 1;
    dropped.total += 1;
  }

  // ── Certifications ─────────────────────────────────────────────────────
  const certifications: ParsedCertification[] = [];
  for (const item of capped(reply.certifications, DRAFT_LIMITS.certifications)) {
    const c = record(item);
    if (!c) continue;
    const certificate = name(c.name);
    if (!certificate) continue;
    // The driving licence has its own field; it is not listed twice.
    if (drivingLicense && isDrivingLicence(certificate)) continue;
    certifications.push({ name: certificate, issuer: name(c.issuer), date: date(c.date) });
  }

  // Nothing a CV could be built on: an honest "nothing to draft".
  if (experience.length === 0 && education.length === 0 && skills.length === 0) {
    return { kind: "declined" };
  }

  // ── The person ─────────────────────────────────────────────────────────
  const fullName = name(reply.name);
  // A name is a few words of letters. An employer taken for the person's
  // name is left out; they type their own on the review screen.
  const taken = new Set(
    [...experience.map((e) => e.company), ...education.map((e) => e.school)]
      .filter(Boolean)
      .map((s) => (s as string).toLowerCase()),
  );
  const personName =
    fullName && /^[\p{L} .'-]+$/u.test(fullName) && fullName.split(" ").length <= 4 && !taken.has(fullName.toLowerCase())
      ? fullName
      : "";
  const location = name(reply.location);
  // The summary is a sentence the person will sign: it takes no blank.
  const summary = prose(reply.summary, DRAFT_LIMITS.summaryChars, 0);

  // A country in the text is a nationality only when the person says so
  // about themselves ("12th pass from India" is where the school was).
  const saidNationality = text(reply.nationality);
  const nationalityStated = saidNationality !== "" && statesNationality(saidNationality, source);
  const nationality = nationalityStated ? name(saidNationality, 40) : "";
  if (saidNationality && !nationalityStated) {
    dropped.names += 1;
    dropped.total += 1;
  }
  const visaStatus = name(reply.visaStatus, 60);
  const availability = name(reply.availability, 60);

  const parsed: ParsedDocument = {
    ...(personName || location
      ? { contact: { ...(personName ? { name: personName } : {}), ...(location ? { location } : {}) } }
      : {}),
    ...(summary ? { summary } : {}),
    ...(experience.length ? { experience } : {}),
    ...(education.length ? { education } : {}),
    ...(skills.length ? { skills } : {}),
    ...(languageDetails.length
      ? { languages: languageDetails.map((l) => l.name), languageDetails }
      : {}),
    ...(certifications.length ? { certifications } : {}),
    ...(nationality || visaStatus || availability || drivingLicense
      ? {
          uae: {
            ...(nationality ? { nationality } : {}),
            ...(visaStatus ? { visaStatus } : {}),
            ...(availability ? { availability } : {}),
            ...(drivingLicense ? { drivingLicense } : {}),
          },
        }
      : {}),
    viaDescription: { dropped: dropped.total, ...(dropped.cut > 0 ? { cut: dropped.cut } : {}) },
  };

  return { kind: "draft", parsed, dropped };
}
