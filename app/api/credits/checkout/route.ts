import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { clearSessionCookie, currentUser, json, notFound, sameOrigin } from "@/lib/server/accountHttp";
import { checkout, creditLimits, logCreditsError } from "@/lib/server/creditsHttp";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * POST { packId, provider }: start a checkout and answer with the provider's
 * payment page address. Signed-in people only: credits belong to an account.
 * The price is worked out here from lib/credits/pricing.ts; nothing the
 * browser sends can change it.
 */
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
    const throttle = await checkRateLimit(getClientIp(request), { daily: creditLimits.start, burst: creditLimits.startBurst });
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);
    const body = (await request.json().catch(() => null)) as { packId?: unknown; provider?: unknown } | null;
    const result = await checkout.start(user, body?.packId, body?.provider, new URL(request.url).origin);
    if (!result.ok) {
      const status = result.reason === "unknown_pack" || result.reason === "unknown_provider" ? 400 : result.reason === "provider_error" ? 502 : 503;
      return json({ error: result.reason }, status);
    }
    return json({ redirectUrl: result.redirectUrl });
  } catch {
    logCreditsError("api/credits/checkout", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
