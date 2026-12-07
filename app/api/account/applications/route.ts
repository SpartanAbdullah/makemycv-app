import { PRO_ACCOUNTS_ON } from "@/lib/config/proAccounts";
import {
  accountLimits,
  accounts,
  clearSessionCookie,
  currentUser,
  json,
  logAccountError,
  notFound,
  sameOrigin,
} from "@/lib/server/accountHttp";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * The signed-in person's saved applications (2026-12-07).
 *
 * GET lists them, newest first. POST adds records made in the browser: one
 * when a pack is accepted, or everything a browser was holding at the moment
 * of sign-in. Each record is read with the browser's own parser and its CV
 * loses the photo again on the way in (lib/server/account.ts).
 *
 * 404 before anything else while NEXT_PUBLIC_PRO_ACCOUNTS is off.
 */

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
    return json({ applications: await accounts.listApplications(user.id) });
  } catch (err) {
    logAccountError("api/account/applications", err);
    return json({ error: "server_error" }, 500);
  }
}

export async function POST(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));

    const throttle = await checkRateLimit(`user:${user.id}`, accountLimits.writeByUser);
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);

    const body = (await request.json().catch(() => null)) as { records?: unknown } | null;
    if (!body || !Array.isArray(body.records)) return json({ error: "bad_request" }, 400);

    const { accepted, list } = await accounts.saveApplications(user.id, body.records);
    return json({ accepted, applications: list });
  } catch (err) {
    logAccountError("api/account/applications", err);
    return json({ error: "server_error" }, 500);
  }
}
