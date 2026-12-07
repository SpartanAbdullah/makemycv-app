import { PRO_ACCOUNTS_ON } from "@/lib/config/proAccounts";
import { parseCode, parseEmail } from "@/lib/account/shared";
import {
  accountLimits,
  accounts,
  json,
  logAccountError,
  notFound,
  sameOrigin,
  setSessionCookie,
} from "@/lib/server/accountHttp";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * Sign-in, step 2 of 2 (2026-12-07): the code that was emailed. A right code
 * finds or makes the account, starts a session and sets the HttpOnly cookie.
 * A wrong one uses up one of the code's five tries.
 *
 * 404 before anything else while NEXT_PUBLIC_PRO_ACCOUNTS is off.
 */

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);

    const throttle = await checkRateLimit(getClientIp(request), accountLimits.verifyByIp);
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);

    const body = (await request.json().catch(() => null)) as { email?: unknown; code?: unknown } | null;
    const email = parseEmail(body?.email);
    const code = parseCode(body?.code);
    if (!email) return json({ error: "bad_request" }, 400);
    if (!code) return json({ error: "wrong_code" }, 400);

    const verdict = await accounts.verifyCode(email, code);
    if (verdict === "wrong") return json({ error: "wrong_code" }, 400);
    if (verdict === "expired") return json({ error: "expired_code" }, 400);

    const session = await accounts.signIn(email);
    const credits = await accounts.creditBalance(session.user.id);
    return setSessionCookie(
      json({ signedIn: true, email: session.user.email, credits }),
      session.token,
      session.maxAgeSeconds,
    );
  } catch (err) {
    logAccountError("api/account/verify", err);
    return json({ error: "server_error" }, 500);
  }
}
