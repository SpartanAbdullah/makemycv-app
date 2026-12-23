/**
 * The credit ledger, as arithmetic (Karak Credits, 2026-12-21).
 *
 * The ledger is a list of lines that is only ever added to. Nothing stores a
 * balance: the balance is worked out from the lines every time, so it cannot
 * drift from them. Pure and dependency-free; lib/server/credits.ts is the
 * part that reads and writes the table.
 *
 * LINES (the table's `reason`, `delta`, `ref`):
 *   purchase  +N  ref "pay:<payment id>"         a pack; expires 12 months on
 *   grant     +N  ref "grant:<what>"             given, e.g. goodwill; has its own expiry
 *   spend     -N  ref "spend:<generation id>"    an action was paid for
 *   refund    +N  ref "refund:spend:<id>"        that action failed: the spend is undone
 *   reversal  -N  ref "rev:pay:<payment id>"     the payment was refunded or charged back
 *
 * RULES
 *  1. A line's `ref` is unique for a person. Writing the same line twice
 *     (a webhook delivered twice, a retry) changes nothing.
 *  2. Credits come in lots, one per purchase or grant, each with its own
 *     expiry. A spend takes from the lot that expires first.
 *  3. A refunded spend and its refund cancel out exactly: the credits go back
 *     to the lots they came from, with those lots' own expiry dates.
 *  4. A reversal takes back what is LEFT of that payment's lot, never more:
 *     credits already spent are not clawed back and the balance never goes
 *     below zero.
 *  5. Expired credits are simply not counted. No line is written for expiry.
 */

export type LedgerReason = "purchase" | "grant" | "spend" | "refund" | "reversal" | "pack";

export type LedgerLine = {
  delta: number;
  reason: LedgerReason;
  ref: string | null;
  /** ISO time the line was written. */
  created_at: string;
  /** ISO time a purchase or grant stops counting. Null on other lines. */
  expires_at?: string | null;
};

export type Lot = { ref: string; granted: number; remaining: number; expiresAt: string | null; /** ISO time the lot was granted (the purchase). */ grantedAt: string };

export type Balance = {
  /** Credits that can be spent now. Never negative. */
  balance: number;
  /** Lots that still hold credits, soonest expiry first. */
  lots: Lot[];
  /** The soonest expiry among lots that still hold credits, and how many expire then. */
  nextExpiry: { at: string; credits: number } | null;
  /**
   * Credits the spends asked for that no lot could give. 0 in a sound
   * ledger; above 0 means a spend was written that the balance did not
   * cover, and the writer must take it back (lib/server/credits.ts does).
   */
  shortfall: number;
};

const isGrant = (l: LedgerLine) => (l.reason === "purchase" || l.reason === "grant") && l.delta > 0;
const isSpend = (l: LedgerLine) => (l.reason === "spend" || l.reason === "pack") && l.delta < 0;

export const SPEND_PREFIX = "spend:";
export const REFUND_PREFIX = "refund:";
export const PAY_PREFIX = "pay:";
export const REVERSAL_PREFIX = "rev:";

/** The balance at `now`, from the lines alone. */
export function balanceAt(lines: readonly LedgerLine[], now: Date): Balance {
  // Two lines of the same millisecond: what comes in counts before what goes out, whatever order the database read them in.
  const ordered = [...lines].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : Number(isGrant(b)) - Number(isGrant(a))));
  // Rule 3: a spend with a refund line is as if it never happened.
  const refunded = new Set(
    ordered.filter((l) => l.reason === "refund" && l.ref?.startsWith(REFUND_PREFIX)).map((l) => l.ref!.slice(REFUND_PREFIX.length)),
  );
  const lots: Lot[] = [];
  let shortfall = 0;

  for (const line of ordered) {
    const at = line.created_at;
    if (isGrant(line)) {
      lots.push({ ref: line.ref ?? "", granted: line.delta, remaining: line.delta, expiresAt: line.expires_at ?? null, grantedAt: at });
      continue;
    }
    if (isSpend(line)) {
      if (line.ref && refunded.has(line.ref)) continue;
      let need = -line.delta;
      // Rule 2: from lots alive when the spend was made, soonest expiry first.
      const alive = lots
        .filter((lot) => lot.remaining > 0 && (lot.expiresAt === null || lot.expiresAt > at))
        .sort((a, b) => (a.expiresAt ?? "9999") < (b.expiresAt ?? "9999") ? -1 : 1);
      for (const lot of alive) {
        const take = Math.min(lot.remaining, need);
        lot.remaining -= take;
        need -= take;
        if (need === 0) break;
      }
      shortfall += need;
      continue;
    }
    if (line.reason === "reversal" && line.delta < 0 && line.ref?.startsWith(REVERSAL_PREFIX)) {
      // Rule 4: only what is left of that payment's own lot.
      const lot = lots.find((x) => x.ref === line.ref!.slice(REVERSAL_PREFIX.length));
      if (lot) lot.remaining -= Math.min(lot.remaining, -line.delta);
    }
    // A "refund" line itself adds nothing here: its spend was skipped above.
  }

  const nowIso = now.toISOString();
  const live = lots
    .filter((lot) => lot.remaining > 0 && (lot.expiresAt === null || lot.expiresAt > nowIso))
    .sort((a, b) => ((a.expiresAt ?? "9999") < (b.expiresAt ?? "9999") ? -1 : 1));
  const balance = live.reduce((sum, lot) => sum + lot.remaining, 0);
  const first = live.find((lot) => lot.expiresAt !== null);
  const nextExpiry = first
    ? { at: first.expiresAt!, credits: live.filter((l) => l.expiresAt === first.expiresAt).reduce((s, l) => s + l.remaining, 0) }
    : null;
  return { balance, lots: live, nextExpiry, shortfall };
}

/** Days until the soonest expiry, or null. For the reminder ("300 credits expire in 14 days"). */
export function daysToExpiry(b: Balance, now: Date): number | null {
  if (!b.nextExpiry) return null;
  return Math.max(0, Math.ceil((new Date(b.nextExpiry.at).getTime() - now.getTime()) / 86_400_000));
}

/** Show the reminder inside this many days of an expiry. */
export const EXPIRY_REMINDER_DAYS = 30;
