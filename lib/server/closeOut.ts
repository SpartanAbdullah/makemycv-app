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
 *    not an accounting record and is deleted with the account. One exception:
 *    a checkout that reached the provider and has no answer may still be
 *    paid, or have been paid without our knowing, so it is kept without the
 *    person. If the money comes in, all of it is owed back
 *    (lib/server/checkout.ts, "no_account"); if not, the row is removed
 *    after 30 days.
 *  - A refund the owner has already started (lib/server/adminPayments.ts) and
 *    not yet sent keeps its amount.
 *  - Kept rows are removed 5 years after the deletion. There is no job for
 *    it: every close-out sweeps, as sign-in sweeps unused accounts.
 */
import type { Db } from "./account";
import type { Credits } from "./credits";
import { PAY_PREFIX, REVERSAL_PREFIX, balanceAt } from "../credits/ledger";
import { RETENTION, refundDue } from "../credits/policy";

type Row = { id: string; status: string; amount_minor: number; credits: number; paid_at: string | null; created_at: string; provider_ref: string | null; refund_due_minor: number; refund_done_at: string | null };
const TABLE = "pro_payments";
const YEAR_MS = 365.25 * 86_400_000;
const enc = encodeURIComponent;
/** An account nobody signs in to is deleted after 24 months (lib/account/shared.ts); its payments then lose their user with no close-out. */
const UNUSED_ACCOUNT_YEARS = 2;
/** How long an open checkout's row is kept to find out whether it was paid. */
const OPEN_ROW_DAYS = 30;

export function makeCloseOut(db: Db, credits: Credits, now: () => Date = () => new Date()) {
  /** Returns how many payment records were kept, and how many of them have a refund owed. */
  async function closeOut(userId: string): Promise<{ kept: number; refundsOwed: number }> {
    const at = now();
    const rows = await db.select<Row>(TABLE, `user_id=eq.${userId}&select=id,status,amount_minor,credits,paid_at,created_at,provider_ref,refund_due_minor,refund_done_at`);
    const lines = await credits.lines(userId);
    /** What is owed for one payment's unused credits today. For a payment under dispute: as if they had not been taken out. */
    const owedFor = (row: Row): number => {
      const taken = `${REVERSAL_PREFIX}${PAY_PREFIX}${row.id}`;
      const reversal = lines.find((line) => line.ref === taken);
      // The credits are already out: the amount written when they were taken is the one that stands (0 when a dispute took them).
      if (reversal && (row.status === "paid" || row.refund_due_minor > 0)) return row.refund_due_minor;
      const inLot = (some: typeof lines) => balanceAt(some, at).lots.find((lot) => lot.ref === `${PAY_PREFIX}${row.id}`)?.remaining ?? 0;
      // What is in the pack now (a request that failed after the dispute puts its credits back there) and what the dispute took out:
      // never more than the pack held at that moment. A refund line counts whenever it was written, as in the ledger itself.
      const takenOut = reversal ? Math.min(-reversal.delta, inLot(lines.filter((line) => line !== reversal && (line.reason === "refund" || line.created_at <= reversal.created_at)))) : 0;
      const remaining = Math.min(row.credits, inLot(lines) + takenOut);
      return refundDue({ amountMinor: row.amount_minor, credits: row.credits, paidAt: row.paid_at ?? row.created_at, remaining }, at);
    };
    let kept = 0;
    let refundsOwed = 0;
    for (const row of rows) {
      const record = row.status === "paid" || row.status === "refunded" || row.status === "disputed";
      if (!record && row.status === "created" && row.provider_ref) {
        const open = await db.patch(TABLE, `id=eq.${row.id}&status=eq.created`, { user_id: null, account_deleted_at: at.toISOString() }, "id");
        if (open.length > 0) continue;
        // It got its answer while the account was being deleted. Paid a moment ago means nothing of it was used.
        const [fresh] = await db.select<Row>(TABLE, `id=eq.${row.id}&select=status,amount_minor&limit=1`);
        const paidNow = fresh?.status === "paid";
        await db.patch(TABLE, `id=eq.${row.id}`, { user_id: null, account_deleted_at: at.toISOString(), refund_due_minor: paidNow ? row.amount_minor : 0 }, "id");
        if (paidNow) {
          kept += 1;
          refundsOwed += 1;
        }
        continue;
      }
      if (!record) {
        await db.remove(TABLE, `id=eq.${row.id}`);
        continue;
      }
      const due = row.status === "refunded" || row.refund_done_at ? row.refund_due_minor : owedFor(row);
      if (row.status === "paid" && due > 0) {
        // The amount, then the credits, then the name: cut off anywhere, nobody keeps credits that are also being refunded.
        await db.patch(TABLE, `id=eq.${row.id}`, { refund_due_minor: due }, "id");
        await credits.reversePurchase(userId, row.id, row.credits);
      }
      await db.patch(TABLE, `id=eq.${row.id}`, { user_id: null, account_deleted_at: at.toISOString(), refund_due_minor: due }, "id");
      kept += 1;
      // Under dispute the bank decides first: the amount is written down but owed only if the dispute is won.
      if (due > 0 && row.status !== "disputed" && !row.refund_done_at) refundsOwed += 1;
    }
    // Housekeeping of other rows. It runs again tomorrow and must not stop this person's deletion.
    await sweep().catch(() => 0);
    return { kept, refundsOwed };
  }

  /** Remove payment records whose 5 years are over, and open checkouts of deleted accounts that were never paid. */
  async function sweep(): Promise<number> {
    const t = now().getTime();
    const old = new Date(t - RETENTION.paymentRecordYears * YEAR_MS).toISOString();
    const unpaid = new Date(t - OPEN_ROW_DAYS * 86_400_000).toISOString();
    const older = new Date(t - (RETENTION.paymentRecordYears + UNUSED_ACCOUNT_YEARS) * YEAR_MS).toISOString();
    return (
      (await db.remove(TABLE, `account_deleted_at=lt.${enc(old)}`)) +
      (await db.remove(TABLE, `user_id=is.null&status=in.(created,failed,cancelled)&account_deleted_at=lt.${enc(unpaid)}`)) +
      // Rows orphaned by the unused-account sweep carry no deletion date.
      (await db.remove(TABLE, `user_id=is.null&account_deleted_at=is.null&created_at=lt.${enc(older)}`))
    );
  }

  return { closeOut, sweep };
}
