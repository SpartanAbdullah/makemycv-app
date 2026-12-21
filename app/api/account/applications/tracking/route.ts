import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { accountLimits, clearSessionCookie, currentUser, json, logAccountError, notFound, sameOrigin } from "@/lib/server/accountHttp";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert, supabaseConfigured } from "@/lib/server/supabase";
import { makeTracking } from "@/lib/server/tracking";
import { parseTrackingPatch } from "@/lib/dashboard/tracking";

/**
 * The dashboard's notes on the signed-in person's applications (Karak
 * Credits): GET lists them, PUT { id, ...change } sets a status, a company
 * or the two match scores for one application.
 *
 * 404 before anything else while NEXT_PUBLIC_KARAK_CREDITS is off.
 */
export const runtime = "nodejs";

const tracking = makeTracking({ insert: sbInsert, upsert: sbUpsert, insertNew: sbInsertNew, patch: sbPatch, select: sbSelect, remove: sbDelete });
const ROUTE = "api/account/applications/tracking";

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
    return json({ tracking: await tracking.list(user.id) });
  } catch (err) {
    logAccountError(ROUTE, err);
    return json({ error: "server_error" }, 500);
  }
}

export async function PUT(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
    const throttle = await checkRateLimit(`user:${user.id}`, accountLimits.writeByUser);
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const { id, ...rest } = body ?? {};
    const patch = parseTrackingPatch(rest);
    if (typeof id !== "string" || !patch) return json({ error: "bad_request" }, 400);
    const saved = await tracking.set(user.id, id, patch);
    return saved ? json({ tracking: saved }) : json({ error: "not_found" }, 404);
  } catch (err) {
    logAccountError(ROUTE, err);
    return json({ error: "server_error" }, 500);
  }
}
