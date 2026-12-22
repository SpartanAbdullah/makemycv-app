/**
 * The owner looks up one customer's payments to refund one, or to say one is
 * disputed (22 Dec 2026). Same door as the refunds list
 * (lib/server/adminRefunds.ts): the ordinary sign-in plus ADMIN_EMAILS, a
 * 404 to everyone else.
 *
 * WHY IT EXISTS. The refund rules let a person ask for a refund and keep
 * their account, by email. Until now the only refunds the owner could see
 * were the ones left by a deleted account. And Ziina has no way to ask about
 * a dispute, so the owner has to be able to say so by hand.
 *
 * HOW A REFUND GOES. No code sends money.
 *   1. find()         the customer's address, or a payment reference
 *   2. startRefund()  works out what is due from the refund rules, TAKES THE
 *                     UNUSED CREDITS BACK, and puts the amount on the
 *                     "Refunds owed" list. Credits first: otherwise they can
 *                     be spent between the sum and the refund.
 *   3. the owner refunds that amount in the provider's dashboard and presses
 *      "Mark as paid", as for a deleted account.
 *
 * WHAT IT SHOWS. The eight columns below and the two sums worked out from
 * them. The address that was typed is used to find the account and is not
 * returned, stored or logged; no user id, CV or application is read.
 */
import type { Db } from "./account";
import type { Checkout } from "./checkout";
import type { Credits } from "./credits";
import { PAY_PREFIX } from "../credits/ledger";
import { REFUND_POLICY, refundDue } from "../credits/policy";

const TABLE = "pro_payments";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
const REFERENCE = /^[A-Za-z0-9_-]{6,80}$/;
const DAY_MS = 86_400_000;
const enc = encodeURIComponent;

export type PaymentView = {
  id: string;
  provider: "ziina" | "paypal";
  reference: string | null;
  packId: string;
  paidMinor: number;
  currency: "AED" | "USD";
  status: string;
  paidAt: string | null;
  test: boolean;
  /** Of this pack's credits, how many are unspent. */
  unused: number;
  /** What the refund rules say is due today. 0 = no refund. */
  dueMinor: number;
  refundBy: string | null;
};

// user_id is read to find the ledger and never leaves this file.
type Raw = { id: string; user_id: string | null; provider: "ziina" | "paypal"; provider_ref: string | null; pack_id: string; credits: number; amount_minor: number; currency: "AED" | "USD"; status: string; paid_at: string | null; test: boolean };
const COLUMNS = "id,user_id,provider,provider_ref,pack_id,credits,amount_minor,currency,status,paid_at,test";

export function makeAdminPayments({ db, credits, checkout, now = () => new Date() }: { db: Db; credits: Credits; checkout: Pick<Checkout, "markDisputed">; now?: () => Date }) {
  const view = async (r: Raw): Promise<PaymentView> => {
    const lots = r.user_id ? (await credits.balance(r.user_id)).lots : [];
    const unused = r.status === "paid" ? (lots.find((lot) => lot.ref === `${PAY_PREFIX}${r.id}`)?.remaining ?? 0) : 0;
    return {
      id: r.id,
      provider: r.provider,
      reference: r.provider_ref,
      packId: r.pack_id,
      paidMinor: r.amount_minor,
      currency: r.currency,
      status: r.status,
      paidAt: r.paid_at,
      test: r.test === true,
      unused,
      dueMinor: r.status === "paid" && r.paid_at ? refundDue({ amountMinor: r.amount_minor, credits: r.credits, paidAt: r.paid_at, remaining: unused }, now()) : 0,
      refundBy: r.paid_at ? new Date(Date.parse(r.paid_at) + REFUND_POLICY.lastDay * DAY_MS).toISOString() : null,
    };
  };

  /** By the address the customer signs in with, our payment id, or the provider's reference. Null = not something to look up. */
  async function find(query: unknown): Promise<PaymentView[] | null> {
    const q = typeof query === "string" ? query.trim() : "";
    let filter: string;
    if (UUID.test(q)) {
      // Ziina's references are ids of the same shape as ours, so look for either.
      const mine = await db.select<Raw>(TABLE, `id=eq.${q}&select=${COLUMNS}&limit=1`);
      if (mine.length > 0) return Promise.all(mine.map(view));
      filter = `provider_ref=eq.${enc(q)}`;
    } else if (EMAIL.test(q) && q.length <= 254) {
      const users = await db.select<{ id: string }>("pro_users", `email=eq.${enc(q.toLowerCase())}&select=id&limit=1`);
      if (users.length === 0) return [];
      filter = `user_id=eq.${users[0].id}`;
    } else if (REFERENCE.test(q)) {
      filter = `provider_ref=eq.${enc(q)}`;
    } else return null;
    const rows = await db.select<Raw>(TABLE, `${filter}&status=in.(paid,refunded,disputed)&order=paid_at.desc&limit=20&select=${COLUMNS}`);
    return Promise.all(rows.map(view));
  }

  /** Take the unused credits back and put the refund on the owed list. Returns the amount, or null when nothing is due. */
  async function startRefund(id: unknown): Promise<{ dueMinor: number } | null> {
    if (typeof id !== "string" || !UUID.test(id)) return null;
    const row = (await db.select<Raw>(TABLE, `id=eq.${id}&status=eq.paid&select=${COLUMNS}&limit=1`))[0];
    // A deleted account's refund was worked out when it was deleted.
    if (!row?.user_id) return null;
    const due = (await view(row)).dueMinor;
    // Credits first, then the list. A second press finds the reversal there and does nothing.
    if (due === 0 || !(await credits.reversePurchase(row.user_id, row.id, row.credits))) return null;
    await db.patch(TABLE, `id=eq.${row.id}`, { status: "refunded", refund_due_minor: due }, "id");
    return { dueMinor: due };
  }

  return { find, startRefund, markDisputed: checkout.markDisputed };
}
