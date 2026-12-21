/**
 * What happens to payments when an account is deleted (owner's decisions 2
 * and 3, 21 Dec 2026). Called BEFORE the account's rows are removed.
 *
 *  - A payment that was paid is kept, for tax and accounting, with no link
 *    to the person: `user_id` becomes null. What is left on the row is what
 *    was bought, the amount, the dates and the provider's own reference.
 *  - The refund owed for unused credits is worked out here, while the
 *    ledger still exists, and written on the row (`refund_due_minor`). The
 *    owner refunds it by hand in the provider's dashboard, by the provider's
 *    reference, and stamps `refund_done_at`. No refund is sent from code.
 *  - A checkout that never became a payment (started, failed, cancelled) is
 *    not an accounting record and is deleted with the account.
 *  - Kept rows are removed 5 years after the deletion. There is no job for
 *    it: every close-out sweeps, as sign-in sweeps unused accounts.
 */
import type { Db } from "./account";
import type { Credits } from "./credits";
import { PAY_PREFIX } from "../credits/ledger";
import { RETENTION, refundDue } from "../credits/policy";

type Row = { id: string; status: string; amount_minor: number; credits: number; paid_at: string | null; created_at: string };
const TABLE = "pro_payments";
const YEAR_MS = 365.25 * 86_400_000;
const enc = encodeURIComponent;
/** An account nobody signs in to is deleted after 24 months (lib/account/shared.ts); its payments then lose their user with no close-out. */
const UNUSED_ACCOUNT_YEARS = 2;

export function makeCloseOut(db: Db, credits: Credits, now: () => Date = () => new Date()) {
  /** Returns how many payment records were kept, and how many of them have a refund owed. */
  async function closeOut(userId: string): Promise<{ kept: number; refundsOwed: number }> {
    const at = now();
    const rows = await db.select<Row>(TABLE, `user_id=eq.${userId}&select=id,status,amount_minor,credits,paid_at,created_at`);
    const lots = new Map((await credits.balance(userId)).lots.map((lot) => [lot.ref, lot.remaining]));
    let kept = 0;
    let refundsOwed = 0;
    for (const row of rows) {
      const record = row.status === "paid" || row.status === "refunded" || row.status === "disputed";
      if (!record) {
        await db.remove(TABLE, `id=eq.${row.id}`);
        continue;
      }
      const due =
        row.status === "paid"
          ? refundDue({ amountMinor: row.amount_minor, credits: row.credits, paidAt: row.paid_at ?? row.created_at, remaining: lots.get(`${PAY_PREFIX}${row.id}`) ?? 0 }, at)
          : 0;
      await db.patch(TABLE, `id=eq.${row.id}`, { user_id: null, account_deleted_at: at.toISOString(), refund_due_minor: due }, "id");
      kept += 1;
      if (due > 0) refundsOwed += 1;
    }
    await sweep();
    return { kept, refundsOwed };
  }

  /** Remove payment records whose 5 years are over. */
  async function sweep(): Promise<number> {
    const t = now().getTime();
    const old = new Date(t - RETENTION.paymentRecordYears * YEAR_MS).toISOString();
    const older = new Date(t - (RETENTION.paymentRecordYears + UNUSED_ACCOUNT_YEARS) * YEAR_MS).toISOString();
    return (
      (await db.remove(TABLE, `account_deleted_at=lt.${enc(old)}`)) +
      // Rows orphaned by the unused-account sweep carry no deletion date.
      (await db.remove(TABLE, `user_id=is.null&account_deleted_at=is.null&created_at=lt.${enc(older)}`))
    );
  }

  return { closeOut, sweep };
}
