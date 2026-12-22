import { PRO_ACCOUNTS_ON } from "@/lib/config/proAccounts";
import { closeOut } from "@/lib/server/creditsHttp";
import {
  accounts,
  clearSessionCookie,
  currentUser,
  json,
  logAccountError,
  notFound,
  sameOrigin,
  sessionToken,
} from "@/lib/server/accountHttp";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * The account behind this browser's session cookie (2026-12-07).
 *
 * GET says whether the browser is signed in, and as whom. DELETE removes the
 * account and every row that belongs to it (applications, sessions, credit
 * lines), and cannot be undone.
 *
 * 404 before anything else while NEXT_PUBLIC_PRO_ACCOUNTS is off.
 */

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const token = sessionToken(request);
    if (!token) return json({ signedIn: false });
    const user = await currentUser(request);
    // A cookie that no longer opens anything is taken away, not left to be
    // sent with every request.
    if (!user) return clearSessionCookie(json({ signedIn: false }));
    const credits = await accounts.creditBalance(user.id);
    return json({ signedIn: true, email: user.email, credits });
  } catch (err) {
    logAccountError("api/account", err);
    return json({ error: "server_error" }, 500);
  }
}

export async function DELETE(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
    // Payment records are kept for accounting without the person, and the
    // refund owed for unused credits is noted, BEFORE the ledger goes. Always,
    // not only while Karak Credits is on: with the switch off, or after a
    // rollback to a build that has it off, somebody may still have paid. If this fails the account is not deleted: a
    // deletion that silently dropped a refund would be worse than a retry.
    await closeOut(user.id);
    await accounts.deleteAccount(user);
    return clearSessionCookie(json({ ok: true }));
  } catch (err) {
    logAccountError("api/account", err);
    return json({ error: "server_error" }, 500);
  }
}
