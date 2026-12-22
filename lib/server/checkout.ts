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
  created_at: string;
  paid_at: string | null;
  refund_due_minor: number;
  /** Set once the owner has sent a refund for this payment. */
  refund_done_at: string | null;
};
const COLUMNS = "id,user_id,provider,pack_id,credits,amount_minor,currency,status,provider_ref,test,created_at,paid_at,refund_due_minor,refund_done_at";
const DAY_MS = 86_400_000;
/** How far back a person's own page looks for a payment that has no answer yet: as long as the daily check does. */
export const RECENT_DAYS = 14;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type StartResult =
  | { ok: true; redirectUrl: string; paymentId: string }
  | { ok: false; reason: "off" | "unknown_pack" | "unknown_provider" | "provider_unavailable" | "provider_error" | "price_changed" };

/** The person's newest payment, for their own page: what became of it, and how many credits it was for. No id. */
export type LastPayment = {
  state: "pending" | "checking" | "paid" | "failed" | "cancelled" | "refunded";
  packId: PackId;
  credits: number;
  /** Paid within the last hour, so a thank-you still makes sense; or, while pending, started within two days, so it is worth a mention. */
  fresh: boolean;
};

/** What settle() found. A closed list: it is what the return page and analytics may say. */
export type SettleOutcome = "paid" | "already_paid" | "pending" | "failed" | "cancelled" | "refunded" | "mismatch" | "no_account" | "not_found" | "off" | "provider_error";

/**
 * What the owner is told about at once (lib/server/paymentAlerts.ts). A
 * closed list, sent with our own payment id and nothing about the person.
 */
export const PAYMENT_PROBLEMS = ["mismatch", "grant_failed", "checkout_failed", "refund_or_dispute", "no_account", "unmatched_dispute", "unmatched_payment", "not_given_back"] as const;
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

  /**
   * `shownMinor` is the price in fils the person was looking at. When it is
   * not today's (the launch offer ended while the page was open) nothing
   * starts: nobody is sent to pay an amount they have not seen.
   */
  async function start(user: AccountUser, packId: unknown, providerId: unknown, origin: string, shownMinor?: unknown): Promise<StartResult> {
    const m = mode();
    if (!selling(m) || !mayBuy(user.email)) return { ok: false, reason: "off" };
    if (m === "live" && origin !== liveOrigin) return { ok: false, reason: "off" };
    if (!isPackId(packId)) return { ok: false, reason: "unknown_pack" };
    const provider = typeof providerId === "string" ? providers[providerId as ProviderId] : undefined;
    if (!provider) return { ok: false, reason: "unknown_provider" };
    if (!provider.configured()) return { ok: false, reason: "provider_unavailable" };

    const q = quote(packId, now());
    if (shownMinor !== undefined && shownMinor !== q.amountMinor) return { ok: false, reason: "price_changed" };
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
    // The bank gave the money back at the end of the dispute, so a refund that was waiting is not owed on top of it.
    const settled = payment.status === "disputed" && !payment.refund_done_at ? { refund_due_minor: 0 } : {};
    // An amount already owed STAYS on a disputed row: if the dispute is won it is owed again. The lists leave disputed rows out.
    await db.patch("pro_payments", `id=eq.${payment.id}`, { status: state, ...settled }, "id");
    // A dispute is always news, also on a payment the owner was about to
    // refund. "Refunded" after the owner's own refund or a dispute is not.
    if (state === "disputed" || (payment.status !== "refunded" && payment.status !== "disputed")) await tell("refund_or_dispute", payment);
  }

  /** Money came in for an account that is gone: all of it is owed back, and the owner hears about it. */
  async function oweAll(payment: PaymentRow): Promise<SettleOutcome> {
    await db.patch("pro_payments", `id=eq.${payment.id}`, { status: "paid", paid_at: now().toISOString(), refund_due_minor: payment.amount_minor }, "id");
    await tell("no_account", payment);
    return "no_account";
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
      ({ state, amountMinor, currency } = await provider.status(payment.provider_ref, { capture: payment.user_id !== null }));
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
        // The account went while the payment was open: nobody to give credits to.
        return oweAll(payment);
      }
      let wrote: boolean;
      try {
        wrote = await credits.grantPurchase(payment.user_id, payment.id, payment.credits);
      } catch (err) {
        // They paid and the credits could not be written. The row stays open, so the next check writes them.
        await tell("grant_failed", payment);
        throw err;
      }
      if (payment.status !== "paid") {
        const kept = await db.patch("pro_payments", `id=eq.${payment.id}&user_id=eq.${payment.user_id}`, { status: "paid", paid_at: now().toISOString() }, "id");
        // The account was deleted between reading the row and this write, and its credits with it.
        if (kept.length === 0) return oweAll(payment);
      }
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
  async function settleDisputes(stop: () => boolean = () => false): Promise<{ marked: number; unmatched: number; left: number; failed: boolean }> {
    const out = { marked: 0, unmatched: 0, left: 0, failed: false };
    const test = settlesTest(mode());
    if (test === null) return out;
    for (const provider of Object.values(providers)) {
      if (!provider?.openDisputes || !provider.configured()) continue;
      try {
        for (const dispute of await provider.openDisputes(stop)) {
          // No time left to read it: said in the report, never counted as "not ours".
          if (dispute.notRead) {
            out.left += 1;
            continue;
          }
          const payment = dispute.paymentId && UUID.test(dispute.paymentId) ? await find(`id=eq.${dispute.paymentId}&provider=eq.${provider.id}`) : null;
          if (!payment || payment.test !== test) {
            out.unmatched += 1;
            continue;
          }
          if (payment.status === "disputed") continue;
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

  /** The owner says one payment is disputed (Ziina has no way to ask), also one whose refund was started. False when it is neither. */
  async function markDisputed(paymentId: unknown): Promise<boolean> {
    if (typeof paymentId !== "string" || !UUID.test(paymentId)) return false;
    const payment = await find(`id=eq.${paymentId}&status=in.(paid,refunded)`);
    if (!payment) return false;
    if (payment.user_id) await credits.reversePurchase(payment.user_id, payment.id, payment.credits);
    await db.patch("pro_payments", `id=eq.${payment.id}`, { status: "disputed" }, "id");
    return true;
  }

  /**
   * The dispute is over and the money stayed with us (or the button was
   * pressed by mistake). The credits that were taken out go back with their
   * old expiry date, and nothing is owed: a refund that was waiting is asked
   * for again. When the account is gone there are no credits to give back, so
   * what was owed for them at the deletion returns to the owner's list. False
   * for anything that is not disputed, and for a payment that was refunded.
   *
   * A row with no `paid_at` was disputed before we finished giving its
   * credits. The provider is asked first, and the row stays "disputed" until
   * the provider has said what became of the money, so the button works again
   * after "no answer". For a deleted account all of it is then owed.
   */
  async function disputeClosed(paymentId: unknown): Promise<boolean> {
    if (typeof paymentId !== "string" || !UUID.test(paymentId)) return false;
    const payment = await find(`id=eq.${paymentId}&status=eq.disputed`);
    if (!payment || payment.refund_done_at) return false;
    // (An amount already owed means the credits had been given: the ordinary way below is the right one.)
    if (!payment.paid_at && payment.refund_due_minor === 0) {
      const outcome = await act({ ...payment, status: "created" });
      if ((outcome === "paid" || outcome === "already_paid") && payment.user_id) {
        try {
          // The credits may have been given, and taken out by the dispute, with only the row left behind.
          await credits.undoReversal(payment.user_id, payment.id);
        } catch (err) {
          await db.patch("pro_payments", `id=eq.${payment.id}&status=eq.paid`, { status: "disputed" }, "id");
          throw err;
        }
      }
      return !["off", "not_found", "provider_error", "pending", "mismatch"].includes(outcome);
    }
    if (!payment.user_id) return (await db.patch("pro_payments", `id=eq.${payment.id}&status=eq.disputed`, { status: "paid" }, "id")).length > 0;
    // Credits first: if the second write fails the row still says "disputed" and the button works again.
    await credits.undoReversal(payment.user_id, payment.id);
    return (await db.patch("pro_payments", `id=eq.${payment.id}&status=eq.disputed`, { status: "paid", refund_due_minor: 0 }, "id")).length > 0;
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
    if (!payment) {
      // Money we have no row for. It may be a sale made outside this website; the owner looks.
      if (event.hint === "paid") await tell("unmatched_payment", null);
      return { accepted: true };
    }
    // The event is only a reason to ask: act() reads the status itself.
    return { accepted: true, outcome: await act(payment) };
  }

  /**
   * Ask again about this person's payments that have no answer yet, and say
   * what became of the newest one. This is what makes "pending" end without a
   * webhook: the balance is read on many pages, so a payment the provider
   * finished a minute after the person came back is found the next time they
   * look. `days` is 1 for those reads and RECENT_DAYS for the credits page
   * itself. At most three questions to the provider per call.
   *
   * `granted` is how many credits it added just now. `last` says the same
   * thing every time it is asked, so a page never depends on having been the
   * one read that granted them.
   */
  async function recent(userId: string, days = 1): Promise<{ granted: number; last: LastPayment | null }> {
    const test = settlesTest(mode());
    if (test === null) return { granted: 0, last: null };
    const t = now().getTime();
    const since = encodeURIComponent(new Date(t - RECENT_DAYS * DAY_MS).toISOString());
    const rows = (
      await db.select<PaymentRow>("pro_payments", `user_id=eq.${userId}&test=eq.${test}&created_at=gt.${since}&order=created_at.desc&limit=10&select=${COLUMNS}`)
    ).filter((r) => r.provider_ref);
    const open = rows.filter((r) => r.status === "created" && t - Date.parse(r.created_at) < days * DAY_MS).slice(0, 3);
    const outcomes = new Map<string, SettleOutcome>();
    let granted = 0;
    for (const payment of open) {
      const outcome = await act(payment);
      outcomes.set(payment.id, outcome);
      if (outcome === "paid") granted += payment.credits;
    }
    // The newest one that was paid just now, or else simply the newest.
    const shown = rows.find((r) => outcomes.get(r.id) === "paid") ?? rows[0];
    if (!shown) return { granted, last: null };
    const seen = outcomes.get(shown.id);
    const state: LastPayment["state"] =
      seen === "paid" || seen === "already_paid" || (!seen && shown.status === "paid")
        ? "paid"
        : seen === "mismatch" || seen === "no_account"
          ? "checking"
          : seen === "failed" || seen === "cancelled" || seen === "refunded"
            ? seen
            : shown.status === "failed" || shown.status === "cancelled"
              ? shown.status
              : shown.status === "refunded" || shown.status === "disputed"
                ? "refunded"
                : "pending";
    const fresh = state === "pending" ? t - Date.parse(shown.created_at) < 2 * DAY_MS : state === "paid" && (seen === "paid" || seen === "already_paid" || (shown.paid_at !== null && t - Date.parse(shown.paid_at) < 3_600_000));
    return { granted, last: { state, packId: shown.pack_id, credits: shown.credits, fresh } };
  }

  /** What a page may say: test money, or real sales that are paused. */
  const about = () => ({ test: mode() === "test", paused: mode() === "live-paused" });

  return { start, settle, recent, settleDisputes, markDisputed, disputeClosed, webhook, available, about };
}

export type Checkout = ReturnType<typeof makeCheckout>;
