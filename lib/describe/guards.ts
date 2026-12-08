/**
 * The checks behind "describe yourself in plain words" (2026-12-08).
 *
 * The model is asked to sort what a person typed into the sections of a CV
 * and to add nothing. A prompt is a request, not a guarantee, so every piece
 * of the draft is checked here against the person's own text before it
 * reaches the review screen, and what fails is dropped, never repaired.
 *
 * Two kinds of check:
 *
 *   A NAME (employer, job title, school, degree, skill, language, licence,
 *   date, visa status) must be made of the person's own words. Spelling and
 *   capitals may be fixed ("carefour" is "Carrefour"); a word that is not in
 *   their text may not appear ("Carrefour UAE" when they never wrote UAE).
 *
 *   A SENTENCE (a bullet, the summary) may be re-worded, so it is held to
 *   the tailoring engine's rules instead (lib/tailor/guards.ts): no figure,
 *   tool or licence the text does not have, no word that puts the person in
 *   charge or claims a result or a level unless they used one. On top of
 *   those: no capitalised name the text does not have, and most of its words
 *   must come from the text, so a bullet about duties the person never
 *   mentioned is not offered.
 *
 * What these cannot see: a fact moved from one job to another, and a change
 * of meaning made of the person's own words. The review screen exists for
 * that, and says so.
 *
 * Pure: no network, no store.
 */
import { inventedNumbers, strongerClaims, unbackedCredentials } from "../tailor/guards";
import { namesUnmentionedProduct } from "../ai/skillGuard";
import { PLACEHOLDER_RE } from "../ai/placeholders";
import type { LanguageLevel } from "../types/cv";

/* ── Words ────────────────────────────────────────────────────────────────── */

/** One spelling for the comparison: no accents, lower case, "license" read as "licence". */
const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/licens/g, "licenc");

const MONTH_NAMES = new Set([
  "january", "february", "march", "april", "june", "july", "august", "september", "sept",
  "october", "november", "december",
  "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
]);

/** "January" and "Jan" are one token; "03" and "3" are one token. */
function canonical(token: string): string {
  if (/^\d+$/.test(token)) return token.replace(/^0+(?=\d)/, "");
  if (MONTH_NAMES.has(token)) return token.slice(0, 3);
  return token;
}

/** The words of `text`, folded. "C++" and "C#" keep their signs. */
export function wordsOf(text: string): string[] {
  return (fold(text).match(/[a-z0-9]+[+#]*/g) ?? []).map(canonical);
}

/** Past forms that share no ending with their verb: "giving medications" is "gave medications". */
const IRREGULAR: Record<string, string> = {
  gave: "give", given: "give", did: "do", done: "do", took: "take", taken: "take", made: "make",
  wrote: "write", written: "write", drove: "drive", driven: "drive", sold: "sell", taught: "teach",
  built: "build", kept: "keep", held: "hold", dealt: "deal", bought: "buy", brought: "bring",
  sent: "send", spoke: "speak", spoken: "speak", went: "go", gone: "go", got: "get", met: "meet",
  paid: "pay", saw: "see", seen: "see", began: "begin", begun: "begin", chose: "choose",
  chosen: "choose", found: "find", knew: "know", known: "know", left: "leave", said: "say",
  spent: "spend", stood: "stand", told: "tell", thought: "think", wore: "wear", worn: "wear",
  ran: "run", sat: "sit", fed: "feed", laid: "lay", lent: "lend", meant: "mean", rode: "ride",
  swept: "sweep", understood: "understand", withdrew: "withdraw", flew: "fly", drew: "draw",
};

/** A word without its ending, crudely: "handled", "handles", "handling" and "handle" are one. */
function rootOf(form: string): string {
  const word = IRREGULAR[form] ?? form;
  if (word.length <= 3 || /\d/.test(word)) return word;
  const y = word.replace(/ie[sd]$/, "y");
  // "-ly" only off a long word: "immediately" is "immediate", "Tally" is not "tall".
  const adverb = y.length >= 8 ? y.replace(/ly$/, "") : y;
  const cut = adverb.replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, "");
  return cut.replace(/([b-df-hj-np-tv-z])\1$/, "$1");
}

/** How far apart two words are, in single-letter edits, stopping once past `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/** The person's text, read once, in the forms the checks compare against. */
export type Source = {
  text: string;
  words: Set<string>;
  roots: Set<string>;
  /** Words long enough to be the target of a spelling fix. */
  long: string[];
};

export function readSource(text: string): Source {
  const words = new Set(wordsOf(text));
  // "B.Com" is also "bcom", "M.B.A" is also "mba": the word as written
  // between spaces, with its punctuation taken out.
  for (const chunk of fold(text).split(/\s+/)) {
    const squashed = chunk.replace(/[^a-z0-9+#]/g, "");
    if (squashed.length >= 2) words.add(canonical(squashed));
  }
  return {
    text,
    words,
    roots: new Set([...words].map(rootOf)),
    long: [...words].filter((w) => w.length >= 5 && !/\d/.test(w)),
  };
}

/**
 * True when `word` is one of the person's words: the same word, another form
 * of it ("intern" for "internship", "engineer" for "engineering"), or the
 * same word spelled one letter differently (two for a long word). A figure
 * has to match exactly.
 */
export function isOwnWord(word: string, source: Source): boolean {
  const w = canonical(fold(word));
  if (source.words.has(w) || source.roots.has(rootOf(w))) return true;
  if (/\d/.test(w) || w.length < 6) return false;
  const max = w.length >= 9 ? 2 : 1;
  return source.long.some(
    (s) => s[0] === w[0] && (s.startsWith(w) || (s.length >= 6 && w.startsWith(s)) || editDistance(w, s, max) <= max),
  );
}

/** Words a name may carry without the person having typed them. */
const JOINING_WORDS = new Set(["of", "in", "and", "the", "at", "for", "to", "a", "an", "on", "with"]);

/**
 * True when every word of `name` is the person's own. An empty name, or one
 * made of joining words only, is not grounded.
 */
export function isOwnName(name: string, source: Source): boolean {
  const words = wordsOf(name).filter((w) => !JOINING_WORDS.has(w));
  return words.length > 0 && words.every((w) => isOwnWord(w, source));
}

/* ── Sentences ────────────────────────────────────────────────────────────── */

/** Words that carry no fact: they neither count for a sentence nor against it. */
const FILLER_WORDS = new Set([
  ...JOINING_WORDS,
  "from", "that", "this", "these", "those", "was", "were", "are", "is", "be", "been", "has", "have",
  "had", "his", "her", "their", "our", "its", "into", "onto", "over", "under", "per", "via", "all",
  "any", "each", "both", "also", "such", "than", "then", "as", "by", "or", "but", "while", "when",
  "where", "which", "who", "including", "across", "within", "during", "through", "other", "various",
  "etc", "it", "i", "my", "me", "we",
  // Verbs that only say "did the work": "Carried out triage" stands or falls on "triage".
  "work", "works", "worked", "working", "do", "does", "did", "doing", "carried", "carry", "out",
  "perform", "performs", "performed", "performing",
]);

export type ProseProblem =
  | "tooLong"
  | "numbers"
  | "products"
  | "credentials"
  | "strongerClaim"
  | "names"
  | "ungrounded";

/** Share of a sentence's fact-carrying words that must be the person's own. */
const MIN_OWN_SHARE = 0.6;

/** Capitalised words and acronyms that are not simply the first word of a sentence. */
function namesIn(text: string): string[] {
  const names: string[] = [];
  for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9+#]*/g)) {
    const word = m[0];
    const upper = (word.match(/[A-Z]/g) ?? []).length;
    if (upper === 0) continue;
    const before = text.slice(0, m.index ?? 0);
    const opensSentence = /(?:^|[.!?;:]\s+|\n\s*)$/.test(before);
    // "MS", "ERP", "AutoCAD" are names wherever they stand; "Handled" at the
    // start of a sentence is only a capital letter.
    if (upper >= 2 || !opensSentence) names.push(word);
  }
  return names;
}

/**
 * What is wrong with one sentence of the draft, or null when it may be
 * shown. `maxChars` is the caller's cap for that kind of sentence.
 */
export function proseProblem(text: string, source: Source, maxChars: number): ProseProblem | null {
  if (text.length > maxChars) return "tooLong";
  // A {{number}} blank carries no figure and no word.
  const plain = text.replace(PLACEHOLDER_RE, " ");

  if (inventedNumbers(plain, source.text).length > 0) return "numbers";
  if (namesUnmentionedProduct(plain, source.text)) return "products";
  if (unbackedCredentials(plain, source.text).length > 0) return "credentials";
  if (strongerClaims(plain, source.text).length > 0) return "strongerClaim";
  if (namesIn(plain).some((name) => !isOwnWord(name, source))) return "names";

  const facts = wordsOf(plain).filter((w) => w.length >= 3 && !FILLER_WORDS.has(w));
  if (facts.length === 0) return "ungrounded";
  const own = facts.filter((w) => isOwnWord(w, source)).length;
  return own / facts.length >= MIN_OWN_SHARE ? null : "ungrounded";
}

/* ── Small facts ──────────────────────────────────────────────────────────── */

/** The words a person uses for each level. A level is kept only when one stands right beside the language. */
const LEVEL_WORDS: Record<LanguageLevel, string> = {
  native: "native|mother tongue|first language",
  fluent: "fluent(?:ly)?",
  full_professional: "full professional",
  professional: "professional",
  advanced: "advanced",
  intermediate: "intermediate",
  conversational: "conversational|spoken",
  elementary: "elementary|basic|little",
  beginner: "beginner",
};

/**
 * True when the person's text states `level` for `language`: the level word
 * directly before it ("fluent English", "fluent in English") or directly
 * after it ("English fluent", "English: fluent", "English (fluent)"), or
 * across a pair joined by "and" ("fluent in English and Hindi", "English and
 * Hindi fluent"). A comma list is not read that way: in "fluent English,
 * Hindi and basic Arabic" Hindi has no level.
 */
export function statesLevel(language: string, level: LanguageLevel, source: Source): boolean {
  const words = LEVEL_WORDS[level];
  if (!words) return false;
  const name = language.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pair = "(?:and|&)";
  const before = new RegExp(
    `\\b(?:${words})\\s+(?:in\\s+|level\\s+)?(?:[a-z]+\\s+${pair}\\s+)?${name}\\b`,
    "i",
  );
  const after = new RegExp(
    `\\b${name}(?:\\s+${pair}\\s+[a-z]+)?\\s*(?:[-–:(]|is|are|at)?\\s*(?:${words})\\b`,
    "i",
  );
  return before.test(source.text) || after.test(source.text);
}

/** The person says a job is the one they hold now. */
const CURRENT_RE =
  /\b(?:current(?:ly)?|present(?:ly)?|now|still|at the moment|till date|to date|i am working|i'm working|am working|i work\b|since)\b/i;

export const mentionsCurrentJob = (source: Source): boolean => CURRENT_RE.test(source.text);

const SENTENCE_BREAK_RE = /[.!?;\n]+/;
/** Inside a sentence: a comma, or a word that turns to another job. */
const TURN_RE = /,+|\b(?:then|and|but|before|after|previously|earlier|later|whereas|while)\b/gi;

/**
 * Which of the jobs in a draft the person says they still hold. One job in
 * the draft: saying so anywhere is enough. More than one: the words that say
 * so ("now", "since", "I am working") must stand in the same sentence as a
 * word only that job has (its employer, or its title when two jobs share an
 * employer). When a sentence names two jobs it is read part by part, at its
 * commas and at "then", "and", "before": "I was a nurse at Apollo, now a
 * nurse at Aster" makes Aster current and Apollo not, whatever the model
 * marked.
 *
 * A part that names two jobs, or a sentence that names none ("I am still
 * there"), ties to neither. A missed "current" is the cheap error: the
 * person ticks one box. A past job printed as "Present" is a false claim on
 * a CV.
 */
export function currentRoles(
  roles: ReadonlyArray<{ role: string; company: string }>,
  source: Source,
): boolean[] {
  if (!mentionsCurrentJob(source)) return roles.map(() => false);
  if (roles.length === 1) return [true];
  const words = roles.map((r) => new Set(wordsOf(`${r.role} ${r.company}`).filter((w) => !JOINING_WORDS.has(w))));
  const own = words.map((set, i) => [...set].filter((w) => !words.some((other, j) => j !== i && other.has(w))));
  /** The jobs a piece of text names, when that piece says "current" at all. */
  const namedIn = (part: string): number[] => {
    if (!CURRENT_RE.test(part)) return [];
    const said = readSource(part);
    return roles.map((_, j) => j).filter((j) => own[j].some((w) => isOwnWord(w, said)));
  };
  const current = roles.map(() => false);
  for (const sentence of source.text.split(SENTENCE_BREAK_RE)) {
    const named = namedIn(sentence);
    if (named.length === 1) current[named[0]] = true;
    if (named.length < 2) continue;
    for (const part of sentence.split(TURN_RE)) {
      const inPart = namedIn(part);
      if (inPart.length === 1) current[inPart[0]] = true;
    }
  }
  return current;
}

/** Words that say a course of study was not finished. */
const UNFINISHED_RE =
  /\b(?:(?:did\s*n[o'’]?t|didnt|could\s*n[o'’]?t|couldnt|cannot|can[o'’]?t|not|never|unable\s+to|without)\s+(?:able\s+to\s+)?(?:finish(?:ed|ing)?|complet(?:e|ed|ing)|pass(?:ed|ing)?|clear(?:ed|ing)?|graduat(?:e|ed|ing))|dropped\s+out|drop\s?out|dropped|discontinued?|incomplete|unfinished|uncompleted|left\s+(?:it\s+)?(?:in\s+)?(?:the\s+)?(?:middle|half\s?way|after)|quit|failed|fail)\b/i;

/**
 * Which of the studies in a draft the person says they did NOT finish, and
 * that the draft would print as if they had. The CV has no "not completed"
 * field: a degree in the education list reads as a qualification, so "I
 * started BCom but did not finish it" must not come out as "BCom".
 *
 * A study is unfinished when the words that say so ("did not complete",
 * "dropped out", "left after", "failed") stand in the same sentence as it;
 * when a sentence names two studies it is read part by part, as
 * `currentRoles()` reads jobs. A degree that says so itself, in the
 * person's words ("12th fail", "BCom not completed"), is not flagged: it
 * prints what they said.
 *
 * A wrongly dropped entry is the cheap error (the review screen counts it
 * and the person adds it back); an unfinished course printed as a degree is
 * a false claim on a CV.
 */
export function unfinishedStudies(
  studies: ReadonlyArray<{ degree: string; field: string; school: string }>,
  source: Source,
): boolean[] {
  const unfinished = studies.map(() => false);
  if (!UNFINISHED_RE.test(source.text)) return unfinished;
  const words = studies.map(
    (s) => new Set(wordsOf(`${s.degree} ${s.field} ${s.school}`).filter((w) => !JOINING_WORDS.has(w))),
  );
  const own = words.map((set, i) => [...set].filter((w) => !words.some((other, j) => j !== i && other.has(w))));
  /** The studies a piece of text names. */
  const namedIn = (part: string): number[] => {
    const said = readSource(part);
    return studies.map((_, j) => j).filter((j) => own[j].some((w) => isOwnWord(w, said)));
  };
  for (const sentence of source.text.split(SENTENCE_BREAK_RE)) {
    if (!UNFINISHED_RE.test(sentence)) continue;
    const named = namedIn(sentence);
    if (named.length === 1) unfinished[named[0]] = true;
    if (named.length < 2) continue;
    // "…then joined a diploma but did not complete it": the part that says
    // so names no course, and "it" is the course named just before.
    let last: number | null = null;
    for (const part of sentence.split(TURN_RE)) {
      const inPart = namedIn(part);
      if (UNFINISHED_RE.test(part)) {
        if (inPart.length === 1) unfinished[inPart[0]] = true;
        else if (inPart.length === 0 && last !== null) unfinished[last] = true;
      }
      if (inPart.length === 1) last = inPart[0];
      else if (inPart.length > 1) last = null;
    }
  }
  return unfinished.map((flag, i) => flag && !UNFINISHED_RE.test(studies[i].degree));
}

/** The person mentions a driving licence at all. */
const DRIVING_RE =
  /\b(?:driving|driver'?s?|(?:light|heavy)(?:\s+(?:motor\s+)?vehicle)?|motor\s?(?:cycle|bike)|lmv|hmv)\s+licen[cs]e\b|\blicen[cs]e\s+(?:to drive|for driving)\b/i;

export const isDrivingLicence = (text: string): boolean => DRIVING_RE.test(text);
export const mentionsDrivingLicence = (source: Source): boolean => isDrivingLicence(source.text);

/**
 * What may follow "Indian national" when it is about the person: the end of
 * the statement, or a word that carries on about them. "Indian National
 * Bank" is an employer.
 */
const AFTER_NATIONAL =
  "(?=\\s*(?:$|[.,;:!?)\\n–—-]|(?:and|with|living|residing|based|born|by|currently|working|looking|seeking|holding|aged?|male|female|married|single|in|from|who|having|i|my)\\b))";

/**
 * The person says the nationality about themselves ("I am Indian", "I'm from
 * Nepal", "Filipino national", "nationality: Indian", "Indian passport
 * holder", "citizen of Nepal"). A country that appears for another reason is
 * not a nationality: "12th pass from India" says where the school was, and a
 * draft that turned it into "Nationality: India" was seen on the first real
 * run (2026-12-08). The word "national" somewhere else in the text is not
 * one either ("Indian National Bank", "National Bank of Fujairah"): the cue
 * has to stand beside the nationality itself. Nationality is a fact an
 * employer checks against the passport, so a missed one is the cheap error:
 * the UAE Essentials step asks for it anyway.
 */
export function statesNationality(nationality: string, source: Source): boolean {
  const first = wordsOf(nationality)[0] ?? "";
  if (first.length < 3) return false;
  const stem = first.slice(0, Math.min(first.length, 5)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = `${stem}[a-z]*`;
  const gap = "[\\s:;,–—-]*";
  const said = new RegExp(
    [
      `\\b(?:i am|i'm|im|i m|am|i come|i came|coming)\\s+(?:an?\\s+)?(?:originally\\s+)?(?:from\\s+)?(?:the\\s+)?${stem}`,
      `\\bnationality\\b${gap}(?:is\\s+)?(?:an?\\s+)?${word}`,
      `\\b${word}\\s+(?:citizen(?:ship)?|passport|nationality)\\b`,
      `\\b${word}\\s+national\\b${AFTER_NATIONAL}`,
      `\\b(?:citizen|national)\\s+of\\s+(?:the\\s+)?${word}`,
      `\\b(?:passport|citizenship)\\b${gap}(?:is\\s+)?(?:from\\s+|of\\s+)?(?:the\\s+)?${word}`,
    ].join("|"),
    "i",
  );
  return said.test(source.text);
}
