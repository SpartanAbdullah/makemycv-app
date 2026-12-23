/**
 * Who is a MakeMyCV Pro member, as the menu knows it (23 Dec 2026, owner's
 * brief). BYTE-IDENTICAL in makemycv-app and makemycv-site: change both.
 *
 *   none    a visitor, or somebody who has bought nothing: the pill leads to /pro
 *   active  bought a pack and has credits: the crown, and the dashboard
 *   empty   bought a pack and used it up: the outlined crown, and "Top up"
 *
 * THE SERVER SAYS SO OR IT IS NOT SO. The answer comes from the app's
 * /api/member (lib/server/member.ts there), which reads the payment and the
 * credits. It is kept in this page's memory and nowhere else: not in storage,
 * not in a cookie, not in the address. Until there is an answer, after a
 * failed request and for an answer this file does not know, the state is
 * "none", so a crown is never drawn and then taken away.
 *
 * Nothing is asked for `null` (Pro closed, or nobody signed in). It imports
 * nothing: the ATS checker and the builder draw this too.
 */
export type MemberState = "none" | "active" | "empty";
/** `known` is false until the server has answered, or failed to, for this person. */
export type Member = { state: MemberState; credits: number; known: boolean };

export const NO_MEMBER: Member = { state: "none", credits: 0, known: false };
/** The server has said "not a member", or could not be asked. */
const NOT_A_MEMBER: Member = { state: "none", credits: 0, known: true };

/** The app's own "the balance changed" event (lib/credits/client.ts there; member.test.ts compares the two). */
export const MEMBER_CHANGED = "mmcv:credits-changed";

/** Coming back to a tab asks again; while no crown is drawn, not more often than this. */
export const ASK_AGAIN_MS = 60_000;

/** A question without an answer for this long has failed. */
export const GIVE_UP_MS = 6_000;

/** The server's answer, or null when it is not one. */
export function readMember(raw: unknown): Member | null {
  const d = (raw ?? {}) as { member?: unknown; credits?: unknown };
  if (d.member === "none") return NOT_A_MEMBER;
  if (d.member !== "active" && d.member !== "empty") return null;
  const credits = typeof d.credits === "number" && Number.isInteger(d.credits) && d.credits > 0 ? d.credits : 0;
  // The word and the number have to agree, or neither is believed.
  if ((d.member === "active") !== credits > 0) return null;
  return { state: d.member, credits, known: true };
}

let current: Member = NO_MEMBER;
/** Whose answer `current` is: the account on the app, one word on the site. Never sent. */
let who: string | null = null;
let askedAt = 0;
/** Only the newest question may answer. */
let turn = 0;
/** Nobody has been listening for a while (the dashboard and the credits page draw no pill): what is known may be old. */
let stale = false;
/** A question that came too soon after the last one, asked when the minute is up. */
let later: ReturnType<typeof setTimeout> | null = null;
const dropLater = () => {
  if (later !== null) clearTimeout(later);
  later = null;
};
const listeners = new Set<() => void>();

const set = (next: Member) => {
  if (next.state === current.state && next.credits === current.credits && next.known === current.known) return;
  current = next;
  listeners.forEach((cb) => cb());
};

export const subscribeMember = (cb: () => void) => {
  listeners.add(cb);
  stale = false;
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) stale = true;
  };
};
/**
 * What is known about `whose`. About anybody else, and about a "none" that may
 * be old, nothing is known: so one person's crown is not drawn for the next,
 * and a link that is there for visitors does not turn into a crown.
 */
export const getMember = (whose: string | null = who): Member => (whose !== who || (stale && current.state === "none") ? NO_MEMBER : current);
export const getServerMember = (): Member => NO_MEMBER;

function askLater(url: string, wait: number): void {
  later ??= setTimeout(() => {
    later = null;
    if (who !== null) void ask(url, Date.now());
  }, wait);
}

async function ask(url: string, now: number, strict = false): Promise<void> {
  askedAt = now;
  dropLater();
  const mine = ++turn;
  let next: Member | null = null;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), GIVE_UP_MS);
  try {
    // "include": www asks the app, which is another origin of the same site.
    const res = await fetch(url, { credentials: "include", cache: "no-store", signal: stop.signal });
    next = res.ok ? readMember(await res.json()) : null;
  } catch {
    /* no connection, or no answer in time */
  } finally {
    clearTimeout(timer);
  }
  if (mine !== turn) return;
  // Failed. While the person stayed on the page, what the server said last still stands. After they were away it may be
  // somebody else's (www cannot see a sign-out), so a crown goes, and is asked for once more in a minute.
  if (next === null && strict && current.state !== "none") askLater(url, ASK_AGAIN_MS);
  set(next ?? (strict ? NOT_A_MEMBER : { ...current, known: true }));
}

/**
 * Says for whom this page is drawn, and asks when that is somebody new.
 * Safe to call from every pill on the page: they share one question. For the
 * same person it asks again when no pill was there to hear of a change.
 */
export function memberFor(next: string | null, url: string, now: number = Date.now()): void {
  if (next === who) {
    if (next === null || !stale) return;
    stale = false;
    // A crown stays while it is asked about; "none" goes back to "not known yet".
    if (current.state === "none") set(NO_MEMBER);
    void ask(url, now, true);
    return;
  }
  who = next;
  stale = false;
  dropLater();
  turn++;
  askedAt = 0;
  // Never one person's crown over another's name, not for a moment.
  set(NO_MEMBER);
  if (next !== null) void ask(url, now);
}

/**
 * Ask again.
 *   "now"       after a purchase or a spend: at once
 *   "return"    the person is back on this tab: at once while a crown is drawn
 *               (they may have signed out in another tab, and www cannot see
 *               that), otherwise at most once a minute; one that comes too
 *               soon is asked when the minute is up
 *   "restored"  the Back button brought the page as it was left: at once
 * After "return" and "restored" an old crown is not kept when the server
 * cannot be asked.
 */
export function askMemberAgain(url: string, why: "now" | "return" | "restored", now: number = Date.now()): void {
  if (who === null) return;
  if (why === "return" && current.state === "none" && now - askedAt < ASK_AGAIN_MS) {
    askLater(url, ASK_AGAIN_MS - (now - askedAt));
    return;
  }
  void ask(url, now, why !== "now");
}

/** Tests only. */
export function resetMemberForTests(): void {
  current = NO_MEMBER;
  who = null;
  askedAt = 0;
  stale = false;
  dropLater();
  turn++;
  listeners.clear();
}
