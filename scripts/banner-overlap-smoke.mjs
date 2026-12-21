// Cookie banner vs. the bars pinned to the bottom of the window (2026-12-20).
//
// On a first visit the consent banner sat on top of the builder's Continue
// bar: only "Con…" of Continue could be read until the banner was answered.
// This drives the real builder in a fresh browser (no consent cookie, so the
// banner shows) and fails if the banner covers any button of the Continue
// bar, on a phone and on a desktop, on the first step and a later one. It
// also checks that answering the banner still stores the choice and gives the
// room back. See lib/consentClearance.ts.
//
// The banner is only drawn when NEXT_PUBLIC_GTM_ID is set, so the server
// under test needs one (any well-formed id; Google's hosts are blocked here,
// so nothing is sent).
//
// Usage:
//   SMOKE_BASE=http://localhost:3000 npm run smoke:banner
//   SMOKE_SHOTS=<folder> keeps pictures.
//
// Deliberately NOT a `test:*` script: `npm test` must stay runnable without a
// server or a browser (the same rule as smoke:builder).

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SHOTS = process.env.SMOKE_SHOTS;
const BANNER = '[role="region"][aria-label="Cookie settings"]';
const VAR = "--mmcv-consent-clear";
const failures = [];
const ok = (label) => console.log(`PASS  ${label}`);
const fail = (label, detail) => {
  failures.push(label);
  console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
};
const check = (cond, label, detail) => (cond ? ok(label) : fail(label, detail));

async function launch() {
  try {
    return await chromium.launch({ channel: "chrome" });
  } catch {
    return await chromium.launch();
  }
}

const shot = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  // The saved CV and the preview load a moment after the bar: wait for the picture only.
  await page.getByText("Loading your saved CV").waitFor({ state: "hidden", timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

// Every visible button of the Continue bar against the banner: no shared
// pixel, wholly inside the window, and the point in its middle is the button
// itself (so a tap lands on it).
const readBar = (page) =>
  page.evaluate((bannerSelector) => {
    const banner = document.querySelector(bannerSelector);
    const b = banner?.getBoundingClientRect();
    const bar = document.querySelector("[data-sticky-nav]");
    const buttons = [...(bar?.querySelectorAll("button") ?? [])]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {
          name: el.getAttribute("aria-label") || el.textContent.trim(),
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          inWindow: r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
          tappable: hit === el || el.contains(hit),
          underBanner: Boolean(b && b.height > 0 && r.bottom > b.top && r.top < b.bottom && r.right > b.left && r.left < b.right),
        };
      });
    return {
      banner: b && b.height > 0 ? { top: b.top, bottom: b.bottom, left: b.left, right: b.right } : null,
      buttons,
      clear: document.documentElement.style.getPropertyValue("--mmcv-consent-clear"),
      barHeight: bar?.getBoundingClientRect().height ?? 0,
    };
  }, BANNER);

async function openStep(page, step) {
  await page.goto(`${BASE}/builder?step=${step}`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-sticky-nav] button", { hasText: "Continue" }).first().waitFor({ timeout: 60000 });
  // The measurement runs after hydration: wait for it rather than sleep.
  await page.waitForFunction((v) => document.documentElement.style.getPropertyValue(v) !== "", VAR, { timeout: 15000 }).catch(() => {});
}

async function checkStep(page, where, step, mustHave) {
  await openStep(page, step);
  const state = await readBar(page);
  check(Boolean(state.banner), `${where} ${step}: the banner is showing`, "no banner; is NEXT_PUBLIC_GTM_ID set on the server?");
  check(state.clear !== "", `${where} ${step}: the room for the banner is published`, `--mmcv-consent-clear is "${state.clear}"`);
  for (const name of mustHave) {
    check(state.buttons.some((b) => b.name.startsWith(name)), `${where} ${step}: "${name}" is in the bar`, state.buttons.map((b) => b.name).join(", "));
  }
  for (const b of state.buttons) {
    check(!b.underBanner, `${where} ${step}: "${b.name}" is not under the banner`, `button ${Math.round(b.top)}–${Math.round(b.bottom)}, banner from ${Math.round(state.banner?.top ?? 0)}`);
    check(b.inWindow && b.tappable, `${where} ${step}: "${b.name}" is in the window and takes a tap`, `inWindow ${b.inWindow}, tappable ${b.tappable}`);
  }
  await shot(page, `${where}-${step}-banner`);
  return state;
}

const browser = await launch();

for (const [where, viewport] of [
  ["phone-390", { width: 390, height: 844 }],
  ["desktop-1440", { width: 1440, height: 900 }],
]) {
  const ctx = await browser.newContext({ viewport, hasTouch: where.startsWith("phone") });
  // Nothing from this run reaches Google or Vercel.
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com/,
    (route) => route.abort("blockedbyclient"),
  );
  const page = await ctx.newPage();

  // First load of Step 1, banner unanswered: the fault as reported.
  const first = await checkStep(page, where, "personal", ["Skip for now", "Continue"]);
  // A later step has Back as well.
  await checkStep(page, where, "experience", ["Continue"]);

  // Below 1280px the Edit | Preview pill is pinned to the bottom too.
  if (viewport.width < 1280) {
    await openStep(page, "personal");
    await page.locator("[data-sticky-nav] button.cv-nav-preview").click();
    const pill = page.locator("[data-view-toggle]");
    await pill.waitFor({ timeout: 10000 });
    const over = await page.evaluate((bannerSelector) => {
      const b = document.querySelector(bannerSelector).getBoundingClientRect();
      const p = document.querySelector("[data-view-toggle]").getBoundingClientRect();
      return { pillBottom: p.bottom, bannerTop: b.top, under: p.bottom > b.top && p.top < b.bottom && p.right > b.left && p.left < b.right };
    }, BANNER);
    check(!over.under, `${where}: the Edit | Preview pill is not under the banner`, `pill bottom ${Math.round(over.pillBottom)}, banner top ${Math.round(over.bannerTop)}`);
    await shot(page, `${where}-preview-pill-banner`);
  }

  // Consent itself is untouched: the first button stores "granted", the
  // banner leaves, and the bar gives the room back.
  await openStep(page, "personal");
  await page.locator(`${BANNER} button`).first().click();
  await page.locator(BANNER).waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  await page.waitForFunction((v) => document.documentElement.style.getPropertyValue(v) === "", VAR, { timeout: 5000 }).catch(() => {});
  const after = await readBar(page);
  const cookies = await ctx.cookies();
  const consent = cookies.find((c) => c.name === "mmcv_consent")?.value;
  check(consent === "granted", `${where}: the first button still stores the choice`, `mmcv_consent is "${consent}"`);
  check(after.banner === null, `${where}: the banner leaves after a choice`);
  check(after.clear === "", `${where}: the room is given back`, `--mmcv-consent-clear is "${after.clear}"`);
  check(after.barHeight < first.barHeight && after.barHeight < 140, `${where}: the Continue bar is its usual height again`, `${Math.round(after.barHeight)}px (with the banner ${Math.round(first.barHeight)}px)`);
  await shot(page, `${where}-personal-after-choice`);

  // The choice lasts: a reload shows no banner and keeps the usual bar.
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("[data-sticky-nav] button", { hasText: "Continue" }).first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const reloaded = await readBar(page);
  check(reloaded.banner === null && reloaded.clear === "", `${where}: after a reload there is no banner and no extra room`);

  await ctx.close();
}

// ── The tool pages (2026-12-21) ───────────────────────────────────────────
// On a first visit, with the banner showing and never answered, every button,
// link and field of the page can be brought clear of the banner by scrolling:
// the point in its middle is the control itself. Found on production: "Write
// my cover letter" sat under the banner at the end of a short page.
const TOOL_PAGES = ["/cover-letter", "/linkedin-message", "/jd-match", "/resume-checker"];
for (const [viewport, where] of [[{ width: 1280, height: 800 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const route of TOOL_PAGES) {
    const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
    await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|sentry\.io|vercel-insights|\/_vercel\/insights/, (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
    await page.locator(BANNER).waitFor({ timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2000);
    const got = await page.evaluate(async (bannerSelector) => {
      const banner = document.querySelector(bannerSelector);
      if (!banner) return { banner: false, covered: [], checked: 0 };
      const controls = [...document.querySelectorAll("main button, main a[href], main input, main textarea, main select")].filter((el) => !banner.contains(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest("[inert]"));
      const covered = [];
      for (const el of controls) {
        el.scrollIntoView({ block: "center", inline: "nearest" });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const hit = document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1), r.top + r.height / 2);
        const b = banner.getBoundingClientRect();
        const underBanner = r.bottom > b.top && r.top < b.bottom && (banner.contains(hit));
        if (underBanner) covered.push((el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || el.tagName).trim().slice(0, 40));
      }
      return { banner: true, covered, checked: controls.length, clear: document.documentElement.style.getPropertyValue("--mmcv-consent-clear") };
    }, BANNER);
    check(got.banner, `${where} ${route}: the banner shows on a first visit`);
    check(got.banner && got.checked > 0 && got.covered.length === 0, `${where} ${route}: all ${got.checked} controls can be scrolled clear of the banner`, got.covered.join(" | "));
    const cookies = await ctx.cookies();
    check(!cookies.some((c) => c.name === "mmcv_consent"), `${where} ${route}: nothing was chosen for the visitor (no consent cookie)`);
    if (SHOTS) { await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(300); fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${where}${route.replace(/\//g, "-")}-end.png`) }); }
    await ctx.close();
  }
}

// ── The Review step's "Start a new CV" (2026-12-21) ───────────────────────
// On a desktop the Review step pins its left column and scrolls it inside
// itself; the control sits at its foot and the banner lay on top of it, with
// no way to scroll it clear. On a phone it is in the page's own flow.
for (const [viewport, where] of [[{ width: 1280, height: 800 }, "desktop"], [{ width: 1536, height: 864 }, "wide desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|sentry\.io|vercel-insights|\/_vercel\/insights/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
  const startOver = page.getByTestId("start-over");
  await startOver.waitFor({ timeout: 60000 });
  await page.locator(BANNER).waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const got = await startOver.evaluate(async (el, bannerSelector) => {
    el.scrollIntoView({ block: "center", inline: "nearest" });
    await new Promise((r) => setTimeout(r, 500));
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const banner = document.querySelector(bannerSelector);
    return { banner: Boolean(banner), pressable: hit === el || el.contains(hit), bottom: Math.round(r.bottom), bannerTop: banner ? Math.round(banner.getBoundingClientRect().top) : null };
  }, BANNER);
  check(got.banner, `${where} review: the banner shows on a first visit`);
  check(got.pressable && (got.bannerTop === null || got.bottom <= got.bannerTop), `${where} review: "Start a new CV" can be brought clear of the banner and pressed`, JSON.stringify(got));
  // The Review step has no Continue bar: its main control is the download.
  // It can be brought clear of the banner too, and is not disabled.
  const dl = page.getByRole("button", { name: /Download CV as PDF|Download my CV/ }).first();
  const dlOk = await dl.evaluate(async (el) => {
    el.scrollIntoView({ block: "center", inline: "nearest" });
    await new Promise((r) => setTimeout(r, 500));
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return (hit === el || el.contains(hit)) && !el.disabled;
  }).catch(() => false);
  check(dlOk, `${where} review: the download button can be pressed with the banner showing`);
  check(!(await ctx.cookies()).some((c) => c.name === "mmcv_consent"), `${where} review: nothing was chosen for the visitor`);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${where.replace(/ /g, "-")}-review-start-over.png`) }); }
  await ctx.close();
}

await browser.close();

if (failures.length > 0) {
  console.error(`\nbanner-overlap-smoke: ${failures.length} check(s) FAILED`);
  process.exit(1);
}
console.log("\nbanner-overlap-smoke: all checks passed.");
