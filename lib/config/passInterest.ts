/**
 * The Job Hunt Pass interest question under the JD Match results (2026-12-05).
 * It asks whether people would use a saved CV version per job, and whether
 * they would pay AED 29 for it. Nothing is sold and nothing is built behind
 * it: see docs/monetisation-plan-2026-11/MERGED_PLAN_2026-12-05.md in the
 * parent folder for the read-out rule.
 *
 * NEXT_PUBLIC_* is inlined at build time, so turning this on or off needs a
 * redeploy.
 */
export const PASS_INTEREST_ON = process.env.NEXT_PUBLIC_PASS_INTEREST === "1";
