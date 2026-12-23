/**
 * Is this person a MakeMyCV Pro member? (23 Dec 2026)
 *
 * The one place that decides it, from two things only the server writes: the
 * credit line of a purchase and the payment behind it. BOTH have to be there.
 *
 *   none    no purchase, or every one was refunded or is disputed. Credits
 *           given as goodwill do not make a member, and neither does a
 *           payment that is still open.
 *   active  a purchase that stands, and credits left
 *   empty   a purchase that stands, and nothing left (used or run out)
 *
 * A refund with nothing left to take back writes no line in the ledger, so the
 * ledger alone would keep the crown on somebody whose money went back: that is
 * why the payment's own status is read. Test purchases count only on a server
 * in test mode, real ones only everywhere else (lib/payments/mode.ts).
 *
 * A person with no purchase line costs one read; the payment is asked about
 * only for the others.
 */
import { PAY_PREFIX, balanceAt, type LedgerLine } from "../credits/ledger";
import type { PaymentsMode } from "../payments/mode";
import type { Member } from "../pro/member";
import type { Db } from "./account";

export type MemberAnswer = { member: Member["state"]; credits: number };
export const NOT_A_MEMBER: MemberAnswer = { member: "none", credits: 0 };

export function makeMember(db: Pick<Db, "select">, readLines: (userId: string) => Promise<LedgerLine[]>, mode: () => PaymentsMode, now: () => Date = () => new Date()) {
  /** `lines` when the caller has just read them. */
  return async function memberOf(userId: string, lines?: LedgerLine[]): Promise<MemberAnswer> {
    const all = lines ?? (await readLines(userId));
    const bought = new Set(all.filter((l) => l.reason === "purchase" && l.ref?.startsWith(PAY_PREFIX)).map((l) => (l.ref as string).slice(PAY_PREFIX.length)));
    if (bought.size === 0) return NOT_A_MEMBER;
    const paid = await db.select<{ id: string }>("pro_payments", `user_id=eq.${userId}&status=eq.paid&test=eq.${mode() === "test"}&select=id`);
    if (!paid.some((p) => bought.has(p.id))) return NOT_A_MEMBER;
    const { balance } = balanceAt(all, now());
    return balance > 0 ? { member: "active", credits: balance } : { member: "empty", credits: 0 };
  };
}
