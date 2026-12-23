import type { NextResponse } from "next/server";
import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { currentUser, json, notFound, sessionToken } from "@/lib/server/accountHttp";
import { logCreditsError, memberOf } from "@/lib/server/creditsHttp";
import { NOT_A_MEMBER } from "@/lib/server/member";
import { SITE_ORIGIN } from "@/lib/server/origins";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * GET: is the person behind this session a MakeMyCV Pro member, and how many
 * credits are left. One word and one number, for the Pro pill in the menus of
 * this app and of www: no name, no address, no id, no date.
 * 404 before anything else while NEXT_PUBLIC_KARAK_CREDITS is off.
 *
 * Every page of www asks this for every visitor while Pro is open, so the
 * ordinary answer (no session cookie) reads nothing at all. It asks no payment
 * provider and changes nothing, the cookie included: /api/credits does that.
 *
 * www is another origin of the same site, so the browser sends the SameSite=Lax
 * cookie and needs this server's word before it lets the page read the answer.
 * That word is given to www by name and to nobody else.
 */
export const runtime = "nodejs";

const forSite = (request: Request, res: NextResponse): NextResponse => {
  res.headers.set("Vary", "Origin");
  if (request.headers.get("origin") === SITE_ORIGIN) {
    res.headers.set("Access-Control-Allow-Origin", SITE_ORIGIN);
    res.headers.set("Access-Control-Allow-Credentials", "true");
  }
  return res;
};

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  if (!sessionToken(request) || !supabaseConfigured()) return forSite(request, json(NOT_A_MEMBER));
  try {
    const user = await currentUser(request);
    return forSite(request, json(user ? await memberOf(user.id) : NOT_A_MEMBER));
  } catch {
    logCreditsError("api/member", "server_error");
    return forSite(request, json({ error: "server_error" }, 500));
  }
}
