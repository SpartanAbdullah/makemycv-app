"use client";

import { countPlaceholders, resolvePlaceholders, splitPlaceholders } from "../../lib/ai/placeholders";

/**
 * AI-written text with a small "How many?" box where each figure belongs
 * (seniority layer, 2026-12). The suggestion can be accepted whether or not
 * the boxes are filled: a filled box puts the person's own number in, an
 * empty one takes the number phrase out (lib/ai/placeholders.ts,
 * resolvePlaceholders). The AI never supplies the figure.
 */
export const NumberFills = ({
  text,
  fills,
  onChange,
  label = "How many?",
}: {
  text: string;
  fills: readonly string[];
  onChange: (fills: string[]) => void;
  label?: string;
}) => {
  const parts = splitPlaceholders(text);
  // The n-th box belongs to the n-th placeholder.
  const boxOf = parts.map((_, i) => parts.slice(0, i).filter((p) => p.placeholder).length);
  return (
    <>
      {parts.map((part, i) => {
        if (!part.placeholder) return <span key={i}>{part.text}</span>;
        const index = boxOf[i];
        return (
          <input
            key={i}
            className="ff-number-fill"
            inputMode="decimal"
            autoComplete="off"
            placeholder={label}
            aria-label={`${label} Optional: leave empty to drop the number.`}
            value={fills[index] ?? ""}
            // A click in the box must not tick or untick the card around it.
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const next = Array.from({ length: countPlaceholders(text) }, (_, j) => fills[j] ?? "");
              next[index] = e.target.value.replace(/[^\d.,\s]/g, "").slice(0, 12);
              onChange(next);
            }}
          />
        );
      })}
    </>
  );
};

/** How many of a text's boxes are still empty. */
export const emptyFills = (text: string, fills: readonly string[]) =>
  Array.from({ length: countPlaceholders(text) }, (_, i) => (fills[i] ?? "").trim()).filter((v) => !v).length;

/**
 * What the sentence will read with the empty boxes left empty. Drawn from
 * the values, so it is there from the start and nothing appears on blur.
 */
export const WithoutNumberNote = ({ text, fills }: { text: string; fills: readonly string[] }) =>
  emptyFills(text, fills) === 0 ? null : (
    <p className="ff-number-fill-note" data-testid="without-number-note">
      Add your own figure if you know it. Left empty, this will read:{" "}
      <span className="ff-number-fill-preview">&ldquo;{resolvePlaceholders(text, fills)}&rdquo;</span>
    </p>
  );
