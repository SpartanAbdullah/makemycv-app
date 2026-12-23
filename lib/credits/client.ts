/**
 * Karak Credits in the browser (2026-12-21): how a request says it is paying,
 * what the page knows about the balance, and the words for a refusal.
 *
 * Nothing here runs while NEXT_PUBLIC_KARAK_CREDITS is off: every caller
 * checks KARAK_CREDITS_ON first, so the requests the free tools send are
 * byte-for-byte what they were.
 *
 * The browser never sends a price or a balance. It sends which action it
 * wants and an id for this one attempt; the server looks the price up and
 * decides (lib/server/spendGate.ts).
 */
import { SPEND, type SpendAction } from "./pricing";
import type { MemberState } from "../pro/member";
import type { ProviderId } from "../payments/provider";
import type { LastPayment } from "../server/checkout";

export type CreditsInfo = {
  signedIn: boolean;
  /** True when this very read found a payment that had been pending and granted its credits. */
  justPaid?: boolean;
  justPaidCredits?: number;
  /** What became of the newest payment of the last 14 days. */
  lastPayment?: LastPayment | null;
  /** The server's clock: today's price is drawn by it, not by the phone's. */
  serverTime?: string;
  balance?: number;
  /** A MakeMyCV Pro member: bought a pack, with credits left ("active") or used up ("empty"). */
  member?: MemberState;
  /** Of the balance, the credits bought in the last 60 days (still refundable). */
  refundableCredits?: number;
  nextExpiry?: { credits: number; days: number | null } | null;
  providers: ProviderId[];
  /** Payments here are test payments. */
  test?: boolean;
  /** Sales are paused; credits already bought still work. */
  paused?: boolean;
  /** True while this person can still use the one free tailoring. */
  tailorTrial?: boolean;
};

export const CREDITS_CHANGED = "mmcv:credits-changed";
/** Tell every balance on the page to read itself again. */
export function creditsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CREDITS_CHANGED));
}

/** `full` is the credits page itself: the server then also asks about payments of the last 14 days, not only of today. */
export async function fetchCredits(full = false): Promise<CreditsInfo | null> {
  try {
    const res = await fetch(full ? "/api/credits?full=1" : "/api/credits", { cache: "no-store" });
    return res.ok ? ((await res.json()) as CreditsInfo) : null;
  } catch {
    return null;
  }
}

/** A new id for one attempt: 32 letters and digits. */
export function newSpendRef(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, "");
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ── How the next tailoring is paid ──────────────────────────────────────
export type TailorPay = "auto" | "tailor" | "job_pack";
let tailorPay: TailorPay = "auto";
/** "auto" sends no credits: the server uses the free trial if there is one. */
export const setTailorPay = (pay: TailorPay): void => {
  tailorPay = pay;
};
export const getTailorPay = (): TailorPay => tailorPay;

export type SpendHeaders = Record<string, string>;
export const paidHeaders = (action: SpendAction, ref: string = newSpendRef()): SpendHeaders => ({
  "x-credits-action": action,
  "x-credits-ref": ref,
});

// ── The job pack: one paid ref that also covers a letter and a message ──
// Tab-local, like the handover of the ad itself. It holds an id, nothing else.
const PACK_KEY = "makemycv:credits-pack";
export function notePackPaid(ref: string): void {
  try {
    window.sessionStorage.setItem(PACK_KEY, JSON.stringify({ v: 1, ref }));
  } catch {
    /* no storage: the letter and message fall back to the free allowance */
  }
}
export function paidPackRef(): string | null {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(PACK_KEY) ?? "null") as { v?: number; ref?: unknown } | null;
    return raw?.v === 1 && typeof raw.ref === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(raw.ref) ? raw.ref : null;
  } catch {
    return null;
  }
}
export const packHeaders = (): SpendHeaders => {
  const ref = paidPackRef();
  return ref ? { "x-credits-pack": ref } : {};
};

// ── Refusals ────────────────────────────────────────────────────────────
export type CreditsRefusal = { kind: "sign_in" | "top_up" | "unavailable"; message: string; needed: number | null };
const n = (v: number) => v.toLocaleString("en-US");

/**
 * The gate's refusal as words, or null when the response is not one.
 * Every message says the free part is still free: a refusal here must never
 * read as "your CV is locked".
 */
export function readCreditsRefusal(status: number, data: unknown): CreditsRefusal | null {
  const d = (data ?? {}) as { error?: unknown; needed?: unknown; balance?: unknown };
  const needed = typeof d.needed === "number" ? d.needed : null;
  if (status === 401 && d.error === "sign_in_needed") {
    return { kind: "sign_in", needed, message: `This costs ${needed === null ? "credits" : `${n(needed)} credits`}. Sign in to use yours. Your CV and its downloads stay free.` };
  }
  if (status === 402 && d.error === "credits_needed") {
    const have = typeof d.balance === "number" ? `You have ${n(d.balance)}. ` : "";
    return {
      kind: "top_up",
      needed,
      message: `This costs ${needed === null ? "credits" : `${n(needed)} credits`}. ${have}Nothing was charged. Your CV and its downloads stay free.`,
    };
  }
  if (status === 503 && d.error === "credits_unavailable") {
    return { kind: "unavailable", needed: null, message: "We could not reach your credits just now. Please try again. Your CV and its downloads stay free." };
  }
  if (status === 400 && d.error === "bad_credits_request") {
    return { kind: "unavailable", needed: null, message: "That did not go through and nothing was charged. Please try again." };
  }
  return null;
}

export const costOf = (action: SpendAction): string => `${n(SPEND[action])} credits`;

/** The balance as a band, for analytics. Never the number. */
export const balanceBand = (balance: number | null | undefined): "none" | "under_1000" | "1000_to_4999" | "5000_plus" =>
  !balance || balance <= 0 ? "none" : balance < 1000 ? "under_1000" : balance < 5000 ? "1000_to_4999" : "5000_plus";
