import type { Stars } from "../../lib/feedback/rating";

/**
 * The five faces of the rating ask (2026-12-08). Drawn here rather than typed
 * as emoji so they look the same on every phone and carry the product's own
 * colours: outline while idle, and the mood's colour once hovered or chosen.
 * Decorative: the button around a face carries the label.
 */

export const FACE_LABELS: Record<Stars, string> = {
  1: "Not good",
  2: "Could be better",
  3: "Okay",
  4: "Good",
  5: "Loved it",
};

/** Fill, outline and feature colour of a lit face. Each outline is 3:1 or more on white and on the green tint. */
const MOOD: Record<Stars, { fill: string; line: string; ink: string }> = {
  1: { fill: "#FBEFED", line: "#B43A2E", ink: "#B43A2E" },
  2: { fill: "#FFF5E0", line: "#965D00", ink: "#965D00" },
  3: { fill: "#FBF3E2", line: "#8F6B22", ink: "#8F6B22" },
  4: { fill: "#E7F2EC", line: "#0E7C4A", ink: "#0E7C4A" },
  5: { fill: "#0E7C4A", line: "#0A5C37", ink: "#FFFFFF" },
};
const IDLE = { fill: "#FFFFFF", line: "#8A9188", ink: "#646C61" };

const MOUTH: Record<Stars, string> = {
  1: "M12 25.5 Q18 19.5 24 25.5",
  2: "M12.5 24.5 Q18 21.5 23.5 24.5",
  3: "M12.5 23.5 H23.5",
  4: "M12 22 Q18 27.5 24 22",
  5: "M11 20.5 Q18 30.5 25 20.5 Z",
};

export const RatingFace = ({ stars, lit, size = 36 }: { stars: Stars; lit: boolean; size?: number }) => {
  const c = lit ? MOOD[stars] : IDLE;
  const line = { fill: "none", stroke: c.ink, strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 36 36" style={{ display: "block" }}>
      <circle cx="18" cy="18" r="15.5" fill={c.fill} stroke={c.line} strokeWidth="1.6" />
      {stars === 5 ? (
        <>
          <path d="M10.5 15.5 Q13 12.5 15.5 15.5" {...line} />
          <path d="M20.5 15.5 Q23 12.5 25.5 15.5" {...line} />
          <path d={MOUTH[5]} fill={c.ink} stroke={c.ink} strokeWidth="1.4" strokeLinejoin="round" />
        </>
      ) : (
        <>
          {stars === 1 && (
            <>
              <path d="M10.5 12.5 L15 14" {...line} strokeWidth={1.5} />
              <path d="M25.5 12.5 L21 14" {...line} strokeWidth={1.5} />
            </>
          )}
          <circle cx="13" cy="16" r="1.7" fill={c.ink} />
          <circle cx="23" cy="16" r="1.7" fill={c.ink} />
          <path d={MOUTH[stars]} {...line} />
        </>
      )}
    </svg>
  );
};
