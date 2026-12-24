import type { TemplateBadge } from "../../lib/templates";
import { pickerBadges } from "../../lib/templates/badges";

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
    background: "var(--ff-gold-soft)",
    color: "var(--ff-gold-deep)",
    border: "1px solid color-mix(in srgb, var(--ff-gold-deep) 30%, transparent)",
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
            fontSize: 10,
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

// ── Tag row (grid cards) ───────────────────────────────────────────────────
// The card draws its badges as pills in a row of their own above the
// thumbnail: the STRUCTURAL badge (ATS-Friendly or Design-led) on every card,
// because that is what a visitor is choosing between, and one extra tag
// (Recommended, else New) after it. See `pickerBadges`.
//
// Two rules meet here, and both hold:
//  - Until 2026-12 the card showed a single badge by priority, and New or
//    Recommended hid the structural one on eight of the fourteen cards.
//  - Until 2026-12-10 the badge was a diagonal ribbon across the card's
//    top-right corner, which lay over the thumbnail exactly where most
//    templates print the photo (detail sweep F12). A badge on a card may
//    never be drawn on top of the thumbnail.
//
// On a wide card the two pills sit side by side. On a narrow one (a phone's
// two-up grid) they cannot: "ATS-Friendly" and "Recommended" together are
// wider than the card. There the row is two pills tall on EVERY card, the
// extra tag under the structural one, so the thumbnails still line up across
// a grid row. The switch is a container query on the card, which must be
// `container-type: inline-size`; the rule lives in `TEMPLATE_TAG_CSS` and the
// picker prints it once.

/** The height of one pill, and of the row on a wide card. */
export const TEMPLATE_TAG_ROW_HEIGHT = 20;
const TAG_GAP = 4;
/** Below this card content width the two pills stack. The widest pair
    ("ATS-Friendly" + "Recommended") measures about 206px side by side. */
export const TEMPLATE_TAG_STACK_BELOW = 216;

export const TEMPLATE_TAG_CSS = `
  .ff-template-tags {
    height: ${TEMPLATE_TAG_ROW_HEIGHT}px;
    margin-bottom: 6px;
    padding: 0 2px;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: ${TAG_GAP}px;
  }
  @container (max-width: ${TEMPLATE_TAG_STACK_BELOW - 1}px) {
    .ff-template-tags {
      height: ${TEMPLATE_TAG_ROW_HEIGHT * 2 + TAG_GAP}px;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-start;
    }
  }
`;

export const TemplateTag = ({ badges }: { badges?: TemplateBadge[] }) => {
  const { structural, highlight } = pickerBadges(badges);
  // A template with no structural badge (none today; badges.test.ts guards
  // it) still shows its one tag.
  const tags = [structural, highlight].filter(
    (b): b is TemplateBadge => Boolean(b),
  );
  return (
    <div data-template-tag aria-hidden="true" className="ff-template-tags">
      {tags.map((b) => (
        <span
          key={b.label}
          data-tone={b.tone}
          style={{
            flex: "none",
            boxSizing: "border-box",
            height: TEMPLATE_TAG_ROW_HEIGHT,
            display: "inline-flex",
            alignItems: "center",
            fontFamily: "var(--font-body)",
            fontSize: 10,
            lineHeight: 1,
            padding: "0 8px",
            borderRadius: 999,
            fontWeight: 700,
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
