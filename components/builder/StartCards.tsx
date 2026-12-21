"use client";

import type { Ref } from "react";
import { Icon } from "./Icon";
import type { StartPath, StartPathId } from "../../lib/startPaths";

/**
 * The three ways to start, as cards on the first screen (guided start,
 * 2026-12-21). Shown only to someone whose CV is still empty; everyone else
 * keeps the two quiet import rows.
 *
 * Each card is a real button. Import is drawn first and stronger, and that
 * is the whole of the nudge: all three are the same size, none is hidden,
 * pre-selected or greyed, and the form sits under the cards the whole time,
 * so nobody has to choose a card to start typing. Words: lib/startPaths.ts.
 */
const ICONS: Record<StartPathId, "upload" | "sparkle" | "edit"> = {
  import: "upload",
  describe: "sparkle",
  hand: "edit",
};

export const StartCards = ({
  paths,
  onPick,
  importRef,
}: {
  paths: readonly StartPath[];
  onPick: (id: StartPathId) => void;
  /** The import card takes the keyboard when the visitor came to upload. */
  importRef?: Ref<HTMLButtonElement>;
}) => (
  <section aria-labelledby="start-cards-title" data-testid="start-cards">
    <h2 id="start-cards-title" className="ff-start-title">
      How would you like to start?
    </h2>
    <p className="ff-start-sub">
      All three lead to the same CV, and you can change your mind at any time.
    </p>
    <div className="ff-start-grid" data-count={paths.length}>
      {paths.map((p) => (
        <button
          key={p.id}
          type="button"
          ref={p.id === "import" ? importRef : undefined}
          className={p.primary ? "ff-start-card ff-start-card--primary" : "ff-start-card"}
          data-start-path={p.id}
          // The describe checks find the way in by this name, card or row.
          data-testid={p.id === "describe" ? "describe-entry" : undefined}
          onClick={() => onPick(p.id)}
        >
          <span className="ff-start-card-head">
            <span className="ff-start-card-icon" aria-hidden>
              <Icon name={ICONS[p.id]} size={15} />
            </span>
            <span className="ff-start-card-title">{p.title}</span>
          </span>
          <span className="ff-start-card-outcome">{p.outcome}</span>
          <span className="ff-start-card-time">{p.time}</span>
          <span className="ff-start-card-note">{p.note}</span>
        </button>
      ))}
    </div>
  </section>
);
