/**
 * Ziina, the primary provider (2026-12-21). Hosted payment page: we create a
 * "payment intent", send the person to Ziina's page, and ask Ziina for the
 * intent's status when they come back or when Ziina calls our webhook.
 *
 * From docs.ziina.com (read 21 Dec 2026):
 *   POST {api}/payment_intent  { amount (fils), currency_code, message,
 *        success_url, cancel_url, failure_url, test }  → { id, redirect_url, status }
 *   GET  {api}/payment_intent/{id} → { status, amount, currency_code }
 *   status: requires_payment_instrument | requires_user_action | pending |
 *           completed | failed | canceled
 *   webhook: POST { event, data }, header X-Hmac-Signature = hex HMAC-SHA256
 *            of the request body with the webhook's secret
 *   minimum payment: AED 2
 *
 * TEST OR REAL is one flag on the request, `test`, and it is set in one
 * place from the server's mode (lib/payments/mode.ts). Ziina's answer does
 * not repeat the flag, so our own row remembers it.
 *
 * This is also the spec Ziina sent the owner on 21 Dec 2026 (server-side POST
 * /payment_intent in fils with success and cancel addresses, `redirect_url`
 * in the answer, GET /payment_intent/{id} for the status, `test: true` for
 * test intents, a Bearer header). payments.test.ts runs this file against a
 * stand-in for that API.
 *
 * THE KEY is ZIINA_API_TOKEN, read from the environment here and nowhere
 * else. The owner sets it in the hosting environment. It goes into the
 * Authorization header only: never an address, a body, a row, an error or a
 * log line (a test checks each).
 *
 * WHAT ZIINA DOES NOT TELL US (docs read 22 Dec 2026). A payment intent has
 * no field for a refund or a dispute, there is no list of payments, and no
 * dispute call or event. So a refund or a dispute at Ziina is entered by the
 * owner at /admin/refunds, and the daily report says to look at "On hold" in
 * the Ziina app. Do not write code here that reads a dispute from the status:
 * it is not there.
 *
 * ONE WEBHOOK ADDRESS PER ACCOUNT: registering a second one replaces the
 * first. Only a server in real-money mode may register (`registerWebhook`),
 * or a preview would silently take production's place.
 *
 * NOT VERIFIED AGAINST THE REAL API: a webhook delivery. Test purchases on
 * Preview have gone through (Dec 2026) without one, because the checkout
 * does not depend on it: it asks for the status itself.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { ZIINA_API, paymentsMode, selling, type PaymentsMode } from "./mode";
import { ProviderError, type CheckoutRequest, type CheckoutSession, type Fetch, type PaymentProvider, type PaymentState, type PaymentStatus, type WebhookEvent, type WebhookInput } from "./provider";

/** Ziina's published webhook source addresses (docs.ziina.com/api-reference/webhook, 21 Dec 2026). */
export const ZIINA_WEBHOOK_IPS = ["3.29.184.186", "3.29.190.95", "20.233.47.127", "13.202.161.181"] as const;

export const ZIINA_MIN_MINOR = 200;

const STATE: Record<string, PaymentState> = {
  requires_payment_instrument: "pending",
  requires_user_action: "pending",
  pending: "pending",
  completed: "paid",
  failed: "failed",
  canceled: "cancelled",
};

type Env = Record<string, string | undefined>;

export type Ziina = PaymentProvider & {
  /** Tell Ziina where to send its events. Real-money mode only. True when Ziina said it was saved. */
  registerWebhook(url: string): Promise<boolean>;
};

export function makeZiina(env: Env = process.env, fetcher: Fetch = fetch, mode: () => PaymentsMode = () => paymentsMode(env)): Ziina {
  const token = () => env.ZIINA_API_TOKEN ?? "";
  const call = async (path: string, init: RequestInit): Promise<Record<string, unknown>> => {
    if (!token()) throw new ProviderError("ziina", "not_configured");
    const res = await fetcher(`${ZIINA_API}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token()}`, "content-type": "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new ProviderError("ziina", "http", res.status);
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data || typeof data !== "object") throw new ProviderError("ziina", "bad_reply");
    return data;
  };

  return {
    id: "ziina",
    currency: "AED",
    configured: () => Boolean(token()),

    async create(req: CheckoutRequest): Promise<CheckoutSession> {
      const m = mode();
      // Nothing is sent when sales are off, or when the caller and this file disagree about whose money it is.
      if (!selling(m) || req.test !== (m === "test")) throw new ProviderError("ziina", "live_refused");
      const data = await call("/payment_intent", {
        method: "POST",
        body: JSON.stringify({
          amount: req.amountMinor,
          currency_code: "AED",
          message: req.description,
          success_url: req.returnUrl,
          cancel_url: req.cancelUrl,
          failure_url: req.cancelUrl,
          allow_tips: false,
          // The one place the flag is set. See the header and lib/payments/mode.ts.
          test: m !== "live",
        }),
      });
      if (typeof data.id !== "string" || typeof data.redirect_url !== "string") throw new ProviderError("ziina", "bad_reply");
      return { providerRef: data.id, redirectUrl: data.redirect_url };
    },

    async status(providerRef: string): Promise<PaymentStatus> {
      const data = await call(`/payment_intent/${encodeURIComponent(providerRef)}`, { method: "GET" });
      const state = STATE[String(data.status)] ?? "pending";
      return {
        state,
        amountMinor: typeof data.amount === "number" ? data.amount : null,
        currency: data.currency_code === "AED" ? "AED" : null,
      };
    },

    async registerWebhook(url: string): Promise<boolean> {
      const secret = env.ZIINA_WEBHOOK_SECRET ?? "";
      if (!secret) throw new ProviderError("ziina", "not_configured");
      if (mode() !== "live" && mode() !== "live-paused") throw new ProviderError("ziina", "live_refused");
      const data = await call("/webhook", { method: "POST", body: JSON.stringify({ url, secret }) });
      return data.success === true;
    },

    async verifyWebhook({ rawBody, headers, ip }: WebhookInput): Promise<WebhookEvent | null> {
      const secret = env.ZIINA_WEBHOOK_SECRET ?? "";
      // No secret, no webhook: an unsigned delivery is never accepted.
      if (!secret) return null;
      if (env.ZIINA_ENFORCE_WEBHOOK_IPS === "1" && (!ip || !(ZIINA_WEBHOOK_IPS as readonly string[]).includes(ip))) return null;
      const given = (headers.get("x-hmac-signature") ?? "").trim().toLowerCase();
      const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
      if (given.length !== expected.length || !/^[0-9a-f]+$/.test(given)) return null;
      if (!timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"))) return null;
      let body: { event?: unknown; data?: { id?: unknown; status?: unknown } } | null = null;
      try {
        body = JSON.parse(rawBody);
      } catch {
        return null;
      }
      if (!body || body.event !== "payment_intent.status.updated") return { providerRef: null, hint: "other" };
      const ref = typeof body.data?.id === "string" ? body.data.id : null;
      return { providerRef: ref, hint: STATE[String(body.data?.status)] ?? "other" };
    },
  };
}
