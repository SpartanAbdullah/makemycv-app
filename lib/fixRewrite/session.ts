/**
 * A paid bullet-fix session, as the browser remembers it (2026-12-21, held).
 *
 * Only an id. No price, no balance, no ledger: this file imports nothing from
 * the credits code, so the rewrite hook (which the builder uses) can read it
 * without the builder learning what credits are. The id is made and handed
 * in by the offer (components/credits/FixSessionOffer.tsx), which is the
 * only credits code near the builder.
 *
 * The server decides everything (lib/server/spendGate.ts): the first request
 * of a session carries the id as a new spend and is charged once; every
 * later one names the session and takes one of its places. When the places
 * are used up the server simply answers as it does for anyone, so the
 * browser forgets the session and the free allowance is what is left.
 *
 * Kept in sessionStorage, for this tab: it is not CV data and holds nothing
 * about the person, and a session that outlives its tab is not lost money
 * (unused places are simply not used; a failed rewrite gives its place back).
 */
const KEY = "makemycv:fixSession";

type Stored = { ref: string; paid: boolean };

const read = (): Stored | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Stored>;
    return typeof v.ref === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v.ref) && typeof v.paid === "boolean" ? { ref: v.ref, paid: v.paid } : null;
  } catch {
    return null;
  }
};
const write = (v: Stored | null): void => {
  try {
    if (v) window.sessionStorage.setItem(KEY, JSON.stringify(v));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked: there is no session, and the free allowance still works */
  }
};

/** The person chose to start a session. Nothing is charged until the next rewrite is asked for. */
export function beginFixSession(ref: string): void {
  write({ ref, paid: false });
}

export function endFixSession(): void {
  write(null);
}

export const hasFixSession = (): boolean => read() !== null;

/** What the next rewrite request carries. Nothing at all when there is no session. */
export function fixSessionHeaders(): Record<string, string> {
  const s = read();
  if (!s) return {};
  return s.paid ? { "x-credits-pack": s.ref } : { "x-credits-ref": s.ref, "x-credits-action": "bullet_fix_session" };
}

/**
 * After an answer. `used` is the server's word for how the request was paid
 * for ("paid", "included", "free", or none).
 *   paid       the session is open: later requests name it
 *   included   one of its places was used: nothing to change
 *   anything else, with a session in hand: the charge was refused, or every
 *              place is used. The session is over.
 */
export function noteFixSessionAnswer(used: string | null): void {
  const s = read();
  if (!s) return;
  if (used === "paid") write({ ref: s.ref, paid: true });
  else if (used !== "included") write(null);
}

/** A refusal about credits, in plain words. The CV is never touched by one. */
export function fixSessionRefusal(status: number): string | null {
  if (status === 401) return "Sign in to use credits for more rewrites. Your CV is unchanged.";
  if (status === 402) return "There are not enough credits for a rewrite session. Nothing was charged and your CV is unchanged.";
  if (status === 503) return "Credits could not be reached just now. Nothing was charged and your CV is unchanged.";
  return null;
}
