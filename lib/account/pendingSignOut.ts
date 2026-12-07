/**
 * A sign-out the server has not heard yet (2026-12-07).
 *
 * The session cookie is HttpOnly: only the server's answer can take it away.
 * A sign-out (or "Start a new CV") made with no connection would leave it in
 * the browser, and the next person to open the page online would be signed
 * in as the last one. So the intention is written down before the request
 * and crossed out only when the server has answered. While it stands, a page
 * that opens ends the session FIRST and shows no account until that worked
 * (`startAccount` in ./store.ts).
 *
 * What is written is a mark, the same for everyone: never the session, an
 * address or anything else about the person (shared.test.ts checks). It
 * describes the browser, not the CV, so `reset()` leaves it alone. A browser
 * that refuses the write loses this protection, not the sign-out: the
 * request is still made.
 */
export const SIGN_OUT_PENDING_KEY = "mmcv_sign_out_pending";

const MARK = "1";

const storage = (): Storage | null => {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
};

export function signOutPending(): boolean {
  try {
    return storage()?.getItem(SIGN_OUT_PENDING_KEY) === MARK;
  } catch {
    return false;
  }
}

export function markSignOutPending(pending: boolean): void {
  try {
    if (pending) storage()?.setItem(SIGN_OUT_PENDING_KEY, MARK);
    else storage()?.removeItem(SIGN_OUT_PENDING_KEY);
  } catch {
    /* A browser that keeps nothing: see the note above. */
  }
}
