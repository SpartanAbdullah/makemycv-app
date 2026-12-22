/**
 * The daily look at every payment that could still change (22 Dec 2026).
 *
 * Nothing in the checkout waits for this: a payment is settled when the
 * person comes back, when the provider calls, or when they open the credits
 * page. This is the net under those three. It asks the provider again about
 *
 *   1. checkouts with no answer yet, up to 14 days old: somebody who paid
 *      and closed the tab gets their credits without having to write to us;
 *   2. paid payments, up to 180 days old, where the provider can say later
 *      that the money went back (PayPal: a refund or a dispute);
 *   3. open disputes, at a provider that can list them (PayPal).
 *
 * ZIINA CANNOT TELL US about a refund or a dispute: a completed payment
 * stays "completed" there. So paid Ziina payments are not asked about again
 * (it would prove nothing and read as if it did), and the report says, in
 * words, to look at "On hold" in the Ziina app.
 *
 * It is safe to run twice, or not at all for a day: it always takes every
 * open row, not "since yesterday". The report goes out every time, also when
 * all is well: no email by the evening means the job did not run.
 *
 * The report holds counts and sums. No address, name, payment reference or
 * id of a person.
 */
import type { Db } from "./account";
import type { Checkout, SettleOutcome } from "./checkout";
import { ownerMail } from "./paymentAlerts";
import { REFUND_POLICY } from "../credits/policy";
import { settlesTest, type PaymentsMode } from "../payments/mode";

const TABLE = "pro_payments";
const DAY_MS = 86_400_000;
const enc = encodeURIComponent;

export const CHECK_LIMITS = {
  /** An open checkout is asked about for this long. */
  openDays: 14,
  /** Leave a checkout alone while the person may still be on the payment page. */
  openMinutes: 15,
  /** PayPal lets a buyer open a dispute for 180 days. */
  paidDays: 180,
  /** Rows of each kind in one run. What does not fit is counted in the report, never dropped in silence. */
  rows: 200,
  /** Stop asking after this long: the function itself is cut off at 300 seconds. */
  budgetMs: 200_000,
  /** A refund this close to its last day is said in the subject line. */
  refundSoonDays: 7,
} as const;

export type PaymentReport = {
  at: string;
  mode: PaymentsMode;
  /** Checkouts with no answer that were asked about, and what came of them. */
  open: { asked: number; credited: number; closed: number; stillOpen: number };
  /** Paid payments asked about again, and how many turned out refunded or disputed. */
  paid: { asked: number; takenBack: number };
  disputes: { marked: number; unmatched: number };
  /** Things that need a person. */
  attention: { mismatch: number; noAccount: number; unexpected: number; providerErrors: number; crashed: number };
  /** Rows there was no room or time for. At least: a query stops one past its limit. */
  notChecked: number;
  refunds: { owed: number; soonestDays: number | null };
  /** Payments credited in the last 24 hours, by currency, in minor units. */
  sales: { count: number; aedMinor: number; usdMinor: number };
  /** Test payments still in the table of a server that takes real money. */
  testRows: number;
  /** Old records removed (lib/server/closeOut.ts). */
  swept: number;
};

type Deps = {
  db: Pick<Db, "select">;
  checkout: Pick<Checkout, "settle" | "settleDisputes">;
  sweep: () => Promise<number>;
  mode: () => PaymentsMode;
  now?: () => Date;
  /** Milliseconds that have passed, for the time budget. */
  clock?: () => number;
};

export function makePaymentCheck({ db, checkout, sweep, mode, now = () => new Date(), clock = () => Date.now() }: Deps) {
  /** Null when payments are off: there is nothing this server may ask about. */
  return async function check(): Promise<PaymentReport | null> {
    const test = settlesTest(mode());
    if (test === null) return null;
    const at = now();
    const started = clock();
    const ago = (ms: number) => enc(new Date(at.getTime() - ms).toISOString());
    const report: PaymentReport = {
      at: at.toISOString(),
      mode: mode(),
      open: { asked: 0, credited: 0, closed: 0, stillOpen: 0 },
      paid: { asked: 0, takenBack: 0 },
      disputes: { marked: 0, unmatched: 0 },
      attention: { mismatch: 0, noAccount: 0, unexpected: 0, providerErrors: 0, crashed: 0 },
      notChecked: 0,
      refunds: { owed: 0, soonestDays: null },
      sales: { count: 0, aedMinor: 0, usdMinor: 0 },
      testRows: 0,
      swept: 0,
    };
    const { attention } = report;

    /** One row. A failure is counted and the run goes on: one bad row must not hide the rest. */
    const ask = async (id: string): Promise<SettleOutcome | "crashed"> => {
      try {
        return (await checkout.settle(id)).outcome;
      } catch {
        return "crashed";
      }
    };
    const run = async (rows: Array<{ id: string }>, each: (outcome: SettleOutcome | "crashed") => void) => {
      for (const [i, row] of rows.entries()) {
        if (i >= CHECK_LIMITS.rows || clock() - started > CHECK_LIMITS.budgetMs) {
          report.notChecked += rows.length - i;
          return;
        }
        const outcome = await ask(row.id);
        if (outcome === "provider_error") attention.providerErrors += 1;
        else if (outcome === "crashed") attention.crashed += 1;
        else if (outcome === "mismatch") attention.mismatch += 1;
        else if (outcome === "no_account") attention.noAccount += 1;
        each(outcome);
      }
    };

    // One more than fits, so that "more were waiting" is known and said.
    const limit = CHECK_LIMITS.rows + 1;
    const open = await db.select<{ id: string; provider_ref: string | null }>(
      TABLE,
      `test=eq.${test}&status=eq.created&created_at=gt.${ago(CHECK_LIMITS.openDays * DAY_MS)}&order=created_at.desc&limit=${limit}&select=id,provider_ref,created_at`,
    );
    const quiet = at.getTime() - CHECK_LIMITS.openMinutes * 60_000;
    const waiting = (open as Array<{ id: string; provider_ref: string | null; created_at?: string }>).filter((r) => r.provider_ref && Date.parse(r.created_at ?? "") < quiet);
    await run(waiting, (o) => {
      report.open.asked += 1;
      if (o === "paid" || o === "already_paid") report.open.credited += 1;
      else if (o === "failed" || o === "cancelled" || o === "refunded") report.open.closed += 1;
      else if (o === "pending") report.open.stillOpen += 1;
    });

    const paid = await db.select<{ id: string }>(
      TABLE,
      `test=eq.${test}&status=eq.paid&provider=eq.paypal&paid_at=gt.${ago(CHECK_LIMITS.paidDays * DAY_MS)}&order=paid_at.desc&limit=${limit}&select=id`,
    );
    await run(paid, (o) => {
      report.paid.asked += 1;
      if (o === "refunded") report.paid.takenBack += 1;
      else if (o === "pending" || o === "failed" || o === "cancelled" || o === "not_found" || o === "off") attention.unexpected += 1;
    });

    const disputes = await checkout.settleDisputes(() => clock() - started > CHECK_LIMITS.budgetMs).catch(() => ({ marked: 0, unmatched: 0, left: 0, failed: true }));
    report.notChecked += disputes.left;
    report.disputes = { marked: disputes.marked, unmatched: disputes.unmatched };
    if (disputes.failed) attention.providerErrors += 1;

    // The refunds the owner still has to send, and how long is left.
    // Not the disputed ones: the bank is dealing with those.
    const owed = await db.select<{ paid_at: string | null }>(TABLE, `test=eq.${test}&status=in.(paid,refunded)&refund_due_minor=gt.0&refund_done_at=is.null&order=paid_at.asc&limit=500&select=paid_at`);
    report.refunds.owed = owed.length;
    const first = owed.find((r) => r.paid_at)?.paid_at;
    if (first) report.refunds.soonestDays = Math.floor((Date.parse(first) + REFUND_POLICY.lastDay * DAY_MS - at.getTime()) / DAY_MS);

    const sold = await db.select<{ amount_minor: number; currency: string }>(TABLE, `test=eq.${test}&paid_at=gt.${ago(DAY_MS)}&limit=1000&select=amount_minor,currency`);
    report.sales.count = sold.length;
    for (const s of sold) {
      if (s.currency === "AED") report.sales.aedMinor += s.amount_minor;
      else report.sales.usdMinor += s.amount_minor;
    }

    if (!test) report.testRows = (await db.select<{ id: string }>(TABLE, "test=eq.true&limit=500&select=id")).length;
    report.swept = await sweep().catch(() => 0);
    return report;
  };
}

const things = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What needs a person, as sentences. Empty means all is well. */
export function reportProblems(r: PaymentReport): string[] {
  const a = r.attention;
  const out: string[] = [];
  if (a.mismatch) out.push(`${things(a.mismatch, "payment does", "payments do")} not match the amount or currency we asked for. No credits were given. Compare with the provider's dashboard.`);
  if (a.noAccount) out.push(`${things(a.noAccount, "payment", "payments")} came in for a deleted account. Refund in full.`);
  if (r.disputes.unmatched) out.push(`${things(r.disputes.unmatched, "open PayPal dispute", "open PayPal disputes")} could not be tied to a payment. Look in PayPal's Resolution Centre and mark the payment as disputed.`);
  if (r.paid.takenBack + r.disputes.marked > 0) out.push(`${things(r.paid.takenBack + r.disputes.marked, "PayPal payment was", "PayPal payments were")} refunded or disputed since the last run. The unused credits were taken back.`);
  if (a.unexpected) out.push(`${things(a.unexpected, "paid PayPal payment", "paid PayPal payments")} no longer read as paid. Nothing was changed. Look at them in PayPal.`);
  if (a.providerErrors) out.push(`The provider did not answer ${things(a.providerErrors, "question", "questions")}. They are asked again tomorrow.`);
  if (a.crashed) out.push(`${things(a.crashed, "payment", "payments")} could not be updated in our database. They are tried again tomorrow. If this repeats, look at the database.`);
  if (r.notChecked) out.push(`At least ${things(r.notChecked, "payment or dispute was", "payments or disputes were")} not looked at: there was no time left. If this line comes back tomorrow, tell your developer.`);
  if (r.refunds.soonestDays !== null && r.refunds.soonestDays <= CHECK_LIMITS.refundSoonDays)
    out.push(r.refunds.soonestDays < 0 ? "A refund you owe is past the 60 days in which the provider accepts it. Contact the provider." : `A refund you owe has ${things(r.refunds.soonestDays, "day", "days")} left before the provider refuses it.`);
  if (r.testRows) out.push(`${things(r.testRows, "test payment is", "test payments are")} still in the table. Run the clean-up from the runbook (B4 once you are selling), unless you are testing on Preview now.`);
  return out;
}

const money = (r: PaymentReport): string =>
  [r.sales.aedMinor ? `AED ${(r.sales.aedMinor / 100).toFixed(2)}` : "", r.sales.usdMinor ? `USD ${(r.sales.usdMinor / 100).toFixed(2)}` : ""].filter(Boolean).join(" and ");

/** The daily email. */
export function reportMail(to: string, r: PaymentReport, origin: string) {
  const problems = reportProblems(r);
  const subject = `${r.mode === "test" ? "[test money] " : ""}${problems.length === 0 ? "all fine" : things(problems.length, "thing to look at", "things to look at")}`;
  const lines: string[] = [];
  if (r.mode === "live-paused") lines.push("Sales are paused. Existing payments are still looked after.");
  lines.push(...(problems.length ? problems.map((p, i) => `${i + 1}. ${p}`) : ["Nothing needs you."]));
  lines.push(
    [
      `Packs sold in the last 24 hours: ${r.sales.count}${r.sales.count ? ` (${money(r)})` : ""}`,
      `Unfinished checkouts asked about: ${r.open.asked} (${r.open.credited} turned out paid and got their credits, ${r.open.closed} ended without a payment, ${r.open.stillOpen} still open)`,
      `Paid PayPal payments checked again: ${r.paid.asked}`,
      `Refunds you still have to send: ${r.refunds.owed}${r.refunds.soonestDays !== null ? ` (the first within ${r.refunds.soonestDays} days)` : ""}`,
    ].join("\n"),
  );
  if (r.mode !== "test") lines.push("Look once a day: open the Ziina app and check \"On hold\". Ziina does not tell this website about a dispute or about a refund made in the app. If there is one, find the payment on the page below and press \"It is disputed\". Do not refund a payment that is under dispute.");
  lines.push(`${origin}/admin/refunds`);
  return ownerMail(to, subject, lines);
}
