/**
 * Badge tones drive both meaning and color in the template picker:
 *  - "recommended": filled accent, highest emphasis — the safe default we
 *    steer the indecisive majority toward (only ONE template should carry it).
 *  - "ats": green, reassures the #1 user fear ("will a bot reject my CV?").
 *    Only honest for genuinely single-column, parseable layouts.
 *  - "neutral": quiet grey for design-led (two-column) templates.
 *  - "new": pale gold "New" tag for freshly-added templates, as on the website.
 *
 * The types live here, not in index.tsx, so a lib test can import them
 * (lib tests cannot import .tsx).
 */
export type TemplateBadgeTone = "recommended" | "ats" | "neutral" | "new";
export type TemplateBadge = { label: string; tone: TemplateBadgeTone };

/** The two tones that say how the page is built: one column or two. */
export const STRUCTURAL_TONES: readonly TemplateBadgeTone[] = ["ats", "neutral"];

/** Extra tags, most important first. A card draws at most one of them. */
const HIGHLIGHT_TONES: readonly TemplateBadgeTone[] = ["recommended", "new"];

/**
 * What a picker card draws: the structural badge (ATS-Friendly or
 * Design-led) on every card, and one extra tag (Recommended, else New)
 * beside it. Until 2026-12 the card drew a single badge by priority, so
 * "New" and "Recommended" hid the structural one on eight of fourteen cards.
 */
export const pickerBadges = (
  badges?: readonly TemplateBadge[],
): { structural?: TemplateBadge; highlight?: TemplateBadge } => {
  if (!badges || badges.length === 0) return {};
  return {
    structural: badges.find((b) => STRUCTURAL_TONES.includes(b.tone)),
    highlight: HIGHLIGHT_TONES.map((t) => badges.find((b) => b.tone === t)).find(
      Boolean,
    ),
  };
};
