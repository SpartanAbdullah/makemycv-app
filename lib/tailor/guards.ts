/**
 * The checks behind the tailoring prompt (2026-12, library only).
 *
 * The prompt tells the model to add no fact. A prompt is a request, not a
 * guarantee, so every rewrite is read again here and compared with the
 * candidate's own text. Four questions, each answered from the text alone:
 *
 *   numbers      does the rewrite carry a figure its source does not?
 *   lostNumbers  did it lose a figure the original had? (tailoring that
 *                turns "6 years of experience" into "experience" has taken
 *                a fact off the CV; seen in the 2026-12 eval)
 *   products     does it name a product the excerpt does not? (the product
 *                families of lib/ai/skillGuard.ts)
 *   credentials  does it name a licence or certification the excerpt does
 *                not (`isCredentialTerm`), or claim one in general words
 *                ("licensed", "certified") the excerpt never uses?
 *
 * All of them err towards dropping. A dropped rewrite costs the user one
 * suggestion; a kept invention goes to an employer under their name.
 *
 * What they cannot see: a new claim made of ordinary words ("led the team",
 * "improved accuracy"), and a brand or tool that is in neither list. Those
 * rest on the prompt and on the user reading each change before accepting it.
 *
 * Pure and dependency-free.
 */

import { namesUnmentionedProduct } from "../ai/skillGuard";
import { allDomainSkills, isCredentialTerm } from "../data/domainSkills";

/* ── Numbers ──────────────────────────────────────────────────────────────── */

const WORD_NUMBERS: Record<string, string> = {
  zero: "0", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7",
  eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12", thirteen: "13",
  fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18",
  nineteen: "19", twenty: "20", thirty: "30", forty: "40", fifty: "50",
  sixty: "60", seventy: "70", eighty: "80", ninety: "90",
  // Sizes and multiples: not a digit, still a figure.
  dozen: "dozen", dozens: "dozen", hundred: "hundred", hundreds: "hundred",
  thousand: "thousand", thousands: "thousand", million: "million",
  millions: "million", billion: "billion", billions: "billion",
  twice: "x2", doubled: "x2", doubling: "x2", tripled: "x3", tripling: "x3",
  quadrupled: "x4", halved: "half", halving: "half",
};
// "one" is left out on purpose: it is a pronoun far more often than a count.

/** A digit run that is not the tail of a word: the 2 of "B2B" and the 365 of "M365" are names, not figures. */
const DIGITS_RE = /(?<![A-Za-z\d])\d+(?:[.,]\d+)*/g;
const PERCENT_AFTER_RE = /^\s*(?:%|per\s?cent\b)/i;
const WORD_NUMBER_RE = new RegExp(`\\b(?:${Object.keys(WORD_NUMBERS).join("|")})\\b`, "gi");

function canonicalNumber(raw: string): string {
  // "1,200" is 1200; any other comma is left for parseFloat to stop at.
  const plain = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw) ? raw.replace(/,/g, "") : raw;
  const value = Number.parseFloat(plain);
  return Number.isFinite(value) ? String(value) : plain;
}

/**
 * Every figure in `text`, in one spelling: "1,200" and "1200" are the same,
 * "five" and "5" are the same, and "40%" is not "40" (a head count must not
 * come back as a percentage). `{{number}}` carries no figure.
 */
export function numberTokens(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(DIGITS_RE)) {
    const after = text.slice((m.index ?? 0) + m[0].length);
    found.add(canonicalNumber(m[0]) + (PERCENT_AFTER_RE.test(after) ? "%" : ""));
  }
  for (const m of text.matchAll(WORD_NUMBER_RE)) {
    const after = text.slice((m.index ?? 0) + m[0].length);
    found.add(WORD_NUMBERS[m[0].toLowerCase()] + (PERCENT_AFTER_RE.test(after) ? "%" : ""));
  }
  return [...found];
}

/** The figures in `newText` that `sourceText` does not have. */
export function inventedNumbers(newText: string, sourceText: string): string[] {
  const allowed = new Set(numberTokens(sourceText));
  return numberTokens(newText).filter((n) => !allowed.has(n));
}

/** The figures of `original` that `newText` no longer has. */
export function lostNumbers(original: string, newText: string): string[] {
  return inventedNumbers(original, newText);
}

/* ── Credentials ──────────────────────────────────────────────────────────── */

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One spelling for the comparison: lower case, and "license" read as "licence". */
const fold = (s: string) => s.toLowerCase().replace(/licens/g, "licenc");

let credentialTerms: { term: string; re: RegExp }[] | null = null;

/** Every name and alias the bank knows as a credential, as whole-name patterns. */
function credentialPatterns(): { term: string; re: RegExp }[] {
  credentialTerms ??= [
    ...new Set(
      allDomainSkills()
        .flatMap((entry) => [entry.name, ...(entry.aliases ?? [])])
        .filter(isCredentialTerm)
        .map(fold),
    ),
  ].map((term) => ({
    term,
    re: new RegExp(`(?<![a-z0-9])${escapeRe(term)}(?![a-z0-9])`),
  }));
  return credentialTerms;
}

/** The credential names (folded) that `text` contains. */
export function credentialTermsIn(text: string): string[] {
  const folded = fold(text);
  return credentialPatterns()
    .filter(({ re }) => re.test(folded))
    .map(({ term }) => term);
}

/** Words that claim a credential without naming one. */
const CLAIM_STEMS: { label: string; re: RegExp }[] = [
  { label: "licen…", re: /\blicen[cs]/i },
  { label: "certif…", re: /\bcertif/i },
  { label: "accredit…", re: /\baccredit/i },
  { label: "chartered", re: /\bchartered\b/i },
];

/**
 * What `newText` says about licences and certifications that `sourceText`
 * does not: a credential named there and not here ("DHA licence" when the
 * source only mentions a DHA inspection counts, because the longer name is
 * its own term), or a claim word the source never uses.
 */
export function unbackedCredentials(newText: string, sourceText: string): string[] {
  const have = new Set(credentialTermsIn(sourceText));
  const named = credentialTermsIn(newText).filter((t) => !have.has(t));
  const claimed = CLAIM_STEMS.filter(({ re }) => re.test(newText) && !re.test(sourceText)).map(
    ({ label }) => label,
  );
  return [...named, ...claimed];
}

/* ── One answer for one piece of text ─────────────────────────────────────── */

export type TailorGuard = "numbers" | "lostNumbers" | "products" | "credentials";

export type GuardFinding = {
  /** Figures the source does not have. */
  numbers: string[];
  /** Figures the original had and the rewrite does not. */
  lostNumbers: string[];
  /** True when the text names a known product the excerpt does not. */
  products: boolean;
  /** Credential names or claim words the excerpt does not have. */
  credentials: string[];
};

/**
 * Check one rewrite of `original`. `numbersSource` is where its figures may
 * come from (the role's own bullets for a bullet, the whole excerpt for the
 * summary); `excerpt` is everything the candidate sent, for products and
 * credentials.
 */
export function checkRewrite(
  newText: string,
  original: string,
  numbersSource: string,
  excerpt: string,
): GuardFinding {
  return {
    numbers: inventedNumbers(newText, numbersSource),
    lostNumbers: lostNumbers(original, newText),
    products: namesUnmentionedProduct(newText, excerpt),
    credentials: unbackedCredentials(newText, excerpt),
  };
}

export function guardsFailed(finding: GuardFinding): TailorGuard[] {
  const failed: TailorGuard[] = [];
  if (finding.numbers.length > 0) failed.push("numbers");
  if (finding.lostNumbers.length > 0) failed.push("lostNumbers");
  if (finding.products) failed.push("products");
  if (finding.credentials.length > 0) failed.push("credentials");
  return failed;
}
