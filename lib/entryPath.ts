/**
 * How a tab arrived at the builder (analytics audit 2026-12, row 5).
 *
 * 44% of the people who open the builder's first screen never reach the
 * second. To read that number by route in, `builder_start` and
 * `builder_step1_action` carry `entry_path`: one of the eight fixed words in
 * ENTRY_PATHS, worked out from the address the tab arrived on, the referrer's
 * HOST (never its path) and whether a CV was already saved here. Nothing
 * else goes into it, and nothing of it is an id.
 *
 * The address is read at first render, before the builder removes
 * `?template=` and `?import=1` from it. The answer is kept for the tab
 * (sessionStorage), so a reload or a later step does not change it. One
 * thing does: a later arrival on a link that says what it is for (a checker
 * report, "import my CV", a template). A tab that had opened the builder
 * before the checker was still counted as "direct" when its report carried
 * it back (seen on production, 11 Dec 2026).
 */
import { ENTRY_PATHS, type EntryPath } from "./analyticsEvents";

const KEY = "mmcv_entry_path";

const isEntryPath = (v: unknown): v is EntryPath =>
  typeof v === "string" && (ENTRY_PATHS as readonly string[]).includes(v);

/** Pure: what the link itself asked for, or null when it says nothing. */
export function linkIntent(search: string): EntryPath | null {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return null;
  }
  if (params.has("importedFrom")) return "checker_report";
  if (params.get("import") === "1") return "import_link";
  if (params.has("template")) return "template_link";
  return null;
}

/** Pure: the route in, from the three things it may depend on. */
export function entryPathFrom(
  search: string,
  referrer: string,
  ownHost: string,
  hasSavedCv: boolean,
): EntryPath {
  // What the link asked for wins over where it was clicked.
  const intent = linkIntent(search);
  if (intent) return intent;
  if (hasSavedCv) return "saved_cv";
  if (!referrer) return "direct";
  let host = "";
  try {
    host = new URL(referrer).hostname;
  } catch {
    return "other";
  }
  if (host === ownHost) return "app";
  if (host === "makemycv.ae" || host === "www.makemycv.ae") return "site";
  return "other";
}

/** What the tab arrived with. Call it during the builder's first render. */
export function captureArrival(): { search: string; referrer: string; host: string } {
  if (typeof window === "undefined") return { search: "", referrer: "", host: "" };
  return {
    search: window.location.search,
    referrer: document.referrer,
    host: window.location.hostname,
  };
}

/**
 * The tab's entry path: the link's own intent, else the stored one, else
 * worked out now. Whatever is returned is stored.
 * `hasSavedCv` is only known once the store has loaded, so call this after
 * hydration.
 */
export function resolveEntryPath(
  arrival: { search: string; referrer: string; host: string },
  hasSavedCv: boolean,
): EntryPath {
  // A link that says what it is for replaces what the tab arrived with.
  const intent = linkIntent(arrival.search);
  if (!intent) {
    try {
      const stored = window.sessionStorage.getItem(KEY);
      if (isEntryPath(stored)) return stored;
    } catch {
      /* no storage: work it out each time */
    }
  }
  const path = intent ?? entryPathFrom(arrival.search, arrival.referrer, arrival.host, hasSavedCv);
  try {
    window.sessionStorage.setItem(KEY, path);
  } catch {
    /* ignore */
  }
  return path;
}

/** The stored entry path, for screens that fire after the builder has resolved it. */
export function readEntryPath(): EntryPath {
  try {
    const stored = window.sessionStorage.getItem(KEY);
    if (isEntryPath(stored)) return stored;
  } catch {
    /* ignore */
  }
  return "other";
}
