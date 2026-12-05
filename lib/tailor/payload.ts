/**
 * Tailor my whole CV to this job ad — what would leave the browser
 * (2026-12, Pro tailoring engine, library only: no route and no UI yet).
 *
 * This is the ONE place that decides which parts of the CV a tailoring request
 * carries. It is an excerpt, not the CV: headline, summary, up to 8 roles
 * (id, title, company, dates, up to 8 bullets each), up to 40 skill names,
 * certification names, visa status and availability. No name, no contact
 * details, no photo, no education, no languages, no nationality or date of
 * birth. It is wider than the cover letter's excerpt (every role, not the
 * latest one), so shipping a route on top of it is a founder decision with a
 * disclosure on the page and a line in the privacy policy on www — see
 * CLAUDE.md, "Privacy posture". payload.test.ts pins the list.
 *
 * Bullets keep their position. `bullets[i]` is the CV's bullet i, and "" marks
 * one that is blank in the CV or beyond the limit. A rewrite is addressed by
 * that index, so a blank bullet in the middle of a role cannot shift every
 * later rewrite onto the wrong line.
 *
 * Pure and dependency-free so it is unit-testable from Node.
 */

import type { CvData } from "../types/cv";
import { JD_MIN_TEXT } from "../jdMatch/types";

export const TAILOR_LIMITS = {
  roles: 8,
  /** Non-blank bullets sent per role. */
  bullets: 8,
  /** Positions kept per role, blanks included (a CV can carry empty rows). */
  bulletSlots: 24,
  bulletChars: 400,
  skills: 40,
  skillChars: 60,
  certifications: 20,
  certificationChars: 120,
  headlineChars: 120,
  summaryChars: 1200,
  roleIdChars: 64,
  jobTextChars: 12_000,
  /** The same minimum JD Match uses before it will analyse a paste. */
  jobTextMinChars: JD_MIN_TEXT,
  // What a reply may carry (enforced in reply.ts).
  replyBulletChars: 600,
  replySummaryChars: 1200,
  missing: 12,
  missingChars: 60,
} as const;

export type TailorRole = {
  id: string;
  title: string;
  company: string;
  period: string;
  /** Position = the CV's bullet index. "" = blank in the CV, or not sent. */
  bullets: string[];
};

export type TailorCvExcerpt = {
  headline: string;
  summary: string;
  roles: TailorRole[];
  skills: string[];
  certifications: string[];
  visaStatus: string;
  availability: string;
};

export type TailorRequest = {
  jobText: string;
  cv: TailorCvExcerpt;
};

/** Collapse whitespace, trim, cut. The form every excerpt string is compared in. */
export const clipText = (v: string | undefined, max: number) =>
  (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const isBlankRole = (e: CvData["experience"][number]) =>
  !(e.role ?? "").trim() && !(e.company ?? "").trim() && !e.bullets.some((b) => b.trim());

/** Keep positions, blank everything after the limit, drop trailing blanks. */
function clipBullets(bullets: string[]): string[] {
  let sent = 0;
  const out = bullets.slice(0, TAILOR_LIMITS.bulletSlots).map((b) => {
    const text = clipText(b, TAILOR_LIMITS.bulletChars);
    if (!text || sent >= TAILOR_LIMITS.bullets) return "";
    sent += 1;
    return text;
  });
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}

/** Build the excerpt a tailoring plan is written from. */
export function buildTailorExcerpt(cv: CvData): TailorCvExcerpt {
  return {
    headline: clipText(cv.personal.headline, TAILOR_LIMITS.headlineChars),
    summary: clipText(cv.personal.summary, TAILOR_LIMITS.summaryChars),
    roles: cv.experience
      .filter((e) => !isBlankRole(e) && clipText(e.id, TAILOR_LIMITS.roleIdChars))
      .slice(0, TAILOR_LIMITS.roles)
      .map((e) => ({
        id: clipText(e.id, TAILOR_LIMITS.roleIdChars),
        title: clipText(e.role, 120),
        company: clipText(e.company, 120),
        period: [clipText(e.startDate, 20), e.isCurrent ? "Present" : clipText(e.endDate, 20)]
          .filter(Boolean)
          .join(" – "),
        bullets: clipBullets(e.bullets),
      })),
    skills: cv.skills
      .map((s) => clipText(s.name, TAILOR_LIMITS.skillChars))
      .filter(Boolean)
      .slice(0, TAILOR_LIMITS.skills),
    certifications: cv.certifications
      .map((c) => clipText(c.name, TAILOR_LIMITS.certificationChars))
      .filter(Boolean)
      .slice(0, TAILOR_LIMITS.certifications),
    visaStatus: clipText(cv.personal.visaStatus, 40),
    availability: clipText(cv.personal.availability, 40),
  };
}

/**
 * True when there is something an editor could work on: a summary, a bullet,
 * or at least two skills to put in order.
 */
export function excerptIsTailorable(x: TailorCvExcerpt): boolean {
  return Boolean(
    x.summary || x.roles.some((r) => r.bullets.some(Boolean)) || x.skills.length >= 2,
  );
}

export function jobTextIsUsable(jobText: string): boolean {
  return jobText.trim().length >= TAILOR_LIMITS.jobTextMinChars;
}

export function buildTailorRequest(cv: CvData, jobText: string): TailorRequest {
  return {
    jobText: (jobText ?? "").trim().slice(0, TAILOR_LIMITS.jobTextChars),
    cv: buildTailorExcerpt(cv),
  };
}

/**
 * Server-side: coerce an unknown JSON body into a TailorRequest, or null when
 * there is nothing to tailor or the job text is too short to be an advert.
 * Every string is clipped again here — the limits are enforced on the server,
 * not trusted from the client.
 */
export function parseTailorRequest(raw: unknown): TailorRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? clipText(v, max) : "");
  const list = (v: unknown, max: number, each: number) =>
    Array.isArray(v)
      ? v
          .filter((x): x is string => typeof x === "string")
          .map((x) => clipText(x, each))
          .filter(Boolean)
          .slice(0, max)
      : [];
  const cvRaw = (r.cv && typeof r.cv === "object" ? r.cv : {}) as Record<string, unknown>;

  const seen = new Set<string>();
  const roles: TailorRole[] = [];
  for (const item of Array.isArray(cvRaw.roles) ? cvRaw.roles : []) {
    if (roles.length >= TAILOR_LIMITS.roles) break;
    if (!item || typeof item !== "object") continue;
    const role = item as Record<string, unknown>;
    const id = str(role.id, TAILOR_LIMITS.roleIdChars);
    // A role a rewrite cannot be addressed to is not sent on.
    if (!id || seen.has(id)) continue;
    const bullets = clipBullets(
      // A non-string keeps its position as a blank: positions are addresses.
      Array.isArray(role.bullets) ? role.bullets.map((b) => (typeof b === "string" ? b : "")) : [],
    );
    const title = str(role.title, 120);
    const company = str(role.company, 120);
    if (!title && !company && bullets.length === 0) continue;
    seen.add(id);
    roles.push({ id, title, company, period: str(role.period, 48), bullets });
  }

  const cv: TailorCvExcerpt = {
    headline: str(cvRaw.headline, TAILOR_LIMITS.headlineChars),
    summary: str(cvRaw.summary, TAILOR_LIMITS.summaryChars),
    roles,
    skills: list(cvRaw.skills, TAILOR_LIMITS.skills, TAILOR_LIMITS.skillChars),
    certifications: list(cvRaw.certifications, TAILOR_LIMITS.certifications, TAILOR_LIMITS.certificationChars),
    visaStatus: str(cvRaw.visaStatus, 40),
    availability: str(cvRaw.availability, 40),
  };
  const jobText = typeof r.jobText === "string" ? r.jobText.trim().slice(0, TAILOR_LIMITS.jobTextChars) : "";
  if (!jobTextIsUsable(jobText)) return null;
  if (!excerptIsTailorable(cv)) return null;
  return { jobText, cv };
}

/** Every string of the excerpt as one text: what the guards read facts from. */
export function excerptText(x: TailorCvExcerpt): string {
  return [
    x.headline,
    x.summary,
    ...x.roles.flatMap((r) => [r.title, r.company, r.period, ...r.bullets]),
    ...x.skills,
    ...x.certifications,
    x.visaStatus,
    x.availability,
  ]
    .filter(Boolean)
    .join("\n");
}
