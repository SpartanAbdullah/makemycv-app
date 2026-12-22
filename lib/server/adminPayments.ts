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
 *   2. startRefund()  works out what is due from the refund rules, puts the
 *                     amount on the "Refunds owed" list and TAKES THE UNUSED
 *                     CREDITS BACK. The amount first: if the connection drops
 *                     between the two, the refund is on the list and pressing
 *                     again finishes it. The other way round the credits
 *                     would be gone with nothing owed on record.
 *   3. the owner refunds that amount in the provider's dashboard and presses
 *      "Mark as paid", as for a deleted account.
 *
 * WHAT IT SHOWS. The columns below and the two sums worked out from them,
 * for a payment in any state: a customer who says "I paid" and whose payment
 * never got an answer has to be findable too. The address that was typed is used to find the account and is not
 * returned, stored or logged; no user id, CV or application is read.
 */
import type { Db } from "./account";
import type { Checkout } from "./checkout";
import type { Credits } from "./credits";
import { PAY_PREFIX, REVERSAL_PREFIX } from "../credits/ledger";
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
  createdAt: string;
  /** The account is gone: what is owed was worked out when it was deleted. */
  accountDeleted: boolean;
  /** The refund already on the "Refunds owed" list for this payment, and whether it was sent. */
  listedMinor: number;
  refundSent: boolean;
};

// user_id is read to find the ledger and never leaves this file.
type Raw = { id: string; user_id: string | null; provider: "ziina" | "paypal"; provider_ref: string | null; pack_id: string; credits: number; amount_minor: number; currency: "AED" | "USD"; status: string; paid_at: string | null; created_at: string; test: boolean; refund_due_minor: number; refund_done_at: string | null; account_deleted_at: string | null };
const COLUMNS = "id,user_id,provider,provider_ref,pack_id,credits,amount_minor,currency,status,paid_at,created_at,test,refund_due_minor,refund_done_at,account_deleted_at";

export function makeAdminPayments({ db, credits, checkout, now = () => new Date() }: { db: Db; credits: Credits; checkout: Pick<Checkout, "markDisputed" | "disputeClosed">; now?: () => Date }) {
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
      createdAt: r.created_at,
      accountDeleted: r.account_deleted_at !== null || r.user_id === null,
      listedMinor: r.refund_due_minor,
      refundSent: r.refund_done_at !== null,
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
    const rows = await db.select<Raw>(TABLE, `${filter}&order=created_at.desc&limit=20&select=${COLUMNS}`);
    return Promise.all(rows.map(view));
  }

  /** Put the refund on the owed list and take the unused credits back. Returns the amount, or null when nothing is due. Safe to press again. */
  async function startRefund(id: unknown): Promise<{ dueMinor: number } | null> {
    if (typeof id !== "string" || !UUID.test(id)) return null;
    const row = (await db.select<Raw>(TABLE, `id=eq.${id}&status=eq.paid&select=${COLUMNS}&limit=1`))[0];
    // A deleted account's refund was worked out when it was deleted.
    if (!row?.user_id) return null;
    if (row.refund_done_at) {
      // The money has been sent. Only what was left undone is finished; it is never asked for twice.
      await credits.reversePurchase(row.user_id, row.id, row.credits);
      await db.patch(TABLE, `id=eq.${row.id}&status=eq.paid`, { status: "refunded" }, "id");
      return null;
    }
    let due = (await view(row)).dueMinor;
    if (due === 0 && row.refund_due_minor > 0) {
      // Pressed before and cut off. The credits are gone; the amount from then stands only if it was this refund that took them.
      const taken = (await credits.lines(row.user_id)).some((line) => line.ref === `${REVERSAL_PREFIX}${PAY_PREFIX}${row.id}`);
      due = taken ? row.refund_due_minor : 0;
    }
    if (due !== row.refund_due_minor && (await db.patch(TABLE, `id=eq.${row.id}&status=eq.paid`, { refund_due_minor: due }, "id")).length === 0) return null;
    if (due === 0) return null;
    await credits.reversePurchase(row.user_id, row.id, row.credits);
    await db.patch(TABLE, `id=eq.${row.id}&status=eq.paid`, { status: "refunded" }, "id");
    return { dueMinor: due };
  }

  return { find, startRefund, markDisputed: checkout.markDisputed, disputeClosed: checkout.disputeClosed };
}
