import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { clearSessionCookie, currentUser, json, notFound } from "@/lib/server/accountHttp";
import { checkout, credits, logCreditsError, memberOf } from "@/lib/server/creditsHttp";
import { supabaseConfigured } from "@/lib/server/supabase";
import { PROVIDER_ORDER } from "@/lib/payments/provider";
import { PAY_PREFIX, balanceAt, daysToExpiry } from "@/lib/credits/ledger";
import { refundable } from "@/lib/credits/policy";
import { RECENT_DAYS } from "@/lib/server/checkout";
import { gate } from "@/lib/server/gateHttp";
import { NOT_A_MEMBER } from "@/lib/server/member";
import { getClientIp } from "@/lib/server/rateLimit";
import { trialKey } from "@/lib/server/trialKey";

/**
 * GET: the signed-in person's balance, worked out from the ledger, with the
 * next expiry, and which payment providers can be used right now.
 * ?full=1 is the credits page itself: it also asks about payments started up
 * to 14 days ago, not only in the last day.
 * 404 before anything else while NEXT_PUBLIC_KARAK_CREDITS is off.
 */
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    const { test, paused } = checkout.about();
    // The page draws today's price by this clock, not by the phone's.
    const serverTime = new Date().toISOString();
    // The trial is remembered by a keyed hash of the address, never the address.
    const ip = trialKey(getClientIp(request)) ?? "";
    const trialFor = (userId: string | null) =>
      gate.trialOpen({ route: "tailor", userId, ip, ref: null, action: null, pack: null }).catch(() => false);
    if (!supabaseConfigured()) return json({ signedIn: false, serverTime, providers: checkout.available(PROVIDER_ORDER), test, paused, tailorTrial: false });
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ signedIn: false, serverTime, providers: checkout.available(PROVIDER_ORDER), test, paused, tailorTrial: await trialFor(null) }));
    // A payment that was still pending when the person came back: ask the
    // provider again now, so it ends without a webhook. Never fatal.
    const full = new URL(request.url).searchParams.get("full") === "1";
    const { granted: justPaidCredits, last: lastPayment } = await checkout.recent(user.id, full ? RECENT_DAYS : 1).catch(() => ({ granted: 0, last: null }));
    const lines = await credits.lines(user.id);
    const b = balanceAt(lines, new Date());
    // A balance is never held back because this could not be read: no crown is the smaller loss.
    const { member } = await memberOf(user.id, lines).catch(() => NOT_A_MEMBER);
    return json({
      signedIn: true,
      serverTime,
      justPaid: justPaidCredits > 0,
      // How many credits that re-check added, so the thank-you screen can say so. A count, like the balance.
      justPaidCredits,
      // What became of the newest payment of the last 14 days. The same answer every time it is asked.
      lastPayment,
      tailorTrial: await trialFor(user.id),
      balance: b.balance,
      // "active" | "empty" | "none": has bought a pack, and has something left of it.
      member,
      // How many of them were bought in the last 60 days, for the delete question. A count, like the balance.
      refundableCredits: b.lots.filter((lot) => lot.ref.startsWith(PAY_PREFIX) && refundable(lot.grantedAt, new Date())).reduce((sum, lot) => sum + lot.remaining, 0),
      nextExpiry: b.nextExpiry ? { credits: b.nextExpiry.credits, days: daysToExpiry(b, new Date()) } : null,
      providers: checkout.available(PROVIDER_ORDER, user.email),
      test,
      paused,
    });
  } catch {
    logCreditsError("api/credits", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
