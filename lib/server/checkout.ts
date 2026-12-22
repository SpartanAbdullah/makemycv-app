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
 *
 * WHOSE MONEY. A row remembers whether it was a test payment (`test`), and a
 * server settles only rows of its own mode (lib/payments/mode.ts): a test
 * payment can never give credits on a server that takes real money, nor the
 * other way round. With sales paused nothing starts, and everything already
 * paid is still settled.
 *
 * WHERE. Real money is taken on the app's own address and nowhere else. A
 * deployment keeps its variables for ever and stays reachable at its own
 * *.vercel.app address, so without this an old one could go on selling after
 * the switch is off.
 */
import type { AccountUser, Db } from "./account";
import type { Credits } from "./credits";
import { isPackId, quote, type PackId } from "../credits/pricing";
import { AED_PER_USD } from "../payments/fees";
import { paymentsMode, selling, settlesTest, type PaymentsMode } from "../payments/mode";
import { ProviderError, type PaymentProvider, type PaymentState, type ProviderId, type WebhookInput } from "../payments/provider";
import { ZIINA_MIN_MINOR } from "../payments/ziina";

type PaymentRow = {
  id: string;
  /** Null once the account is deleted: the payment record outlives it. */
  user_id: string | null;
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
export type SettleOutcome = "paid" | "already_paid" | "pending" | "failed" | "cancelled" | "refunded" | "mismatch" | "no_account" | "not_found" | "off" | "provider_error";

/**
 * What the owner is told about at once (lib/server/paymentAlerts.ts). A
 * closed list, sent with our own payment id and nothing about the person.
 */
export const PAYMENT_PROBLEMS = ["mismatch", "grant_failed", "checkout_failed", "refund_or_dispute", "no_account", "unmatched_dispute"] as const;
export type PaymentProblem = (typeof PAYMENT_PROBLEMS)[number];

export type CheckoutDeps = {
  db: Db;
  credits: Credits;
  providers: Partial<Record<ProviderId, PaymentProvider>>;
  now?: () => Date;
  mode?: () => PaymentsMode;
  /** The one origin that may take real money ("https://app.makemycv.ae"). */
  liveOrigin?: string;
  /** Who may start a checkout. Everyone, except in test mode on the production deployment. */
  mayBuy?: (email: string | null) => boolean;
  /** Tell the owner. Never throws, and never holds back an answer about money. */
  onProblem?: (problem: PaymentProblem, payment: { id: string; provider: ProviderId } | null) => Promise<void>;
};

export function makeCheckout({ db, credits, providers, now = () => new Date(), mode = () => paymentsMode(), liveOrigin, mayBuy = () => true, onProblem = async () => {} }: CheckoutDeps) {
  const find = async (filter: string): Promise<PaymentRow | null> =>
    (await db.select<PaymentRow>("pro_payments", `${filter}&select=${COLUMNS}&limit=1`))[0] ?? null;

  const tell = (problem: PaymentProblem, payment: PaymentRow | null) =>
    onProblem(problem, payment && { id: payment.id, provider: payment.provider }).catch(() => {});

  /** Which providers can take a payment from this person right now, in the order they are offered. */
  function available(order: readonly ProviderId[], email: string | null = null): ProviderId[] {
    if (!selling(mode()) || !mayBuy(email)) return [];
    return order.filter((id) => providers[id]?.configured());
  }

  async function start(user: AccountUser, packId: unknown, providerId: unknown, origin: string): Promise<StartResult> {
    const m = mode();
    if (!selling(m) || !mayBuy(user.email)) return { ok: false, reason: "off" };
    if (m === "live" && origin !== liveOrigin) return { ok: false, reason: "off" };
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
        test: m === "test",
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
        test: m === "test",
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
      // Someone wanted to pay and could not. The owner hears about it (at most once an hour).
      await onProblem("checkout_failed", { id: row.id, provider: provider.id }).catch(() => {});
      if (err instanceof ProviderError) return { ok: false, reason: err.kind === "not_configured" ? "provider_unavailable" : "provider_error" };
      throw err;
    }
  }

  /**
   * The payment is refunded or disputed: what is left of its credits goes,
   * and the row says so. Safe to call twice. The owner is told the first time.
   */
  async function takeBack(payment: PaymentRow, state: "refunded" | "disputed"): Promise<void> {
    if (payment.user_id) await credits.reversePurchase(payment.user_id, payment.id, payment.credits);
    if (payment.status === state) return;
    await db.patch("pro_payments", `id=eq.${payment.id}`, { status: state }, "id");
    // "refunded" after "refunded" by the owner's own hand is not news; a first one is.
    if (payment.status !== "refunded" && payment.status !== "disputed") await tell("refund_or_dispute", payment);
  }

  async function act(payment: PaymentRow): Promise<SettleOutcome> {
    // Only rows of this server's own mode. Asked before the provider is.
    if (settlesTest(mode()) === null || payment.test !== settlesTest(mode())) return "off";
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
      if (amountMinor !== payment.amount_minor || currency !== payment.currency) {
        await tell("mismatch", payment);
        return "mismatch";
      }
      if (payment.status === "refunded" || payment.status === "disputed") return "refunded";
      if (!payment.user_id) {
        // A record whose account was deleted. Already closed out: nothing to do.
        if (payment.status === "paid") return "already_paid";
        // The account went while the payment was open. There is nobody to give
        // credits to, so all of it is owed back: it goes on the refunds list.
        await db.patch("pro_payments", `id=eq.${payment.id}`, { status: "paid", paid_at: now().toISOString(), refund_due_minor: payment.amount_minor }, "id");
        await tell("no_account", payment);
        return "no_account";
      }
      let wrote: boolean;
      try {
        wrote = await credits.grantPurchase(payment.user_id, payment.id, payment.credits);
      } catch (err) {
        // They paid and the credits could not be written. The row stays open, so the next check writes them.
        await tell("grant_failed", payment);
        throw err;
      }
      if (payment.status !== "paid") await db.patch("pro_payments", `id=eq.${payment.id}`, { status: "paid", paid_at: now().toISOString() }, "id");
      return wrote ? "paid" : "already_paid";
    }
    if (state === "refunded" || state === "disputed") {
      await takeBack(payment, state);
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

  /**
   * Ask each provider that can answer for its open disputes, and take the
   * credits back for the ones that are ours. `unmatched` are disputes the
   * provider did not tie to a payment of ours: for the owner to look at.
   */
  async function settleDisputes(): Promise<{ marked: number; unmatched: number; failed: boolean }> {
    const out = { marked: 0, unmatched: 0, failed: false };
    const test = settlesTest(mode());
    if (test === null) return out;
    for (const provider of Object.values(providers)) {
      if (!provider?.openDisputes || !provider.configured()) continue;
      try {
        for (const dispute of await provider.openDisputes()) {
          const payment = dispute.paymentId && UUID.test(dispute.paymentId) ? await find(`id=eq.${dispute.paymentId}&provider=eq.${provider.id}`) : null;
          if (!payment || payment.test !== test) {
            out.unmatched += 1;
            continue;
          }
          if (payment.status === "disputed" || payment.status === "refunded") continue;
          await takeBack(payment, "disputed");
          out.marked += 1;
        }
      } catch (err) {
        if (!(err instanceof ProviderError)) throw err;
        out.failed = true;
      }
    }
    return out;
  }

  /** The owner says one payment is disputed (Ziina has no way to ask). False when it is not a paid payment. */
  async function markDisputed(paymentId: unknown): Promise<boolean> {
    if (typeof paymentId !== "string" || !UUID.test(paymentId)) return false;
    const payment = await find(`id=eq.${paymentId}&status=eq.paid`);
    if (!payment) return false;
    if (payment.user_id) await credits.reversePurchase(payment.user_id, payment.id, payment.credits);
    await db.patch("pro_payments", `id=eq.${payment.id}`, { status: "disputed", refund_due_minor: 0 }, "id");
    return true;
  }

  /** A delivery from a provider. False = it was not theirs (answer 401). True = handled, or nothing to do. */
  async function webhook(providerId: ProviderId, input: WebhookInput): Promise<{ accepted: boolean; outcome?: SettleOutcome }> {
    const provider = providers[providerId];
    if (!provider || settlesTest(mode()) === null) return { accepted: false };
    const event = await provider.verifyWebhook(input);
    if (!event) return { accepted: false };
    // A dispute names no payment we can look up here: ask the provider for all open ones.
    if (event.hint === "disputed" && !event.providerRef) {
      const d = await settleDisputes();
      if (d.unmatched > 0) await tell("unmatched_dispute", null);
      return { accepted: true, outcome: d.failed ? "provider_error" : d.marked > 0 ? "refunded" : undefined };
    }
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
    if (settlesTest(mode()) === null) return 0;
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

  /** What a page may say: test money, or real sales that are paused. */
  const about = () => ({ test: mode() === "test", paused: mode() === "live-paused" });

  return { start, settle, settleRecent, settleRecentCredits, settleDisputes, markDisputed, webhook, available, about };
}

export type Checkout = ReturnType<typeof makeCheckout>;
