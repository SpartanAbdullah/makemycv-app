/**
 * The credit ledger on the server (Karak Credits, 2026-12-21). Every rule is
 * in lib/credits/ledger.ts; this file reads and writes `pro_credit_ledger`
 * through the same five database calls an account uses, so the unit tests
 * run it against lib/server/accountTestDb.ts.
 *
 * Idempotency is the table's own: `unique (user_id, ref)`. Every write here
 * is an insert that does nothing when its ref exists.
 *
 * NO NEGATIVE BALANCE, WITHOUT A TRANSACTION. PostgREST gives no
 * multi-statement transaction, so a spend is written first and judged
 * second: the line goes in, the balance is worked out from all lines, and if
 * the lines now ask for more than the lots hold, this spend is taken out
 * again and the caller is told "insufficient". Two spends racing for the
 * last credits can both be refused; they can never both succeed. A refused
 * spend leaves no line behind.
 */
import type { Db } from "./account";
import { CREDIT_VALIDITY_DAYS, SPEND, type SpendAction } from "../credits/pricing";
import { PAY_PREFIX, REFUND_PREFIX, REVERSAL_PREFIX, SPEND_PREFIX, balanceAt, type Balance, type LedgerLine } from "../credits/ledger";

const TABLE = "pro_credit_ledger";
const DAY_MS = 86_400_000;
const enc = encodeURIComponent;

/** A generation id from the browser: letters, digits, dash, underscore. Nothing else reaches a filter string. */
export const isSpendRef = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v);

export type SpendResult =
  | { ok: true; balance: number; charged: number; already: boolean }
  | { ok: false; reason: "insufficient"; balance: number; needed: number };

export function makeCredits(db: Db, now: () => Date = () => new Date()) {
  const lines = (userId: string) =>
    db.select<LedgerLine>(TABLE, `user_id=eq.${userId}&select=delta,reason,ref,created_at,expires_at&order=created_at.asc`);

  async function balance(userId: string): Promise<Balance> {
    return balanceAt(await lines(userId), now());
  }

  /** A paid pack. Safe to call any number of times for one payment. Returns whether this call wrote the line. */
  async function grantPurchase(userId: string, paymentId: string, credits: number): Promise<boolean> {
    const made = await db.insertNew(
      TABLE,
      [
        {
          user_id: userId,
          delta: credits,
          reason: "purchase",
          ref: `${PAY_PREFIX}${paymentId}`,
          created_at: now().toISOString(),
          expires_at: new Date(now().getTime() + CREDIT_VALIDITY_DAYS * DAY_MS).toISOString(),
        },
      ],
      "user_id,ref",
      "id",
    );
    return made.length > 0;
  }

  /**
   * Pay for one action. `ref` is the id of the one generation being paid
   * for: the same ref never charges twice, so a retry of the same request
   * is free.
   */
  async function spend(userId: string, action: SpendAction, ref: string): Promise<SpendResult> {
    const cost = SPEND[action];
    const fullRef = `${SPEND_PREFIX}${ref}`;
    const before = await balance(userId);
    const existing = await db.select<{ id: string }>(TABLE, `user_id=eq.${userId}&ref=eq.${enc(fullRef)}&select=id&limit=1`);
    if (existing.length > 0) return { ok: true, balance: before.balance, charged: 0, already: true };
    // Checked before writing, so the ordinary "not enough" case writes nothing at all.
    if (before.balance < cost) return { ok: false, reason: "insufficient", balance: before.balance, needed: cost };

    const made = await db.insertNew(
      TABLE,
      [{ user_id: userId, delta: -cost, reason: "spend", ref: fullRef, action, created_at: now().toISOString() }],
      "user_id,ref",
      "id",
    );
    const after = await balance(userId);
    if (made.length === 0) return { ok: true, balance: after.balance, charged: 0, already: true };
    if (after.shortfall > 0) {
      // Another spend took the credits between the check and the write.
      await db.remove(TABLE, `user_id=eq.${userId}&ref=eq.${enc(fullRef)}`);
      const settled = await balance(userId);
      return { ok: false, reason: "insufficient", balance: settled.balance, needed: cost };
    }
    return { ok: true, balance: after.balance, charged: cost, already: false };
  }

  /** The action that was paid for failed: give the credits back. Does nothing when there was no such spend. */
  async function refundSpend(userId: string, ref: string): Promise<boolean> {
    const fullRef = `${SPEND_PREFIX}${ref}`;
    const spent = await db.select<{ delta: number }>(TABLE, `user_id=eq.${userId}&ref=eq.${enc(fullRef)}&select=delta&limit=1`);
    if (spent.length === 0) return false;
    const made = await db.insertNew(
      TABLE,
      [{ user_id: userId, delta: -spent[0].delta, reason: "refund", ref: `${REFUND_PREFIX}${fullRef}`, created_at: now().toISOString() }],
      "user_id,ref",
      "id",
    );
    return made.length > 0;
  }

  /** The payment was refunded or charged back: take back what is left of its credits. */
  async function reversePurchase(userId: string, paymentId: string, credits: number): Promise<boolean> {
    const made = await db.insertNew(
      TABLE,
      [{ user_id: userId, delta: -credits, reason: "reversal", ref: `${REVERSAL_PREFIX}${PAY_PREFIX}${paymentId}`, created_at: now().toISOString() }],
      "user_id,ref",
      "id",
    );
    return made.length > 0;
  }

  return { balance, grantPurchase, spend, refundSpend, reversePurchase, lines };
}

export type Credits = ReturnType<typeof makeCredits>;
