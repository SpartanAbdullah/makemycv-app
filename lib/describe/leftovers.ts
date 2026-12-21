// What a description held that the draft does not (Describe addendum,
// 2026-12-20). Both run in the browser on text that is already there;
// nothing here is sent anywhere.
//
// Two faults this answers:
//  - A date of birth typed into the description vanished without a word. The
//    model is told not to return one (it is contact-grade personal data), and
//    nothing said so. A file import shows the date as a field that can be
//    edited or removed; a description now does the same when the date can be
//    read, and says plainly that it was not imported when it cannot.
//  - Sentences that ended up in no field were counted ("we left out 2 items")
//    but never shown. They are now listed under "We couldn't place this",
//    as a file's unplaced lines are.

import type { ParsedDocument } from "../importers/adapter";

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** A full date as people type one: 12 March 1995, March 12, 1995, 12/03/1995, 1995-03-12. */
const DATE = `(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\.?,?\\s+(?:19|20)\\d{2}|${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+(?:19|20)\\d{2}|\\d{1,2}[/.-]\\d{1,2}[/.-](?:19|20)\\d{2}|(?:19|20)\\d{2}-\\d{2}-\\d{2})`;
/** The words that make a date a date of BIRTH. Without one, a date is a job's. */
const BIRTH_CUE = "(?:date\\s+of\\s+birth|d\\.?\\s?o\\.?\\s?b\\.?|birth\\s*date|birthday|(?:i\\s+was\\s+|was\\s+)?born)";
const DOB_RE = new RegExp(`\\b${BIRTH_CUE}\\b\\s*(?:is|was|on|in|[:\\-–])?\\s*(?:on\\s+|the\\s+)?(${DATE})`, "i");
const BIRTH_CUE_RE = new RegExp(`\\b${BIRTH_CUE}\\b`, "i");
/** "I am 29 years old", "aged 29", "age: 29". An age, never a date. */
const AGE_RE = /\b(?:(?:i\s*am|i'm|im)\s+\d{2}\s*(?:years?\s*old|yrs?\s*old|y\/?o)\b|aged?\s*[:\-–]?\s*\d{2}\b|\d{2}\s*years?\s*old\b)/i;

export type BirthReading = {
  /** The date exactly as typed, when one stood beside a birth cue. */
  dateOfBirth?: string;
  /** What the text held that is NOT in the draft, as words from a closed list. */
  notImported: Array<"date_of_birth" | "age">;
};

/**
 * A date of birth is read only where the text says it is one ("born on",
 * "DOB:", "date of birth"). A birth cue with no readable date beside it
 * ("born in 1995", "born in Lahore") is reported as not imported: a year
 * alone is not a date of birth, and guessing one would print it on a CV.
 */
export function readBirth(text: string): BirthReading {
  const notImported: BirthReading["notImported"] = [];
  const m = DOB_RE.exec(text);
  const dateOfBirth = m ? m[1].replace(/\s+/g, " ").trim() : undefined;
  if (!dateOfBirth && BIRTH_CUE_RE.test(text) && /\b(?:19|20)\d{2}\b/.test(text.slice(text.search(BIRTH_CUE_RE), text.search(BIRTH_CUE_RE) + 60))) {
    notImported.push("date_of_birth");
  }
  if (AGE_RE.test(text)) notImported.push("age");
  return { ...(dateOfBirth ? { dateOfBirth } : {}), notImported };
}

const STOP = new Set(
  "the and for with that this from have has had was were are been being but not you your our their his her they them she him who what when where which while will would could should can may might into onto over under about after before then than also just very more most some any each all both such only own same out off per via am is it as at by in of on or to we me my an a i so do did done at".split(" "),
);
const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#.-]*/gu) ?? []).map((w) => w.replace(/[.-]+$/, ""));
const content = (s: string) => words(s).filter((w) => w.length > 2 && !STOP.has(w));

/** Every string a draft would put into the CV, as one bag of words. */
function draftWords(parsed: ParsedDocument): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") for (const w of words(v)) out.add(w);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk({ ...parsed, unplaced: undefined, viaDescription: undefined });
  return out;
}

/** A word and the forms a rewrite gives it ("managed" / "manage", "stores" / "store"). */
const stem = (w: string) => w.replace(/(?:ing|ed|es|s)$/u, "");

/**
 * Sentences of the typed text that ended up in no field of the draft. A
 * sentence counts as placed when at least half of its content words are in
 * the draft (in any form); a sentence with fewer than three content words
 * ("Thanks.", "That is all.") is never listed. The cheap error is listing a
 * sentence that was in fact used: the person reads it twice. The costly one
 * is hiding a sentence that was dropped, so the bar is half, not most.
 */
export function unplacedSentences(typed: string, parsed: ParsedDocument, skip: readonly string[] = []): string[] {
  const have = draftWords(parsed);
  const haveStems = new Set([...have].map(stem));
  const out: string[] = [];
  for (const raw of typed.split(/(?<=[.!?])\s+|\n+/)) {
    const sentence = raw.replace(/\s+/g, " ").trim();
    if (!sentence) continue;
    if (skip.some((s) => s && sentence.includes(s))) continue;
    const c = content(sentence);
    if (c.length < 3) continue;
    const placed = c.filter((w) => have.has(w) || haveStems.has(stem(w))).length;
    if (placed / c.length < 0.5) out.push(sentence);
  }
  return out;
}

/**
 * The draft as the review shows it: the date of birth where it could be
 * read, what was not imported, and the sentences that landed nowhere.
 */
export function withLeftovers(parsed: ParsedDocument, typed: string): ParsedDocument {
  const birth = readBirth(typed);
  const skip = birth.dateOfBirth ? [birth.dateOfBirth] : [];
  const unplaced = unplacedSentences(typed, parsed, skip).filter(
    // A sentence that is only about a birth date or an age is already spoken for.
    (s) => !(birth.notImported.length > 0 && (BIRTH_CUE_RE.test(s) || AGE_RE.test(s)) && content(s).length <= 6),
  );
  return {
    ...parsed,
    ...(birth.dateOfBirth ? { uae: { ...(parsed.uae ?? {}), dateOfBirth: birth.dateOfBirth } } : {}),
    ...(unplaced.length > 0 ? { unplaced: [...(parsed.unplaced ?? []), ...unplaced] } : {}),
    viaDescription: {
      dropped: parsed.viaDescription?.dropped ?? 0,
      ...(parsed.viaDescription?.cut ? { cut: parsed.viaDescription.cut } : {}),
      ...(birth.notImported.length > 0 ? { notImported: birth.notImported } : {}),
    },
  };
}
