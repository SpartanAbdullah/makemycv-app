/**
 * The pack price question (2026-12-06): when it is asked, what it stores and
 * what happens after an answer. Behind NEXT_PUBLIC_PACK_PRICE_TEST, and only
 * with the application pack on.
 *
 * It is an interest test. Nothing is sold and nothing is blocked: a browser
 * that has already been shown one tailoring plan is asked ONE question, once,
 * where the pack's offer normally stands, and after any answer the offer is
 * back with its button.
 *
 * Two small per-browser records, kept beside `mmcv_export_asks` and
 * `mmcv_pass_interest` and not in the CV store, because they describe this
 * browser and never the CV (so "Start a new CV" leaves them alone, and the
 * same browser is not asked twice):
 *
 *   mmcv_pack_count  { v, count }   tailoring plans shown in this browser
 *   mmcv_pack_price  { v, choice }  the answer: "three" | "ten" | "none"
 *
 * The count is kept whenever the application pack is on, whether or not the
 * price question is: a browser that had its first pack before the question
 * was switched on is still "coming back for another". With the question off
 * the count is written and never read.
 *
 * Nothing leaves the browser except the answer, as an analytics enum.
 * Pure and dependency-free (apart from the price list) so it is testable
 * from Node.
 */
import { PACK_PRICES, type PackPriceId } from "./config/packPricing";

export const PACK_COUNT_KEY = "mmcv_pack_count";
export const PACK_PRICE_KEY = "mmcv_pack_price";
const VERSION = 1;

/** A bundle from the price list, or "none" for "Not for me". */
export type PackPriceChoice = PackPriceId | "none";

/**
 * What stands in the pack's idle card:
 *   offer   the normal "Prepare my application for this job" card
 *   ask     the question, instead of the offer; no request can be made
 *   thanks  the offer again, with one line of thanks above it
 */
export type PackPriceStage = "offer" | "ask" | "thanks";

const isChoice = (v: unknown): v is PackPriceChoice =>
  v === "none" || PACK_PRICES.some((p) => p.id === v);

/* ─── The count ───────────────────────────────────────────────────────────── */

/** Discards rather than guesses: anything that isn't this shape reads as 0. */
export function parsePackCount(raw: string | null): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; count?: unknown } | null;
    if (parsed?.v !== VERSION) return 0;
    const { count } = parsed;
    return typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : 0;
  } catch {
    return 0;
  }
}

export function serializePackCount(count: number): string {
  return JSON.stringify({ v: VERSION, count });
}

/* ─── The answer ──────────────────────────────────────────────────────────── */

/** Discards rather than guesses: anything that isn't this shape reads as "never answered". */
export function parsePackPriceAnswer(raw: string | null): PackPriceChoice | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; choice?: unknown } | null;
    if (parsed?.v !== VERSION || !isChoice(parsed.choice)) return null;
    return parsed.choice;
  } catch {
    return null;
  }
}

export function serializePackPriceAnswer(choice: PackPriceChoice): string {
  return JSON.stringify({ v: VERSION, choice });
}

/* ─── When to ask ─────────────────────────────────────────────────────────── */

/**
 * Asked only when the test is on (both flags), this browser has been shown at
 * least one plan, and it has not answered. An answer given in this visit
 * shows the thanks until the person carries on.
 */
export function packPriceStage(input: {
  /** NEXT_PUBLIC_PACK_PRICE_TEST and NEXT_PUBLIC_APPLICATION_PACK both on. */
  on: boolean;
  /** Plans shown in this browser so far. */
  count: number;
  /** An answer is stored (or was given in this visit). */
  answered: boolean;
  /** The answer was given in this visit and the thanks is still showing. */
  thanking: boolean;
}): PackPriceStage {
  if (!input.on) return "offer";
  if (input.thanking) return "thanks";
  if (input.answered) return "offer";
  return input.count >= 1 ? "ask" : "offer";
}

/**
 * The stage after an answer, or null when the answer must be ignored: it was
 * not given to the question (a second click landing after the first), or it
 * is not one of the choices.
 */
export function stageAfterChoice(stage: PackPriceStage, choice: unknown): PackPriceStage | null {
  return stage === "ask" && isChoice(choice) ? "thanks" : null;
}

/* ─── The words on the buttons ────────────────────────────────────────────── */

/** "3 packs · AED 19": built from the price list, never typed out. */
export function packPriceLabel(price: { packs: number; aed: number }): string {
  return `${price.packs} pack${price.packs === 1 ? "" : "s"} · AED ${price.aed}`;
}

/* ─── Storage ─────────────────────────────────────────────────────────────── */

function storage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

/** Plans shown in this browser so far. 0 without storage. */
export function readPackCount(): number {
  try {
    return parsePackCount(storage()?.getItem(PACK_COUNT_KEY) ?? null);
  } catch {
    return 0;
  }
}

/** Records one more plan shown and returns the new count. Never throws. */
export function countPackShown(): number {
  const count = readPackCount() + 1;
  try {
    storage()?.setItem(PACK_COUNT_KEY, serializePackCount(count));
  } catch {
    /* not remembered: this browser is simply asked later, or never */
  }
  return count;
}

/** The stored answer as text ("" when there is none, or no storage). */
export function readPackPriceRaw(): string {
  try {
    return storage()?.getItem(PACK_PRICE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Stores the answer so this browser is never asked again. Never throws. */
export function storePackPriceAnswer(choice: PackPriceChoice): void {
  try {
    storage()?.setItem(PACK_PRICE_KEY, serializePackPriceAnswer(choice));
  } catch {
    /* not remembered; the answer was still counted */
  }
}
