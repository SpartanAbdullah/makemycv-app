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

// ── Picker cards: corner ribbon + flag ───────────────────────────────────
// cvtoolspro-style diagonal ribbon across the card's top-right corner. It
// carries the STRUCTURAL badge (ATS-Friendly or Design-led) on every card,
// because that is what a visitor is choosing between. "Recommended" and
// "New" are drawn as a small flag on the top-left edge. Until 2026-12 the
// card showed a single badge by priority, and New or Recommended hid the
// structural one on eight of the fourteen cards.
// The parent card must be `position: relative; overflow: hidden`, and
// `container-type: inline-size` so the flag can measure the card (below).
const RIBBON_TONE: Record<TemplateBadge["tone"], { bg: string; fg: string }> = {
  recommended: { bg: "var(--ff-accent)", fg: "#ffffff" },
  ats: { bg: "var(--ff-accent)", fg: "#ffffff" },
  neutral: { bg: "#64748B", fg: "#ffffff" },
  new: { bg: "#2563EB", fg: "#ffffff" },
};

const RIBBON_TEXT = {
  fontFamily: "var(--font-body)",
  fontSize: 9.5,
  fontWeight: 700,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
} as const;

/* The diagonal band meets the card's top edge 81px in from the right corner
   and runs away from the flag by one pixel for every pixel further down. On a
   phone the card is about 150 to 165px wide, where "Recommended" (about 100px)
   would run into the band at the usual 12px from the top, so the flag moves
   down by exactly the shortfall and stays at 12px wherever there is room.
   The width is an estimate (0.82em a letter at this weight and tracking, plus
   the padding). `100cqw` is the card's CONTENT width, so the card's own 8px
   padding and 2px border on each side are added back. Without a container
   the unit falls back to the viewport's width and the flag stays at 12px. */
const RIBBON_REACH = 81;
const FLAG_GAP = 6;
const CARD_INSET = 20;
const flagTop = (label: string) =>
  `max(12px, calc(${(label.length * 0.82).toFixed(2)}em + 15px + ${
    FLAG_GAP + RIBBON_REACH - CARD_INSET
  }px - 100cqw))`;

export const TemplateRibbon = ({ badges }: { badges?: TemplateBadge[] }) => {
  const { structural, highlight } = pickerBadges(badges);
  if (!structural && !highlight) return null;
  // A template with no structural badge (none today; badges.test.ts guards
  // it) keeps the old look: its one tag in the corner.
  const corner = structural ?? highlight;
  const flag = structural ? highlight : undefined;
  return (
    <>
      {corner && (
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: 104,
            height: 104,
            overflow: "hidden",
            pointerEvents: "none",
            zIndex: 3,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 18,
              right: -34,
              width: 140,
              transform: "rotate(45deg)",
              textAlign: "center",
              background: RIBBON_TONE[corner.tone].bg,
              color: RIBBON_TONE[corner.tone].fg,
              ...RIBBON_TEXT,
              padding: "4px 0",
              boxShadow: "0 1px 4px rgba(15,23,42,0.28)",
            }}
          >
            {corner.label}
          </span>
        </div>
      )}
      {flag && (
        <span
          style={{
            position: "absolute",
            top: flagTop(flag.label),
            left: 0,
            zIndex: 3,
            pointerEvents: "none",
            background: RIBBON_TONE[flag.tone].bg,
            color: RIBBON_TONE[flag.tone].fg,
            ...RIBBON_TEXT,
            lineHeight: 1.5,
            padding: "3px 8px 3px 7px",
            borderRadius: "0 999px 999px 0",
            whiteSpace: "nowrap",
            boxShadow: "0 1px 4px rgba(15,23,42,0.28)",
          }}
        >
          {flag.label}
        </span>
      )}
    </>
  );
};
