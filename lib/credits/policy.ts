/**
 * Karak Credits: the refund and deletion rules, in one place (2026-12-21).
 *
 * THESE ARE DEFAULTS, NOT THE OWNER'S WORDS. The brief for this build says
 * the refund and deletion decisions are locked, but their text did not reach
 * this session. Each rule below is the cautious reading; each is one line to
 * change, and every sentence a person sees is built from these values.
 */
export const REFUND_POLICY = {
  /** A pack can be refunded in full while none of its credits has been spent… */
  rule: "unspent_only" as "unspent_only" | "pro_rata",
  /** …and within this many days of buying it (Ziina itself allows 60). */
  windowDays: 14,
} as const;

export const DELETION_POLICY = {
  /** Unused credits when an account is deleted: lost, after a plain warning. */
  unusedCredits: "forfeited" as "forfeited" | "refunded",
  /** Our own payment records go with the account. See docs: an accountant may require otherwise. */
  paymentRecords: "deleted_with_account" as "deleted_with_account" | "kept_without_identity",
} as const;

export const refundSentence = (): string =>
  REFUND_POLICY.rule === "unspent_only"
    ? `You can have a pack refunded in full within ${REFUND_POLICY.windowDays} days of buying it, as long as none of its credits has been used. Email us and we do it by hand.`
    : `You can have the unused part of a pack refunded within ${REFUND_POLICY.windowDays} days of buying it. Email us and we do it by hand.`;

/** Added to the delete-account question when the account holds credits. Empty when it holds none. */
export function deletionCreditsWarning(balance: number): string {
  if (!(balance > 0)) return "";
  const n = balance.toLocaleString("en-US");
  return DELETION_POLICY.unusedCredits === "forfeited"
    ? ` Your ${n} unused credits are deleted with it and are not refunded.`
    : ` Your ${n} unused credits are refunded to the way you paid.`;
}
