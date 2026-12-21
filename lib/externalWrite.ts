// "The CV was changed from outside the form" (checker 3B, 2026-12-20).
//
// The builder's steps keep their own copy of what is being typed and write
// it to the store a moment later. A step that has been typed in does not
// take a change made to the store by something else, so that typing is never
// lost (see the store → form effects in the steps). An accepted AI rewrite
// IS such a change, made on purpose by a press: the step has to take it, or
// the next keystroke writes the old line back over it.
//
// Whoever writes to the store from outside a form calls `announceWrite()`
// afterwards; the Experience and Summary steps listen and reload from the
// store. Nothing is stored here: it is a signal.

const listeners = new Set<() => void>();

export function announceWrite(): void {
  listeners.forEach((l) => l());
}

export function onExternalWrite(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
