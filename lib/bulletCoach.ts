// Coaching on a bullet while it is written (Experience 4B, 2026-12-20).
//
// Three things the Experience step can say or offer about ONE bullet, all
// worked out in the browser from the text in the box:
//   - a nudge when the line reads as a duty ("Responsible for…"), does not
//     open with what the person did, or states no figure;
//   - "number chips": a phrase that takes the person's OWN number;
//   - which finding an AI rewrite of the line should be asked for.
// Nothing here blocks anything, and nothing here knows a figure: a number
// reaches the CV only when the person types it.

import { hasQuantifiedMetric, startsWithActionVerb, wordCount } from "./scoreEngine";
import { LONG_BULLET_WORDS, type FixKind } from "./fixRewrite/shared";

/** Below this a line is still being started: saying anything would nag. */
export const NUDGE_MIN_WORDS = 4;

/** Openers that name the job's duties instead of what the person did. */
const DUTY_OPENERS = [
  "responsible for",
  "duties included",
  "duties include",
  "my duties",
  "in charge of",
  "tasked with",
  "worked on",
  "worked with",
  "worked as",
  "helped with",
  "helped to",
  "involved in",
  "assisted with",
  "assisted in",
  "job was to",
  "role was to",
  "role included",
] as const;

export const NUDGE_KINDS = ["duty", "no_verb", "no_figure", "long"] as const;
export type NudgeKind = (typeof NUDGE_KINDS)[number];

export type BulletNudge = {
  kind: NudgeKind;
  /** One sentence about the line. Never repeats more of it than its opening words. */
  message: string;
  /** The finding an AI rewrite is asked for. */
  fix: Exclude<FixKind, "summary">;
};

const clean = (text: string) => text.trim().replace(/^[-•*›\s]+/, "");

/** The duty opener a line starts with, as the person typed it, or null. */
export function dutyOpener(text: string): string | null {
  const t = clean(text);
  const lower = t.toLowerCase();
  const hit = DUTY_OPENERS.find((o) => lower.startsWith(o + " ") || lower === o);
  return hit ? t.slice(0, hit.length) : null;
}

/**
 * What to say about a bullet, or null. One nudge at a time, the most useful
 * first: a duty opener, then no action at the start, then a very long line,
 * then no figure. A line with a blank still to fill ("__") is left alone: the
 * person is in the middle of it.
 */
export function bulletNudge(text: string | undefined): BulletNudge | null {
  const t = clean(text ?? "");
  if (!t || wordCount(t) < NUDGE_MIN_WORDS) return null;
  if (/__|\[your\b|\{\{/.test(t)) return null;
  const opener = dutyOpener(t);
  if (opener) {
    return {
      kind: "duty",
      fix: "action_verbs",
      message: `“${opener}” names the duty. Say what you did instead: start with a word like Handled, Prepared or Led, whichever is true.`,
    };
  }
  if (!startsWithActionVerb(t)) {
    return {
      kind: "no_verb",
      fix: "action_verbs",
      message: "This line does not start with what you did. Recruiters read the first word: start with an action, such as Prepared, Sold or Trained.",
    };
  }
  if (wordCount(t) > LONG_BULLET_WORDS) {
    return { kind: "long", fix: "bullet_length", message: `This line is over ${LONG_BULLET_WORDS} words. One achievement a line reads better.` };
  }
  if (!hasQuantifiedMetric(t)) {
    return {
      kind: "no_figure",
      fix: "metrics",
      message: "No figure yet. If you know one (how many, how often, how much), add it: your own number only.",
    };
  }
  return null;
}

// ── Number chips ────────────────────────────────────────────────────────
// A chip is a question and a phrase with one place for the person's number.
// The phrase is added to the end of the line, before its full stop, and can
// be edited like anything else in the box.

export const NUMBER_CHIPS = [
  { id: "per_day", label: "How many a day?", phrase: (n: string) => `, about ${n} a day` },
  { id: "per_month", label: "How many a month?", phrase: (n: string) => `, about ${n} a month` },
  { id: "team", label: "Team size?", phrase: (n: string) => ` in a team of ${n}` },
  { id: "aed", label: "Worth how much (AED)?", phrase: (n: string) => `, worth AED ${n}` },
  { id: "percent", label: "By what %?", phrase: (n: string) => ` by ${n}%` },
] as const;
export type NumberChipId = (typeof NUMBER_CHIPS)[number]["id"];

/** What the person may type into a chip's box: digits with , . and a k / m / + after them. */
export function cleanNumber(raw: string): string {
  const t = raw.trim().replace(/\s+/g, "");
  return /^\d[\d,.]{0,11}(k|m|\+)?$/i.test(t) ? t.replace(/[.,]+$/, "") : "";
}

/** The line with the chip's phrase and the person's number. Unchanged when the number is not one. */
export function withNumber(text: string, chip: NumberChipId, raw: string): string {
  const n = cleanNumber(raw);
  const def = NUMBER_CHIPS.find((c) => c.id === chip);
  if (!n || !def) return text;
  const t = text.trimEnd();
  const stop = /[.!]$/.test(t) ? t.slice(-1) : "";
  const body = stop ? t.slice(0, -1).trimEnd() : t;
  return `${body}${def.phrase(n)}${stop}`;
}

// ── Starter bullets ─────────────────────────────────────────────────────

/** How many examples the first role shows. */
export const STARTER_COUNT = 3;

/** An example may leave a blank for a figure; it may never state one. */
export const hasInventedFigure = (example: string): boolean => /\d/.test(example);

/** The first few examples that state no figure of their own. */
export const starterExamples = (bank: readonly string[]): string[] => bank.filter((b) => !hasInventedFigure(b)).slice(0, STARTER_COUNT);
