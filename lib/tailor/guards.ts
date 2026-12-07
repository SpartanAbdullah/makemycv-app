/**
 * The checks behind the tailoring prompt (2026-12, library only).
 *
 * The prompt tells the model to add no fact. A prompt is a request, not a
 * guarantee, so every rewrite is read again here and compared with the
 * candidate's own text. Six questions, each answered from the text alone:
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
 *   strongerClaim  does it use a word of charge, result or level its source
 *                does not ("Responsible for accounts payable" came back as
 *                "Manage accounts payable" on production, 2026-12-05/06)?
 *   cosmetic     is it the same sentence with a helping word swapped or a
 *                word's form changed ("Helped" came back as "Supported", and
 *                as "Help")? Not a false claim, just not a change; asked
 *                separately through `isCosmeticRewrite`.
 *
 * All of them err towards dropping. A dropped rewrite costs the user one
 * suggestion; a kept invention goes to an employer under their name.
 *
 * What they cannot see: a new claim made of words that are in none of the
 * lists ("built the process", "trusted by clients"), and a brand or tool
 * that is in neither product list. Those rest on the prompt and on the user
 * reading each change before accepting it.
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

/* ── Stronger claims ──────────────────────────────────────────────────────── */

/** Where a verb starts a clause: "Lead a team", "…, and run the close", "who own". */
const CLAUSE_START = String.raw`(?:^|[.,;:]\s*|\b(?:and|to|who|also|currently|now)\s+)`;
const atClauseStart = (forms: string) => new RegExp(`${CLAUSE_START}(?:${forms})\\b`, "i");

/**
 * Words that say more than "did the work": being in charge of it, getting a
 * result from it, or being at a level. Each is one family; a rewrite may use
 * a family only when its source already does. The forms are the verb's, not
 * its nouns ("manager", "management", "sales leads", "payroll run" are not
 * claims), and the ambiguous ones count only where a verb would stand.
 */
const STRONGER_CLAIMS: { label: string; res: RegExp[] }[] = [
  // In charge.
  { label: "manage", res: [/\bmanag(?:e|es|ed|ing)\b/i] },
  { label: "lead", res: [/\bled\b/i, atClauseStart("lead|leads|leading")] },
  { label: "head", res: [/\bheaded\b/i, /\bhead(?:s|ing)? up\b/i] },
  { label: "oversee", res: [/\bovers(?:ee|ees|aw|een|eeing)\b/i, /\boversight\b/i] },
  { label: "supervise", res: [/\bsupervis(?:e|es|ed|ing|ion)\b/i] },
  { label: "direct", res: [/\bdirect(?:s|ed|ing)\b/i] },
  { label: "own", res: [/\b(?:owns|owned|owning|ownership)\b/i, atClauseStart("own")] },
  { label: "run", res: [/\b(?:ran|running)\b/i, atClauseStart("run|runs")] },
  { label: "drive", res: [/\bdrove\b/i, atClauseStart("drive|drives|driving")] },
  { label: "in charge", res: [/\bin charge of\b/i] },
  { label: "spearhead", res: [/\bspearhead/i] },
  { label: "champion", res: [/\bchampion(?:s|ed|ing)\b/i] },
  { label: "orchestrate", res: [/\borchestrat/i] },
  { label: "pioneer", res: [/\bpioneer/i] },
  // A result.
  { label: "improve", res: [/\bimprov(?:e|es|ed|ing|ement|ements)\b/i] },
  { label: "increase", res: [/\bincreas(?:e|es|ed|ing)\b/i] },
  { label: "reduce", res: [/\breduc(?:e|es|ed|ing|tion|tions)\b/i] },
  { label: "grow", res: [/\b(?:grew|grown|growing|growth)\b/i, atClauseStart("grow|grows")] },
  { label: "boost", res: [/\bboost(?:s|ed|ing)?\b/i] },
  { label: "optimise", res: [/\boptimi[sz]/i] },
  { label: "streamline", res: [/\bstreamlin/i] },
  { label: "maximise", res: [/\bmaximi[sz]/i] },
  { label: "minimise", res: [/\bminimi[sz]/i] },
  { label: "accelerate", res: [/\baccelerat/i] },
  { label: "transform", res: [/\btransform/i] },
  { label: "exceed", res: [/\bexceed(?:s|ed|ing)?\b/i, /\boutperform/i, /\bsurpass/i] },
  { label: "achieve", res: [/\bachiev(?:e|es|ed|ing|ement|ements)\b/i] },
  { label: "win", res: [/\bwon\b/i, /\bsecured\b/i] },
  { label: "save", res: [/\b(?:saved|saving|savings)\b/i] },
  { label: "successful", res: [/\bsuccess(?:ful|fully)?\b/i] },
  // A level.
  { label: "senior", res: [/\bsenior\b/i, /\bseasoned\b/i] },
  { label: "expert", res: [/\bexpert(?:s|ise)?\b/i] },
  { label: "specialist", res: [/\bspeciali[sz]/i] },
  { label: "advanced", res: [/\badvanced\b/i] },
  { label: "extensive", res: [/\bextensive\b/i, /\bin-depth\b/i] },
  { label: "proven", res: [/\bproven\b/i] },
  { label: "strong", res: [/\bstrong(?:ly)?\b/i, /\bhighly\b/i] },
];

/**
 * The claim families `newText` uses that `sourceText` does not. For a bullet
 * the source is the bullet itself: "Lead the month-end close" is not backed
 * by a different bullet that says "Led a team". For the summary it is the
 * whole excerpt.
 */
export function strongerClaims(newText: string, sourceText: string): string[] {
  const uses = (text: string, res: RegExp[]) => res.some((re) => re.test(text));
  return STRONGER_CLAIMS.filter(({ res }) => uses(newText, res) && !uses(sourceText, res)).map(
    ({ label }) => label,
  );
}

/* ── Cosmetic rewrites ────────────────────────────────────────────────────── */

/** One word for "was not the one in charge": swapping these changes nothing. */
const HELPING_WORDS = new Set([
  "help", "helps", "helped", "helping",
  "assist", "assists", "assisted", "assisting",
  "support", "supports", "supported", "supporting",
  "aid", "aids", "aided", "aiding",
]);
const ARTICLES = new Set(["a", "an", "the"]);

/** A word without its ending, crudely: "prepared", "prepares", "preparing" and "prepare" are one. */
function wordRoot(word: string): string {
  if (HELPING_WORDS.has(word)) return "help";
  if (word.length <= 3) return word;
  // "companies" and "company", "applied" and "apply".
  const y = word.replace(/ie[sd]$/, "y");
  const cut = y.replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, "");
  // "running" and "run", "planned" and "plan".
  return cut.replace(/([b-df-hj-np-tv-z])\1$/, "$1");
}

function sentenceRoots(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .split(/[^a-z0-9{}%]+/)
    .filter((w) => w && !ARTICLES.has(w))
    .map(wordRoot);
}

/**
 * True when `newText` is `original` with nothing changed but a word's form
 * (tense, plural), an article, the punctuation, or one helping word for
 * another. A different word order is a real change (the prompt asks for the
 * part the advert cares about first), so the order has to match.
 */
export function isCosmeticRewrite(original: string, newText: string): boolean {
  const a = sentenceRoots(original);
  const b = sentenceRoots(newText);
  return a.length === b.length && a.every((root, i) => root === b[i]);
}

/* ── One answer for one piece of text ─────────────────────────────────────── */

export type TailorGuard = "numbers" | "lostNumbers" | "products" | "credentials" | "strongerClaim";

export type GuardFinding = {
  /** Figures the source does not have. */
  numbers: string[];
  /** Figures the original had and the rewrite does not. */
  lostNumbers: string[];
  /** True when the text names a known product the excerpt does not. */
  products: boolean;
  /** Credential names or claim words the excerpt does not have. */
  credentials: string[];
  /** Words of charge, result or level the rewrite's own source does not use. */
  strongerClaims: string[];
};

/**
 * Check one rewrite of `original`. `numbersSource` is where its figures may
 * come from (the role's own bullets for a bullet, the whole excerpt for the
 * summary); `excerpt` is everything the candidate sent, for products and
 * credentials. `claimsSource` is what backs a word of charge, result or
 * level: the original itself unless the caller says otherwise (the summary
 * passes the whole excerpt).
 */
export function checkRewrite(
  newText: string,
  original: string,
  numbersSource: string,
  excerpt: string,
  claimsSource: string = original,
): GuardFinding {
  return {
    numbers: inventedNumbers(newText, numbersSource),
    lostNumbers: lostNumbers(original, newText),
    products: namesUnmentionedProduct(newText, excerpt),
    credentials: unbackedCredentials(newText, excerpt),
    strongerClaims: strongerClaims(newText, claimsSource),
  };
}

export function guardsFailed(finding: GuardFinding): TailorGuard[] {
  const failed: TailorGuard[] = [];
  if (finding.numbers.length > 0) failed.push("numbers");
  if (finding.lostNumbers.length > 0) failed.push("lostNumbers");
  if (finding.products) failed.push("products");
  if (finding.credentials.length > 0) failed.push("credentials");
  if (finding.strongerClaims.length > 0) failed.push("strongerClaim");
  return failed;
}
