import { PRO_ACCOUNTS_ON } from "./proAccounts";

/**
 * Karak Credits (2026-12-21): one-time credit packs, a ledger, and a checkout.
 * OFF unless NEXT_PUBLIC_KARAK_CREDITS is "1" (and accounts are on: a paid
 * balance belongs to an account). Off, /credits answers 404, every
 * /api/credits route answers 404 before doing anything, and nothing on any
 * free screen changes.
 *
 * This switch opens the pages. Whether anything can be BOUGHT, and whether
 * the money is real, is a second and separate decision made on the server
 * (PAYMENTS_MODE and PAYMENTS_LIVE_APPROVAL, lib/payments/mode.ts). Each
 * needs its own yes from the owner. The steps, field by field, are in
 * docs/pro-switch-on-runbook.md.
 */
export const KARAK_CREDITS_ON = PRO_ACCOUNTS_ON && process.env.NEXT_PUBLIC_KARAK_CREDITS === "1";
