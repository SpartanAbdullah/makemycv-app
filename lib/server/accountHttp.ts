/**
 * What every /api/account route shares (2026-12-07): the wiring of
 * lib/server/account.ts to the real database, the session cookie, the
 * same-origin check, the rate limits and a log line that cannot carry an
 * email address.
 */
import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { SESSION_COOKIE } from "../account/shared";
import { makeAccounts, type AccountUser } from "./account";
import { APP_ORIGIN } from "./origins";
import { makeLimiter } from "./rateLimit";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert } from "./supabase";

export const accounts = makeAccounts({
  insert: sbInsert,
  upsert: sbUpsert,
  insertNew: sbInsertNew,
  patch: sbPatch,
  select: sbSelect,
  remove: sbDelete,
});

/** Never cached: every answer here is about one person. */
export const json = (body: unknown, status = 200): NextResponse =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The answer of every account route while the feature is switched off. */
export const notFound = (): NextResponse => json({ error: "not_found" }, 404);

/** The raw session token from the request's cookies, or null. */
export function sessionToken(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const at = part.indexOf("=");
    if (at === -1) continue;
    if (part.slice(0, at).trim() === SESSION_COOKIE) return part.slice(at + 1).trim() || null;
  }
  return null;
}

export const currentUser = (request: Request): Promise<AccountUser | null> =>
  accounts.readSession(sessionToken(request));

/**
 * True when a request that changes something was sent by our own page.
 *
 * The cookie is SameSite=Lax, which already keeps it off a POST from another
 * site. It does not keep it off a POST from another *.makemycv.ae origin (the
 * marketing site is "same site" to a browser), so the Origin header has to
 * name this app itself. A browser always sends Origin on POST, PATCH and
 * DELETE; a request without one is not from a page of ours.
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const own = [request.headers.get("host"), new URL(APP_ORIGIN).host];
  return own.includes(host);
}

/** HttpOnly, so no script can read it; Secure; first-party only. */
export function setSessionCookie(res: NextResponse, token: string, maxAgeSeconds: number): NextResponse {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set({ name: SESSION_COOKIE, value: "", httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}

/**
 * Rate limits. Codes are limited twice: by the caller's address, and by the
 * email address being asked for (as a hash; the address itself never goes
 * into the limiter's store), so nobody can fill a stranger's inbox or keep
 * guessing at their code.
 */
export const accountLimits = {
  codeByIp: {
    burst: makeLimiter({ limiter: Ratelimit.slidingWindow(3, "60 s"), prefix: "mmcv_acct_code_burst" }),
    daily: makeLimiter({ limiter: Ratelimit.slidingWindow(12, "24 h"), prefix: "mmcv_acct_code_daily" }),
  },
  codeByEmail: {
    burst: makeLimiter({ limiter: Ratelimit.slidingWindow(3, "10 m"), prefix: "mmcv_acct_mail_burst" }),
    daily: makeLimiter({ limiter: Ratelimit.slidingWindow(8, "24 h"), prefix: "mmcv_acct_mail_daily" }),
  },
  verifyByIp: {
    burst: makeLimiter({ limiter: Ratelimit.slidingWindow(10, "60 s"), prefix: "mmcv_acct_verify_burst" }),
    daily: makeLimiter({ limiter: Ratelimit.slidingWindow(60, "24 h"), prefix: "mmcv_acct_verify_daily" }),
  },
  writeByUser: {
    burst: makeLimiter({ limiter: Ratelimit.slidingWindow(30, "60 s"), prefix: "mmcv_acct_write_burst" }),
    daily: makeLimiter({ limiter: Ratelimit.slidingWindow(400, "24 h"), prefix: "mmcv_acct_write_daily" }),
  },
};

/**
 * One line per failed account request. The database client's own error text
 * names the request path, and for these tables the path can contain an email
 * address, so only the verb, the table and the status are printed. Anything
 * else is reduced to the error's name.
 */
export function describeAccountError(err: unknown): string {
  const message = err instanceof Error ? err.message : "";
  const db = /^Supabase ([A-Z]+) ([a-z_]+)\S* → (\d{3})/.exec(message);
  if (db) return `Supabase ${db[1]} ${db[2]} ${db[3]}`;
  const mail = /^Resend → (\d{3})/.exec(message);
  if (mail) return `Resend ${mail[1]}`;
  return err instanceof Error ? err.name : "unknown";
}

export function logAccountError(route: string, err: unknown): void {
  console.error(`[${route}] ${describeAccountError(err)}`);
}
