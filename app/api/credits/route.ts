import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { clearSessionCookie, currentUser, json, notFound } from "@/lib/server/accountHttp";
import { checkout, credits, logCreditsError } from "@/lib/server/creditsHttp";
import { supabaseConfigured } from "@/lib/server/supabase";
import { PROVIDER_ORDER } from "@/lib/payments/provider";
import { daysToExpiry } from "@/lib/credits/ledger";

/**
 * GET: the signed-in person's balance, worked out from the ledger, with the
 * next expiry, and which payment providers can be used right now.
 * 404 before anything else while NEXT_PUBLIC_KARAK_CREDITS is off.
 */
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    const providers = checkout.available(PROVIDER_ORDER);
    if (!supabaseConfigured()) return json({ signedIn: false, providers });
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ signedIn: false, providers }));
    // A payment that was still pending when the person came back: ask the
    // provider again now, so it ends without a webhook. Never fatal.
    const justPaid = await checkout.settleRecent(user.id).catch(() => false);
    const b = await credits.balance(user.id);
    return json({
      signedIn: true,
      justPaid,
      balance: b.balance,
      nextExpiry: b.nextExpiry ? { credits: b.nextExpiry.credits, days: daysToExpiry(b, new Date()) } : null,
      providers,
    });
  } catch {
    logCreditsError("api/credits", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
