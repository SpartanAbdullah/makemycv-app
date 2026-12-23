/**
 * Pro accounts, server side (2026-12-07): sign-in codes, sessions, and the
 * account's copy of the saved applications. Server-only.
 *
 * Everything here goes through a `Db`, which in production is the thin
 * PostgREST client in ./supabase.ts and in the tests is an in-memory stand-in
 * (./accountTestDb.ts), so the rules below are tested without a database.
 *
 * The rules:
 *
 * - A code is six digits from the system's random source, emailed once and
 *   stored only as a SHA-256 of "email:code". It works for ten minutes, for
 *   five tries, once. Asking for a new code kills the old one. (Two requests
 *   at the same instant can each leave a code; then either works, the five
 *   tries are shared, and the first one used ends both.)
 * - A session is 32 random bytes in an HttpOnly cookie; only its SHA-256 is
 *   stored. Signing out deletes the row, so a copied cookie stops working.
 * - A saved application is read with the SAME parser the browser uses
 *   (`parseApplicationRecord`), and its CV goes through `snapshotCv` again
 *   here: a photo can never reach the database, whatever a client sends.
 * - Sending a record that is already in the account changes nothing, so a
 *   stale copy in one browser cannot undo a rename made in another.
 * - Deleting the account deletes every row that belongs to it.
 *
 * Never log an email address, a code, a token or anything from a CV.
 */
import { randomBytes, randomInt } from "node:crypto";
import {
  cleanApplicationTitle,
  parseApplicationRecord,
  snapshotCv,
  type SavedApplication,
} from "../applications";
import { KARAK_CREDITS_ON } from "../config/karakCredits";
import { ACCOUNT_LIMITS, accountDisclosure } from "../account/shared";
import { CURRENT_VERSION } from "../store/migrate";
import { hashToken, tokenMatches } from "./tokens";

type Row = Record<string, unknown>;

/** The five things an account needs from a database. Filters are PostgREST strings. */
export type Db = {
  insert<T extends Row = Row>(table: string, row: Row, select?: string): Promise<T>;
  upsert<T extends Row = Row>(table: string, row: Row, onConflict: string, select?: string): Promise<T>;
  insertNew<T extends Row = Row>(table: string, rows: Row[], onConflict: string, select?: string): Promise<T[]>;
  patch<T extends Row = Row>(table: string, filter: string, patch: Row, select?: string): Promise<T[]>;
  select<T extends Row = Row>(table: string, query: string): Promise<T[]>;
  remove(table: string, filter: string): Promise<number>;
};

export type AccountUser = { id: string; email: string };
export type CodeVerdict = "ok" | "wrong" | "expired";

/** An application's id as the browser made it: a UUID, or the time-based fallback. */
const CLIENT_ID_RE = /^[A-Za-z0-9-]{1,80}$/;
const SESSION_TOKEN_RE = /^[A-Za-z0-9_-]{40,64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const enc = encodeURIComponent;
const codeKey = (email: string, code: string) => `${email}:${code}`;

type ApplicationRow = {
  client_id: string;
  created_at: string;
  title: string;
  job_text: string;
  changes: number;
  cv: unknown;
};
const APPLICATION_COLUMNS = "client_id,created_at,title,job_text,changes,cv";

/** A database row as the record the screens use, or null when it cannot be read. */
function toRecord(row: ApplicationRow): SavedApplication | null {
  const at = new Date(row.created_at);
  if (Number.isNaN(at.getTime())) return null;
  return parseApplicationRecord({
    id: row.client_id,
    // Postgres prints "+00:00"; the browser's own records end in "Z". One
    // form, so the two sort together.
    createdAt: at.toISOString(),
    title: row.title,
    jobText: row.job_text,
    changes: row.changes,
    cv: row.cv,
  });
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Codes one address can hold at once. More than one only after a race (see verifyCode). */
const LIVE_CODES = 5;

export function makeAccounts(db: Db, now: () => Date = () => new Date()) {
  const later = (ms: number) => new Date(now().getTime() + ms).toISOString();

  /** Makes a code for this address and returns it, to be emailed. Kills any older code. */
  async function issueCode(email: string): Promise<string> {
    await db.remove("pro_login_codes", `email=eq.${enc(email)}`);
    // A code that was asked for and never used is an email address with no
    // account behind it. Nothing else would ever remove it, so every request
    // sweeps the ones that ran out more than a day ago, whoever they were for.
    await db.remove("pro_login_codes", `expires_at=lt.${enc(later(-DAY_MS))}`);
    const code = String(randomInt(0, 10 ** ACCOUNT_LIMITS.codeLength)).padStart(ACCOUNT_LIMITS.codeLength, "0");
    await db.insert(
      "pro_login_codes",
      {
        email,
        code_hash: hashToken(codeKey(email, code)),
        created_at: now().toISOString(),
        expires_at: later(ACCOUNT_LIMITS.codeMinutes * 60_000),
      },
      "id",
    );
    return code;
  }

  /**
   * Checks a typed code. Every call that reaches a live code uses up one of
   * its tries, right or wrong, BEFORE the comparison, and the update names
   * the count it read: two requests racing on the same code cannot both
   * spend the same try.
   *
   * An address normally has one code. Two requests made at the same instant
   * (two tabs, a double tap on a slow line) can each remove the old code
   * before either writes its own, and then two are live and two emails
   * arrive in either order. Whichever the person types must work, so every
   * live code is checked, and every live code loses a try on each call: the
   * five tries belong to the address, not to each code. One sign-in comes
   * out of them, however the requests fall (see the claim below).
   */
  async function verifyCode(email: string, code: string): Promise<CodeVerdict> {
    const rows = await db.select<{ id: string; code_hash: string; expires_at: string; attempts: number }>(
      "pro_login_codes",
      `email=eq.${enc(email)}&used_at=is.null&order=created_at.desc&limit=${LIVE_CODES}&select=id,code_hash,expires_at,attempts`,
    );
    const live = rows.filter(
      (r) => new Date(r.expires_at).getTime() > now().getTime() && r.attempts < ACCOUNT_LIMITS.codeAttempts,
    );
    if (live.length === 0) return "expired";

    let row: (typeof live)[number] | null = null;
    for (const candidate of live) {
      const spent = await db.patch(
        "pro_login_codes",
        `id=eq.${candidate.id}&attempts=eq.${candidate.attempts}`,
        { attempts: candidate.attempts + 1 },
        "id",
      );
      const matches = tokenMatches(codeKey(email, code), candidate.code_hash);
      if (spent.length > 0 && matches && !row) row = candidate;
    }
    if (!row) return "wrong";

    // ONE statement takes every code this call saw live, not only the one
    // that matched. Two requests holding two different codes then cannot
    // both be let in: whichever statement runs second finds its code already
    // taken. Only the codes seen above are named, so a code issued since is
    // left alone.
    const ids = live.map((r) => r.id).filter((id) => UUID_RE.test(id));
    const taken = await db.patch<{ id: string }>(
      "pro_login_codes",
      `id=in.(${ids.join(",")})&used_at=is.null`,
      { used_at: now().toISOString() },
      "id",
    );
    if (!taken.some((t) => t.id === row.id)) return "expired";
    await db.remove("pro_login_codes", `email=eq.${enc(email)}`);
    return "ok";
  }

  /** Finds or makes the account for a proven address and starts a session. */
  async function signIn(email: string): Promise<{ token: string; user: AccountUser; maxAgeSeconds: number }> {
    const user = await db.upsert<AccountUser>(
      "pro_users",
      { email, last_sign_in_at: now().toISOString(), disclosure_version: accountDisclosure(KARAK_CREDITS_ON).version },
      "email",
      "id,email",
    );
    // An account nobody has signed in to for two years is deleted, with its
    // applications, sessions and ledger (the policy on www says so). There is
    // no job for it: every sign-in sweeps. The person signing in now was
    // stamped a line above, so they are never among the ones that go.
    await db.remove("pro_users", `last_sign_in_at=lt.${enc(later(-ACCOUNT_LIMITS.unusedDays * DAY_MS))}`);
    // Sessions that have run out are of no use to anyone; take them away here
    // rather than keep a job for it.
    await db.remove("pro_sessions", `user_id=eq.${user.id}&expires_at=lt.${enc(now().toISOString())}`);
    const token = randomBytes(32).toString("base64url");
    const maxAgeSeconds = ACCOUNT_LIMITS.sessionDays * 24 * 60 * 60;
    await db.insert(
      "pro_sessions",
      {
        user_id: user.id,
        token_hash: hashToken(token),
        created_at: now().toISOString(),
        expires_at: later(maxAgeSeconds * 1000),
      },
      "id",
    );
    return { token, user: { id: user.id, email: user.email }, maxAgeSeconds };
  }

  /** The account a cookie belongs to, or null (no cookie, signed out, run out). */
  async function readSession(token: string | null | undefined): Promise<AccountUser | null> {
    if (!token || !SESSION_TOKEN_RE.test(token)) return null;
    const sessions = await db.select<{ user_id: string }>(
      "pro_sessions",
      `token_hash=eq.${hashToken(token)}&expires_at=gt.${enc(now().toISOString())}&limit=1&select=user_id`,
    );
    const session = sessions[0];
    if (!session || !UUID_RE.test(session.user_id)) return null;
    const users = await db.select<AccountUser>("pro_users", `id=eq.${session.user_id}&limit=1&select=id,email`);
    return users[0] ? { id: users[0].id, email: users[0].email } : null;
  }

  async function endSession(token: string | null | undefined): Promise<void> {
    if (!token || !SESSION_TOKEN_RE.test(token)) return;
    await db.remove("pro_sessions", `token_hash=eq.${hashToken(token)}`);
  }

  /** Everything the account holds, then the account. The tables cascade from pro_users. */
  async function deleteAccount(user: AccountUser): Promise<void> {
    await db.remove("pro_login_codes", `email=eq.${enc(user.email)}`);
    await db.remove("pro_users", `id=eq.${user.id}`);
  }

  /** The account's applications, newest first. A row that cannot be read is left out. */
  async function listApplications(userId: string): Promise<SavedApplication[]> {
    const rows = await db.select<ApplicationRow>(
      "pro_applications",
      `user_id=eq.${userId}&order=created_at.desc&limit=${ACCOUNT_LIMITS.applications}&select=${APPLICATION_COLUMNS}`,
    );
    const list: SavedApplication[] = [];
    for (const row of rows) {
      const record = toRecord(row);
      if (record) list.push(record);
    }
    return list;
  }

  /**
   * Adds records to the account and returns the account's list. A record that
   * is not exactly ours is skipped, as the browser's own parser would skip
   * it; one already in the account is left as it is. The oldest go when the
   * account holds more than its limit.
   */
  async function saveApplications(userId: string, raw: unknown): Promise<{ accepted: string[]; list: SavedApplication[] }> {
    const items = Array.isArray(raw) ? raw.slice(0, ACCOUNT_LIMITS.uploadBatch) : [];
    const rows: Row[] = [];
    const accepted: string[] = [];
    for (const item of items) {
      const record = parseApplicationRecord(item);
      if (!record || !CLIENT_ID_RE.test(record.id) || accepted.includes(record.id)) continue;
      const cv = { ...snapshotCv(record.cv), version: CURRENT_VERSION };
      if (Buffer.byteLength(JSON.stringify(cv), "utf8") > ACCOUNT_LIMITS.cvBytes) continue;
      accepted.push(record.id);
      rows.push({
        user_id: userId,
        client_id: record.id,
        created_at: record.createdAt,
        title: record.title,
        job_text: record.jobText,
        changes: record.changes,
        cv,
      });
    }
    if (rows.length > 0) await db.insertNew("pro_applications", rows, "user_id,client_id", "id");

    const extra = await db.select<{ id: string }>(
      "pro_applications",
      `user_id=eq.${userId}&order=created_at.desc&offset=${ACCOUNT_LIMITS.applications}&limit=100&select=id`,
    );
    const ids = extra.map((r) => r.id).filter((id) => UUID_RE.test(id));
    if (ids.length > 0) await db.remove("pro_applications", `user_id=eq.${userId}&id=in.(${ids.join(",")})`);

    return { accepted, list: await listApplications(userId) };
  }

  /** False when the account has no such application. */
  async function renameApplication(userId: string, clientId: string, title: unknown): Promise<boolean> {
    if (!CLIENT_ID_RE.test(clientId) || typeof title !== "string") return false;
    const rows = await db.patch(
      "pro_applications",
      `user_id=eq.${userId}&client_id=eq.${clientId}`,
      { title: cleanApplicationTitle(title) },
      "id",
    );
    return rows.length > 0;
  }

  /** False when the account has no such application. */
  async function deleteApplication(userId: string, clientId: string): Promise<boolean> {
    if (!CLIENT_ID_RE.test(clientId)) return false;
    return (await db.remove("pro_applications", `user_id=eq.${userId}&client_id=eq.${clientId}`)) > 0;
  }

  /** The sum of the ledger. Nothing writes to it until credits are sold. */
  async function creditBalance(userId: string): Promise<number> {
    const rows = await db.select<{ delta: number }>("pro_credit_ledger", `user_id=eq.${userId}&select=delta`);
    return rows.reduce((sum, r) => sum + (Number.isInteger(r.delta) ? r.delta : 0), 0);
  }

  return {
    issueCode,
    verifyCode,
    signIn,
    readSession,
    endSession,
    deleteAccount,
    listApplications,
    saveApplications,
    renameApplication,
    deleteApplication,
    creditBalance,
  };
}

export type Accounts = ReturnType<typeof makeAccounts>;
