/**
 * The address analytics may see (analytics audit 2026-12, row 6).
 *
 * Three things are pinned here:
 *   1. a report id, an unknown query string and a #fragment never survive;
 *   2. the inline script in the layout and the functions agree on every case
 *      (the script cannot import, so it repeats the logic);
 *   3. every dynamic page route under app/ is either on ID_ROUTES or on the
 *      short list below of segments that are public words, not keys.
 *
 * Shared with makemycv-site, byte-identical, like the module it tests.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, it } from "node:test";
import {
  ID_ROUTES,
  KEPT_QUERY_KEYS,
  PAGE_LOCATION_KEY,
  PAGE_LOCATION_SCRIPT,
  PAGE_REFERRER_KEY,
  cleanPageUrl,
  cleanPath,
  cleanReferrer,
  scrubIds,
  scrubLabels,
} from "./pageLocation";

const ID = "8f2c1d7e-52aa-4c1b-9d0e-3b7f6a1c2e44";
const APP = "https://app.makemycv.ae";

const CASES: [string, string | undefined][] = [
  [`${APP}/resume-checker/report/${ID}`, `${APP}/resume-checker/report/[id]`],
  [`${APP}/resume-checker/report/${ID}/`, `${APP}/resume-checker/report/[id]/`],
  [`${APP}/resume-checker/report/${ID}?x=1#top`, `${APP}/resume-checker/report/[id]`],
  [`${APP}/resume-checker/report/${ID}/print?utm_source=li`, `${APP}/resume-checker/report/[id]/print?utm_source=li`],
  [`${APP}/resume-checker/report/`, `${APP}/resume-checker/report/`],
  [`${APP}/resume-checker`, `${APP}/resume-checker`],
  [`${APP}/builder?importedFrom=${ID}`, `${APP}/builder`],
  [`${APP}/builder?importedFrom=${ID}&step=review`, `${APP}/builder?step=review`],
  [`${APP}/builder?step=personal&template=classic&import=1`, `${APP}/builder?step=personal&template=classic&import=1`],
  [`${APP}/confirm?t=one-time-token`, `${APP}/confirm`],
  [`${APP}/builder?email=a%40b.co&name=Sana`, `${APP}/builder`],
  [`${APP}/builder#name=Sana`, `${APP}/builder`],
  [
    "https://www.makemycv.ae/?utm_source=chatgpt.com&utm_medium=referral&gclid=abc&fbclid=zzz",
    "https://www.makemycv.ae/?utm_source=chatgpt.com&utm_medium=referral&gclid=abc",
  ],
  ["https://www.makemycv.ae/blog/uae-cv-format", "https://www.makemycv.ae/blog/uae-cv-format"],
  ["http://localhost:3000/resume-checker/report/abc123", "http://localhost:3000/resume-checker/report/[id]"],
  ["not a url", undefined],
  ["", undefined],
  ["javascript:alert(1)", undefined],
  ["about:blank", undefined],
];

const REFERRERS: [string, string | undefined][] = [
  ["", undefined],
  [`${APP}/resume-checker/report/${ID}`, `${APP}/resume-checker/report/[id]`],
  [`https://www.makemycv.ae/?source=x`, "https://www.makemycv.ae/"],
  ["https://www.google.com/search?q=cv+maker", undefined],
  ["https://chatgpt.com/", undefined],
  ["https://evil-makemycv.ae.example.com/resume-checker/report/x", undefined],
  ["not a url", undefined],
];

/** Run the inline script the way the layout does and read what it pushed. */
function runInline(href: string, referrer: string): Record<string, unknown> {
  const dataLayer: Record<string, unknown>[] = [];
  const window = { dataLayer };
  vm.runInNewContext(PAGE_LOCATION_SCRIPT, {
    window,
    location: { href },
    document: { referrer },
    URL,
    encodeURIComponent,
  });
  assert.equal(dataLayer.length, 1, "the inline script pushes exactly one message");
  return dataLayer[0];
}

describe("cleanPageUrl", () => {
  for (const [input, expected] of CASES) {
    it(`${input || "(empty)"} → ${expected ?? "nothing"}`, () => {
      assert.equal(cleanPageUrl(input), expected);
    });
  }

  it("never lets the id through, whatever surrounds it", () => {
    for (const [input] of CASES) {
      const out = cleanPageUrl(input) ?? "";
      assert.ok(!out.includes(ID), `${input} leaked the id`);
      assert.ok(!out.includes("#"), `${input} kept a fragment`);
    }
  });

  it("keeps only the listed query names", () => {
    const every = KEPT_QUERY_KEYS.map((k) => `${k}=v`).join("&");
    const out = cleanPageUrl(`${APP}/builder?zzz=1&${every}&token=abc`) ?? "";
    assert.equal(out, `${APP}/builder?${every}`);
  });
});

describe("cleanPath", () => {
  it("replaces the segment after each id route and nothing else", () => {
    assert.equal(cleanPath(`/resume-checker/report/${ID}`), "/resume-checker/report/[id]");
    assert.equal(cleanPath("/preview/classic"), "/preview/classic");
    assert.equal(cleanPath("/x/resume-checker/report/abc"), "/x/resume-checker/report/abc");
  });
});

describe("cleanReferrer", () => {
  for (const [input, expected] of REFERRERS) {
    it(`${input || "(empty)"} → ${expected ?? "left to GA4"}`, () => {
      assert.equal(cleanReferrer(input), expected);
    });
  }
});

describe("scrubLabels (the note of a press in an error report)", () => {
  it("takes a control's title and label out, which can hold a balance", () => {
    assert.equal(scrubLabels('div > a.pill[title="Pro member: 11,000 credits"]'), "div > a.pill");
    assert.equal(scrubLabels('a[aria-label="Karak Credits: 11,000. Open"][type="button"]'), 'a[type="button"]');
    assert.equal(scrubLabels("body > main > button.cv-btn"), "body > main > button.cv-btn");
  });
});

describe("scrubIds (error reports)", () => {
  const cases: [string, string][] = [
    [`${APP}/resume-checker/report/${ID}`, `${APP}/resume-checker/report/[id]`],
    [`/api/resume-checker/import/${ID}`, "/api/resume-checker/import/[id]"],
    [`/api/resume-checker/report/${ID}?x=1`, "/api/resume-checker/report/[id]?x=1"],
    [`${APP}/builder?importedFrom=${ID}&step=review`, `${APP}/builder?importedFrom=[id]&step=review`],
    [`${APP}/confirm?t=abc.def-123`, `${APP}/confirm?t=[id]`],
    [`GET /resume-checker/report/${ID} failed`, "GET /resume-checker/report/[id] failed"],
    ["/builder?step=review&template=classic", "/builder?step=review&template=classic"],
    ["/resume-checker", "/resume-checker"],
  ];
  for (const [input, expected] of cases) {
    it(input, () => assert.equal(scrubIds(input), expected));
  }
});

describe("PAGE_LOCATION_SCRIPT (the inline copy)", () => {
  it("agrees with cleanPageUrl on every case", () => {
    for (const [input, expected] of CASES) {
      // `location.href` is always a real address in a browser; the unreadable
      // cases are covered through the referrer below.
      if (expected === undefined) continue;
      assert.equal(runInline(input, "")[PAGE_LOCATION_KEY], expected, input);
    }
  });

  it("agrees with cleanReferrer on every case", () => {
    for (const [input, expected] of REFERRERS) {
      assert.equal(runInline(`${APP}/builder`, input)[PAGE_REFERRER_KEY], expected, input);
    }
  });

  it("pushes the two keys and no event", () => {
    const pushed = runInline(`${APP}/builder`, "");
    assert.deepEqual(Object.keys(pushed).sort(), [PAGE_LOCATION_KEY, PAGE_REFERRER_KEY].sort());
  });
});

describe("dynamic routes", () => {
  // Segments that are public words (a template name, a blog slug), not a key
  // to anybody's data. A new [segment] folder must go here or on ID_ROUTES.
  const PUBLIC_SEGMENTS = ["/preview/", "/blog/", "/cv-examples-uae/"];

  const dynamicRoutes = (dir: string, route = ""): string[] => {
    if (!fs.existsSync(dir)) return [];
    const found: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === "api") continue;
      // (group) folders add nothing to the address.
      const part = /^\(.*\)$/.test(entry.name) ? "" : `/${entry.name}`;
      if (entry.name.startsWith("[")) found.push(`${route}/`);
      found.push(...dynamicRoutes(path.join(dir, entry.name), route + part));
    }
    return found;
  };

  it("every page route with an id in it is cleaned or known to be public", () => {
    const routes = dynamicRoutes(path.join(process.cwd(), "app"));
    assert.ok(routes.length > 0, "found no dynamic route: is the test run from the repo root?");
    for (const prefix of routes) {
      const covered =
        (ID_ROUTES as readonly string[]).includes(prefix) || PUBLIC_SEGMENTS.includes(prefix);
      assert.ok(covered, `${prefix}[…] is a new dynamic route: add it to ID_ROUTES or PUBLIC_SEGMENTS`);
    }
  });
});
