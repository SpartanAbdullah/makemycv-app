/**
 * Karak Credits: the refund, deletion and retention rules, in one place.
 * OWNER'S DECISIONS of 21 Dec 2026 (they replace the defaults this file
 * first shipped with). Every sentence a person reads about these rules is
 * built from the values here.
 *
 *  1. Refund: in full while none of the pack's credits is spent and within
 *     30 days of buying it; otherwise in proportion to the unused credits.
 *  2. Deleting an account: unused credits are refunded in proportion, not
 *     lost.
 *  3. Payment records are kept for 5 years after the account is deleted
 *     (tax and accounting), with no link to the person. The account, the
 *     applications and the CVs saved in them are deleted at once.
 *  8. The free tailoring without an account is remembered by a hash of the
 *     address, for 90 days.
 */
export const REFUND_POLICY = {
  /** Days from the purchase in which an untouched pack is refunded in full. */
  fullWindowDays: 30,
} as const;

export const RETENTION = {
  /** Years a payment record is kept after its account is deleted. */
  paymentRecordYears: 5,
  /** Days the free tailoring is remembered for someone with no account. */
  trialDays: 90,
} as const;

const DAY_MS = 86_400_000;

export type RefundInput = {
  /** What was paid, in the payment's own minor unit (fils or cents). */
  amountMinor: number;
  /** The credits the pack gave. */
  credits: number;
  /** ISO time the payment was made. */
  paidAt: string;
  /** Credits of THIS pack that are still unspent and unexpired. */
  remaining: number;
};

/**
 * What a pack's refund comes to at `now`, in the payment's minor unit.
 * In full when nothing of it is spent and it is inside the window; otherwise
 * the unused share, rounded DOWN to a whole fil (never more than was paid,
 * never for credits that were used or have expired).
 */
export function refundDue(p: RefundInput, now: Date): number {
  if (!(p.amountMinor > 0) || !(p.credits > 0)) return 0;
  const remaining = Math.max(0, Math.min(p.remaining, p.credits));
  if (remaining === 0) return 0;
  const age = now.getTime() - new Date(p.paidAt).getTime();
  if (remaining === p.credits && age <= REFUND_POLICY.fullWindowDays * DAY_MS) return p.amountMinor;
  return Math.floor((p.amountMinor * remaining) / p.credits);
}

export const refundSentence = (): string =>
  `Refunds: in full within ${REFUND_POLICY.fullWindowDays} days if you have not used any of the pack's credits; otherwise for the credits you have not used, in proportion to what you paid. Email us and we do it by hand, to the card or account you paid with.`;

/** Added to the delete-account question when the account holds credits. Empty when it holds none. */
export function deletionCreditsWarning(balance: number): string {
  if (!(balance > 0)) return "";
  return ` Your ${balance.toLocaleString("en-US")} unused credits are refunded in proportion to what you paid, to the card or account you paid with. We do this by hand after the account is deleted.`;
}
