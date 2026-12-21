import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { clearSessionCookie, currentUser, json, notFound } from "@/lib/server/accountHttp";
import { credits, logCreditsError } from "@/lib/server/creditsHttp";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * GET: the signed-in person's recent credit activity, for the dashboard:
 * what kind of line, how many credits, what a spend paid for, and when.
 * No payment or generation id leaves the server.
 * 404 before anything else while NEXT_PUBLIC_KARAK_CREDITS is off.
 */
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  try {
    if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
    const user = await currentUser(request);
    if (!user) return clearSessionCookie(json({ error: "signed_out" }, 401));
    return json({ activity: await credits.activity(user.id) });
  } catch {
    logCreditsError("api/credits/activity", "server_error");
    return json({ error: "server_error" }, 500);
  }
}
