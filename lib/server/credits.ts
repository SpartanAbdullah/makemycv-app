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
import { insist, NotGivenBackError } from "./insist";
import type { Db } from "./account";
import { CREDIT_VALIDITY_DAYS, SPEND, isSpendAction, type SpendAction } from "../credits/pricing";
import { PAY_PREFIX, REFUND_PREFIX, REVERSAL_PREFIX, SPEND_PREFIX, balanceAt, type Balance, type LedgerLine } from "../credits/ledger";

const TABLE = "pro_credit_ledger";
const DAY_MS = 86_400_000;
const LINES_PAGE = 500;
const enc = encodeURIComponent;

/** A generation id from the browser: letters, digits, dash, underscore. Nothing else reaches a filter string. */
export const isSpendRef = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v);

const ACTIVITY_KINDS = ["purchase", "grant", "spend", "refund", "reversal"] as const;
export type CreditActivity = {
  kind: (typeof ACTIVITY_KINDS)[number];
  /** Signed: +12000 for a purchase, -1000 for a spend. */
  credits: number;
  /** What a spend paid for, when it was a spend. */
  action: SpendAction | null;
  at: string;
};

export type SpendResult =
  | { ok: true; balance: number; charged: number; already: boolean }
  | { ok: false; reason: "insufficient"; balance: number; needed: number };

export function makeCredits(db: Db, now: () => Date = () => new Date()) {
  /**
   * Every line of one person, read in pages: the database answers with at
   * most 1,000 rows and says nothing about the rest, and a balance worked out
   * from part of the lines is wrong. A page is half that, so the database's
   * own limit can never be what ends one.
   */
  async function lines(userId: string): Promise<LedgerLine[]> {
    const all: LedgerLine[] = [];
    for (;;) {
      const page = await db.select<LedgerLine>(
        TABLE,
        `user_id=eq.${userId}&select=delta,reason,ref,created_at,expires_at&order=created_at.asc,id.asc&limit=${LINES_PAGE}&offset=${all.length}`,
      );
      all.push(...page);
      if (page.length < LINES_PAGE) return all;
    }
  }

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

    /** Take the spend out again. It never ran, so it must not stay charged. */
    const undo = () =>
      insist(() => db.remove(TABLE, `user_id=eq.${userId}&ref=eq.${enc(fullRef)}`)).catch(() => {
        throw new NotGivenBackError();
      });
    const made = await db.insertNew(
      TABLE,
      [{ user_id: userId, delta: -cost, reason: "spend", ref: fullRef, action, created_at: now().toISOString() }],
      "user_id,ref",
      "id",
    );
    let after;
    try {
      after = await balance(userId);
    } catch (err) {
      // Written, but the check of it could not be read: the caller answers "could not be reached", so nothing may stay charged.
      if (made.length > 0) await undo();
      throw err;
    }
    if (made.length === 0) return { ok: true, balance: after.balance, charged: 0, already: true };
    // More than before: an old shortfall (an account that spent credits which were later removed by hand) is not this spend's doing.
    if (after.shortfall > before.shortfall) {
      // Another spend took the credits between the check and the write.
      await undo();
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

  /**
   * The payment was refunded or charged back: take back what is left of its
   * credits. The line holds the number really taken, not the size of the
   * pack: a request that is running right now and then fails gets its credits
   * back, and the person's own history reads right. Nothing left, no line.
   */
  async function reversePurchase(userId: string, paymentId: string, credits: number): Promise<boolean> {
    const left = (await balance(userId)).lots.find((lot) => lot.ref === `${PAY_PREFIX}${paymentId}`)?.remaining ?? 0;
    if (left <= 0) return false;
    const made = await db.insertNew(
      TABLE,
      [{ user_id: userId, delta: -Math.min(left, credits), reason: "reversal", ref: `${REVERSAL_PREFIX}${PAY_PREFIX}${paymentId}`, created_at: now().toISOString() }],
      "user_id,ref",
      "id",
    );
    return made.length > 0;
  }

  /** Take a reversal back: the dispute ended in our favour, or was marked by mistake. The credits return with their old expiry. */
  async function undoReversal(userId: string, paymentId: string): Promise<boolean> {
    return (await db.remove(TABLE, `user_id=eq.${userId}&ref=eq.${enc(`${REVERSAL_PREFIX}${PAY_PREFIX}${paymentId}`)}`)) > 0;
  }

  /**
   * The last few things that happened to this person's credits, newest
   * first, for the dashboard. What kind, how many, what for and when: never
   * a ref (a payment or generation id stays on the server).
   */
  async function activity(userId: string, limit = 12): Promise<CreditActivity[]> {
    const rows = await db.select<{ delta: number; reason: string; action: string | null; created_at: string }>(
      TABLE,
      `user_id=eq.${userId}&select=delta,reason,action,created_at&order=created_at.desc&limit=${Math.max(1, Math.min(limit, 50))}`,
    );
    return rows
      .filter((r) => ACTIVITY_KINDS.includes(r.reason as CreditActivity["kind"]))
      .sort((a, b) => (a.created_at > b.created_at ? -1 : 1))
      .slice(0, limit)
      .map((r) => ({ kind: r.reason as CreditActivity["kind"], credits: r.delta, action: isSpendAction(r.action) ? r.action : null, at: r.created_at }));
  }

  return { balance, grantPurchase, spend, refundSpend, reversePurchase, undoReversal, lines, activity };
}

export type Credits = ReturnType<typeof makeCredits>;
