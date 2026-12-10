import type { TemplateBadge } from "../../lib/templates";

// Tone → pill styling, shared by the picker grid cards and the full-screen
// preview modal so the two never drift. Emphasis hierarchy (filled accent >
// soft green > quiet grey) does the guiding: "Recommended" anchors the eye,
// "ATS-Friendly" reassures, "Design-led" recedes. Each pill is a self-contained
// light/filled chip, so it stays legible on both the white card and the dark
// modal overlay.
const BADGE_TONE_STYLE: Record<
  TemplateBadge["tone"],
  { background: string; color: string; border: string }
> = {
  recommended: {
    background: "var(--ff-accent)",
    color: "#fff",
    border: "1px solid var(--ff-accent)",
  },
  ats: {
    background: "var(--ff-accent-soft)",
    color: "var(--ff-accent)",
    border: "1px solid color-mix(in srgb, var(--ff-accent) 30%, transparent)",
  },
  neutral: {
    background: "var(--ff-paper)",
    color: "var(--ff-muted)",
    border: "1px solid var(--ff-line)",
  },
  new: {
    background: "#E7EEFB",
    color: "#1D4ED8",
    border: "1px solid rgba(29,78,216,0.30)",
  },
};

export const TemplateBadges = ({
  badges,
  direction = "column",
}: {
  badges?: TemplateBadge[];
  direction?: "row" | "column";
}) => {
  if (!badges || badges.length === 0) return null;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: direction,
        alignItems: "flex-start",
        flexWrap: direction === "row" ? "wrap" : "nowrap",
        gap: direction === "row" ? 8 : 5,
      }}
    >
      {badges.map((b) => (
        <span
          key={b.label}
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 9,
            padding: "3px 8px",
            borderRadius: 999,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            ...BADGE_TONE_STYLE[b.tone],
          }}
        >
          {b.label}
        </span>
      ))}
    </div>
  );
};

// ── One tag (grid cards) ───────────────────────────────────────────────────
// The card shows a SINGLE badge, the highest in TONE_PRIORITY, as a pill in a
// row of its own above the thumbnail. Until 2026-12-10 it was a diagonal
// ribbon across the card's top-right corner, which lay over the thumbnail
// exactly where most templates print the photo (detail sweep F12): the one
// thing a person choosing a template with a photo looks for was the one thing
// hidden. A badge on a card may never be drawn on top of the thumbnail.
const TONE_PRIORITY: TemplateBadge["tone"][] = [
  "recommended",
  "new",
  "ats",
  "neutral",
];

/** The height the tag row takes, so a card without a badge lines up too. */
export const TEMPLATE_TAG_ROW_HEIGHT = 20;

export const TemplateTag = ({ badges }: { badges?: TemplateBadge[] }) => {
  const top =
    badges && badges.length > 0
      ? (TONE_PRIORITY.map((t) => badges.find((b) => b.tone === t)).find(Boolean) ??
        badges[0])
      : null;
  return (
    <div
      data-template-tag
      aria-hidden="true"
      style={{
        height: TEMPLATE_TAG_ROW_HEIGHT,
        marginBottom: 6,
        padding: "0 2px",
        display: "flex",
        alignItems: "center",
      }}
    >
      {top && (
        <span
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 9,
            lineHeight: 1,
            padding: "4px 8px",
            borderRadius: 999,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            ...BADGE_TONE_STYLE[top.tone],
          }}
        >
          {top.label}
        </span>
      )}
    </div>
  );
};
