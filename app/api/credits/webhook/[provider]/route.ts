import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { json, notFound } from "@/lib/server/accountHttp";
import { checkout, creditLimits, logCreditsError } from "@/lib/server/creditsHttp";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { isProviderId } from "@/lib/payments/provider";

/**
 * A payment provider calling us. The body is read as text, exactly as sent,
 * because the signature is over those bytes. A delivery that is not provably
 * the provider's gets 401 and nothing else happens. A delivery that is, is
 * only a reason to ASK the provider for the payment's status: nothing in the
 * body is believed (lib/server/checkout.ts).
 *
 * No session and no same-origin check here on purpose: the caller is the
 * provider's server. The signature is the authentication.
 */
export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  if (!KARAK_CREDITS_ON) return notFound();
  const { provider } = await context.params;
  if (!isProviderId(provider)) return notFound();
  try {
    const ip = getClientIp(request);
    const throttle = await checkRateLimit(ip, { daily: creditLimits.webhookDaily, burst: creditLimits.webhook });
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);
    const rawBody = await request.text();
    if (rawBody.length > 100_000) return json({ error: "too_large" }, 413);
    const result = await checkout.webhook(provider, { rawBody, headers: request.headers, ip });
    if (!result.accepted) return json({ error: "unauthorized" }, 401);
    // A provider error is answered 503 so the provider tries again later.
    if (result.outcome === "provider_error") return json({ error: "try_again" }, 503);
    return json({ ok: true });
  } catch {
    logCreditsError("api/credits/webhook", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
