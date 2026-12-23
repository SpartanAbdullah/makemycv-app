/**
 * Room for the cookie banner (2026-12-20). See consentClearance.ts.
 *
 * Pinned here:
 *   1. the arithmetic;
 *   2. that the selector still finds the banner as ConsentBanner.tsx draws it;
 *   3. that each control pinned to the bottom of the window uses the property.
 *
 * The browser check (a real banner over a real Continue bar, phone and
 * desktop) is scripts/banner-overlap-smoke.mjs.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  CONSENT_BANNER_LABEL,
  CONSENT_BANNER_ROLE,
  CONSENT_BANNER_SELECTOR,
  CONSENT_CLEAR_GAP,
  CONSENT_CLEAR_VAR,
  consentClearance,
} from "./consentClearance";

const root = path.join(__dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

describe("consentClearance", () => {
  it("is 0 with no banner", () => {
    assert.equal(consentClearance(null, 844), 0);
    assert.equal(consentClearance(undefined, 844), 0);
  });

  it("is 0 for a hidden banner (display: none measures 0 x 0)", () => {
    assert.equal(consentClearance({ top: 0, height: 0 }, 844), 0);
  });

  it("is the window below the banner's top edge, plus the gap", () => {
    // The banner seen on a 390 x 844 phone: top 658, bottom 828.
    assert.equal(consentClearance({ top: 658, height: 170 }, 844), 844 - 658 + CONSENT_CLEAR_GAP);
    // Desktop, one row.
    assert.equal(consentClearance({ top: 810, height: 74 }, 900), 90 + CONSENT_CLEAR_GAP);
  });

  it("rounds a fractional edge up, never down", () => {
    assert.equal(consentClearance({ top: 657.4, height: 170.6 }, 844), 187 + CONSENT_CLEAR_GAP);
  });

  it("is 0 when the banner is below the window or the window has no height", () => {
    assert.equal(consentClearance({ top: 900, height: 100 }, 844), 0);
    assert.equal(consentClearance({ top: 10, height: 100 }, 0), 0);
  });

  it("never exceeds the window", () => {
    assert.equal(consentClearance({ top: -50, height: 900 }, 600), 600);
  });
});

describe("what the measurement depends on", () => {
  it("finds the banner by the attributes ConsentBanner.tsx gives it", () => {
    const banner = read("components/consent/ConsentBanner.tsx");
    assert.ok(banner.includes(`role="${CONSENT_BANNER_ROLE}"`), "the banner's role changed");
    assert.ok(banner.includes(`aria-label="${CONSENT_BANNER_LABEL}"`), "the banner's label changed");
    assert.equal(CONSENT_BANNER_SELECTOR, '[role="region"][aria-label="Cookie settings"]');
  });

  it("is mounted in the layout wherever the banner is", () => {
    const layout = read("app/layout.tsx");
    assert.ok(layout.includes("<ConsentBanner />"));
    assert.ok(layout.includes("<ConsentClearance />"), "ConsentClearance is not mounted in app/layout.tsx");
  });
});

describe("controls pinned to the bottom of the window make room", () => {
  const usesVar = (source: string) => source.includes(`var(${CONSENT_CLEAR_VAR}, 0px)`);

  it("the button that stays in reach on /pro", () => {
    const css = read("components/pro/pro.module.css");
    assert.match(css, /\.sticky \{[^}]*position: fixed[^}]*bottom: var\(--mmcv-consent-clear, 0px\)/);
  });

  it("the builder's Continue bar, at every window height", () => {
    const css = read("app/globals.css");
    const rules = css.match(/\.cv-nav-bar\s*\{[^}]*\}/g) ?? [];
    const withBottomPadding = rules.filter((rule) => /padding(-bottom)?\s*:/.test(rule));
    assert.ok(withBottomPadding.length >= 2, "expected the main rule and the short-window rule");
    for (const rule of withBottomPadding) {
      assert.ok(usesVar(rule), `a .cv-nav-bar rule sets its padding without the banner's room:\n${rule}`);
    }
  });

  it("the Edit | Preview pill", () => {
    assert.ok(usesVar(read("components/ui/SegmentedViewToggle.tsx")));
  });

  it("the tool pages: the last button can be scrolled clear of the banner", () => {
    for (const page of ["app/cover-letter/page.tsx", "app/linkedin-message/page.tsx", "app/jd-match/page.tsx", "app/resume-checker/page.tsx", "app/credits/page.tsx", "app/dashboard/page.tsx", "app/admin/refunds/page.tsx"]) {
      assert.ok(/paddingBottom: "var\(--mmcv-consent-clear, 0px\)"/.test(read(page)), page);
    }
  });

  it("the Review step's pinned columns end above the banner", () => {
    const review = read("components/builder/steps/ReviewStep.tsx");
    const rules = review.match(/max-height: calc\(100dvh[^;]*;/g) ?? [];
    assert.equal(rules.length, 2, "the 2-column and the 3-column rule");
    for (const rule of rules) assert.ok(usesVar(rule), rule);
  });

  it("the checker report's Fix bar", () => {
    assert.ok(usesVar(read("app/resume-checker/report/[reportId]/page.tsx")));
  });
});
