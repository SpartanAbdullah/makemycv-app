/**
 * Placeholder contract for AI-written text (2026-10-24, audit F31 / WP-4).
 *
 * The AI suggestion routes may not invent facts. Where a figure would make a
 * sentence stronger but the user never supplied one, the model writes a
 * placeholder token instead, and the UI refuses to insert text that still
 * carries one. The user fills in the real number; nothing fabricated ever
 * lands on a CV that goes to an employer.
 *
 * `{{number}}` is what the prompts ask for. `[X]` and `[X]%` are tolerated
 * because models produce them spontaneously — treating them as placeholders
 * (rather than letting "[X]%" ship inside a summary) is the safe reading.
 *
 * Pure, dependency-free, and shared by the server routes and the UI.
 */

export const NUMBER_PLACEHOLDER = "{{number}}";

/** Any unresolved placeholder: {{number}}, {{…}}, [X], [x], [X]%. */
export const PLACEHOLDER_RE = /\{\{\s*[a-z][a-z _-]*\s*\}\}|\[\s*x\s*\]/gi;

export function hasPlaceholder(text: string): boolean {
  // The pattern is global, so `test` leaves its position behind. Reset it
  // before AND after: `matchAll` below starts from wherever it was left,
  // and a text with two placeholders lost its first one (2026-12).
  PLACEHOLDER_RE.lastIndex = 0;
  const found = PLACEHOLDER_RE.test(text);
  PLACEHOLDER_RE.lastIndex = 0;
  return found;
}

export function countPlaceholders(text: string): number {
  return (text.match(PLACEHOLDER_RE) ?? []).length;
}

export type TextPart = { text: string; placeholder: boolean };

/**
 * Split text into plain and placeholder runs so the UI can highlight the
 * spots that still need a real figure.
 */
export function splitPlaceholders(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  // A fresh pattern each time: never the shared one's remembered position.
  for (const m of text.matchAll(new RegExp(PLACEHOLDER_RE.source, "gi"))) {
    const start = m.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start), placeholder: false });
    parts.push({ text: m[0], placeholder: true });
    last = start + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), placeholder: false });
  return parts;
}

/**
 * Normalise the variants a model emits ([X], [x], {{ number }}, {{metric}})
 * to the one token the UI explains, so the user sees a single convention.
 */
export function normalizePlaceholders(text: string): string {
  return text.replace(PLACEHOLDER_RE, NUMBER_PLACEHOLDER);
}

/* ── Blanks in the builder's own ready-made text (2026-11, audit A1) ─────────
 *
 * The idea bullets (lib/data/ideaSuggestions.ts) and summary starters
 * (lib/data/summaryStarters.ts) are not AI output, but they follow the same
 * principle: where a figure or a personal detail belongs they leave a blank —
 * "Closed __ new accounts, exceeding target by __%", "[Your role] with __
 * years in [your industry]" — for the user to fill in.
 *
 * The AI path refuses to insert a line that still carries a placeholder. The
 * ready-made path inserted its blanks in one tap and nothing looked at them
 * again, so a CV could be exported reading "Managed a team of __ staff".
 * These helpers let the form and the export dialog see them.
 *
 * Kept apart from PLACEHOLDER_RE on purpose: that one defines what an AI
 * route may emit and what blocks an insert, and widening it would change
 * that contract. BLANK_RE only ever counts and warns.
 *
 * What it matches:
 *   __                    two or more underscores
 *   [your industry]       a bracketed prompt starting with "your"
 *   [domain]              the one bare prompt word the starters use
 *   [Dubai / Abu Dhabi]   a bracketed either-or choice
 * Ordinary bracketed text ("[Confidential]", "[1]") is deliberately not a
 * blank.
 */
export const BLANK_RE =
  /_{2,}|\[\s*(?:your\b[^\]\n]{0,40}|domain|[a-z][a-z ]{0,24}\s\/\s[a-z][a-z ]{0,24})\s*\]/gi;

const UNFILLED_RE = new RegExp(`${PLACEHOLDER_RE.source}|${BLANK_RE.source}`, "gi");

/**
 * How many spots in this text still wait for the user's own words: AI
 * placeholders and ready-made blanks together. 0 for text that is finished.
 */
export function countUnfilled(text: string | undefined | null): number {
  if (!text) return 0;
  return (text.match(UNFILLED_RE) ?? []).length;
}

/* ── Accepting a suggestion without a number (seniority layer, 2026-12) ──────
 *
 * Until now a suggestion that still carried {{number}} could not be accepted
 * at all: the person had to open an editor and rewrite the token. Many did
 * not know the figure, or had none, and the suggestion was lost. Now each
 * token is a small "How many?" box, and a box left empty takes its number
 * phrase out of the sentence instead of printing a placeholder.
 *
 * The rule that matters is unchanged: nothing fabricated lands on a CV. A
 * sentence with its number phrase removed claims less than the suggestion
 * did, never more.
 */

const TOKEN = String.raw`(?:\{\{\s*[a-z][a-z _-]*\s*\}\}|\[\s*x\s*\])`;
const CUR = String.raw`(?:(?:AED|USD|SAR|QAR|EUR|GBP|PKR|INR|Dhs?\.?|\$|£|€)\s*)`;
/** A token with the money sign in front of it and the unit glued behind it. */
const AMOUNT = String.raw`${CUR}?${TOKEN}(?:\s?(?:%|percent\b|\+|x\b|[kKmM]\b|bn\b|million\b|billion\b|thousand\b))*`;
/** Words that only exist to introduce a figure. */
const LEAD = String.raw`(?:by|of|to|at|over|under|above|below|around|about|approximately|roughly|nearly|almost|up\s+to|more\s+than|less\s+than|at\s+least|worth|totall?ing|exceeding|averaging|reaching|within|in)`;
const TIME = String.raw`(?:(?:working|business|calendar)\s+)?(?:seconds?|minutes?|hours?|days?|weeks?|months?|quarters?|years?)`;
const END = String.raw`(?=\s*(?:[,.;:)]|$|\band\b|\bwhile\b|\bthrough\b|\bvia\b|\busing\b|\bwith\b|\bacross\b|\bfor\b|\bin\b|\bon\b|\bby\b))`;

const DROP_RULES: Array<[RegExp, string]> = [
  // "from {{n}} to {{n}}" (with units): the whole range goes.
  [new RegExp(String.raw`\s*\bfrom\s+${AMOUNT}(?:\s+${TIME})?\s+to\s+${AMOUNT}(?:\s+${TIME})?`, "gi"), ""],
  // "{{n}} years of experience" -> "experience"; "{{n}}+ years' experience" too.
  [new RegExp(String.raw`${AMOUNT}\s+years?['’]?(?:\s+of)?\s+(?=experience)`, "gi"), ""],
  // "in {{n}} months", "within {{n}} days", "over {{n}} years": the phrase goes.
  [new RegExp(String.raw`\s*\b(?:in|within|over|for|under|after|every)\s+${AMOUNT}\s+${TIME}\b`, "gi"), ""],
  // "{{n}} days" with nothing in front: the unit cannot stand alone.
  [new RegExp(String.raw`\s*${AMOUNT}\s+${TIME}\b`, "gi"), ""],
  // "by {{n}}%", "to AED {{n}}M", "of {{n}}" at the end of its clause.
  [new RegExp(String.raw`\s*\b${LEAD}\s+${AMOUNT}${END}`, "gi"), ""],
  // ", saving AED {{n}} a year": a clause that exists only for its figure.
  [new RegExp(String.raw`,?\s*\b(?:saving|generating|earning|recovering|adding|recouping)\s+${AMOUNT}(?:\s+(?:(?:a|per|each|every)\s+${TIME}|annually|monthly|weekly|daily|yearly))?(?:\s+in\s+(?:revenue|savings|sales|costs?))?`, "gi"), ""],
  // "worth AED {{n}}M" anywhere: money never stays behind as "worth".
  [new RegExp(String.raw`\s*\b(?:worth|totall?ing|valued\s+at)\s+${AMOUNT}`, "gi"), ""],
  // Anything left: "a team of {{n}} staff" -> "a team of staff".
  [new RegExp(String.raw`${AMOUNT}\s*`, "gi"), ""],
];

/** A sentence with every placeholder's number phrase taken out, tidied. */
export function dropPlaceholders(text: string): string {
  let out = text;
  for (const [re, to] of DROP_RULES) out = out.replace(re, to);
  out = out
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;:)])/g, "$1")
    .replace(/([,;:])(?=[,.;:])/g, "")
    .replace(/\s{2,}/g, " ")
    // "a team of , " and "by ." : a lead word left hanging before punctuation.
    .replace(new RegExp(String.raw`\s+\b(?:by|of|to|at|over|worth|about|around)(?=\s*[,.;:]|\s*$)`, "gi"), "")
    .replace(/\s+([,.;:)])/g, "$1")
    .replace(/^[\s,;:–—-]+/, "")
    .trim();
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

/**
 * The sentence as it will be inserted. `fills[i]` is what was typed into the
 * i-th "How many?" box; a filled box replaces its token, an empty one takes
 * its number phrase out. Never returns a placeholder.
 */
export function resolvePlaceholders(text: string, fills: readonly string[] = []): string {
  let i = 0;
  const withNumbers = text.replace(PLACEHOLDER_RE, (token) => {
    const typed = (fills[i++] ?? "").trim();
    return typed || token;
  });
  return hasPlaceholder(withNumbers) ? dropPlaceholders(withNumbers) : withNumbers.trim();
}
