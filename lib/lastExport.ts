// The CV file just downloaded, kept in memory so it can be opened, shared or
// handed to the checker without making it again (share-first, 2026-12).
//
// Memory only: a module variable, gone on reload, never in storage and never
// sent anywhere by this file. It holds a whole CV, so "Start a new CV"
// forgets it (cvStore.reset) and startOver.test.ts checks that it does.

export type ExportedFile = { blob: Blob; filename: string; kind: "pdf" | "docx" };

let last: ExportedFile | null = null;
const listeners = new Set<() => void>();

export function rememberExport(file: ExportedFile): void {
  last = file;
  listeners.forEach((l) => l());
}

export function lastExport(): ExportedFile | null {
  return last;
}

export function forgetExport(): void {
  last = null;
  listeners.forEach((l) => l());
}

/** For useSyncExternalStore. */
export function subscribeExport(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* ── A PDF on its way to the checker ─────────────────────────────────────────
 * "Check this CV" on the Review step makes the PDF and walks it to the
 * checker page, which asks before it reads it. One hand-over, taken once.
 */
let forChecker: File | null = null;

export function handToChecker(file: File): void {
  forChecker = file;
}

/** The waiting file. It keeps waiting until it is used or turned down (forgetForChecker). */
export function peekForChecker(): File | null {
  return forChecker;
}

export function forgetForChecker(): void {
  forChecker = null;
}
