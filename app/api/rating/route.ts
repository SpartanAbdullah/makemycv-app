import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { checkRateLimit, getClientIp, makeLimiter } from "@/lib/server/rateLimit";
import { sbInsert, sbPatch, sbSelect, supabaseConfigured } from "@/lib/server/supabase";
import { hashToken, newToken, tokenMatches } from "@/lib/server/tokens";
import { preflight, withCors } from "@/lib/server/cors";
import { RATING_LIMITS, parseRatingFollowUp, parseRatingSubmit, tagsForStars } from "@/lib/feedback/rating";
import { logRouteError } from "@/lib/server/logRouteError";

/**
 * Ratings (2026-10-24).
 *   POST  { stars, surface }                      → { id, token }   one-tap score
 *   PATCH { id, token, tags }                     → { ok }          tapped reasons, as often as they change
 *   PATCH { id, token, quote, quoteConsent, … }   → { ok }          optional typed line, once
 *
 * Both follow-ups need the token the POST returned and stop working 24 hours
 * after the score. Reasons (2026-12-08) can be sent again while the person is
 * still tapping; the typed line spends the token, so it is one edit only.
 * Reasons that do not fit the score (a "liked" on a 2) are dropped here, and
 * a line after a score below 4 is never marked as quotable.
 *
 * No IP is stored. The per-IP limiter runs in KV with its own prefix and the
 * IP never reaches the database. Country comes from Vercel's edge header
 * (two letters), which is all the summary needs.
 */

export const runtime = "nodejs";

const limits = {
  daily: makeLimiter({ limiter: Ratelimit.slidingWindow(6, "24 h"), prefix: "mmcv_rate_daily" }),
  burst: makeLimiter({ limiter: Ratelimit.slidingWindow(3, "60 s"), prefix: "mmcv_rate_burst" }),
};
// The follow-up is already tied to one rating by its token; this only stops
// one caller from hammering the database with it.
const followUpLimits = {
  daily: makeLimiter({ limiter: Ratelimit.slidingWindow(40, "24 h"), prefix: "mmcv_rate_more_daily" }),
  burst: makeLimiter({ limiter: Ratelimit.slidingWindow(10, "60 s"), prefix: "mmcv_rate_more_burst" }),
};

const json = (request: Request, body: unknown, status = 200) =>
  withCors(request, NextResponse.json(body, { status }));

export function OPTIONS(request: Request) {
  return preflight(request);
}

export async function POST(request: Request) {
  try {
    if (!supabaseConfigured()) return json(request, { error: "unavailable" }, 503);
    const ip = getClientIp(request);
    const throttle = await checkRateLimit(ip, limits);
    if (!throttle.allowed) return json(request, { error: "rate_limited" }, 429);

    const body = await request.json().catch(() => null);
    const req = parseRatingSubmit(body);
    if (!req) return json(request, { error: "bad_request" }, 400);

    const token = newToken();
    const row = await sbInsert<{ id: string }>(
      "ratings",
      {
        stars: req.stars,
        surface: req.surface,
        country: request.headers.get("x-vercel-ip-country")?.slice(0, 2).toUpperCase() || null,
        edit_token_hash: hashToken(token),
      },
      "id",
    );
    return json(request, { id: row.id, token });
  } catch (err) {
    logRouteError("api/rating POST", err);
    return json(request, { error: "server_error" }, 500);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!supabaseConfigured()) return json(request, { error: "unavailable" }, 503);
    const throttle = await checkRateLimit(getClientIp(request), followUpLimits);
    if (!throttle.allowed) return json(request, { error: "rate_limited" }, 429);

    const body = await request.json().catch(() => null);
    const req = parseRatingFollowUp(body);
    if (!req) return json(request, { error: "bad_request" }, 400);

    const rows = await sbSelect<{ id: string; created_at: string; stars: number; edit_token_hash: string | null }>(
      "ratings",
      `id=eq.${req.id}&select=id,created_at,stars,edit_token_hash`,
    );
    const row = rows[0];
    if (!row || !tokenMatches(req.token, row.edit_token_hash)) return json(request, { error: "forbidden" }, 403);
    if (Date.now() - Date.parse(row.created_at) > RATING_LIMITS.quoteWindowMs) return json(request, { error: "expired" }, 410);

    const patch: Record<string, unknown> = {};
    if (req.tags) patch.tags = tagsForStars(req.tags, row.stars);
    if (req.quote) {
      // Only a happy rating can be offered for quoting; a line after a low
      // score is a note to the team, whatever the request says.
      const quotable = req.quoteConsent && row.stars >= 4;
      patch.quote = req.quote;
      patch.quote_consent = quotable;
      patch.display_name = quotable && req.displayName ? req.displayName : null;
      patch.display_role = quotable && req.displayRole ? req.displayRole : null;
      // One typed line only: the token is spent.
      patch.edit_token_hash = null;
    }
    try {
      await sbPatch("ratings", `id=eq.${req.id}`, patch, "id");
    } catch (err) {
      // A database that has not had 20261208_rating_tags.sql applied refuses
      // the unknown column. The typed line must not be lost with it: save
      // the rest. Reasons on their own have nothing else to save.
      const rest = { ...patch };
      delete rest.tags;
      if (!("tags" in patch) || Object.keys(rest).length === 0) throw err;
      logRouteError("api/rating PATCH tags", err);
      await sbPatch("ratings", `id=eq.${req.id}`, rest, "id");
    }
    return json(request, { ok: true });
  } catch (err) {
    logRouteError("api/rating PATCH", err);
    return json(request, { error: "server_error" }, 500);
  }
}
