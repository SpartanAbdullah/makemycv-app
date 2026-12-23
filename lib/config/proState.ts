/**
 * Whether MakeMyCV Pro is open, and where its links lead (22 Dec 2026).
 *
 * The same idea as dashboardNav.ts: one boolean under a neutral name, so the
 * builder's Review step, the ATS checker and the card after a download can
 * show a Pro line without importing anything from the credits code
 * (lib/server/spendGate.test.ts). It is the Karak Credits switch and nothing
 * more; the two can never disagree (lib/pro/content.test.ts).
 *
 * The site has a file with the same name and the same four exports. It
 * cannot see this switch, so it has its own (NEXT_PUBLIC_PRO_OPEN): the two
 * go on in the same release.
 */
import { AI_FIXES_ON } from "./aiFixes";
import { PRO_ACCOUNTS_ON } from "./proAccounts";

export const PRO_OPEN = PRO_ACCOUNTS_ON && process.env.NEXT_PUBLIC_KARAK_CREDITS === "1";

/** The bullet-fix session can be bought only with AI fixes on (SPEND_ON_SALE). */
export const PRO_FIXES_OPEN = PRO_OPEN && AI_FIXES_ON;

/** The offer's first day, "YYYY-MM-DD" in Dubai, or undefined while it has none. */
export const PRO_LAUNCH_START = process.env.NEXT_PUBLIC_KARAK_LAUNCH_START;

export const PRO_LINKS = {
  pro: "/pro",
  tailor: "/jd-match",
  buy: "/credits",
  /** For a member with none left: the card that knows them, right above the packs. */
  topUp: "/credits#balance",
  /** A member's own places: the dashboard, and the question whether they are one. */
  dashboard: "/dashboard",
  member: "/api/member",
  terms: "https://www.makemycv.ae/terms",
  refunds: "https://www.makemycv.ae/refunds",
} as const;
