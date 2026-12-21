// "Bring me back to JD Match" (6C, 2026-12-20).
//
// The JD Match landing sends someone with no CV to the builder's import (the
// one tested path for a PDF or Word file). When the import is confirmed they
// are brought back to JD Match instead of being left in the builder. The mark
// says only that: a "1" in sessionStorage, read once. The job ad they pasted,
// if any, travels beside it in lib/jdMatch/carry.ts.

export const JD_RETURN_KEY = "makemycv:jdReturn";

export function markJdReturn(): void {
  try {
    window.sessionStorage.setItem(JD_RETURN_KEY, "1");
  } catch {
    /* the person stays in the builder, with their CV imported */
  }
}

/** Was JD Match waiting? Read once: asking removes the mark. */
export function takeJdReturn(): boolean {
  try {
    const waiting = window.sessionStorage.getItem(JD_RETURN_KEY) === "1";
    window.sessionStorage.removeItem(JD_RETURN_KEY);
    return waiting;
  } catch {
    return false;
  }
}
