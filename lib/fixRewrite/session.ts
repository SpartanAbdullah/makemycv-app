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

export type FixSession = { ref: string; paid: boolean };

const read = (): FixSession | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<FixSession>;
    return typeof v.ref === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v.ref) && typeof v.paid === "boolean" ? { ref: v.ref, paid: v.paid } : null;
  } catch {
    return null;
  }
};
const write = (v: FixSession | null): void => {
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

/** The session a request is sent under, or null. Read ONCE, before the request: another one may change it meanwhile. */
export const currentFixSession = (): FixSession | null => read();

/** What a rewrite request carries. Nothing at all when there is no session. */
export function fixSessionHeaders(s: FixSession | null = read()): Record<string, string> {
  if (!s) return {};
  return s.paid ? { "x-credits-pack": s.ref } : { "x-credits-ref": s.ref, "x-credits-action": "bullet_fix_session" };
}

/**
 * After an answer to a request that was sent under `sent`. `used` is the
 * server's word for how it was paid for, `error` its error word.
 *
 * A PAID SESSION IS FORGOTTEN FOR ONE REASON ONLY: the server answered "free",
 * which is what it says when every place is used. A wait of a minute, a busy
 * model or a lost connection leaves the paid places where they are.
 *
 * The request that pays: a refusal (no sign-in, not enough credits) means
 * nothing was charged, so there is no session; nor is there one when it was
 * charged and did not end in a rewrite, because the charge was given back.
 * Credits out of reach says
 * nothing either way: the id is kept as it is, and sending it again can
 * never charge twice. After any
 * other answer the id is used by name from now on. If the charge stands it is
 * covered; if it was given back the server says "free" and it is forgotten.
 *
 * Returns true when the same request should be sent once more, by name: two
 * rewrites were pressed at the start of a session and the other one paid.
 */
export function noteFixSessionAnswer(sent: FixSession | null, answer: { status: number; used: string | null; error?: string }): boolean {
  if (!sent) return false;
  const now = read();
  const forget = () => {
    if (now?.ref === sent.ref) write(null);
  };
  if (sent.paid) {
    if (answer.used === "free") forget();
    return false;
  }
  if (answer.used === null && answer.status === 503) return false;
  const givenBack = answer.used === "paid" && answer.status !== 200;
  if (givenBack || (answer.used === null && (answer.status === 401 || answer.status === 402))) {
    forget();
    return false;
  }
  if (now === null || now.ref === sent.ref) write({ ref: sent.ref, paid: true });
  return answer.status === 400 && answer.error === "bad_credits_request";
}

/** A refusal about credits, in plain words. The CV is never touched by one. */
export function fixSessionRefusal(status: number): string | null {
  if (status === 401) return "Sign in to use credits for more rewrites. Your CV is unchanged.";
  if (status === 402) return "There are not enough credits for a rewrite session. Nothing was charged and your CV is unchanged.";
  if (status === 503) return "Credits could not be reached just now. Try again: a session is never charged twice. Your CV is unchanged.";
  return null;
}
