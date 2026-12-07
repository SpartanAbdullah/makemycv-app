import { PRO_ACCOUNTS_ON } from "@/lib/config/proAccounts";
import { ACCOUNT_LIMITS, parseEmail } from "@/lib/account/shared";
import { accountLimits, accounts, json, logAccountError, notFound, sameOrigin } from "@/lib/server/accountHttp";
import { emailConfigured, sendEmail, signInCodeEmail } from "@/lib/server/email";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { supabaseConfigured } from "@/lib/server/supabase";
import { hashToken } from "@/lib/server/tokens";

/**
 * Sign-in, step 1 of 2 (2026-12-07): email a six-digit code to the address.
 * There is no separate sign-up: the first code an address proves makes the
 * account. The answer is the same for a new address and a known one.
 *
 * 404 before anything else while NEXT_PUBLIC_PRO_ACCOUNTS is off.
 */

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    if (!supabaseConfigured() || !emailConfigured()) return json({ error: "unavailable" }, 503);

    const byIp = await checkRateLimit(getClientIp(request), accountLimits.codeByIp);
    if (!byIp.allowed) return json({ error: "rate_limited" }, 429);

    const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
    const email = parseEmail(body?.email);
    if (!email) return json({ error: "bad_request" }, 400);

    // Keyed by a hash: the address itself never goes into the limiter's store.
    const byEmail = await checkRateLimit(`mail:${hashToken(email)}`, accountLimits.codeByEmail);
    if (!byEmail.allowed) return json({ error: "rate_limited" }, 429);

    const code = await accounts.issueCode(email);
    await sendEmail({ to: email, ...signInCodeEmail(code, ACCOUNT_LIMITS.codeMinutes) });
    return json({ ok: true });
  } catch (err) {
    logAccountError("api/account/code", err);
    return json({ error: "server_error" }, 500);
  }
}
