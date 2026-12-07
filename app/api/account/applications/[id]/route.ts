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
import type { AccountUser } from "@/lib/server/account";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * One saved application in the account (2026-12-07): PATCH renames it,
 * DELETE removes it. `id` is the id the browser gave the record. Both answer
 * `found: false` (not an error) when the account has no such record, which
 * is what a browser sees for one it has not sent yet.
 *
 * 404 before anything else while NEXT_PUBLIC_PRO_ACCOUNTS is off.
 */

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

/** The signed-in person, or the response that says why not. */
async function writer(request: Request): Promise<AccountUser | Response> {
  if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
  if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
  const user = await currentUser(request);
  if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
  const throttle = await checkRateLimit(`user:${user.id}`, accountLimits.writeByUser);
  if (!throttle.allowed) return json({ error: "rate_limited" }, 429);
  return user;
}

export async function PATCH(request: Request, context: Context) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    const user = await writer(request);
    if (user instanceof Response) return user;
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as { title?: unknown } | null;
    if (typeof body?.title !== "string") return json({ error: "bad_request" }, 400);
    return json({ found: await accounts.renameApplication(user.id, id, body.title) });
  } catch (err) {
    logAccountError("api/account/applications/[id]", err);
    return json({ error: "server_error" }, 500);
  }
}

export async function DELETE(request: Request, context: Context) {
  if (!PRO_ACCOUNTS_ON) return notFound();
  try {
    const user = await writer(request);
    if (user instanceof Response) return user;
    const { id } = await context.params;
    return json({ found: await accounts.deleteApplication(user.id, id) });
  } catch (err) {
    logAccountError("api/account/applications/[id]", err);
    return json({ error: "server_error" }, 500);
  }
}
