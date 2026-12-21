import { PRO_ACCOUNTS_ON } from "./proAccounts";

/**
 * Karak Credits (2026-12-21): one-time credit packs, a ledger, and a checkout.
 * OFF unless NEXT_PUBLIC_KARAK_CREDITS is "1" (and accounts are on: a paid
 * balance belongs to an account). Off, /credits answers 404, every
 * /api/credits route answers 404 before doing anything, and nothing on any
 * free screen changes.
 *
 * Do not switch it on before: the owner's yes; a provider account in the
 * owner's name with its keys in Vercel (never in this repository); the
 * migration `supabase/migrations/20261221_karak_credits.sql`; the privacy
 * policy on www naming accounts, the payment provider and the credit ledger;
 * and the GTM triggers. The checklist is in docs/karak-credits-2026-12.md.
 *
 * PAYMENTS RUN IN TEST MODE ONLY in this build. `PAYMENTS_MODE` is read on
 * the server; anything other than "test" makes checkout refuse to start
 * (lib/payments/mode.ts). Going live is a code change with its own review,
 * not a variable.
 */
export const KARAK_CREDITS_ON = PRO_ACCOUNTS_ON && process.env.NEXT_PUBLIC_KARAK_CREDITS === "1";
