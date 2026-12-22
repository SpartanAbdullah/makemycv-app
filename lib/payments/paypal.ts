/**
 * PayPal, the secondary provider (2026-12-21). Orders v2, intent CAPTURE.
 * The sandbox host in test mode, the live host in real-money mode
 * (lib/payments/mode.ts `paypalHost`), and no variable that names a host.
 * The two have different keys: sandbox keys are refused by the live host.
 *
 * PAYPAL CANNOT CHARGE IN AED: AED is not on PayPal's list of supported
 * currencies (developer.paypal.com/reference/currency-codes, read 21 Dec
 * 2026). The price is therefore charged in US dollars at the dirham's peg
 * (lib/payments/fees.ts `usdFor`), and the page says so before the person
 * leaves for PayPal.
 *
 * Flow: create order → the person approves on PayPal → on return (or on
 * CHECKOUT.ORDER.APPROVED) this server captures the order → a COMPLETED
 * capture is "paid". Capturing an order twice returns the same capture, and
 * PayPal-Request-Id makes a retried create return the same order.
 *
 * Webhooks are verified by asking PayPal
 * (POST /v1/notifications/verify-webhook-signature) with the delivery's five
 * PAYPAL-* headers, our webhook id and the event.
 *
 * REFUNDS show on the order's capture (REFUNDED, PARTIALLY_REFUNDED).
 * DISPUTES do not reliably: they are asked for on their own
 * (`openDisputes`, GET /v1/customer/disputes, which needs "Customer
 * disputes" ticked on the PayPal app). A dispute's `custom` field should be
 * our payment id (we send it as `custom_id`); PayPal's docs do not say so in
 * words, so a dispute without one is still reported, as one to look at by
 * hand. Neither has been seen on a real account.
 */
import { paymentsMode, paypalHost, selling, type PaymentsMode } from "./mode";
import { ProviderError, type CheckoutRequest, type CheckoutSession, type Fetch, type OpenDispute, type PaymentProvider, type PaymentState, type PaymentStatus, type WebhookEvent, type WebhookInput } from "./provider";

type Env = Record<string, string | undefined>;

const HINT: Record<string, PaymentState | "other"> = {
  "CHECKOUT.ORDER.APPROVED": "pending",
  "PAYMENT.CAPTURE.COMPLETED": "paid",
  "PAYMENT.CAPTURE.DENIED": "failed",
  "PAYMENT.CAPTURE.DECLINED": "failed",
  "PAYMENT.CAPTURE.REFUNDED": "refunded",
  "PAYMENT.CAPTURE.REVERSED": "refunded",
  "CUSTOMER.DISPUTE.CREATED": "disputed",
};

const toMinor = (value: unknown): number | null => {
  const n = typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Every state of a dispute that is not over (Disputes API v1, `dispute_state`). */
const OPEN_DISPUTES = "REQUIRED_ACTION,REQUIRED_OTHER_PARTY_ACTION,UNDER_PAYPAL_REVIEW,OPEN_INQUIRIES";
/** PayPal answers with ten unless asked for more; 50 is its most. */
const DISPUTE_PAGE = 50;
const DISPUTE_PAGES = 4;

export function makePayPal(env: Env = process.env, fetcher: Fetch = fetch, mode: () => PaymentsMode = () => paymentsMode(env)): PaymentProvider {
  const id = () => env.PAYPAL_CLIENT_ID ?? "";
  const secret = () => env.PAYPAL_CLIENT_SECRET ?? "";
  const base = () => paypalHost(mode());

  const token = async (): Promise<string> => {
    if (!id() || !secret()) throw new ProviderError("paypal", "not_configured");
    const res = await fetcher(`${base()}/v1/oauth2/token`, {
      method: "POST",
      headers: { authorization: `Basic ${Buffer.from(`${id()}:${secret()}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new ProviderError("paypal", "http", res.status);
    const data = (await res.json().catch(() => null)) as { access_token?: unknown } | null;
    if (typeof data?.access_token !== "string") throw new ProviderError("paypal", "bad_reply");
    return data.access_token;
  };

  const call = async (path: string, init: RequestInit, okAlso: number[] = []): Promise<Record<string, unknown>> => {
    const bearer = await token();
    const res = await fetcher(`${base()}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok && !okAlso.includes(res.status)) throw new ProviderError("paypal", "http", res.status);
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data || typeof data !== "object") throw new ProviderError("paypal", "bad_reply");
    return data;
  };

  /** The order's state from its own fields and its first capture. */
  const read = (order: Record<string, unknown>): PaymentStatus => {
    const unit = (Array.isArray(order.purchase_units) ? order.purchase_units[0] : null) as { payments?: { captures?: Array<{ status?: string; amount?: { value?: string; currency_code?: string } }> } } | null;
    const capture = unit?.payments?.captures?.[0];
    if (capture) {
      const s = String(capture.status);
      const state: PaymentState = s === "COMPLETED" ? "paid" : s === "REFUNDED" || s === "PARTIALLY_REFUNDED" ? "refunded" : s === "DECLINED" || s === "FAILED" ? "failed" : "pending";
      return { state, amountMinor: toMinor(capture.amount?.value), currency: capture.amount?.currency_code === "USD" ? "USD" : null };
    }
    const s = String(order.status);
    return { state: s === "VOIDED" ? "cancelled" : "pending", amountMinor: null, currency: null };
  };

  return {
    id: "paypal",
    currency: "USD",
    configured: () => Boolean(id() && secret()),

    async create(req: CheckoutRequest): Promise<CheckoutSession> {
      const m = mode();
      if (!selling(m) || req.test !== (m === "test")) throw new ProviderError("paypal", "live_refused");
      const data = await call("/v2/checkout/orders", {
        method: "POST",
        // The same payment never makes two orders.
        headers: { "PayPal-Request-Id": `mmcv-${req.paymentId}` },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              // Our payment id, and nothing about the person.
              custom_id: req.paymentId,
              description: req.description,
              amount: { currency_code: "USD", value: (req.amountMinor / 100).toFixed(2) },
            },
          ],
          payment_source: {
            paypal: {
              experience_context: { return_url: req.returnUrl, cancel_url: req.cancelUrl, user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING", brand_name: "MakeMyCV" },
            },
          },
        }),
      });
      const links = Array.isArray(data.links) ? (data.links as Array<{ rel?: string; href?: string }>) : [];
      const approve = links.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
      if (typeof data.id !== "string" || !approve) throw new ProviderError("paypal", "bad_reply");
      return { providerRef: data.id, redirectUrl: approve };
    },

    async status(providerRef: string, { capture = true }: { capture?: boolean } = {}): Promise<PaymentStatus> {
      const ref = encodeURIComponent(providerRef);
      const order = await call(`/v2/checkout/orders/${ref}`, { method: "GET" });
      if (order.status === "APPROVED" && capture) {
        // 422 = already captured (ORDER_ALREADY_CAPTURED): read it again below.
        const captured = await call(`/v2/checkout/orders/${ref}/capture`, { method: "POST", headers: { "PayPal-Request-Id": `mmcv-cap-${providerRef}`, Prefer: "return=representation" }, body: "{}" }, [422]);
        if (captured.status) return read(captured);
        return read(await call(`/v2/checkout/orders/${ref}`, { method: "GET" }));
      }
      return read(order);
    },

    async openDisputes(stop: () => boolean = () => false): Promise<OpenDispute[]> {
      const items: Array<{ dispute_id?: unknown }> = [];
      for (let page = 1; page <= DISPUTE_PAGES; page += 1) {
        const list = await call(`/v1/customer/disputes?dispute_state=${encodeURIComponent(OPEN_DISPUTES)}&page_size=${DISPUTE_PAGE}&page=${page}`, { method: "GET" });
        const got = Array.isArray(list.items) ? (list.items as Array<{ dispute_id?: unknown }>) : [];
        items.push(...got);
        if (got.length < DISPUTE_PAGE) break;
      }
      const out: OpenDispute[] = [];
      for (const item of items) {
        if (typeof item.dispute_id !== "string") continue;
        if (stop()) {
          out.push({ paymentId: null, notRead: true });
          continue;
        }
        // The list names no payment; the dispute's own page does.
        const detail = await call(`/v1/customer/disputes/${encodeURIComponent(item.dispute_id)}`, { method: "GET" });
        const about = Array.isArray(detail.disputed_transactions) ? (detail.disputed_transactions as Array<{ custom?: unknown }>) : [];
        const ours = about.map((t) => t.custom).find((c): c is string => typeof c === "string" && UUID.test(c));
        out.push({ paymentId: ours ?? null });
      }
      return out;
    },

    async verifyWebhook({ rawBody, headers }: WebhookInput): Promise<WebhookEvent | null> {
      const webhookId = env.PAYPAL_WEBHOOK_ID ?? "";
      if (!webhookId) return null;
      let event: Record<string, unknown>;
      try {
        event = JSON.parse(rawBody);
      } catch {
        return null;
      }
      const h = (name: string) => headers.get(name) ?? "";
      const need = ["paypal-auth-algo", "paypal-cert-url", "paypal-transmission-id", "paypal-transmission-sig", "paypal-transmission-time"];
      if (need.some((n) => !h(n))) return null;
      const verdict = await call("/v1/notifications/verify-webhook-signature", {
        method: "POST",
        body: JSON.stringify({
          auth_algo: h("paypal-auth-algo"),
          cert_url: h("paypal-cert-url"),
          transmission_id: h("paypal-transmission-id"),
          transmission_sig: h("paypal-transmission-sig"),
          transmission_time: h("paypal-transmission-time"),
          webhook_id: webhookId,
          webhook_event: event,
        }),
      }).catch(() => null);
      if (!verdict || verdict.verification_status !== "SUCCESS") return null;
      const type = String(event.event_type);
      const resource = (event.resource ?? {}) as { id?: unknown; supplementary_data?: { related_ids?: { order_id?: unknown } } };
      // An order event names the order; a capture event names it under related_ids.
      const orderId = type.startsWith("CHECKOUT.ORDER") ? resource.id : resource.supplementary_data?.related_ids?.order_id;
      return { providerRef: typeof orderId === "string" ? orderId : null, hint: HINT[type] ?? "other" };
    },
  };
}
