import type { CSSProperties, ReactNode } from "react";
import { ProPlay } from "./ProPlay";
import { Lit } from "./ProThreadLine";
import s from "./pro.module.css";

/**
 * The picture of MakeMyCV Pro (23 Dec 2026, byte-identical in both repos):
 * the words of a job ad on the left, the lines of a CV on the right, and a
 * gold thread from each word to the line that shows it. A word the CV does
 * not show gets a broken grey thread and is left out.
 *
 * How the ends meet with no measuring: the words share the height equally and
 * the lines share it by `weight` (fr rows keep their proportion whatever the
 * text does), so both ends of every thread are known in per cent.
 *
 *   play="load"  lights up once as the page opens (/pro, above the fold)
 *   play="view"  lights up once when scrolled to
 */
export type LoomRow = { key: string; asks: readonly string[]; before?: ReactNode; after?: string; marks?: readonly string[]; missing?: string; weight?: number };

/** When a thread starts, and how long until it is seen to touch the line. A word is lit, and a knot tied, only then. */
const starts = (i: number) => 0.35 + i * 0.22;
const ARRIVES = 0.45;
const at = (seconds: number) => `${seconds.toFixed(2)}s`;

export function ProLoom({
  asks,
  rows,
  asksLabel,
  heads,
  play,
  compact = false,
}: {
  asks: readonly string[];
  rows: readonly LoomRow[];
  asksLabel: string;
  heads: readonly [string, string];
  play: "load" | "view";
  compact?: boolean;
}) {
  const weights = rows.map((r) => r.weight ?? 1);
  const total = weights.reduce((a, b) => a + b, 0);
  const startY = (i: number) => ((i + 0.5) / asks.length) * 100;
  const endY = (row: number, slot: number, of: number) => {
    const from = weights.slice(0, row).reduce((a, b) => a + b, 0);
    // Several words on one line arrive a little apart, not on one point.
    return ((from + weights[row] * (0.5 + (slot - (of - 1) / 2) * 0.16)) / total) * 100;
  };
  const threads = rows.flatMap((row, r) => row.asks.map((ask, slot) => ({ ask, row: r, missing: Boolean(row.missing), y1: startY(asks.indexOf(ask)), y2: endY(r, slot, row.asks.length) })));
  threads.sort((a, b) => a.y1 - b.y1);
  const litAt = (row: number) => at(Math.max(...threads.map((t, i) => (t.row === row ? starts(i) : 0))) + ARRIVES);
  return (
    <div className={`${s.loom} ${compact ? s.loomSmall : ""}`} data-light={play === "load" ? "play" : undefined} data-pro-loom>
      {play === "view" && <ProPlay />}
      <p className={s.loomHeadAsks}>{heads[0]}</p>
      <p className={s.loomHeadLines}>{heads[1]}</p>
      <ul className={s.loomAsks} style={{ gridTemplateRows: `repeat(${asks.length}, 1fr)` }} aria-label={asksLabel}>
        {asks.map((ask) => (
          <li key={ask}>
            <b className={rows.some((r) => r.missing && r.asks.includes(ask)) ? `${s.chip} ${s.chipMissing}` : s.chip}>{ask}</b>
          </li>
        ))}
      </ul>
      <div className={s.loomThreads} aria-hidden="true">
        {threads.map((t, i) => (
          <svg key={t.ask} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ animationDelay: at(starts(i)) }}>
            <path className={t.missing ? s.threadMissing : s.thread} d={`M0 ${t.y1} C55 ${t.y1} 45 ${t.y2} 100 ${t.y2}`} vectorEffect="non-scaling-stroke" />
          </svg>
        ))}
        {threads.map((t, i) => (
          <i key={t.ask} className={t.missing ? s.knotMissing : s.knot} style={{ top: `${t.y2}%`, animationDelay: at(starts(i) + ARRIVES) }} />
        ))}
      </div>
      <ul className={s.loomLines} style={{ gridTemplateRows: weights.map((w) => `${w}fr`).join(" ") }}>
        {rows.map((row, r) => (
          <li key={row.key} className={row.missing ? s.lineMissing : undefined} style={{ "--lit": litAt(r) } as CSSProperties}>
            {row.before && (
              <p className={s.lineBefore}>
                <span className={compact ? s.srOnly : undefined}>Before: </span>
                {row.before}
              </p>
            )}
            {row.after && (
              <p className={s.lineAfter}>
                <span className={s.srOnly}>After: </span>
                <Lit line={row.after} asks={row.marks ?? row.asks} />
              </p>
            )}
            {row.missing && <p className={s.lineAfter}>{row.missing}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
