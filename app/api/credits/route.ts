import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { clearSessionCookie, currentUser, json, notFound } from "@/lib/server/accountHttp";
import { checkout, credits, logCreditsError } from "@/lib/server/creditsHttp";
import { supabaseConfigured } from "@/lib/server/supabase";
import { PROVIDER_ORDER } from "@/lib/payments/provider";
import { PAY_PREFIX, daysToExpiry } from "@/lib/credits/ledger";
import { refundable } from "@/lib/credits/policy";
import { gate } from "@/lib/server/gateHttp";
import { getClientIp } from "@/lib/server/rateLimit";
import { trialKey } from "@/lib/server/trialKey";

/**
 * GET: the signed-in person's balance, worked out from the ledger, with the
 * next expiry, and which payment providers can be used right now.
 * 404 before anything else while NEXT_PUBLIC_KARAK_CREDITS is off.
 */
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    const { test, paused } = checkout.about();
    // The trial is remembered by a keyed hash of the address, never the address.
    const ip = trialKey(getClientIp(request)) ?? "";
    const trialFor = (userId: string | null) =>
      gate.trialOpen({ route: "tailor", userId, ip, ref: null, action: null, pack: null }).catch(() => false);
    if (!supabaseConfigured()) return json({ signedIn: false, providers: checkout.available(PROVIDER_ORDER), test, paused, tailorTrial: false });
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ signedIn: false, providers: checkout.available(PROVIDER_ORDER), test, paused, tailorTrial: await trialFor(null) }));
    // A payment that was still pending when the person came back: ask the
    // provider again now, so it ends without a webhook. Never fatal.
    const justPaidCredits = await checkout.settleRecentCredits(user.id).catch(() => 0);
    const b = await credits.balance(user.id);
    return json({
      signedIn: true,
      justPaid: justPaidCredits > 0,
      // How many credits that re-check added, so the thank-you screen can say so. A count, like the balance.
      justPaidCredits,
      tailorTrial: await trialFor(user.id),
      balance: b.balance,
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
