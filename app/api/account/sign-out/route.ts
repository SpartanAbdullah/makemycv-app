import { PRO_ACCOUNTS_ON } from "@/lib/config/proAccounts";
import {
  accounts,
  clearSessionCookie,
  json,
  logAccountError,
  notFound,
  sameOrigin,
  sessionToken,
} from "@/lib/server/accountHttp";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * Sign out (2026-12-07): the session row is deleted, so a copy of the cookie
 * stops working too, and the cookie is cleared. The cookie is cleared even
 * when the database cannot be reached: this browser must end up signed out.
 *
 * 404 before anything else while NEXT_PUBLIC_PRO_ACCOUNTS is off.
 */

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
  try {
    if (supabaseConfigured()) await accounts.endSession(sessionToken(request));
  } catch (err) {
    logAccountError("api/account/sign-out", err);
  }
  return clearSessionCookie(json({ ok: true }));
}
