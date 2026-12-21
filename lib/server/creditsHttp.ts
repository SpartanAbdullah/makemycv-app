/**
 * The one set of objects the /api/credits routes share (Karak Credits).
 * Server-only. The provider keys are read here from the environment and
 * exist nowhere in the repository.
 */
import { makeCheckout } from "./checkout";
import { makeCloseOut } from "./closeOut";
import { makeCredits } from "./credits";
import { makeLimiter } from "./rateLimit";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert } from "./supabase";
import { makePayPal } from "../payments/paypal";
import { makeZiina } from "../payments/ziina";
import { Ratelimit } from "@upstash/ratelimit";

const db = { insert: sbInsert, upsert: sbUpsert, insertNew: sbInsertNew, patch: sbPatch, select: sbSelect, remove: sbDelete };

export const credits = makeCredits(db);
/** Run before an account is deleted: keeps its payment records without the person and notes the refund owed. */
export const closeOut = makeCloseOut(db, credits).closeOut;
export const checkout = makeCheckout({ db, credits, providers: { ziina: makeZiina(), paypal: makePayPal() } });

export const creditLimits = {
  /** Starting a checkout: a person, not a script. */
  start: makeLimiter({ limiter: Ratelimit.slidingWindow(20, "24 h"), prefix: "mmcv_credits_start" }),
  startBurst: makeLimiter({ limiter: Ratelimit.slidingWindow(4, "60 s"), prefix: "mmcv_credits_start_b" }),
  /** Webhooks: generous, since the provider retries. */
  webhookDaily: makeLimiter({ limiter: Ratelimit.slidingWindow(5000, "24 h"), prefix: "mmcv_credits_hook_d" }),
  webhook: makeLimiter({ limiter: Ratelimit.slidingWindow(120, "60 s"), prefix: "mmcv_credits_hook" }),
};

/** What may be logged about a failure: the route and a closed-list word. Never an id, an amount or an address. */
export function logCreditsError(route: string, kind: string): void {
  console.error(`[credits] ${route}: ${/^[a-z_]{1,40}$/.test(kind) ? kind : "error"}`);
}
