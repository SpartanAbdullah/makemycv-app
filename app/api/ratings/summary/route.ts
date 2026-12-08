import { NextResponse } from "next/server";
import { sbSelect, supabaseConfigured } from "@/lib/server/supabase";
import { countLiked, type RatingSummary } from "@/lib/feedback/rating";
import { logRouteError } from "@/lib/server/logRouteError";

/**
 * Public, cached summary for the marketing site (2026-10-24): how many stars,
 * the average, the quotes a human has approved and, since 2026-12-08, how
 * often each "what did you like?" reason was tapped by people who gave 4 or
 * 5. Nothing per-user, nothing identifying beyond the first name + role the
 * person chose to attach. Cached at the edge for an hour; the site also
 * revalidates hourly.
 */

export const runtime = "nodejs";

const EMPTY: RatingSummary = { count: 0, average: 0, quotes: [], liked: [], likedFrom: 0 };

type StarRow = { stars: number; tags?: unknown };

/**
 * The scores, with their reasons where the database has them. A project that
 * has not had `20261208_rating_tags.sql` applied answers 400 for the unknown
 * column; the count and the average must not disappear from the home page
 * because of that, so the scores are read again without it.
 */
async function readStars(): Promise<StarRow[]> {
  try {
    return await sbSelect<StarRow>("ratings", "select=stars,tags&order=created_at.desc&limit=5000");
  } catch (err) {
    logRouteError("api/ratings/summary tags", err);
    return sbSelect<StarRow>("ratings", "select=stars&order=created_at.desc&limit=5000");
  }
}

export async function GET() {
  const headers = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };
  if (!supabaseConfigured()) return NextResponse.json(EMPTY, { headers });
  try {
    const [stars, quotes] = await Promise.all([
      readStars(),
      sbSelect<{ quote: string; display_name: string | null; display_role: string | null }>(
        "ratings",
        "select=quote,display_name,display_role&approved_at=not.is.null&quote_consent=eq.true&quote=not.is.null&order=approved_at.desc&limit=6",
      ),
    ]);
    const count = stars.length;
    const average = count ? Math.round((stars.reduce((a, r) => a + r.stars, 0) / count) * 10) / 10 : 0;
    const { liked, from } = countLiked(stars);
    const body: RatingSummary = {
      count,
      average,
      liked,
      likedFrom: from,
      quotes: quotes.map((q) => ({ quote: q.quote, name: q.display_name ?? "", role: q.display_role ?? "" })),
    };
    return NextResponse.json(body, { headers });
  } catch (err) {
    logRouteError("api/ratings/summary", err);
    return NextResponse.json(EMPTY, { headers: { "Cache-Control": "no-store" } });
  }
}
