/**
 * "Is there a bullet-fix session to offer?" as one boolean (2026-12-21).
 *
 * The AI rewrites live in the builder (the fix queue, the bullet coach). When
 * their free daily allowance is used up, and only then, a person with credits
 * may be offered a paid session. That offer needs BOTH switches: the AI fixes
 * and Karak Credits. This file is that question under its own name, the way
 * dashboardNav.ts is, so the two builder components that ask it do not import
 * the credits switch itself. It reads no ledger, no price and no balance.
 *
 * Off in production: neither switch is set there.
 */
import { AI_FIXES_ON } from "./aiFixes";
import { PRO_ACCOUNTS_ON } from "./proAccounts";

export const FIX_CREDITS_ON = AI_FIXES_ON && PRO_ACCOUNTS_ON && process.env.NEXT_PUBLIC_KARAK_CREDITS === "1";
