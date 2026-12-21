// Things a job ad asks for that the person has said are NOT true of them
// (checker 3B, 2026-12-20).
//
// JD Match lists what an ad asks for and the CV does not show, each with
// "Add". A person who does not have the skill had no way to say so, and the
// term came back in the coach, in the pack's "the ad also asks for" list and
// in the gaps handed to the tailoring prompt. A declined term is still shown
// as missing (the ad does ask for it, and the match is not made to look
// better), but nothing offers to add it again.
//
// It stays in this browser (localStorage "mmcv_declined_terms"): a list of
// words from job ads, never sent anywhere. It is about the person's CV, so
// "Start a new CV" clears it (cvStore.reset).

export const DECLINED_KEY = "mmcv_declined_terms";
const MAX = 200;

const norm = (term: string) => term.toLowerCase().replace(/\s+/g, " ").trim();

let cache: string[] | null = null;
const listeners = new Set<() => void>();

function read(): string[] {
  if (cache) return cache;
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(DECLINED_KEY) ?? "[]");
    cache = Array.isArray(raw) ? raw.filter((t): t is string => typeof t === "string").map(norm).filter(Boolean).slice(0, MAX) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: string[]): void {
  cache = next.slice(-MAX);
  try {
    window.localStorage.setItem(DECLINED_KEY, JSON.stringify(cache));
  } catch {
    /* kept for this visit only */
  }
  listeners.forEach((l) => l());
}

const EMPTY: string[] = [];
export const declinedTerms = (): string[] => read();
export const declinedTermsOnServer = (): string[] => EMPTY;
export const isDeclined = (term: string, list: readonly string[] = read()): boolean => list.includes(norm(term));

export function declineTerm(term: string): void {
  const t = norm(term);
  if (t && !read().includes(t)) write([...read(), t]);
}

export function restoreTerm(term: string): void {
  write(read().filter((t) => t !== norm(term)));
}

export function clearDeclined(): void {
  cache = [];
  try {
    window.localStorage.removeItem(DECLINED_KEY);
  } catch {
    /* nothing to remove */
  }
  listeners.forEach((l) => l());
}

export function subscribeDeclined(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Terms that may still be offered: everything the person has not declined. */
export const offerable = <T extends string | { term: string }>(terms: readonly T[], list: readonly string[] = read()): T[] =>
  terms.filter((t) => !isDeclined(typeof t === "string" ? t : t.term, list));
