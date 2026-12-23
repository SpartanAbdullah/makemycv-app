import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { accountLimits, currentUser, json, notFound, sameOrigin } from "@/lib/server/accountHttp";
import { isAdmin, makeAdminRefunds } from "@/lib/server/adminRefunds";
import { logCreditsError } from "@/lib/server/creditsHttp";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert, supabaseConfigured } from "@/lib/server/supabase";

/**
 * The owner's list of refunds owed. GET lists them; POST { id, paid } marks
 * one paid or takes the mark back.
 *
 * Behind the existing sign-in AND the ADMIN_EMAILS list (see
 * lib/server/adminRefunds.ts). Everyone else, signed in or not, gets the
 * 404 of a route that does not exist: the switch off, no session, an
 * address that is not on the list, an empty list. Nothing is logged about
 * who asked.
 */
export const runtime = "nodejs";

const refunds = makeAdminRefunds({ insert: sbInsert, upsert: sbUpsert, insertNew: sbInsertNew, patch: sbPatch, select: sbSelect, remove: sbDelete });

/** The signed-in admin's id, or null. Never throws: a database that is down reads as "not allowed". */
async function admin(request: Request): Promise<string | null> {
  if (!supabaseConfigured()) return null;
  const user = await currentUser(request).catch(() => null);
  return user && isAdmin(user.email) ? user.id : null;
}

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  if (!(await admin(request))) return notFound();
  try {
    return json(await refunds.list());
  } catch {
    logCreditsError("api/admin/refunds", "server_error");
    return json({ error: "server_error" }, 500);
  }
}

export async function POST(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  const who = await admin(request);
  if (!who) return notFound();
  try {
    if (!sameOrigin(request)) return json({ error: "bad_request" }, 403);
    const throttle = await checkRateLimit(`user:${who}`, accountLimits.writeByUser);
    if (!throttle.allowed) return json({ error: "rate_limited" }, 429);
    const body = (await request.json().catch(() => null)) as { id?: unknown; paid?: unknown } | null;
    if (!body || typeof body.paid !== "boolean") return json({ error: "bad_request" }, 400);
    const changed = await refunds.setPaid(body.id, body.paid);
    if (changed === "not_found") return json({ error: changed }, 404);
    return changed === "ok" ? json({ ok: true, ...(await refunds.list()) }) : json({ error: changed }, 409);
  } catch {
    logCreditsError("api/admin/refunds", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
