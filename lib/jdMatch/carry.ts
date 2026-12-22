// A job ad carried from a checker report to JD Match (checker 3B, 2026-12-20).
//
// On a report a person can paste the ad of the job they want and see which of
// its words the CV shows. "Tailor my CV to this job" then takes them to JD
// Match with that ad already in the box. The CV travels the way it always has
// from a report: through the builder's import review (nothing lands in the CV
// unreviewed). The ad travels here, in sessionStorage, never in the address:
// an ad is typed text and must not reach analytics' page address.
//
// One read: the ad is taken out when JD Match opens.

export const JD_CARRY_KEY = "makemycv:jdCarry";
const VERSION = 1;
const MAX_CHARS = 12000;

type Carry = { v: number; jobText: string };

export function stashJdCarry(jobText: string): void {
  try {
    const payload: Carry = { v: VERSION, jobText: jobText.slice(0, MAX_CHARS) };
    window.sessionStorage.setItem(JD_CARRY_KEY, JSON.stringify(payload));
  } catch {
    /* the box on JD Match is simply empty */
  }
}

/**
 * For a link that opens JD Match in a NEW tab (the end of a cover letter or a
 * recruiter message, 22 Dec 2026). The new tab starts with a copy of this
 * tab's session storage; then the ad is taken out here, so it does not turn
 * up in this tab's JD Match later. With no ad there is nothing to lend.
 */
export function lendJdCarry(jobText: string): void {
  if (!jobText.trim()) return;
  stashJdCarry(jobText);
  window.setTimeout(() => {
    if (read() === jobText.slice(0, MAX_CHARS)) takeJdCarry();
  }, 2000);
}

function read(): string | null {
  try {
    const raw = window.sessionStorage.getItem(JD_CARRY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Carry> | null;
    if (!parsed || parsed.v !== VERSION || typeof parsed.jobText !== "string" || !parsed.jobText.trim()) {
      window.sessionStorage.removeItem(JD_CARRY_KEY);
      return null;
    }
    return parsed.jobText;
  } catch {
    return null;
  }
}

/** Is an ad waiting? The import banner asks, to know where to go next. */
export const hasJdCarry = (): boolean => read() !== null;

/** The ad, once: reading it removes it. */
export function takeJdCarry(): string | null {
  const text = read();
  try {
    window.sessionStorage.removeItem(JD_CARRY_KEY);
  } catch {
    /* nothing to remove */
  }
  return text;
}
