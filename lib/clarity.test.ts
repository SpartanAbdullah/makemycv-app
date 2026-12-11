/**
 * Microsoft Clarity (analytics audit 2026-12, row 11).
 *
 * Pinned here:
 *   1. who may be recorded (consent) and which addresses and referrers
 *      Clarity may see;
 *   2. the guards: with a stand-in for Clarity's tag and library, which
 *      restarts itself 250ms after every address change exactly as the real
 *      one does, a recording never starts or restarts on a report address;
 *   3. the two things the layout owes: the mask on <body> and the security
 *      policy entries.
 *
 * Shared with makemycv-site, byte-identical, like the module it tests.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, it } from "node:test";
import {
  CLARITY_ID_PATTERN,
  clarityAllowed,
  clarityEvent,
  clarityState,
  isClarityEventName,
  isRecordableAddress,
  isRecordableReferrer,
  resetClarityForTests,
  setClarityConsent,
} from "./clarity";

const ID = "8f2c1d7e-52aa-4c1b-9d0e-3b7f6a1c2e44";
const APP = "https://app.makemycv.ae";
const PROJECT = "abcd1234ef";

describe("clarityAllowed", () => {
  it("follows the stored choice, and the region when there is none", () => {
    assert.equal(clarityAllowed("granted", true), true);
    assert.equal(clarityAllowed("granted", false), true);
    assert.equal(clarityAllowed("denied", true), false);
    assert.equal(clarityAllowed("denied", false), false);
    assert.equal(clarityAllowed(null, false), true);
    // "Nothing is collected until you say yes."
    assert.equal(clarityAllowed(null, true), false);
  });
});

describe("isRecordableAddress", () => {
  const yes = [
    `${APP}/builder`,
    `${APP}/builder?step=uaeEssentials`,
    `${APP}/builder?template=classic&utm_source=li&utm_medium=social`,
    `${APP}/builder?import=1`,
    `${APP}/resume-checker`,
    `${APP}/jd-match#top`,
    "https://www.makemycv.ae/?fbclid=IwAR0abc",
    "https://www.makemycv.ae/gratuity-calculator?gclid=x&msclkid=y",
    "http://localhost:3000/builder",
  ];
  const no = [
    `${APP}/resume-checker/report/${ID}`,
    `${APP}/resume-checker/report/${ID}/`,
    `${APP}/resume-checker/report/${ID}?utm_source=li`,
    `${APP}/resume-checker/report/`,
    `${APP}/builder?importedFrom=${ID}`,
    `${APP}/builder?step=personal&importedFrom=${ID}`,
    `${APP}/api/subscribe/confirm?t=secret`,
    `${APP}/builder?token=abc`,
    `${APP}/builder?email=someone%40example.com`,
    `${APP}/builder?anything_new=1`,
    "not an address",
    "javascript:alert(1)",
    "",
  ];
  for (const href of yes) it(`records ${href}`, () => assert.equal(isRecordableAddress(href), true));
  for (const href of no) it(`does not record ${href || "(empty)"}`, () => assert.equal(isRecordableAddress(href), false));
});

describe("isRecordableReferrer", () => {
  it("accepts no referrer, anyone else's, and our own clean addresses", () => {
    assert.equal(isRecordableReferrer(""), true);
    assert.equal(isRecordableReferrer("https://www.google.com/"), true);
    assert.equal(isRecordableReferrer("https://example.com/x?token=1"), true);
    assert.equal(isRecordableReferrer(`${APP}/resume-checker`), true);
    assert.equal(isRecordableReferrer("https://www.makemycv.ae/blog/some-post"), true);
  });
  it("refuses one of our own addresses that holds a key", () => {
    assert.equal(isRecordableReferrer(`${APP}/resume-checker/report/${ID}`), false);
    assert.equal(isRecordableReferrer(`${APP}/builder?importedFrom=${ID}`), false);
    assert.equal(isRecordableReferrer(`http://localhost:3000/resume-checker/report/${ID}`), false);
  });
});

describe("event names and the project id", () => {
  it("lets through names as our code writes them, nothing typed", () => {
    for (const ok of ["cv_export", "builder_step1_action", "ats_report_viewed"]) assert.equal(isClarityEventName(ok), true);
    for (const bad of ["", "CV Export", "someone@example.com", "x", "a".repeat(41), "cv-export", 7, null, undefined]) {
      assert.equal(isClarityEventName(bad), false);
    }
  });
  it("knows what a project id looks like", () => {
    assert.equal(CLARITY_ID_PATTERN.test("zr4y1449ss"), true);
    for (const bad of ["", "GTM-5H2LMVJT", "abc", "abc/def1234", "https://x"]) assert.equal(CLARITY_ID_PATTERN.test(bad), false);
  });
});

// ─── The guards, against a stand-in for Clarity ────────────────────────────

type Call = unknown[];
type Fn = ((...a: unknown[]) => unknown) & { q?: Call[]; v?: string };

/**
 * A browser small enough to reason about, plus the three things Clarity does
 * that matter here: its tag sends "start" through window.clarity, its library
 * replaces that function and runs the queue, and once started it hooks the
 * history calls and restarts itself 250ms after an address change.
 */
function makeBrowser(startHref: string, referrer = "") {
  const timers: { at: number; fn: () => void }[] = [];
  let now = 0;
  let href = startHref;
  const popListeners: (() => void)[] = [];
  const scripts: string[] = [];
  let cookieJar = "";

  const location = {
    get href() {
      return href;
    },
    get hostname() {
      return new URL(href).hostname;
    },
  };
  const history = {
    pushState(_s: unknown, _t: string, url?: string | null) {
      if (url !== undefined && url !== null) href = new URL(url, href).href;
    },
    replaceState(_s: unknown, _t: string, url?: string | null) {
      if (url !== undefined && url !== null) href = new URL(url, href).href;
    },
  };
  const win: Record<string, unknown> = {
    location,
    history,
    setTimeout: (fn: () => void, ms: number) => {
      timers.push({ at: now + ms, fn });
      return timers.length;
    },
    addEventListener: (type: string, fn: () => void) => {
      if (type === "popstate") popListeners.push(fn);
    },
  };
  const doc = {
    referrer,
    createElement: () => ({ async: false, src: "" }),
    head: {
      appendChild: (el: { src: string }) => {
        scripts.push(el.src);
      },
    },
    get cookie() {
      return cookieJar;
    },
    set cookie(v: string) {
      cookieJar += v + "\n";
    },
  };
  const g = globalThis as Record<string, unknown>;
  g.window = win;
  g.document = doc;

  // What the stand-in library did, and where the address bar was at the time.
  const log: { what: string; href: string }[] = [];
  let active = false;
  let hooked = false;
  let seenHref = "";

  const lib = {
    start() {
      active = true;
      seenHref = href;
      log.push({ what: "start", href });
      if (!hooked) {
        hooked = true;
        for (const name of ["pushState", "replaceState"] as const) {
          const inner = history[name];
          history[name] = function (this: unknown, ...args: [unknown, string, (string | null)?]) {
            inner.apply(this, args);
            if (active && seenHref !== href) lib.onAddressChange();
          };
        }
      }
      // Clarity binds its own back/forward listener on every start.
      popListeners.push(function clarityPop() {
        if (active && seenHref !== href) lib.onAddressChange();
      });
    },
    onAddressChange() {
      lib.stop();
      log.push({ what: "restart booked", href });
      (win.setTimeout as (fn: () => void, ms: number) => number)(() => lib.start(), 250);
    },
    stop() {
      if (!active) return;
      active = false;
      log.push({ what: "stop", href });
      // Clarity removes its listeners when it stops.
      for (let i = popListeners.length - 1; i >= 0; i--) {
        if (popListeners[i].name === "clarityPop") popListeners.splice(i, 1);
      }
    },
    consentv2(value: unknown) {
      if (active) log.push({ what: "consent " + JSON.stringify(value), href });
    },
    event(name: unknown) {
      if (active) log.push({ what: "event " + String(name), href });
    },
    metadata() {},
    set() {},
  };

  return {
    scripts,
    log,
    cookies: () => cookieJar,
    href: () => href,
    isActive: () => active,
    /** Clarity's tag script arrives and runs. */
    runTag() {
      const c = win.clarity as Fn;
      c("metadata", () => {}, false, true, true);
      c("start", { projectId: PROJECT, track: false, content: false });
      const q = c.q as Call[];
      q.unshift(q.pop() as Call);
      c("set", "C_IS", "0");
    },
    /** Clarity's library arrives: it takes over window.clarity and runs the queue. */
    runLibrary() {
      const queue = ((win.clarity as Fn).q || []).slice();
      const real: Fn = (method: unknown, ...args: unknown[]) =>
        (lib as unknown as Record<string, (...a: unknown[]) => unknown>)[String(method)]?.(...args);
      real.v = "0.8.78";
      win.clarity = real;
      for (const call of queue) real(...call);
    },
    navigate(url: string, how: "pushState" | "replaceState" = "pushState") {
      (win.history as typeof history)[how](null, "", url);
    },
    /** Back or forward: the address changes first, then the listeners run. */
    pop(url: string) {
      href = new URL(url, href).href;
      for (const fn of popListeners.slice()) {
        if (popListeners.includes(fn)) fn();
      }
    },
    advance(ms: number) {
      now += ms;
      for (;;) {
        const due = timers.findIndex((t) => t.at <= now);
        if (due === -1) break;
        timers.splice(due, 1)[0].fn();
      }
    },
  };
}

const startsOn = (log: { what: string; href: string }[]) => log.filter((l) => l.what === "start").map((l) => l.href);
const REPORT = `${APP}/resume-checker/report/${ID}`;

describe("the guards", () => {
  beforeEach(() => resetClarityForTests());

  it("asks for the tag only with consent, and never without", () => {
    const b = makeBrowser(`${APP}/builder`);
    setClarityConsent(PROJECT, false);
    assert.deepEqual(b.scripts, []);
    setClarityConsent(PROJECT, true);
    assert.deepEqual(b.scripts, [`https://www.clarity.ms/tag/${PROJECT}`]);
    setClarityConsent(PROJECT, true);
    assert.equal(b.scripts.length, 1, "the tag is added once");
  });

  it("ignores something that is not a project id", () => {
    const b = makeBrowser(`${APP}/builder`);
    setClarityConsent("https://evil.example/x.js", true);
    assert.deepEqual(b.scripts, []);
  });

  it("starts on a clean address, with analytics consent and ads denied", () => {
    const b = makeBrowser(`${APP}/builder`);
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.runLibrary();
    assert.deepEqual(startsOn(b.log), [`${APP}/builder`]);
    assert.ok(b.log.some((l) => l.what === 'consent {"ad_Storage":"denied","analytics_Storage":"granted"}'));
  });

  it("does not load the tag on a report page, and starts once the visitor leaves it", () => {
    const b = makeBrowser(REPORT);
    setClarityConsent(PROJECT, true);
    assert.deepEqual(b.scripts, [], "nothing is requested on a report page");
    b.navigate(`/builder?importedFrom=${ID}`);
    assert.deepEqual(b.scripts, [], "the builder address still holds the id");
    b.navigate("/builder", "replaceState");
    assert.equal(b.scripts.length, 1);
    b.runTag();
    b.runLibrary();
    assert.deepEqual(startsOn(b.log), [`${APP}/builder`]);
  });

  it("stops before the address becomes a report, so Clarity books no restart there", () => {
    const b = makeBrowser(`${APP}/resume-checker`);
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.runLibrary();
    b.navigate(`/resume-checker/report/${ID}`);
    b.advance(2000);
    assert.equal(b.isActive(), false);
    assert.deepEqual(startsOn(b.log), [`${APP}/resume-checker`]);
    assert.ok(!b.log.some((l) => l.what === "restart booked"), "Clarity's own hook found it inactive");
    assert.ok(
      b.log.every((l) => !l.href.includes(ID)),
      "nothing Clarity did happened while the id was in the address bar",
    );
  });

  it("starts again after the report, and Clarity's own restart between clean pages is left alone", () => {
    const b = makeBrowser(`${APP}/resume-checker`);
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.runLibrary();
    b.navigate(`/resume-checker/report/${ID}`);
    b.navigate(`/builder?importedFrom=${ID}`);
    b.advance(2000);
    assert.equal(b.isActive(), false);
    b.navigate("/builder", "replaceState");
    assert.equal(b.isActive(), true);
    b.navigate("/builder?step=uaeEssentials");
    b.advance(300);
    assert.equal(b.isActive(), true);
    assert.deepEqual(startsOn(b.log), [`${APP}/resume-checker`, `${APP}/builder`, `${APP}/builder?step=uaeEssentials`]);
    assert.ok(b.log.every((l) => !l.href.includes(ID)));
  });

  it("holds the tag's start when the visitor reached a report while the tag was loading", () => {
    const b = makeBrowser(`${APP}/resume-checker`);
    setClarityConsent(PROJECT, true);
    b.navigate(`/resume-checker/report/${ID}`);
    b.runTag();
    b.runLibrary();
    b.advance(2000);
    assert.deepEqual(startsOn(b.log), []);
    assert.equal(clarityState().held, true);
    b.navigate("/builder");
    assert.deepEqual(startsOn(b.log), [`${APP}/builder`]);
    assert.ok(b.log.some((l) => l.what.startsWith("consent ")), "consent is sent again after the late start");
  });

  it("takes a queued start back when the report is reached between the tag and the library", () => {
    const b = makeBrowser(`${APP}/resume-checker`);
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.navigate(`/resume-checker/report/${ID}`);
    b.runLibrary();
    b.advance(2000);
    assert.deepEqual(startsOn(b.log), []);
    b.navigate("/jd-match");
    assert.deepEqual(startsOn(b.log), [`${APP}/jd-match`]);
  });

  it("stops on Back to a report page", () => {
    const b = makeBrowser(`${APP}/builder`);
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.runLibrary();
    b.pop(REPORT);
    b.advance(2000);
    assert.equal(b.isActive(), false);
    assert.deepEqual(startsOn(b.log), [`${APP}/builder`]);
    b.pop(`${APP}/builder`);
    assert.equal(b.isActive(), true);
  });

  it("does not record a document that was opened from a report page", () => {
    const b = makeBrowser(`${APP}/builder`, REPORT);
    setClarityConsent(PROJECT, true);
    b.navigate("/jd-match");
    assert.deepEqual(b.scripts, []);
  });

  it("stops and removes Clarity's cookies when the visitor opts out, and stays stopped", () => {
    const b = makeBrowser(`${APP}/builder`);
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.runLibrary();
    setClarityConsent(PROJECT, false);
    assert.equal(b.isActive(), false);
    assert.match(b.cookies(), /_clck=; Path=\/; Max-Age=0/);
    assert.match(b.cookies(), /_clsk=; Path=\/; Max-Age=0; SameSite=Lax; Domain=\.makemycv\.ae/);
    b.navigate("/jd-match");
    b.advance(2000);
    assert.equal(b.isActive(), false);
    setClarityConsent(PROJECT, true);
    assert.equal(b.isActive(), true);
  });

  it("passes an event's name only while recording", () => {
    const b = makeBrowser(`${APP}/builder`);
    clarityEvent("cv_export");
    setClarityConsent(PROJECT, true);
    b.runTag();
    b.runLibrary();
    clarityEvent("cv_export");
    clarityEvent("someone@example.com");
    b.navigate(`/resume-checker/report/${ID}`);
    clarityEvent("ats_report_viewed");
    assert.deepEqual(
      b.log.filter((l) => l.what.startsWith("event ")).map((l) => l.what),
      ["event cv_export"],
    );
  });
});

describe("what the layout owes Clarity", () => {
  const read = (...parts: string[]) => fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");

  it("masks the whole page in code, whatever the project setting says", () => {
    assert.match(read("app", "layout.tsx"), /<body[^>]*\sdata-clarity-mask="true"/);
  });

  it("renders Clarity only with a valid project id and the consent banner", () => {
    const layout = read("app", "layout.tsx");
    assert.match(layout, /NEXT_PUBLIC_CLARITY_ID/);
    assert.match(layout, /CLARITY_ID_PATTERN\.test\(/);
    assert.match(layout, /\{GTM_ID && CLARITY_ID && <Clarity projectId=\{CLARITY_ID\} \/>\}/);
  });

  it("allows Clarity's hosts in the security policy, and no advertising host", () => {
    const config = read("next.config.ts");
    const directive = (name: string) => (config.match(new RegExp(`"${name} [^"]*"`)) || [""])[0];
    assert.match(directive("script-src"), /https:\/\/\*\.clarity\.ms/);
    assert.match(directive("connect-src"), /https:\/\/\*\.clarity\.ms/);
    for (const name of ["script-src", "connect-src", "img-src", "frame-src"]) {
      assert.doesNotMatch(directive(name), /bing\.com/, `${name} lists Microsoft's advertising host`);
    }
  });

  it("only track() passes names to Clarity, and nothing identifies a visitor", () => {
    const analytics = read("lib", "analytics.ts");
    assert.match(analytics, /clarityEvent\(event\)/);
    const lib = read("lib", "clarity.ts");
    assert.doesNotMatch(lib, /call\("identify"|call\("set"/);
  });
});
