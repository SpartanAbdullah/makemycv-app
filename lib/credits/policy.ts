/**
 * Karak Credits: the refund, deletion and retention rules, in one place.
 * OWNER'S DECISIONS of 21 and 22 Dec 2026. Every sentence a person reads
 * about these rules is built from the values here.
 *
 *  1. Refund, up to 60 days after buying a pack and never later (the payment
 *     provider cannot send a refund after that):
 *       - in full while none of the pack's credits is spent, in the first 30
 *         days;
 *       - otherwise in proportion to the unused credits.
 *     After 60 days nothing is refunded; the credits stay usable until they
 *     expire.
 *  2. Deleting an account: unused credits bought in the last 60 days are
 *     refunded in proportion. Older ones are deleted with the account, and
 *     the delete question says so plainly.
 *  3. Payment records are kept for 5 years after the account is deleted
 *     (tax and accounting; the period is pending an accountant's word),
 *     with no link to the person. The account, the applications and the CVs
 *     saved in them are deleted at once.
 *  8. The free tailoring without an account is remembered by a hash of the
 *     address, for 90 days.
 */
export const REFUND_POLICY = {
  /** Days from the purchase in which an untouched pack is refunded in full. */
  fullWindowDays: 30,
  /** The last day a refund of any kind can be made. */
  lastDay: 60,
} as const;

export const RETENTION = {
  /** Years a payment record is kept after its account is deleted. */
  paymentRecordYears: 5,
  /** Days the free tailoring is remembered for someone with no account. */
  trialDays: 90,
} as const;

const DAY_MS = 86_400_000;

/** True while a pack bought at `paidAt` can still be refunded: up to and including the 60th day, to the millisecond. */
export function refundable(paidAt: string, now: Date): boolean {
  const age = now.getTime() - new Date(paidAt).getTime();
  return Number.isFinite(age) && age <= REFUND_POLICY.lastDay * DAY_MS;
}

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
 * Nothing after day 60. In full when nothing of it is spent and it is inside
 * the first 30 days; otherwise the unused share, rounded DOWN to a whole fil
 * (never more than was paid, never for credits that were used).
 */
export function refundDue(p: RefundInput, now: Date): number {
  if (!(p.amountMinor > 0) || !(p.credits > 0)) return 0;
  if (!refundable(p.paidAt, now)) return 0;
  const remaining = Math.max(0, Math.min(p.remaining, p.credits));
  if (remaining === 0) return 0;
  const age = now.getTime() - new Date(p.paidAt).getTime();
  if (remaining === p.credits && age <= REFUND_POLICY.fullWindowDays * DAY_MS) return p.amountMinor;
  return Math.floor((p.amountMinor * remaining) / p.credits);
}

export const refundSentence = (): string =>
  `If you change your mind, refunds are possible for ${REFUND_POLICY.lastDay} days after you buy a pack: in full in the first ${REFUND_POLICY.fullWindowDays} days if you have not used any of its credits; otherwise for the credits you have not used, in proportion to what you paid. After ${REFUND_POLICY.lastDay} days there is no refund, and your credits stay yours to use until they expire. Email us and we do it by hand, to the card or account you paid with. If something does not work or is not as described, write to us at any time.`;

const n = (v: number) => v.toLocaleString("en-US");

/**
 * Added to the delete-account question when the account holds credits.
 * `refundableCredits` is how many of them were bought in the last 60 days.
 * Three cases, each said plainly; empty when the account holds none.
 */
export function deletionCreditsWarning(balance: number, refundableCredits: number): string {
  if (!(balance > 0)) return "";
  const back = Math.max(0, Math.min(refundableCredits, balance));
  const lost = balance - back;
  const refundPart = `refunded in proportion to what you paid, to the card or account you paid with. We do this by hand after the account is deleted.`;
  const lostPart = `bought more than ${REFUND_POLICY.lastDay} days ago, so they cannot be refunded: they are deleted with the account.`;
  if (lost === 0) return ` Your ${n(balance)} unused credits are ${refundPart}`;
  if (back === 0) return ` Your ${n(balance)} unused credits were ${lostPart} Use them first if you want to.`;
  return ` Of your ${n(balance)} unused credits, ${n(back)} are ${refundPart} The other ${n(lost)} were ${lostPart}`;
}
