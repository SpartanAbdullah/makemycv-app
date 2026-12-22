/**
 * Reading one Messages API reply for the tailoring engine (2026-12, library
 * only), and enforcing the truthfulness rules on it in code.
 *
 *   plan      a tailoring plan the UI can stage. Everything in it has passed
 *             the guards; `dropped` says what did not.
 *   declined  the model chose not to answer (a refusal), or answered with
 *             nothing to change and nothing missing. An honest "nothing to
 *             suggest": asking again is pointless.
 *   unusable  the reply could not be read (cut off, prose, not an object).
 *             Usually a one-off; a route would ask once more.
 *
 * What a plan may contain, whatever the model wrote:
 *   - a bullet rewrite points at a bullet the excerpt has, differs from it
 *     by more than a word's form or a helping word, is at most 600
 *     characters, adds no figure, product or credential, uses no word of
 *     charge, result or level the bullet does not, and loses no figure the
 *     bullet had (lib/tailor/guards.ts). It replaces; nothing is ever
 *     appended, and a blank bullet is never filled in;
 *   - the summary is a rewrite of an existing summary under the same guards,
 *     with the whole excerpt as its source;
 *   - `skillOrder` is the CV's own skills and nothing else;
 *   - `missing` is a short list for the user to read. Nothing in it is
 *     applied to the CV by this module or by applyPlan.ts. A screen that
 *     offers to add one has to ask first when it is a credential, as every
 *     add path does (`isCredentialTerm`, CLAUDE.md "Truthfulness rules").
 *
 * Server-side only (it imports lib/server).
 */

import { responseText } from "../server/anthropic";
import { normalizePlaceholders } from "../ai/placeholders";
import { checkRewrite, guardsFailed, isCosmeticRewrite, type TailorGuard } from "./guards";
import { TAILOR_LIMITS, excerptText, type TailorRequest } from "./payload";

export type TailorBulletChange = {
  roleId: string;
  /** The bullet's index in the CV's role (and in the excerpt). */
  index: number;
  /** The bullet as it was sent. applyPlan refuses when the CV no longer says this. */
  original: string;
  text: string;
};

export type TailorPlan = {
  /** The rewritten summary, or null to leave the summary as it is. */
  summary: string | null;
  bullets: TailorBulletChange[];
  /** Every skill of the excerpt, most relevant to the advert first. */
  skillOrder: string[];
  /** What the advert asks for that the excerpt does not show. Display only. */
  missing: string[];
};

export type TailorDropReason = "invalid" | "unchanged" | "cosmetic" | "tooLong" | TailorGuard;

export type TailorDropped = {
  /**
   * Bullet rewrites removed. `total` counts each removed rewrite once.
   * invalid / unchanged / cosmetic / tooLong are exclusive; a rewrite that
   * reached the guards is counted under every guard it failed, so the guard
   * counts can add up to more than the rewrites they removed.
   */
  bullets: {
    total: number;
    invalid: number;
    unchanged: number;
    /** The same sentence with a word's form or a helping word changed. */
    cosmetic: number;
    tooLong: number;
    numbers: number;
    lostNumbers: number;
    products: number;
    credentials: number;
    /** A word of charge, result or level the bullet does not use. */
    strongerClaim: number;
  };
  /** Why the proposed summary was removed; [] when it was kept or none was proposed. */
  summary: TailorDropReason[];
  /** Names in `skillOrder` that are not skills of this CV (or were repeated). */
  skills: number;
  /**
   * Entries of `missing` removed: not short text, repeated, already in the
   * excerpt, about something the excerpt leaves out (a degree, a language,
   * the driving licence), or past the cap.
   */
  missing: number;
};

export type TailorReply =
  | { kind: "plan"; plan: TailorPlan; dropped: TailorDropped }
  | { kind: "declined" }
  | { kind: "unusable" };

/** At its limit, or one short of it: a text cut just after a space loses that space on its way here. (A whole text of exactly that length is left alone too: rare, and nothing is lost.) */
const maybeCut = (text: string, limit: number) => text.length >= limit - 1;

const PLAN_KEYS = ["summary", "bullets", "skillOrder", "missing"] as const;

/** Most entries read from one reply's `bullets`: every bullet of every role, twice over. */
const MAX_BULLET_ENTRIES = TAILOR_LIMITS.roles * TAILOR_LIMITS.bullets * 2;

/** The JSON object inside `text`, or null when there is none to read. Shared with lib/describe/reply.ts. */
export function parseObject(text: string): Record<string, unknown> | null {
  // The prompt forbids markdown, but a fenced block still turns up.
  const cleaned = text.replace(/```(?:json)?\s*/g, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();
const key = (s: string) => collapse(s).toLowerCase();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `raw` reduced to the CV's own skills, the rest appended in their original order. */
function orderSkills(raw: unknown, own: string[]): { order: string[]; dropped: number } {
  const left = own.map((name) => ({ name, used: false }));
  const order: string[] = [];
  let dropped = 0;
  for (const item of Array.isArray(raw) ? raw.slice(0, TAILOR_LIMITS.skills * 3) : []) {
    const hit =
      typeof item === "string" ? left.find((s) => !s.used && key(s.name) === key(item)) : undefined;
    if (!hit) {
      dropped += 1;
      continue;
    }
    hit.used = true;
    order.push(hit.name);
  }
  for (const s of left) if (!s.used) order.push(s.name);
  return { order, dropped };
}

/**
 * Education, languages and the driving licence are left out of the excerpt on
 * purpose (payload.ts), so nothing here can know whether the CV has them. A
 * "missing" entry that names one would tell a graduate their degree is not on
 * their CV. The prompt says not to list them; this is the check behind it.
 */
const NOT_IN_EXCERPT_RE =
  /\b(?:degree|bachelor(?:'?s)?|master'?s|b\.?sc|m\.?sc|b\.?tech|b\.?com|mba|phd|diploma|graduate|driving licen[cs]e|languages?|bilingual|arabic|english|hindi|urdu|french|tagalog|malayalam|tamil|bengali|russian|mandarin|chinese|farsi|persian|german|spanish)\b/i;

/** Short, distinct terms the excerpt does not already contain, capped. */
function readMissing(raw: unknown, excerpt: string): { missing: string[]; dropped: number } {
  const missing: string[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of Array.isArray(raw) ? raw.slice(0, TAILOR_LIMITS.missing * 4) : []) {
    const term = typeof item === "string" ? collapse(item) : "";
    const inExcerpt =
      term !== "" && new RegExp(`(?<![A-Za-z0-9])${escapeRe(term)}(?![A-Za-z0-9])`, "i").test(excerpt);
    if (
      !term ||
      term.length > TAILOR_LIMITS.missingChars ||
      seen.has(key(term)) ||
      NOT_IN_EXCERPT_RE.test(term) ||
      // The list says "the excerpt does not show this". A term that is there
      // word for word would make that sentence false.
      inExcerpt ||
      missing.length >= TAILOR_LIMITS.missing
    ) {
      dropped += 1;
      continue;
    }
    seen.add(key(term));
    missing.push(term);
  }
  return { missing, dropped };
}

export function readTailorReply(data: unknown, request: TailorRequest): TailorReply {
  const stopReason = (data as { stop_reason?: unknown } | null)?.stop_reason;
  if (stopReason === "refusal") return { kind: "declined" };

  const parsed = parseObject(responseText(data));
  if (parsed === null) return { kind: "unusable" };
  // An object with none of the four fields is some other answer, not a plan.
  if (!PLAN_KEYS.some((k) => k in parsed)) return { kind: "unusable" };

  const cv = request.cv;
  // Products and credentials are compared with everything the candidate sent.
  // A CV that lists certifications may say "certified" of them.
  const facts = excerptText(cv) + (cv.certifications.length > 0 ? "\ncertified certification" : "");

  const dropped: TailorDropped = {
    bullets: {
      total: 0, invalid: 0, unchanged: 0, cosmetic: 0, tooLong: 0,
      numbers: 0, lostNumbers: 0, products: 0, credentials: 0, strongerClaim: 0,
    },
    summary: [],
    skills: 0,
    missing: 0,
  };
  let proposed = 0;

  // ── Bullets ────────────────────────────────────────────────────────────
  const bullets: TailorBulletChange[] = [];
  const taken = new Set<string>();
  const dropBullet = (reason: "invalid" | "unchanged" | "cosmetic" | "tooLong") => {
    dropped.bullets.total += 1;
    dropped.bullets[reason] += 1;
  };
  for (const item of Array.isArray(parsed.bullets) ? parsed.bullets.slice(0, MAX_BULLET_ENTRIES) : []) {
    proposed += 1;
    const entry = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const role = typeof entry.roleId === "string" ? cv.roles.find((r) => r.id === entry.roleId) : undefined;
    const index = typeof entry.index === "number" && Number.isInteger(entry.index) ? entry.index : -1;
    const original = role && index >= 0 ? (role.bullets[index] ?? "") : "";
    const text = typeof entry.text === "string" ? normalizePlaceholders(collapse(entry.text)) : "";
    const slot = `${role?.id}#${index}`;
    if (
      !role ||
      // No such bullet, or a blank one: filling it in would be appending.
      !original ||
      !text ||
      taken.has(slot) ||
      // The bullet was cut at the limit, so the model never saw its end, and
      // replacing the whole bullet would lose what it did not see.
      maybeCut(original, TAILOR_LIMITS.bulletChars)
    ) {
      dropBullet("invalid");
      continue;
    }
    taken.add(slot);
    if (text === original) {
      dropBullet("unchanged");
      continue;
    }
    // "Helped" for "Supported", or "Help" for "Helped": the same sentence.
    if (isCosmeticRewrite(original, text)) {
      dropBullet("cosmetic");
      continue;
    }
    if (text.length > TAILOR_LIMITS.replyBulletChars) {
      dropBullet("tooLong");
      continue;
    }
    // A bullet's figures may come from its own role's bullets, no further.
    const failed = guardsFailed(checkRewrite(text, original, role.bullets.join("\n"), facts));
    if (failed.length > 0) {
      dropped.bullets.total += 1;
      for (const guard of failed) dropped.bullets[guard] += 1;
      continue;
    }
    bullets.push({ roleId: role.id, index, original, text });
  }

  // ── Summary ────────────────────────────────────────────────────────────
  let summary: string | null = null;
  const rawSummary = typeof parsed.summary === "string" ? normalizePlaceholders(collapse(parsed.summary)) : "";
  if (rawSummary) {
    proposed += 1;
    if (!cv.summary) {
      // Nothing to rewrite. Writing one from nothing is authoring, not editing.
      dropped.summary = ["invalid"];
    } else if (maybeCut(cv.summary, TAILOR_LIMITS.summaryChars)) {
      // It may have been cut to fit, like a bullet at its limit. The page cannot put a rewrite of half a summary in, so it is not
      // offered, and a plan with nothing else in it is "nothing to change", which nobody pays for.
      dropped.summary = ["invalid"];
    } else if (rawSummary === cv.summary) {
      dropped.summary = ["unchanged"];
    } else if (isCosmeticRewrite(cv.summary, rawSummary)) {
      dropped.summary = ["cosmetic"];
    } else if (rawSummary.length > TAILOR_LIMITS.replySummaryChars) {
      dropped.summary = ["tooLong"];
    } else {
      // The summary may claim what any part of the excerpt claims.
      const failed = guardsFailed(checkRewrite(rawSummary, cv.summary, facts, facts, facts));
      if (failed.length > 0) dropped.summary = failed;
      else summary = rawSummary;
    }
  }

  // ── Skill order and the missing list ───────────────────────────────────
  const skills = orderSkills(parsed.skillOrder, cv.skills);
  dropped.skills = skills.dropped;
  const reordered = skills.order.some((name, i) => name !== cv.skills[i]);

  const gaps = readMissing(parsed.missing, excerptText(cv));
  dropped.missing = gaps.dropped;

  // The model looked and proposed nothing at all: an honest "nothing to suggest".
  if (proposed === 0 && !reordered && gaps.missing.length === 0 && gaps.dropped === 0) {
    return { kind: "declined" };
  }

  return {
    kind: "plan",
    plan: { summary, bullets, skillOrder: skills.order, missing: gaps.missing },
    dropped,
  };
}

/** True when a plan would change the CV (the missing list alone changes nothing). */
export function planChangesCv(plan: TailorPlan, request: TailorRequest): boolean {
  return (
    plan.summary !== null ||
    plan.bullets.length > 0 ||
    plan.skillOrder.some((name, i) => name !== request.cv.skills[i])
  );
}
