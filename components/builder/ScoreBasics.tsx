import { Icon } from "./Icon";
import type { ScoreReadiness } from "../../lib/scoreReadiness";

/**
 * The four basics a CV needs before its score is shown (guided start,
 * 2026-12-21; lib/scoreReadiness.ts). Drawn in the score chip's panel and on
 * the Review step in place of the number. A list of what is in the CV, never
 * a verdict, and it stops nothing.
 */
export const ScoreBasics = ({ readiness }: { readiness: ScoreReadiness }) => (
  <div data-testid="score-basics">
    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--ff-ink-2)" }}>
      Your CV score appears when these {readiness.total} are in. Before that a
      number would say little.
    </p>
    <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 7 }}>
      {readiness.basics.map((b) => (
        <li
          key={b.key}
          data-done={b.done ? "true" : "false"}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            lineHeight: 1.4,
            color: b.done ? "var(--ff-accent-dark)" : "var(--ff-ink-2)",
          }}
        >
          {b.done ? (
            <Icon name="check" size={14} />
          ) : (
            <span
              aria-hidden
              style={{ width: 10, height: 10, margin: "0 2px", borderRadius: "50%", border: "1.5px solid var(--ff-line-strong)", flexShrink: 0 }}
            />
          )}
          <span>
            {b.label}
            <span className="sr-only">{b.done ? " (added)" : " (not added yet)"}</span>
          </span>
        </li>
      ))}
    </ul>
  </div>
);
