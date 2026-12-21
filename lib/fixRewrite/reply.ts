// Reading one reply for /api/fix-rewrite, and deciding whether it may be
// shown (checker 3B). The model proposes; this file decides.
//
//   rewrite    text that passed every check below
//   declined   the model said "" or refused, or its text failed a check: the
//              honest answer is "no rewrite", never a repaired one
//   unusable   nothing readable came back: the route asks once more
//
// Checks, all against what was SENT (the model sees nothing else):
//   - no figure that is not in the source ({{number}} is not a figure);
//   - no figure dropped from the original;
//   - no product, licence or stronger claim the source does not have
//     (lib/tailor/guards.ts, the same checks the application pack uses);
//   - no capitalised name and no month or year that is not in the source
//     (an employer, a place, a date);
//   - no more blanks than the issue allows;
//   - not the same sentence with a tense or an article changed.

import { responseText } from "../server/anthropic";
import { countPlaceholders, normalizePlaceholders, PLACEHOLDER_RE } from "../ai/placeholders";
import { checkRewrite, guardsFailed, isCosmeticRewrite } from "../tailor/guards";
import { FIX_LIMITS, requestOriginal, requestSource, type FixRequest } from "./shared";

export type FixReply = { kind: "rewrite"; text: string } | { kind: "declined"; why: FixDecline } | { kind: "unusable" };

/** Why a reply was not shown. A closed list: it is what the log may say. */
export type FixDecline = "model_said_no" | "guard" | "new_name" | "new_date" | "too_many_blanks" | "cosmetic" | "too_long";

const MONTH_RE = /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b/gi;
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}&+#.'-]*/gu) ?? [];

/** Capitalised words that are not the first word of a sentence and are nowhere in the source. */
export function newNames(text: string, source: string): string[] {
  const have = new Set(words(source));
  const out: string[] = [];
  const plain = text.replace(new RegExp(PLACEHOLDER_RE.source, "gi"), " ");
  for (const sentence of plain.split(/(?<=[.!?])\s+/)) {
    const tokens = sentence.match(/[\p{L}][\p{L}\p{N}&+#'-]*/gu) ?? [];
    tokens.slice(1).forEach((t) => {
      if (/^\p{Lu}/u.test(t) && !have.has(t.toLowerCase())) out.push(t);
    });
  }
  return out;
}

/** Month names in the text that the source does not have ("May" the month is told from "may" by its capital). */
export function newDates(text: string, source: string): string[] {
  const have = new Set((source.match(MONTH_RE) ?? []).map((m) => m.toLowerCase().slice(0, 3)));
  return (text.match(MONTH_RE) ?? []).filter((m) => /^\p{Lu}/u.test(m) && !have.has(m.toLowerCase().slice(0, 3)));
}

const BLANKS_ALLOWED = (req: FixRequest): number =>
  req.kind === "metrics" ? Math.max(2, countPlaceholders(req.bullet)) : req.kind === "summary" ? Math.max(1, countPlaceholders(req.summary)) : countPlaceholders(req.bullet);

/** One candidate text against the request it answers. null = it may be shown. */
export function declineReason(candidate: string, req: FixRequest): FixDecline | null {
  const original = requestOriginal(req);
  const source = requestSource(req);
  const text = candidate.trim();
  if (!text) return "model_said_no";
  if (text.length > FIX_LIMITS.replyChars) return "too_long";
  if (countPlaceholders(text) > BLANKS_ALLOWED(req)) return "too_many_blanks";
  // The summary's claims are backed by everything sent; a bullet's by the bullet.
  const finding = checkRewrite(text, original, source, source, req.kind === "summary" ? source : original);
  // A summary rewritten from facts may leave a figure of the old summary out.
  const failed = guardsFailed(finding).filter((g) => !(req.kind === "summary" && g === "lostNumbers"));
  if (failed.length > 0) return "guard";
  if (newNames(text, source).length > 0) return "new_name";
  if (newDates(text, source).length > 0) return "new_date";
  if (original && isCosmeticRewrite(original, text)) return "cosmetic";
  return null;
}

export function readFixReply(data: unknown, req: FixRequest): FixReply {
  const stopReason = (data as { stop_reason?: unknown } | null)?.stop_reason;
  if (stopReason === "refusal") return { kind: "declined", why: "model_said_no" };
  const cleaned = responseText(data).replace(/```(?:json)?\s*/g, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return { kind: "unusable" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return { kind: "unusable" };
  }
  const raw = (parsed as { rewrite?: unknown } | null)?.rewrite;
  if (typeof raw !== "string") return { kind: "unusable" };
  const text = normalizePlaceholders(raw.replace(/\s+/g, " ").trim());
  const why = declineReason(text, req);
  return why ? { kind: "declined", why } : { kind: "rewrite", text };
}
