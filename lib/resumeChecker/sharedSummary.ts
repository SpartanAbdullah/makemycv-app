/**
 * A report anyone may see (checker 3C, 2026-12-21).
 *
 * "Share report" shares the report's own address. Whoever holds that link
 * can open the report and, through the builder's import, the whole CV. That
 * is right for sending it to yourself and wrong for a group chat.
 *
 * This is the other kind of share: the score and which checks pass, and
 * nothing else. It is a short string carried in the link's fragment
 * (/resume-checker/shared#r=1.67.ppfa…): a version, the score, and one
 * letter per check in CHECK_IDS order. There is no report id in it, so it
 * opens nothing; no name, contact detail, employer or word of the CV; no
 * evidence sentence. It is never stored: the page that shows it reads it
 * from the address, and a fragment is not sent to our server or to
 * analytics (lib/pageLocation.ts drops it).
 *
 * What it does reveal, and the page says so before sharing: the score and
 * which of the 23 checks pass. "Visa status: not found" is in that list.
 */
import { CHECK_IDS, type CheckId, type CheckStatus, type ChecksReport } from "./checks";

export const SHARED_VERSION = 1;
export const SHARED_PARAM = "r";

const LETTER: Record<CheckStatus, string> = { pass: "p", partial: "a", fail: "f", na: "n", waiting: "w" };
const STATUS: Record<string, CheckStatus> = { p: "pass", a: "partial", f: "fail", n: "na", w: "waiting" };

export type SharedSummary = { total: number; statuses: Record<CheckId, CheckStatus> };

/** The string for a report. Only the score and one letter a check. */
export function encodeShared(report: Pick<ChecksReport, "total" | "checks">): string {
  const letters = CHECK_IDS.map((id) => LETTER[report.checks.find((c) => c.id === id)?.status ?? "na"]).join("");
  const total = Math.max(0, Math.min(100, Math.round(report.total)));
  return `${SHARED_VERSION}.${total}.${letters}`;
}

/** The summary in a string, or null when it is not one (wrong version, length, letters or score). */
export function decodeShared(value: string | null | undefined): SharedSummary | null {
  if (!value) return null;
  const m = /^(\d{1,2})\.(\d{1,3})\.([pafnw]+)$/.exec(value.trim());
  if (!m || Number(m[1]) !== SHARED_VERSION) return null;
  const total = Number(m[2]);
  if (total > 100 || m[3].length !== CHECK_IDS.length) return null;
  const statuses = Object.fromEntries(CHECK_IDS.map((id, i) => [id, STATUS[m[3][i]]])) as Record<CheckId, CheckStatus>;
  return { total, statuses };
}

/** The fragment part of an address ("#r=1.67.pp…"), read. */
export function readSharedHash(hash: string): SharedSummary | null {
  const raw = hash.replace(/^#/, "");
  const pair = raw.split("&").find((p) => p.startsWith(`${SHARED_PARAM}=`));
  return decodeShared(pair ? decodeURIComponent(pair.slice(SHARED_PARAM.length + 1)) : null);
}

export const sharedPath = (encoded: string): string => `/resume-checker/shared#${SHARED_PARAM}=${encoded}`;

/** Counts for the headline, counted from the letters themselves. */
export function sharedCounts(s: SharedSummary): { pass: number; toFix: number; notScored: number } {
  const all = Object.values(s.statuses);
  return {
    pass: all.filter((x) => x === "pass").length,
    toFix: all.filter((x) => x === "fail" || x === "partial").length,
    notScored: all.filter((x) => x === "na" || x === "waiting").length,
  };
}

/** The words that go with a shared link. No name, no figure beyond the score. */
export const sharedMessage = (total: number): string =>
  `My CV scored ${total} out of 100 on MakeMyCV's free ATS check for UAE jobs. This link shows the score and which checks pass, not my CV.`;
