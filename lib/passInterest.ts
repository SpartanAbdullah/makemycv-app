/**
 * The Job Hunt Pass interest question (2026-12-05): what it asks, in what
 * order, and what this browser remembers about it.
 *
 * Two questions, asked once per browser:
 *   1. would you use a saved CV version per job?          -> "yes" | "no"
 *   2. (only after "yes") would you pay AED 29 for it?    -> "would_buy" | "would_not_buy"
 *
 * The first is asked without a price so the two rates can be read apart:
 * people who want the feature, and people who accept the price.
 *
 * The record lives beside `mmcv_export_asks` and `mmcv_rated_at`, not in the
 * CV store: it describes this browser's answers, never the CV. Nothing here
 * is sent anywhere except the answer itself, as an analytics enum.
 *
 * Pure and dependency-free so it is unit-testable from Node.
 */

export type PassUseAnswer = "yes" | "no";
export type PassPriceAnswer = "would_buy" | "would_not_buy";
export type PassInterestAnswer = PassUseAnswer | PassPriceAnswer;

export type PassInterestRecord = {
  use: PassUseAnswer;
  /** Absent when the person said "yes" and left before the price question. */
  price?: PassPriceAnswer;
};

/** What the prompt shows. `hidden` is a browser that already answered. */
export type PassInterestStage = "ask_use" | "ask_price" | "thanks" | "hidden";

export const PASS_INTEREST_KEY = "mmcv_pass_interest";
const VERSION = 1;

const isUse = (v: unknown): v is PassUseAnswer => v === "yes" || v === "no";
const isPrice = (v: unknown): v is PassPriceAnswer => v === "would_buy" || v === "would_not_buy";

/** Discards rather than guesses: anything that isn't this shape reads as "never asked". */
export function parsePassInterest(raw: string | null): PassInterestRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; use?: unknown; price?: unknown };
    if (parsed?.v !== VERSION || !isUse(parsed.use)) return null;
    if (parsed.price === undefined) return { use: parsed.use };
    // A price answer only exists after "yes"; any other pairing is not ours.
    if (parsed.use !== "yes" || !isPrice(parsed.price)) return null;
    return { use: parsed.use, price: parsed.price };
  } catch {
    return null;
  }
}

export function serializePassInterest(record: PassInterestRecord): string {
  return JSON.stringify({ v: VERSION, ...record });
}

/** The stage a visit opens on: a browser that answered before is not asked again. */
export function openingStage(stored: PassInterestRecord | null): PassInterestStage {
  return stored ? "hidden" : "ask_use";
}

/**
 * The stage after an answer, or null when that answer does not belong to the
 * stage it was given in (a double click landing on the next question's
 * button, say) and must be ignored.
 */
export function stageAfter(
  stage: PassInterestStage,
  answer: PassInterestAnswer,
): PassInterestStage | null {
  if (stage === "ask_use" && isUse(answer)) return answer === "yes" ? "ask_price" : "thanks";
  if (stage === "ask_price" && isPrice(answer)) return "thanks";
  return null;
}

/** The record to store after an answer, or null when the answer is ignored. */
export function recordAfter(
  stage: PassInterestStage,
  answer: PassInterestAnswer,
): PassInterestRecord | null {
  if (stage === "ask_use" && isUse(answer)) return { use: answer };
  if (stage === "ask_price" && isPrice(answer)) return { use: "yes", price: answer };
  return null;
}
