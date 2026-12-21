/**
 * Whether the dashboard exists to be linked to (2026-12-22).
 *
 * The dashboard is part of Karak Credits and is a 404 unless that switch is
 * on, so a link to it has to know the switch. That is ALL this file is: one
 * boolean. It is here, under its own name, so that the builder and the ATS
 * checker can show a plain "My dashboard" link without importing anything
 * from the credits code (no ledger, no prices, no balance, no gate), which
 * they must never do (lib/server/spendGate.test.ts).
 */
import { PRO_ACCOUNTS_ON } from "./proAccounts";

export const DASHBOARD_ON = PRO_ACCOUNTS_ON && process.env.NEXT_PUBLIC_KARAK_CREDITS === "1";
