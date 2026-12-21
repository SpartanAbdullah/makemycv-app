/**
 * Buying a pack (Karak Credits, 2026-12-21). The provider is behind
 * lib/payments/provider.ts; this file is the same for Ziina and PayPal.
 *
 * start()   writes a `pro_payments` row, asks the provider for a payment
 *           page and hands back where to send the person.
 * settle()  asks the provider what happened to one payment and acts on the
 *           answer. It is the ONLY place credits are granted or taken back,
 *           and it can be called any number of times for one payment: by
 *           the return page, by a webhook, by a retry. The grant is one
 *           ledger line with a unique ref, so two calls at once cannot
 *           grant twice.
 *
 * A payment counts as paid only when the provider itself says so AND the
 * amount and currency it reports are the ones this server asked for.
 */
import type { AccountUser, Db } from "./account";
import type { Credits } from "./credits";
import { isPackId, quote, type PackId } from "../credits/pricing";
import { AED_PER_USD } from "../payments/fees";
import { paymentsMode, type PaymentsMode } from "../payments/mode";
import { ProviderError, type PaymentProvider, type PaymentState, type ProviderId, type WebhookInput } from "../payments/provider";
import { ZIINA_MIN_MINOR } from "../payments/ziina";

type PaymentRow = {
  id: string;
  user_id: string;
  provider: ProviderId;
  pack_id: PackId;
  credits: number;
  amount_minor: number;
  currency: "AED" | "USD";
  status: "created" | "paid" | "failed" | "cancelled" | "refunded" | "disputed";
  provider_ref: string | null;
  test: boolean;
};
const COLUMNS = "id,user_id,provider,pack_id,credits,amount_minor,currency,status,provider_ref,test";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type StartResult =
  | { ok: true; redirectUrl: string; paymentId: string }
  | { ok: false; reason: "off" | "unknown_pack" | "unknown_provider" | "provider_unavailable" | "provider_error" };

/** What settle() found. A closed list: it is what the return page and analytics may say. */
export type SettleOutcome = "paid" | "already_paid" | "pending" | "failed" | "cancelled" | "refunded" | "mismatch" | "not_found" | "off" | "provider_error";

export type CheckoutDeps = {
  db: Db;
  credits: Credits;
  providers: Partial<Record<ProviderId, PaymentProvider>>;
  now?: () => Date;
  mode?: () => PaymentsMode;
};

export function makeCheckout({ db, credits, providers, now = () => new Date(), mode = () => paymentsMode() }: CheckoutDeps) {
  const find = async (filter: string): Promise<PaymentRow | null> =>
    (await db.select<PaymentRow>("pro_payments", `${filter}&select=${COLUMNS}&limit=1`))[0] ?? null;

  /** Which providers can take a payment right now, in the order they are offered. */
  function available(order: readonly ProviderId[]): ProviderId[] {
    if (mode() !== "test") return [];
    return order.filter((id) => providers[id]?.configured());
  }

  async function start(user: AccountUser, packId: unknown, providerId: unknown, origin: string): Promise<StartResult> {
    if (mode() !== "test") return { ok: false, reason: "off" };
    if (!isPackId(packId)) return { ok: false, reason: "unknown_pack" };
    const provider = typeof providerId === "string" ? providers[providerId as ProviderId] : undefined;
    if (!provider) return { ok: false, reason: "unknown_provider" };
    if (!provider.configured()) return { ok: false, reason: "provider_unavailable" };

    const q = quote(packId, now());
    // PayPal cannot charge in AED: the dollar amount at the peg, in cents.
    const amountMinor = provider.currency === "AED" ? q.amountMinor : Math.round(q.amountMinor / AED_PER_USD);
    if (provider.id === "ziina" && amountMinor < ZIINA_MIN_MINOR) return { ok: false, reason: "provider_unavailable" };

    const row = await db.insert<{ id: string }>(
      "pro_payments",
      {
        user_id: user.id,
        provider: provider.id,
        pack_id: q.pack.id,
        offer_id: q.offer?.id ?? null,
        credits: q.pack.credits,
        amount_minor: amountMinor,
        currency: provider.currency,
        status: "created",
        test: true,
        created_at: now().toISOString(),
      },
      "id",
    );
    try {
      const session = await provider.create({
        paymentId: row.id,
        amountMinor,
        currency: provider.currency,
        description: `MakeMyCV ${q.pack.name}: ${q.pack.credits.toLocaleString("en-US")} Karak Credits`,
        // Our own id and nothing else. It opens nothing by itself: settle()
        // still asks the provider, and the page still needs the session.
        returnUrl: `${origin}/api/credits/return?p=${row.id}`,
        cancelUrl: `${origin}/credits?back=cancelled`,
      });
      // One of our payments per provider payment, ever: the grant is keyed
      // on our row, so a provider id that came back twice must not get a
      // second row of ours (the table's unique (provider, provider_ref) says
      // the same; this says it without relying on the error).
      const taken = await find(`provider=eq.${provider.id}&provider_ref=eq.${encodeURIComponent(session.providerRef)}`);
      if (taken) {
        await db.patch("pro_payments", `id=eq.${row.id}`, { status: "failed" }, "id");
        return { ok: false, reason: "provider_error" };
      }
      await db.patch("pro_payments", `id=eq.${row.id}`, { provider_ref: session.providerRef }, "id");
      return { ok: true, redirectUrl: session.redirectUrl, paymentId: row.id };
    } catch (err) {
      await db.patch("pro_payments", `id=eq.${row.id}`, { status: "failed" }, "id");
      if (err instanceof ProviderError) return { ok: false, reason: err.kind === "not_configured" ? "provider_unavailable" : "provider_error" };
      throw err;
    }
  }

  async function act(payment: PaymentRow): Promise<SettleOutcome> {
    if (mode() !== "test") return "off";
    const provider = providers[payment.provider];
    if (!provider || !payment.provider_ref) return "not_found";
    let state: PaymentState;
    let amountMinor: number | null;
    let currency: string | null;
    try {
      ({ state, amountMinor, currency } = await provider.status(payment.provider_ref));
    } catch (err) {
      if (err instanceof ProviderError) return "provider_error";
      throw err;
    }

    if (state === "paid") {
      // The provider's own figures must be the ones we asked for.
      if (amountMinor !== payment.amount_minor || currency !== payment.currency) return "mismatch";
      // A test payment is only ever honoured in test mode (checked above).
      if (!payment.test) return "mismatch";
      if (payment.status === "refunded" || payment.status === "disputed") return "refunded";
      const wrote = await credits.grantPurchase(payment.user_id, payment.id, payment.credits);
      if (payment.status !== "paid") await db.patch("pro_payments", `id=eq.${payment.id}`, { status: "paid", paid_at: now().toISOString() }, "id");
      return wrote ? "paid" : "already_paid";
    }
    if (state === "refunded" || state === "disputed") {
      await credits.reversePurchase(payment.user_id, payment.id, payment.credits);
      await db.patch("pro_payments", `id=eq.${payment.id}`, { status: state }, "id");
      return "refunded";
    }
    if (state === "failed" || state === "cancelled") {
      if (payment.status === "created") await db.patch("pro_payments", `id=eq.${payment.id}`, { status: state }, "id");
      return state;
    }
    return "pending";
  }

  /** Ask the provider about one of our payments and act on the answer. `userId` limits it to that person's payment. */
  async function settle(paymentId: string, userId?: string): Promise<{ outcome: SettleOutcome; packId?: PackId; provider?: ProviderId }> {
    if (!UUID.test(paymentId)) return { outcome: "not_found" };
    const payment = await find(`id=eq.${paymentId}${userId ? `&user_id=eq.${userId}` : ""}`);
    if (!payment) return { outcome: "not_found" };
    return { outcome: await act(payment), packId: payment.pack_id, provider: payment.provider };
  }

  /** A delivery from a provider. False = it was not theirs (answer 401). True = handled, or nothing to do. */
  async function webhook(providerId: ProviderId, input: WebhookInput): Promise<{ accepted: boolean; outcome?: SettleOutcome }> {
    const provider = providers[providerId];
    if (!provider || mode() !== "test") return { accepted: false };
    const event = await provider.verifyWebhook(input);
    if (!event) return { accepted: false };
    if (!event.providerRef || !/^[A-Za-z0-9_-]{6,80}$/.test(event.providerRef)) return { accepted: true };
    const payment = await find(`provider=eq.${providerId}&provider_ref=eq.${encodeURIComponent(event.providerRef)}`);
    if (!payment) return { accepted: true };
    // The event is only a reason to ask: act() reads the status itself.
    return { accepted: true, outcome: await act(payment) };
  }

  /**
   * Ask again about this person's payments that were started in the last day
   * and have no answer yet. This is what makes "pending" end without a
   * webhook: the balance page calls it, so a payment the provider finished a
   * minute after the person came back is found the next time they look. At
   * most three questions to the provider per call. True when one of them
   * granted credits just now.
   */
  async function settleRecent(userId: string): Promise<boolean> {
    return (await settleRecentCredits(userId)) > 0;
  }

  /** The same re-check, answering how many credits it granted just now (0 for none), so the page can say "+12,000". */
  async function settleRecentCredits(userId: string): Promise<number> {
    if (mode() !== "test") return 0;
    const since = new Date(now().getTime() - 86_400_000).toISOString();
    const open = await db.select<PaymentRow>(
      "pro_payments",
      `user_id=eq.${userId}&status=eq.created&created_at=gt.${encodeURIComponent(since)}&order=created_at.desc&limit=3&select=${COLUMNS}`,
    );
    let granted = 0;
    for (const payment of open) {
      if (!payment.provider_ref) continue;
      if ((await act(payment)) === "paid") granted += payment.credits;
    }
    return granted;
  }

  return { start, settle, settleRecent, settleRecentCredits, webhook, available };
}

export type Checkout = ReturnType<typeof makeCheckout>;
