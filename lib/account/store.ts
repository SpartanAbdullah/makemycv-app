/**
 * Pro accounts, browser side (2026-12-07): who is signed in, the account's
 * saved applications, and the calls that change either. One module-level
 * store read with useSyncExternalStore (hooks/useAccount.ts), so no screen
 * sets state in an effect and every screen sees the same answer.
 *
 * The browser's own list (lib/applications.ts) is where a new application
 * lands first, signed in or not: that write cannot fail on a bad connection.
 * For a signed-in person it is only a waiting room. `syncDeviceApplications`
 * sends what is there to the account and takes each record the account
 * accepted OUT of the browser, so the account holds the one copy (owner rule,
 * 2026-12-06: Pro data on the server). A record the account did not take
 * stays where it is; nothing is ever dropped to make a sync "succeed".
 *
 * Nothing here runs unless a screen calls `startAccount()`, and screens call
 * it only behind NEXT_PUBLIC_PRO_ACCOUNTS.
 */
import {
  cleanApplicationTitle,
  deleteStoredApplication,
  loadApplications,
  parseApplicationRecord,
  type SavedApplication,
} from "../applications";
import { markSignOutPending, signOutPending } from "./pendingSignOut";
import { ACCOUNT_LIMITS, type AccountError, type AccountInfo } from "./shared";

export type AccountStatus =
  /** Not asked yet (also what the server render sees). */
  | "unknown"
  /** Asked, and accounts cannot be used right now: the sign-in entry is not shown. */
  | "unavailable"
  | "out"
  | "in";

export type AccountNotice =
  /** Applications that were in this browser are now in the account. */
  | { kind: "moved"; count: number }
  /** The account could not be reached; what is in this browser is still there. */
  | { kind: "not_saved" }
  /** Signed out on this page, but the server has not heard yet (see below). */
  | { kind: "sign_out_pending" };

export type AccountView = {
  status: AccountStatus;
  email: string | null;
  /** The account's applications, newest first. Empty unless signed in. */
  applications: SavedApplication[];
  /** The request in flight, so its button can say so and not be pressed twice. */
  busy: "code" | "verify" | "sign_out" | "delete" | null;
  notice: AccountNotice | null;
};

const INITIAL: AccountView = { status: "unknown", email: null, applications: [], busy: null, notice: null };

let view: AccountView = INITIAL;
let started = false;
let syncing = false;
let syncAgain = false;
const listeners = new Set<() => void>();
/** Told when this module changes the browser's own list (hooks re-read it). */
let onDeviceChange: () => void = () => {};

const set = (patch: Partial<AccountView>) => {
  view = { ...view, ...patch };
  listeners.forEach((cb) => cb());
};

export const subscribeAccount = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const getAccountView = (): AccountView => view;
export const getServerAccountView = (): AccountView => INITIAL;
export const setDeviceListener = (cb: () => void) => {
  onDeviceChange = cb;
};

/* ─── Transport ───────────────────────────────────────────────────────────── */

type Reply<T> = { ok: true; data: T } | { ok: false; error: AccountError };

const KNOWN: AccountError[] = ["bad_request", "wrong_code", "expired_code", "rate_limited", "signed_out", "unavailable"];

async function call<T>(method: string, path: string, body?: unknown): Promise<Reply<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: "offline" };
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (res.ok && data) return { ok: true, data };
  // Switched off, or not configured: accounts are simply not there.
  if (res.status === 404 || res.status === 503) return { ok: false, error: "unavailable" };
  const named = KNOWN.find((e) => e === data?.error);
  return { ok: false, error: named ?? "server_error" };
}

/** A session that ended somewhere else: this browser is signed out, quietly. */
const signedOutHere = () => set({ status: "out", email: null, applications: [], busy: null });

/* ─── A sign-out the server has not heard yet ─────────────────────────────── */

/*
 * Why a sign-out is written down before it is asked for, and what a page
 * does while one stands: ./pendingSignOut.ts.
 */

/** Asks the server to end the session. True when it answered that it has. */
async function endSessionOnServer(): Promise<boolean> {
  markSignOutPending(true);
  const reply = await call("POST", "/api/account/sign-out");
  if (reply.ok) markSignOutPending(false);
  return reply.ok;
}

const readList = (raw: unknown): SavedApplication[] => {
  if (!Array.isArray(raw)) return [];
  const list: SavedApplication[] = [];
  for (const item of raw) {
    const record = parseApplicationRecord(item);
    if (record) list.push(record);
  }
  return list;
};

/* ─── Reading ─────────────────────────────────────────────────────────────── */

async function loadAccountApplications(): Promise<void> {
  const reply = await call<{ applications: unknown }>("GET", "/api/account/applications");
  if (reply.ok) set({ applications: readList(reply.data.applications) });
  else if (reply.error === "signed_out") signedOutHere();
}

/** Asks once who is signed in. Safe to call from every screen that mounts. */
export function startAccount(): void {
  if (started) return;
  started = true;
  void (async () => {
    // Someone signed out here while the server could not be reached: the
    // cookie may still be theirs. Until that session is ended this browser
    // shows no account and no sign-in; the next page that opens tries again.
    if (signOutPending() && !(await endSessionOnServer())) {
      set({ status: "unavailable" });
      return;
    }
    const reply = await call<AccountInfo>("GET", "/api/account");
    if (!reply.ok) {
      set({ status: "unavailable" });
      return;
    }
    if (!reply.data.signedIn) {
      set({ status: "out", email: null });
      return;
    }
    set({ status: "in", email: reply.data.email });
    await loadAccountApplications();
    await syncDeviceApplications();
  })();
}

let rechecking = false;
/**
 * Asks again who is signed in, when something else says this page is out of
 * date: the person signed in, out, or in as somebody else in another tab, or
 * the first question of this page got no answer. Changes nothing when
 * the server cannot be reached, while a sign-out is waiting, or while a
 * request of this page is under way.
 */
export async function recheckAccount(): Promise<void> {
  if (rechecking || view.busy !== null || signOutPending() || view.status === "unknown") return;
  rechecking = true;
  const reply = await call<AccountInfo>("GET", "/api/account");
  rechecking = false;
  if (!reply.ok || view.busy !== null || signOutPending()) return;
  if (!reply.data.signedIn) {
    if (view.status === "in") signedOutHere();
    else if (view.status === "unavailable") set({ status: "out", email: null });
    return;
  }
  if (view.status === "in" && view.email === reply.data.email) return;
  // Somebody else's list is not shown under this name while the right one loads.
  set({ status: "in", email: reply.data.email, applications: [] });
  await loadAccountApplications();
  await syncDeviceApplications();
}

/* ─── Signing in and out ──────────────────────────────────────────────────── */

export async function requestCode(email: string): Promise<AccountError | null> {
  set({ busy: "code", notice: null });
  const reply = await call<{ ok: true }>("POST", "/api/account/code", { email });
  set({ busy: null });
  return reply.ok ? null : reply.error;
}

export async function verifyCode(email: string, code: string): Promise<AccountError | null> {
  set({ busy: "verify", notice: null });
  const reply = await call<AccountInfo>("POST", "/api/account/verify", { email, code });
  if (!reply.ok || !reply.data.signedIn) {
    set({ busy: null });
    return reply.ok ? "server_error" : reply.error;
  }
  // The cookie is this person's now: an older sign-out that never reached
  // the server must not end the session they have just started.
  markSignOutPending(false);
  set({ status: "in", email: reply.data.email, busy: null });
  await loadAccountApplications();
  await syncDeviceApplications();
  return null;
}

/**
 * Ends the session. The page shows the person signed out whatever happens;
 * when the server could not be reached the notice says so, and the sign-out
 * is finished by the next page that opens online (./pendingSignOut.ts).
 */
export async function signOut(): Promise<void> {
  set({ busy: "sign_out", notice: null });
  const ended = await endSessionOnServer();
  signedOutHere();
  if (!ended) set({ notice: { kind: "sign_out_pending" } });
}

/** Deletes the account and everything in it. False when it could not be done. */
export async function deleteAccount(): Promise<AccountError | null> {
  set({ busy: "delete", notice: null });
  const reply = await call<{ ok: true }>("DELETE", "/api/account");
  if (!reply.ok && reply.error !== "signed_out") {
    set({ busy: null });
    return reply.error;
  }
  signedOutHere();
  return null;
}

/**
 * "Start a new CV" (lib/store/cvStore.ts `reset()`): the next person at this
 * computer must not find the last one signed in. Fire and forget; the
 * account itself is untouched. reset() calls this only with accounts on.
 */
export function forgetSession(): void {
  if (typeof window === "undefined") return;
  // Asked even when this page never learned who is signed in (someone who
  // went straight to the builder): the cookie may still be there.
  if (view.status === "in") signedOutHere();
  // With no connection the request is lost; what is written down is not, and
  // the next page that opens ends the session before it shows anything.
  void endSessionOnServer();
}

/* ─── Applications ────────────────────────────────────────────────────────── */

async function upload(records: SavedApplication[]): Promise<string[] | null> {
  const reply = await call<{ accepted: unknown; applications: unknown }>("POST", "/api/account/applications", {
    records,
  });
  if (!reply.ok) {
    if (reply.error === "signed_out") signedOutHere();
    else set({ notice: { kind: "not_saved" } });
    return null;
  }
  set({ applications: readList(reply.data.applications) });
  return Array.isArray(reply.data.accepted) ? reply.data.accepted.filter((id): id is string => typeof id === "string") : [];
}

/**
 * Sends what this browser is holding to the account, then takes out of the
 * browser exactly the records the account accepted. Does nothing when signed
 * out or when the browser holds none. One run at a time: a save that arrives
 * during a run is picked up by a second run straight after.
 */
export async function syncDeviceApplications(): Promise<void> {
  if (view.status !== "in") return;
  if (syncing) {
    syncAgain = true;
    return;
  }
  syncing = true;
  try {
    do {
      syncAgain = false;
      const device = loadApplications().slice(0, ACCOUNT_LIMITS.uploadBatch);
      if (device.length === 0) break;
      const accepted = await upload(device);
      if (!accepted) break;
      let moved = 0;
      for (const id of accepted) if (deleteStoredApplication(id)) moved += 1;
      if (moved > 0) {
        onDeviceChange();
        const before = view.notice?.kind === "moved" ? view.notice.count : 0;
        set({ notice: { kind: "moved", count: before + moved } });
      }
      // Nothing left the browser: sending the same records again cannot help.
      if (moved === 0) break;
    } while (syncAgain || loadApplications().length > 0);
  } finally {
    syncing = false;
  }
}

/**
 * Sends one record straight to the account, for a browser that could not
 * store it (storage full or blocked). The list shows it at once; if the
 * account then refuses it, it is taken back out and the notice says so.
 */
export async function sendToAccount(record: SavedApplication): Promise<void> {
  if (view.status !== "in") return;
  set({ applications: [record, ...view.applications.filter((a) => a.id !== record.id)] });
  const accepted = await upload([record]);
  if (!accepted) set({ applications: view.applications.filter((a) => a.id !== record.id) });
}

/** Renames in the account. The list changes at once; a failure is not retried. */
export function renameInAccount(id: string, title: string): void {
  if (view.status !== "in" || !view.applications.some((a) => a.id === id)) return;
  const next = cleanApplicationTitle(title);
  set({ applications: view.applications.map((a) => (a.id === id ? { ...a, title: next } : a)) });
  void call<{ found: boolean }>("PATCH", `/api/account/applications/${encodeURIComponent(id)}`, { title: next }).then(
    (reply) => {
      if (!reply.ok && reply.error === "signed_out") signedOutHere();
    },
  );
}

/** Deletes from the account. True when the account had it. */
export function removeFromAccount(id: string): boolean {
  if (view.status !== "in" || !view.applications.some((a) => a.id === id)) return false;
  set({ applications: view.applications.filter((a) => a.id !== id) });
  void call<{ found: boolean }>("DELETE", `/api/account/applications/${encodeURIComponent(id)}`).then((reply) => {
    if (!reply.ok && reply.error === "signed_out") signedOutHere();
  });
  return true;
}

export function clearAccountNotice(): void {
  if (view.notice) set({ notice: null });
}

/** Tests only: back to a store nobody has touched. */
export function resetAccountStoreForTests(): void {
  view = INITIAL;
  started = false;
  syncing = false;
  syncAgain = false;
  rechecking = false;
  listeners.clear();
  onDeviceChange = () => {};
}
