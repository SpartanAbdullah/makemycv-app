/**
 * Ratings (2026-10-24): a one-tap score after a success moment. Since
 * 2026-12-08 the score is followed by tap-only reasons ("what did you like?"
 * / "what went wrong?") and an OPTIONAL line the person may type. Pure
 * parsers shared by the route handler and the unit tests; no I/O here.
 *
 * Privacy: a score and its reasons are anonymous (stars, reasons, surface,
 * country, timestamp). A typed line becomes personal data only when the user
 * adds a name, and it is shown on makemycv.ae only if `quote_consent` is true
 * AND a human has set `approved_at` in the database. There is no automatic
 * publication path. A line typed after a low score is never offered for
 * quoting: it is a note to the team.
 */

export const RATING_SURFACES = ["post_export", "post_checker", "cover_letter"] as const;
export type RatingSurface = (typeof RATING_SURFACES)[number];

export type Stars = 1 | 2 | 3 | 4 | 5;

/**
 * The reasons a person can tap. Ids are stored (`ratings.tags`), labels are
 * copy: change a label freely, never reuse an id for a different meaning.
 * `like_*` are offered after 4 or 5, `fix_*` after 1 to 3; the route drops
 * any id from the wrong side, so the public "what people liked" count can
 * only ever come from people who were happy.
 */
export const RATING_TAGS = {
  like_easy: "Easy to use",
  like_templates: "The templates",
  like_free: "It's free",
  like_uae: "UAE details",
  like_score: "The score and tips",
  like_fast: "Quick to finish",
  like_clear: "Clear report",
  like_fixes: "Useful fixes",
  fix_hard: "Hard to use",
  fix_templates: "The templates",
  fix_download: "The download",
  fix_import: "Importing my CV",
  fix_missing: "Something is missing",
  fix_slow: "Too slow",
  fix_score: "The score felt wrong",
  fix_unclear: "Hard to understand",
} as const;
export type RatingTag = keyof typeof RATING_TAGS;

const isRatingTag = (v: unknown): v is RatingTag =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(RATING_TAGS, v);

/** Which side of the question a score gets: liked (4 to 5) or to fix (1 to 3). */
export const tagSideFor = (stars: number): "like" | "fix" => (stars >= 4 ? "like" : "fix");

const CHIPS: Record<RatingSurface, { like: readonly RatingTag[]; fix: readonly RatingTag[] }> = {
  post_export: {
    like: ["like_easy", "like_templates", "like_free", "like_uae", "like_score", "like_fast"],
    fix: ["fix_hard", "fix_templates", "fix_download", "fix_import", "fix_missing", "fix_slow"],
  },
  post_checker: {
    like: ["like_clear", "like_fixes", "like_free", "like_fast", "like_easy"],
    fix: ["fix_score", "fix_unclear", "fix_missing", "fix_slow", "fix_hard"],
  },
  cover_letter: {
    like: ["like_easy", "like_free", "like_fast"],
    fix: ["fix_hard", "fix_missing", "fix_slow"],
  },
};

/** The chips to draw for this score on this screen, in order. */
export function chipsFor(surface: RatingSurface, stars: number): { id: RatingTag; label: string }[] {
  return CHIPS[surface][tagSideFor(stars)].map((id) => ({ id, label: RATING_TAGS[id] }));
}

export const RATING_LIMITS = {
  quote: 280,
  displayName: 40,
  displayRole: 60,
  /** Most reasons kept on one rating. */
  tags: 8,
  /** How long after the score the reasons and the line may still be attached. */
  quoteWindowMs: 24 * 60 * 60 * 1000,
} as const;

export type RatingSubmit = { stars: Stars; surface: RatingSurface };

/**
 * What may follow a score. `tags` and `quote` are each optional but one of
 * them must be there: `tags: null` means "not sent, leave as stored", an
 * empty list means the person un-tapped everything.
 */
export type RatingFollowUp = {
  id: string;
  token: string;
  tags: RatingTag[] | null;
  quote: string;
  quoteConsent: boolean;
  displayName: string;
  displayRole: string;
};

const clip = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRatingSubmit(raw: unknown): RatingSubmit | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const stars = Number(r.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return null;
  const surface = typeof r.surface === "string" ? r.surface : "";
  if (!(RATING_SURFACES as readonly string[]).includes(surface)) return null;
  return { stars: stars as Stars, surface: surface as RatingSurface };
}

/** Known ids only, each once, in the order sent, at most RATING_LIMITS.tags. */
export function parseRatingTags(raw: unknown): RatingTag[] | null {
  if (!Array.isArray(raw)) return null;
  const out: RatingTag[] = [];
  for (const v of raw) {
    if (isRatingTag(v) && !out.includes(v)) out.push(v);
    if (out.length === RATING_LIMITS.tags) break;
  }
  return out;
}

export function parseRatingFollowUp(raw: unknown): RatingFollowUp | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && UUID_RE.test(r.id) ? r.id.toLowerCase() : "";
  const token = typeof r.token === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(r.token) ? r.token : "";
  const tags = parseRatingTags(r.tags);
  const quote = clip(r.quote, RATING_LIMITS.quote);
  if (!id || !token || (!quote && tags === null)) return null;
  return {
    id,
    token,
    tags,
    quote,
    quoteConsent: r.quoteConsent === true,
    displayName: clip(r.displayName, RATING_LIMITS.displayName),
    displayRole: clip(r.displayRole, RATING_LIMITS.displayRole),
  };
}

/** The reasons that fit the score they are attached to; the rest are dropped. */
export function tagsForStars(tags: readonly RatingTag[], stars: number): RatingTag[] {
  const prefix = `${tagSideFor(stars)}_`;
  return tags.filter((t) => t.startsWith(prefix));
}

export type LikedCount = { id: RatingTag; label: string; count: number };

/**
 * "What people liked", for the public summary: how many happy ratings carry
 * each reason, most common first, and how many happy ratings carry any reason
 * at all (`from`, the base for a percentage). Rows with a score below 4 and
 * ids that are not `like_*` count for nothing.
 */
export function countLiked(rows: readonly { stars: number; tags?: unknown }[]): { liked: LikedCount[]; from: number } {
  const counts = new Map<RatingTag, number>();
  let from = 0;
  for (const row of rows) {
    if (row.stars < 4) continue;
    const tags = tagsForStars(parseRatingTags(row.tags) ?? [], row.stars);
    if (tags.length === 0) continue;
    from += 1;
    for (const t of tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const liked = [...counts.entries()]
    .map(([id, count]) => ({ id, label: RATING_TAGS[id], count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { liked, from };
}

/** Public summary shape served to the marketing site. */
export type RatingSummary = {
  count: number;
  average: number; // 1 decimal
  quotes: { quote: string; name: string; role: string }[];
  /** Reasons tapped by people who gave 4 or 5, most common first. */
  liked: LikedCount[];
  /** How many 4 and 5 ratings carry at least one reason. */
  likedFrom: number;
};

/** Below this, an average is noise, not proof. The site hides the number. */
export const RATING_DISPLAY_MIN = 25;
