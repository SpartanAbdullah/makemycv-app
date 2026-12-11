/**
 * Microsoft Clarity (2026-12-11, analytics audit row 11) — shared,
 * byte-identical, between makemycv-app and makemycv-site (same rule as
 * consent.ts and pageLocation.ts: edit both).
 *
 * Clarity records how a page is used: clicks, scrolling and a replay of the
 * session. This product holds people's CVs, so the install is built to fail
 * closed. Four rules, each enforced here or in the layout:
 *
 *   1. CONSENT. Clarity is loaded only for a visitor whose analytics choice
 *      is "granted" (clarityAllowed): outside the EU, UK and Switzerland
 *      that is the default until they opt out; inside, only after Accept.
 *      The banner tells EU visitors "nothing is collected until you say
 *      yes", so for them the script is not even requested before that. On
 *      opt-out the recording stops and Clarity's two cookies are removed.
 *      The project has cookies OFF: Clarity sets none until we pass
 *      `consentv2`, and we pass analytics only. ad_Storage is always
 *      "denied" (no ads, no Microsoft advertising id sync).
 *
 *   2. ADDRESS. Clarity reads the address bar by itself. It therefore never
 *      runs on an address that holds a key (isRecordableAddress): a checker
 *      report (/resume-checker/report/<id>, lib/pageLocation.ts ID_ROUTES)
 *      or any query name that is not on the short lists of known, harmless
 *      names. An unknown name means "not recorded", not "recorded anyway".
 *      The same goes for the referrer, which Clarity stores too
 *      (isRecordableReferrer). The project's own "Mask query parameters"
 *      list (importedFrom, t, token) is a second net, not the rule.
 *
 *   3. CONTENT. The project's masking mode is Strict, and `<body>` carries
 *      data-clarity-mask="true" in both layouts, so every text node and
 *      image is replaced in the browser before anything is sent, whatever
 *      the project setting is later changed to. Typed text is masked by
 *      Clarity in every mode. To make a static label readable in a
 *      recording, put data-clarity-unmask="true" on THAT element only,
 *      never on a container that holds anything a person typed, uploaded
 *      or was sent by the AI.
 *
 *   4. EVENTS. Only an event's NAME goes to Clarity (clarityEvent, called
 *      by track()), to filter recordings. No parameters, no custom ids, no
 *      `identify`.
 *
 * Why the guards below look heavier than a script tag: Clarity follows
 * client-side navigation on its own. When the address changes it stops and
 * starts again 250ms later on the new address, report id included. So the
 * history calls are wrapped: Clarity is stopped BEFORE the address changes
 * to one it may not see (its own hook then finds it inactive and does
 * nothing), and started again when the address is clean.
 *
 * The project id is not a secret (it is in the page source of any site
 * that uses Clarity), but it lives in NEXT_PUBLIC_CLARITY_ID, Production
 * only, so previews and localhost record nothing.
 */

import type { ConsentChoice } from "./consent";
import { ID_ROUTES, KEPT_QUERY_KEYS, cleanPath } from "./pageLocation";

/** What a Clarity project id looks like. Anything else is ignored. */
export const CLARITY_ID_PATTERN = /^[a-z0-9]{8,14}$/;

/**
 * Click ids that ad and social platforms add to a link by themselves. They
 * say which click brought the visit, not who the visitor is, and a landing
 * from Facebook or LinkedIn nearly always carries one: without this list
 * those visits would never be recorded.
 */
export const CLICK_ID_KEYS = ["fbclid", "msclkid", "ttclid", "twclid", "li_fat_id", "igshid"] as const;

const RECORDABLE_QUERY_KEYS: ReadonlySet<string> = new Set<string>([...KEPT_QUERY_KEYS, ...CLICK_ID_KEYS]);

/** Clarity's own first-party cookies (user and session). Removed on opt-out. */
export const CLARITY_COOKIES = ["_clck", "_clsk"] as const;

/** Pure: may Clarity run for this visitor? `choice` is the stored choice, or null for none. */
export function clarityAllowed(choice: ConsentChoice | null, eu: boolean): boolean {
  return choice ? choice === "granted" : !eu;
}

/** Pure: may Clarity see this address? Fails closed on anything it cannot read. */
export function isRecordableAddress(href: string): boolean {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  // An id in the path (cleanPath would rewrite it), or the bare prefix.
  if (cleanPath(url.pathname) !== url.pathname) return false;
  for (const prefix of ID_ROUTES) {
    if (url.pathname.indexOf(prefix) === 0) return false;
  }
  let clean = true;
  url.searchParams.forEach((_value, key) => {
    if (!RECORDABLE_QUERY_KEYS.has(key)) clean = false;
  });
  return clean;
}

/** Our own hosts: only their addresses can hold one of our keys. */
const OWN_HOST = /(^|\.)makemycv\.ae$|^localhost$|^127\.0\.0\.1$/;

/**
 * Pure: may Clarity see where this page was opened from? Clarity stores the
 * referrer beside the address. After a full page load that started on a
 * report page the referrer is that report's address, id included, and it
 * stays for the life of the document: that document is not recorded.
 * Someone else's address is not ours to judge.
 */
export function isRecordableReferrer(referrer: string): boolean {
  if (!referrer) return true;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return true;
  }
  if (!OWN_HOST.test(url.hostname)) return true;
  return isRecordableAddress(referrer);
}

/** Pure: an event name Clarity may be given. Names are constants in our code, never typed text. */
export function isClarityEventName(name: unknown): name is string {
  return typeof name === "string" && /^[a-z][a-z0-9_]{1,39}$/.test(name);
}

// ─── Browser side ──────────────────────────────────────────────────────────

type ClarityCall = unknown[];
type ClarityFn = ((...args: unknown[]) => unknown) & { q?: ClarityCall[]; v?: string; t?: boolean };
type ClarityWindow = Window & { clarity?: ClarityFn };

const CONSENT_GRANTED = { ad_Storage: "denied", analytics_Storage: "granted" } as const;
/** Clarity restarts itself 250ms after an address change; look again after that. */
const RECHECK_MS = [300, 1000] as const;

let projectId: string | null = null;
let allowed = false;
let injected = false;
let running = false;
let guarded = false;
/** The tag's own "start" call, kept back while the address may not be seen. */
let heldStart: ClarityCall | null = null;

const w = (): ClarityWindow => window as ClarityWindow;

/** The real library has replaced the queue once it carries a version. */
const isLoaded = (): boolean => typeof w().clarity?.v === "string";

const mayRunAt = (href: string): boolean =>
  allowed && isRecordableReferrer(document.referrer) && isRecordableAddress(href);

function call(...args: unknown[]): void {
  try {
    w().clarity?.(...args);
  } catch {
    // Analytics must never throw into product code.
  }
}

/**
 * The queue Clarity's tag expects to find, with one difference: a "start"
 * that arrives while the address may not be seen is kept back instead of
 * queued. The tag sends its "start" through this function, so the library
 * can finish loading on a report page without ever starting there.
 */
function installQueue(): void {
  const win = w();
  if (win.clarity) return;
  const queue: ClarityFn = function (...args: unknown[]) {
    if (args[0] === "start" && !mayRunAt(window.location.href)) {
      heldStart = args;
      return;
    }
    (queue.q = queue.q || []).push(args);
  };
  queue.q = [];
  win.clarity = queue;
}

function inject(): void {
  if (injected || !projectId) return;
  injected = true;
  installQueue();
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.clarity.ms/tag/" + projectId;
  document.head.appendChild(script);
}

function start(): void {
  if (!injected) {
    inject();
  } else if (heldStart) {
    const args = heldStart;
    heldStart = null;
    call(...args);
  } else if (!running) {
    call("start");
  }
  // Cookies are off in the project: without this call every page view is a
  // visitor of its own. Sent after every start, because a consent call made
  // while Clarity is stopped is dropped.
  if (!running) call("consentv2", CONSENT_GRANTED);
  running = true;
}

function stop(): void {
  if (!injected) return;
  running = false;
  const clarity = w().clarity;
  if (!clarity) return;
  if (isLoaded()) {
    call("stop");
    return;
  }
  // Still the queue: take a waiting "start" back out of it.
  const q = clarity.q;
  if (!q) return;
  for (let i = q.length - 1; i >= 0; i--) {
    if (q[i] && q[i][0] === "start") heldStart = Array.prototype.slice.call(q.splice(i, 1)[0]);
  }
}

/** Bring Clarity in line with the consent choice and the current address. */
function sync(): void {
  if (!projectId) return;
  if (mayRunAt(window.location.href)) start();
  else stop();
}

/** A stop that holds even if Clarity had already booked its own restart. */
function stopAndRecheck(): void {
  stop();
  for (const ms of RECHECK_MS) {
    window.setTimeout(() => {
      if (!mayRunAt(window.location.href)) stop();
    }, ms);
  }
}

function installGuards(): void {
  if (guarded) return;
  guarded = true;
  for (const name of ["pushState", "replaceState"] as const) {
    const original = window.history[name];
    window.history[name] = function (this: History, ...args: Parameters<History["pushState"]>) {
      const target = args[2];
      if (injected && target !== undefined && target !== null) {
        let next: string | null = null;
        try {
          next = new URL(String(target), window.location.href).href;
        } catch {
          next = null;
        }
        // Stop while the old address is still in the bar: Clarity's own hook
        // runs after this call and does nothing when it is not active.
        if (!next || !mayRunAt(next)) stopAndRecheck();
      }
      const result = original.apply(this, args);
      sync();
      return result;
    };
  }
  // Back and forward. Registered before Clarity's own listener (capture, on
  // window, earlier in time), so the stop removes that listener before it
  // can book a restart; the recheck covers a browser that orders it otherwise.
  window.addEventListener(
    "popstate",
    () => {
      if (mayRunAt(window.location.href)) sync();
      else stopAndRecheck();
    },
    true,
  );
}

function expireClarityCookies(): void {
  const host = window.location.hostname;
  const domains = ["", "; Domain=" + host];
  if (/(^|\.)makemycv\.ae$/.test(host)) domains.push("; Domain=.makemycv.ae");
  for (const name of CLARITY_COOKIES) {
    for (const domain of domains) {
      document.cookie = name + "=; Path=/; Max-Age=0; SameSite=Lax" + domain;
    }
  }
}

/**
 * The one entry point, called by <Clarity /> when the page has hydrated and
 * again whenever the visitor changes their choice in the banner.
 */
export function setClarityConsent(id: string, ok: boolean): void {
  if (typeof window === "undefined" || !CLARITY_ID_PATTERN.test(id)) return;
  projectId = id;
  const was = allowed;
  allowed = ok;
  if (ok) {
    installGuards();
    sync();
    return;
  }
  if (was || injected) stopAndRecheck();
  expireClarityCookies();
}

/** An event name for Clarity's filters. Name only; a no-op unless Clarity is recording. */
export function clarityEvent(name: unknown): void {
  if (typeof window === "undefined" || !running || !isClarityEventName(name)) return;
  call("event", name);
}

/** For tests only: what the module believes. */
export function clarityState(): { allowed: boolean; injected: boolean; running: boolean; held: boolean } {
  return { allowed, injected, running, held: heldStart !== null };
}

/** For tests only: forget everything, so the next test's stand-in browser gets its own guards. */
export function resetClarityForTests(): void {
  guarded = false;
  projectId = null;
  allowed = false;
  injected = false;
  running = false;
  heldStart = null;
}
