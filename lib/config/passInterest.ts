/**
 * The Job Hunt Pass interest question under the JD Match results (2026-12-05).
 * It asks whether people would use a saved CV version per job, and whether
 * they would pay AED 29 for it. Nothing is sold and nothing is built behind
 * it: see docs/monetisation-plan-2026-11/MERGED_PLAN_2026-12-05.md in the
 * parent folder for the read-out rule.
 *
 * Since 2026-12-06 the question is not rendered where the application pack is
 * on (JdMatchPanel): the pack saves a CV per job, so "not built yet" would be
 * untrue. With the pack live in production the question is in effect retired;
 * the pack's own events and the price question took over its job.
 *
 * NEXT_PUBLIC_* is inlined at build time, so turning this on or off needs a
 * redeploy.
 */
export const PASS_INTEREST_ON = process.env.NEXT_PUBLIC_PASS_INTEREST === "1";
