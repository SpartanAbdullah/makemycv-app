/**
 * Which single row the post-export card shows.
 *
 * The card used to stack the tip line, stars and an email form on every
 * export. Since 2026-11-07 it shows one sentence and one row per export,
 * rotating by a per-browser export count.
 *
 * Order (owner decision 2026-11-21, product audit Q12 — it supersedes the
 * 2026-11-07 "follow first"): the moment after a download is when a person
 * most wants the next useful step, so the FIRST export points to it — tailor
 * the CV to a job, write the cover letter. The asks that serve us come after.
 * A person who exports once is helped, not asked.
 *
 * Among the asks the rating comes first, then email, then a follow (owner's
 * yes, 2026-12-08; it was email, stars, follow). The rating is one tap and it
 * is the proof the home page shows; with the pack on it used to wait for the
 * fourth download, which most people never make, so about 3 in 100 exporters
 * were ever asked.
 *
 * With the application pack on the next step is the pack and it takes every
 * other export (owner's request 2026-12-07, "make the pack link after
 * download more visible"); see ORDER_PACK.
 *
 * The count lives beside `mmcv_rated_at` and `mmcv_subscribed_at`, not in the
 * CV store: it describes this browser's asks, never the CV.
 */

export type ExportAsk = "next" | "email" | "stars" | "follow";
/** The line above the row: the paid review, the tip link, or no line at all. */
export type ExportSentence = "service" | "support" | "none";

/** The two asks that can have nothing to show (answered already, or switched off). */
export type AnswerableAsk = "email" | "stars";

const KEY = "mmcv_export_asks";
const VERSION = 1;
const ORDER: readonly ExportAsk[] = ["next", "stars", "email", "follow"];
/**
 * With the application pack on (2026-12-07): the next step is the pack, and it
 * comes round on every other export, starting with the first. Once in four
 * meant a person saw it on their first download only (people download about
 * four times), and anyone who had downloaded before the pack existed did not
 * see it until their fifth. The three asks keep their order and share the
 * even exports. The first export is still never an ask.
 */
const ORDER_PACK: readonly ExportAsk[] = ["next", "stars", "next", "email", "next", "follow"];

const orderFor = (packOn: boolean) => (packOn ? ORDER_PACK : ORDER);
const indexFor = (n: number, length: number) => (Math.max(1, Math.floor(n)) - 1) % length;

/** The row SCHEDULED for export `n` (1-based; below 1 counts as the first). */
export function askForExport(n: number, packOn = false): ExportAsk {
  const order = orderFor(packOn);
  return order[indexFor(n, order.length)];
}

/**
 * The row actually shown for export `n`: the scheduled one, or — when that
 * one has nothing to ask — the next in the order that does. "next" and
 * "follow" always have something to show, so the walk always ends.
 */
export function resolveExportAsk(
  n: number,
  canAsk: (ask: AnswerableAsk) => boolean,
  packOn = false,
): ExportAsk {
  const order = orderFor(packOn);
  const start = indexFor(n, order.length);
  // With the pack on, an ask that has nothing to show gives way to the next
  // ASK, not to the pack row its neighbour holds: the pack keeps to every
  // other export and never takes all of them.
  const scheduled = order[start];
  if (scheduled === "next") return "next";
  for (let step = 0; step < order.length; step += 1) {
    const ask = order[(start + step) % order.length];
    if (ask === "next") {
      if (packOn) continue;
      return ask;
    }
    if (ask === "follow" || canAsk(ask)) return ask;
  }
  return "follow";
}

/** The tip link is not offered again for this long after it was shown, pressed or not. */
export const SUPPORT_EVERY_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether the tip link may be shown again. A clock that jumped either way counts as time passed. */
export const supportDue = (shownAt: number | null, now: number): boolean =>
  shownAt === null || Math.abs(now - shownAt) >= SUPPORT_EVERY_MS;

/**
 * The sentence above the row. With the paid review on, odd exports mention it,
 * so a person who exports once still sees it and the exposure test stays whole.
 *
 * The tip link (owner, 24 Dec 2026) used to be the sentence on every other
 * export, or on every one with the review off. Now it is shown at most once in
 * 30 days, and only on an even export: the first is never an ask, and the odd
 * ones hold the next step, which leads to MakeMyCV Pro. The rest have no line.
 */
export function sentenceForExport(n: number, serviceOn: boolean, supportOk: boolean): ExportSentence {
  const odd = Math.max(1, Math.floor(n)) % 2 === 1;
  if (odd) return serviceOn ? "service" : "none";
  return supportOk ? "support" : "none";
}

/** Discards rather than guesses: anything that isn't this shape reads as 0. */
export function parseExportCount(raw: string | null): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; count?: unknown };
    if (parsed?.v !== VERSION) return 0;
    const { count } = parsed;
    return typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : 0;
  } catch {
    return 0;
  }
}

/** When the tip link was last shown (ms), kept in the same record. Unreadable reads as never. */
export function parseSupportShownAt(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const at = (JSON.parse(raw) as { supportAt?: unknown } | null)?.supportAt;
    return typeof at === "number" && Number.isFinite(at) && at > 0 ? at : null;
  } catch {
    return null;
  }
}

export function serializeExportCount(count: number, supportAt: number | null = null): string {
  return JSON.stringify(supportAt === null ? { v: VERSION, count } : { v: VERSION, count, supportAt });
}

/** Records one export and returns its 1-based number. Treated as the first without storage. */
export function nextExportNumber(): number {
  try {
    const raw = window.localStorage.getItem(KEY);
    const count = parseExportCount(raw) + 1;
    window.localStorage.setItem(KEY, serializeExportCount(count, parseSupportShownAt(raw)));
    return count;
  } catch {
    return 1;
  }
}

/** Without storage nobody can be promised "not again", so the link is not offered. */
export function supportMayShow(now = Date.now()): boolean {
  try {
    return supportDue(parseSupportShownAt(window.localStorage.getItem(KEY)), now);
  } catch {
    return false;
  }
}

/** Records that the tip link was shown with this export. */
export function markSupportShown(now = Date.now()): void {
  try {
    window.localStorage.setItem(KEY, serializeExportCount(parseExportCount(window.localStorage.getItem(KEY)), now));
  } catch {
    /* no storage: supportMayShow() already said no */
  }
}
