/**
 * The spend gate wired to the real pieces (Karak Credits, 2026-12-21), and
 * the wrapper the three AI routes call. Server-only.
 *
 * Every caller checks KARAK_CREDITS_ON first: with the switch off none of
 * this runs and the routes are exactly what they were.
 */
import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { currentUser } from "./accountHttp";
import { alertOwner, checkout, credits, logCreditsError } from "./creditsHttp";
import { getClientIp, makeLimiter } from "./rateLimit";
import { insist, NotGivenBackError } from "./insist";
import { trialKey } from "./trialKey";
import { RETENTION } from "../credits/policy";
import { PROVIDER_ORDER } from "../payments/provider";
import { makeSpendGate, readGateHeaders, skipsFreeAllowance, type GateRefusal, type GateRoute, type Ticket, type Trial } from "./spendGate";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert, supabaseConfigured } from "./supabase";

/**
 * The trial for someone with no account (owner's decision 8): one per
 * address per 90 days, remembered in the rate limiter's store under a keyed
 * HASH of the address (lib/server/trialKey.ts). The address itself is never
 * written for this. Honest limits: people behind one shared address share
 * one trial, and a new address gets a new one. With no key, or when the
 * store cannot be reached, there is no trial: it fails closed.
 */
const trialLimiter = makeLimiter({ limiter: Ratelimit.fixedWindow(1, `${RETENTION.trialDays} d`), prefix: "mmcv_trial_tailor" });

const trial: Trial = {
  async available(key) {
    if (!key) return false;
    try {
      return (await trialLimiter.getRemaining(key)).remaining > 0;
    } catch {
      return false;
    }
  },
  async take(key) {
    if (!key) return false;
    try {
      const r = await trialLimiter.limit(key);
      return r.success && (r as { reason?: string }).reason !== "timeout";
    } catch {
      return false;
    }
  },
  async giveBack(key) {
    if (!key) return;
    try {
      await trialLimiter.resetUsedTokens(key);
    } catch {
      // The trial stays used. Logged without the address.
      logCreditsError("gate", "trial_not_returned");
    }
  },
};

export const gate = makeSpendGate({
  db: { insert: sbInsert, upsert: sbUpsert, insertNew: sbInsertNew, patch: sbPatch, select: sbSelect, remove: sbDelete },
  credits,
  trial,
});

/** A 200 that is not worth paying for: whatever was taken for it goes back. Set by the route, removed here. */
export const NOT_CHARGED_HEADER = "x-credits-not-charged";

const noStore = { "Cache-Control": "no-store" };
const refuse = (r: GateRefusal) => {
  const { status, ...body } = r;
  return NextResponse.json(body, { status, headers: noStore });
};

/** Give back what was taken. Safe to repeat: each give-back is one line or mark. False when it still failed; the owner then hears of a paid one. */
async function giveBack(route: GateRoute, ticket: Ticket): Promise<boolean> {
  try {
    await insist(() => gate.close(ticket, false));
    return true;
  } catch {
    logCreditsError(`gate/${route}`, "refund_failed");
    if (ticket.kind === "paid") await alertOwner("not_given_back", null);
    return false;
  }
}

const notGivenBack = () => NextResponse.json({ error: NOT_GIVEN_BACK, message: NOT_GIVEN_BACK }, { status: 500, headers: noStore });
/** Said in place of the route's own answer when paid credits could not be given back: that answer may say nothing was charged. */
const NOT_GIVEN_BACK = "This did not finish, and we could not give your credits back just now. Please write to us and we will put them back.";

/**
 * Run one AI route behind the gate. `run` is the route as it was, told only
 * whether this request is outside the free daily allowance. Whatever it
 * answers is passed on; anything but a 200, or a 200 the route marked as not
 * worth paying for, gives the credits (or the trial, or the pack's part) back
 * before the answer leaves.
 *
 * NOBODY IS TOLD TO BUY WHAT IS NOT ON SALE. When the gate asks for a
 * sign-in or for credits and this person cannot buy any here (payments off,
 * paused, or the owner's own test on production), tailoring runs as it did
 * before credits: free, inside its daily allowance.
 */
export async function gated(
  request: Request,
  route: GateRoute,
  run: (opts: { paid: boolean }) => Promise<NextResponse>,
): Promise<NextResponse> {
  const headers = readGateHeaders(request);
  const wantsCredits = headers.ref !== null || headers.action !== null || headers.pack !== null;
  // A free letter or message never needs the database: it must keep working
  // if the accounts store is down.
  if (!wantsCredits && route !== "tailor") return run({ paid: false });

  let opened;
  let canBuy = false;
  try {
    const user = supabaseConfigured() ? await currentUser(request) : null;
    canBuy = checkout.available(PROVIDER_ORDER, user?.email ?? null).length > 0;
    opened = await gate.open({ route, userId: user?.id ?? null, ip: trialKey(getClientIp(request)) ?? "", ...headers });
  } catch (err) {
    if (err instanceof NotGivenBackError) {
      logCreditsError(`gate/${route}`, "refund_failed");
      await alertOwner("not_given_back", null);
      return notGivenBack();
    }
    logCreditsError(`gate/${route}`, "open_failed");
    return NextResponse.json({ error: "credits_unavailable" }, { status: 503, headers: noStore });
  }
  if (!opened.ok) {
    const asksToPay = opened.refusal.status === 401 || opened.refusal.status === 402;
    if (route === "tailor" && asksToPay && !canBuy) return run({ paid: false });
    return refuse(opened.refusal);
  }

  const { ticket } = opened;
  let res: NextResponse;
  try {
    res = await run({ paid: skipsFreeAllowance(ticket) });
  } catch (err) {
    if (!(await giveBack(route, ticket)) && ticket.kind === "paid") return notGivenBack();
    throw err;
  }
  const notCharged = res.headers.has(NOT_CHARGED_HEADER);
  res.headers.delete(NOT_CHARGED_HEADER);
  if (res.status !== 200 || notCharged) {
    const back = await giveBack(route, ticket);
    if (!back && ticket.kind === "paid" && res.status !== 200) return notGivenBack();
    // "none" is what the page turns into "this used no credits", so it is said only when it is so.
    res.headers.set("x-credits-used", notCharged && back ? "none" : ticket.kind);
    return res;
  }
  res.headers.set("x-credits-used", ticket.kind);
  return res;
}
