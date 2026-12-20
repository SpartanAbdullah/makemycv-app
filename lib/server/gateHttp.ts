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
import { credits, logCreditsError } from "./creditsHttp";
import { getClientIp, makeLimiter } from "./rateLimit";
import { makeSpendGate, readGateHeaders, skipsFreeAllowance, type GateRefusal, type GateRoute, type Trial } from "./spendGate";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert, supabaseConfigured } from "./supabase";

/**
 * The trial for someone with no account: one per address per year, kept in
 * the same short-lived store as the rate limits (the address is the key, as
 * it is for those; nothing else is stored). Honest limits: people behind one
 * shared address share one trial, and a new address gets a new one. When the
 * store cannot be reached there is no trial: it fails closed.
 */
const trialLimiter = makeLimiter({ limiter: Ratelimit.fixedWindow(1, "365 d"), prefix: "mmcv_trial_tailor" });

const trial: Trial = {
  async available(key) {
    try {
      return (await trialLimiter.getRemaining(key)).remaining > 0;
    } catch {
      return false;
    }
  },
  async take(key) {
    try {
      const r = await trialLimiter.limit(key);
      return r.success && (r as { reason?: string }).reason !== "timeout";
    } catch {
      return false;
    }
  },
  async giveBack(key) {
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

const noStore = { "Cache-Control": "no-store" };
const refuse = (r: GateRefusal) => {
  const { status, ...body } = r;
  return NextResponse.json(body, { status, headers: noStore });
};

/**
 * Run one AI route behind the gate. `run` is the route as it was, told only
 * whether this request is outside the free daily allowance. Whatever it
 * answers is passed on; anything but a 200 gives the credits (or the trial,
 * or the pack's part) back before the answer leaves.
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
  try {
    const userId = supabaseConfigured() ? ((await currentUser(request))?.id ?? null) : null;
    opened = await gate.open({ route, userId, ip: getClientIp(request), ...headers });
  } catch {
    logCreditsError(`gate/${route}`, "open_failed");
    return NextResponse.json({ error: "credits_unavailable" }, { status: 503, headers: noStore });
  }
  if (!opened.ok) return refuse(opened.refusal);

  const { ticket } = opened;
  let res: NextResponse;
  try {
    res = await run({ paid: skipsFreeAllowance(ticket) });
  } catch (err) {
    await gate.close(ticket, false).catch(() => logCreditsError(`gate/${route}`, "refund_failed"));
    throw err;
  }
  if (res.status !== 200) {
    await gate.close(ticket, false).catch(() => logCreditsError(`gate/${route}`, "refund_failed"));
  }
  res.headers.set("x-credits-used", ticket.kind);
  return res;
}
