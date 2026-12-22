import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { accountLimits, currentUser, json, notFound, sameOrigin } from "@/lib/server/accountHttp";
import { isAdmin } from "@/lib/server/adminRefunds";
import { adminPayments, logCreditsError, runPaymentCheck, ziina } from "@/lib/server/creditsHttp";
import { APP_ORIGIN } from "@/lib/server/origins";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { supabaseConfigured } from "@/lib/server/supabase";
import { ProviderError } from "@/lib/payments/provider";

/**
 * What the owner can do about one payment (lib/server/adminPayments.ts):
 *
 *   POST { action: "find", query }     look a customer's payments up
 *   POST { action: "refund", id }      take the unused credits back and list the refund as owed
 *   POST { action: "dispute", id }     the provider's app shows a dispute: take the credits back
 *   POST { action: "dispute_closed", id }  the dispute ended and the money stayed: put the credits back
 *   POST { action: "check" }           run the daily check now
 *   POST { action: "webhook" }         tell Ziina where to send its events (real-money mode only)
 *
 * The same door as /api/admin/refunds: the ordinary sign-in and ADMIN_EMAILS,
 * a 404 to everyone else. A search is a POST so that an address is never in a
 * web address or a log. No action here sends money.
 */
export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  if (!supabaseConfigured()) return notFound();
  const user = await currentUser(request).catch(() => null);
  if (!user || !isAdmin(user.email)) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    const throttle = await checkRateLimit(`user:${user.id}`, accountLimits.writeByUser);
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);
    const body = (await request.json().catch(() => null)) as { action?: unknown; query?: unknown; id?: unknown } | null;
    switch (body?.action) {
      case "find": {
        const payments = await adminPayments.find(body.query);
        return payments ? json({ payments }) : json({ error: "bad_request" }, 400);
      }
      case "refund": {
        const started = await adminPayments.startRefund(body.id);
        return started ? json(started) : json({ error: "nothing_due" }, 409);
      }
      case "dispute":
        return (await adminPayments.markDisputed(body.id)) ? json({ ok: true }) : json({ error: "not_paid" }, 409);
      case "dispute_closed":
        return (await adminPayments.disputeClosed(body.id)) ? json({ ok: true }) : json({ error: "not_disputed" }, 409);
      case "check": {
        const { ran, mailed, problems } = await runPaymentCheck();
        return json({ ran, mailed, problems });
      }
      case "webhook": {
        try {
          return json({ ok: await ziina.registerWebhook(`${APP_ORIGIN}/api/credits/webhook/ziina`) });
        } catch (err) {
          if (err instanceof ProviderError) return json({ error: err.kind }, 409);
          throw err;
        }
      }
      default:
        return json({ error: "bad_request" }, 400);
    }
  } catch {
    logCreditsError("api/admin/payments", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
