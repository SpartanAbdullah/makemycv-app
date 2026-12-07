import { APPLICATION_PACK_ON } from "./applicationPack";

/**
 * Pro accounts (2026-12-07): sign-in by email and one-time code, and the
 * server copy of a signed-in person's saved applications.
 *
 * Owner rule, 2026-12-06: Pro data lives on the server, the free builder
 * stays in the browser. This is the first feature that STORES CV content on
 * a server (the copy saved with each application, never the photo), so it
 * stays OFF until three things are true: the tables in
 * `supabase/migrations/20261207_pro_accounts.sql` exist in the project named
 * by SUPABASE_URL, the privacy policy on www describes accounts and the
 * `mmcv_session` cookie, and the owner has said yes.
 *
 * It does nothing without the application pack: the only thing an account
 * holds today is the list the pack creates.
 *
 * With the flag off the sign-in entry is not rendered, nothing is fetched,
 * and every /api/account route answers 404.
 *
 * NEXT_PUBLIC_* is inlined at build time, so turning this on or off needs a
 * redeploy.
 */
export const PRO_ACCOUNTS_ON = APPLICATION_PACK_ON && process.env.NEXT_PUBLIC_PRO_ACCOUNTS === "1";
