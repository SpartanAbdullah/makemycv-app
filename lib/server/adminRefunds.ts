/**
 * The owner's list of refunds owed (Karak Credits, 22 Dec 2026).
 *
 * When an account is deleted, lib/server/closeOut.ts writes what is owed for
 * its unused credits on the kept payment row. Nobody sends that money from
 * code: the owner refunds it in the provider's dashboard, by the provider's
 * reference, and marks it paid here.
 *
 * WHO MAY SEE IT. There is no admin system in this app and this file does
 * not start one. It uses the sign-in that exists (the emailed 6-digit code,
 * an HttpOnly session cookie) and adds one check: the signed-in address must
 * be on ADMIN_EMAILS, a server-side list in the hosting environment. No
 * list, nobody. Anyone else gets the same 404 as a page that does not
 * exist, so the address does not even confirm there is something there.
 *
 * WHAT IT SHOWS. The amount, the provider and its reference, the pack, the
 * dates. A kept payment row has no email address, name, user id or CV (the
 * person's account is gone), and this file selects no other table.
 */
import type { Db } from "./account";
import { REFUND_POLICY } from "../credits/policy";

type Env = Record<string, string | undefined>;
const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

/** The addresses on the list: lower-cased, and only things that are addresses. */
export function adminEmails(env: Env = process.env): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => EMAIL.test(e)),
  );
}

/** True only for a signed-in address that is on the list. An empty list admits nobody. */
export function isAdmin(email: string | null | undefined, env: Env = process.env): boolean {
  if (typeof email !== "string" || email.length === 0) return false;
  return adminEmails(env).has(email.trim().toLowerCase());
}

export type RefundRow = {
  id: string;
  provider: "ziina" | "paypal";
  /** The provider's own id for the payment: what the refund is made against. */
  reference: string | null;
  packId: string;
  /** What was paid and what is owed, in the row's minor unit. */
  paidMinor: number;
  dueMinor: number;
  currency: "AED" | "USD";
  paidAt: string | null;
  accountDeletedAt: string | null;
  /** The last day the provider can still send this refund: 60 days from the payment. */
  refundBy: string | null;
  doneAt: string | null;
  /** A test payment: test money, nothing to send. */
  test: boolean;
};

type Raw = {
  id: string;
  provider: "ziina" | "paypal";
  provider_ref: string | null;
  pack_id: string;
  amount_minor: number;
  refund_due_minor: number;
  currency: "AED" | "USD";
  paid_at: string | null;
  account_deleted_at: string | null;
  refund_done_at: string | null;
  test: boolean;
  status: string;
};
// Named one by one: this list is the whole of what can leave the table here.
const COLUMNS = "id,provider,provider_ref,pack_id,amount_minor,refund_due_minor,currency,paid_at,account_deleted_at,refund_done_at,test,status";
const TABLE = "pro_payments";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_MS = 86_400_000;

const toRow = (r: Raw): RefundRow => ({
  id: r.id,
  provider: r.provider,
  reference: r.provider_ref,
  packId: r.pack_id,
  paidMinor: r.amount_minor,
  dueMinor: r.refund_due_minor,
  currency: r.currency,
  paidAt: r.paid_at,
  accountDeletedAt: r.account_deleted_at,
  refundBy: r.paid_at ? new Date(Date.parse(r.paid_at) + REFUND_POLICY.lastDay * DAY_MS).toISOString() : null,
  doneAt: r.refund_done_at,
  test: r.test === true,
});

export function makeAdminRefunds(db: Db, now: () => Date = () => new Date()) {
  /** Owed and not yet paid, the nearest deadline first; then the last few that were marked paid. */
  async function list(): Promise<{ open: RefundRow[]; done: RefundRow[] }> {
    const raw = await db.select<Raw>(TABLE, `refund_due_minor=gt.0&select=${COLUMNS}&order=paid_at.asc&limit=500`);
    // Under dispute the bank decides: that money must not be sent as well, so it is not asked for here.
    const rows = raw.filter((r) => r.status !== "disputed" || r.refund_done_at).map(toRow);
    const byDeadline = (a: RefundRow, b: RefundRow) => (a.refundBy ?? "9999") < (b.refundBy ?? "9999") ? -1 : 1;
    return {
      open: rows.filter((r) => !r.doneAt).sort(byDeadline),
      done: rows
        .filter((r) => r.doneAt)
        .sort((a, b) => (a.doneAt! > b.doneAt! ? -1 : 1))
        .slice(0, 20),
    };
  }

  /**
   * Mark one refund as paid, or take the mark back. Changes nothing else on
   * the row. "unfinished": the refund was cut off before the credits were
   * settled, so it has to be started again first. A payment under dispute is
   * not on the list, but money sent for it BEFORE the dispute can still be
   * marked: without the mark, a dispute that is won would give the credits
   * back on top of it.
   */
  async function setPaid(id: unknown, paid: boolean): Promise<"ok" | "not_found" | "unfinished"> {
    if (typeof id !== "string" || !UUID.test(id)) return "not_found";
    const [row] = await db.select<{ status: string; user_id: string | null; refund_due_minor: number }>(TABLE, `id=eq.${id}&select=status,user_id,refund_due_minor&limit=1`);
    if (!row || row.refund_due_minor <= 0) return "not_found";
    if (paid && row.status === "paid" && row.user_id) return "unfinished";
    const changed = await db.patch(
      TABLE,
      `id=eq.${id}&status=eq.${row.status}&refund_due_minor=gt.0&refund_done_at=${paid ? "is.null" : "gt.1970-01-01"}`,
      { refund_done_at: paid ? now().toISOString() : null },
      "id",
    );
    return changed.length > 0 ? "ok" : "not_found";
  }

  return { list, setPaid };
}
