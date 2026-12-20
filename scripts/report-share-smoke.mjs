// Checker 3C smoke (2026-12-21): sharing a report without the CV, and the
// report PDF. Made-up CVs (lib/resumeChecker/corpus.ts) at 1280 and 390 px.
//
//   npx tsc -p tsconfig.test.json; node scripts/mock-report-store.mjs
//   NEXT_PUBLIC_CHECKER_SHARE=1 npm run build; next start with the mock store's two variables
//   SMOKE_BASE=http://localhost:3273 npm run smoke:report-share
// With a build made WITHOUT the switch: SMOKE_SHARE=off (no card, the page answers 404).
// SMOKE_EMAIL=on when the build also had NEXT_PUBLIC_REPORT_EMAIL=1.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { CORPUS } = require("../.test-build/resumeChecker/corpus.js");
const { buildChecks, CHECK_IDS } = require("../.test-build/resumeChecker/checks.js");
const { REPORT_SHARE_ACTIONS } = require("../.test-build/analyticsEvents.js");

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
const OFF = process.env.SMOKE_SHARE === "off";
const EMAIL = process.env.SMOKE_EMAIL === "on";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const failures = [];
const check = (cond, label, detail) => {
  if (cond) console.log(`PASS  ${label}`);
  else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  }
};
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

async function run(viewport, name) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/, (r) => r.abort());
  const api = [];
  ctx.on("request", (r) => {
    if (r.url().includes("/api/")) api.push(r.url());
  });
  await ctx.addInitScript(() => {
    // The desktop path of this check is the clipboard, not a share sheet.
    try {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    } catch {}
    const KEY = "__smoke_events";
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...items) => {
      for (const e of items) {
        try {
          if (e && typeof e === "object" && !Array.isArray(e) && typeof e.event === "string") {
            const all = JSON.parse(sessionStorage.getItem(KEY) || "[]");
            all.push(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
            sessionStorage.setItem(KEY, JSON.stringify(all));
          }
        } catch {}
      }
      return push(...items);
    };
  });
  const events = (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));
  const page = await ctx.newPage();
  const c = CORPUS.find((x) => x.id === "missing_gulf");
  const report = buildChecks(c.cv, { mode: "checker", parseSignals: c.parseSignals });
  await page.goto(`${BASE}/resume-checker/report/corpus-missing_gulf`, { waitUntil: "networkidle" });

  if (OFF) {
    check((await page.getByTestId("share-without-cv").count()) === 0, `${name}: with the switch off the report has no share card`);
    const res = await page.goto(`${BASE}/resume-checker/shared`, { waitUntil: "domcontentloaded" });
    check(res.status() === 404, `${name}: with the switch off the shared page answers 404`, String(res.status()));
    await ctx.close();
    return;
  }

  const card = page.getByTestId("share-without-cv");
  await card.scrollIntoViewIfNeeded();
  const text = await card.innerText();
  check(text.includes("does not show your name, your contact details or any text from your CV") && text.includes("does show which checks are not met"), `${name}: the card says what the link shows and what it does not`);
  check((await card.getByTestId("report-email-later").count()) === (EMAIL ? 1 : 0), `${name}: the email box is ${EMAIL ? "shown" : "not shown"} (its own switch)`);
  await shot(page, `3c-${name}-1-card`);

  // Copy: the link and its words.
  await card.locator("[data-copy-summary]").click();
  const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  const link = clip.split("\n").pop();
  check(clip.startsWith(`My CV scored ${report.total} out of 100`) && /\/resume-checker\/shared#r=1\.\d+\.[pafnw]+$/.test(link), `${name}: what is copied is a sentence and the redacted link`, clip);
  const personal = [c.cv.personal.firstName, c.cv.personal.lastName, c.cv.personal.email, c.cv.personal.phone, ...c.cv.experience.flatMap((e) => [e.company, e.role])].filter(Boolean);
  check(!personal.some((p) => clip.includes(p)) && !link.includes("corpus-missing_gulf") && !link.includes("?"), `${name}: no name, contact detail, employer or report id in it`);
  check(api.length === 0, `${name}: sharing sends nothing to any API`, api);

  // The PDF.
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), card.locator("[data-report-pdf]").click()]);
  const file = await download.path();
  const bytes = fs.readFileSync(file);
  check(download.suggestedFilename() === "ATS-report.pdf" && bytes.length > 2000 && bytes.subarray(0, 5).toString() === "%PDF-", `${name}: "Download report (PDF)" saves a PDF named ATS-report.pdf`, `${download.suggestedFilename()} ${bytes.length}`);
  check((await card.locator("[data-share-said]").textContent()).includes("no text from your CV"), `${name}: and says what is in it`);
  const evBefore = await events(page);
  check(!evBefore.some((e) => e.event === "cv_export"), `${name}: a report PDF is not counted as a CV export`);

  if (EMAIL) {
    const box = card.getByTestId("report-email-later");
    await box.locator("#report-email").fill("sample.person@example.com");
    await box.getByRole("button", { name: "Email it to me" }).click();
    check((await box.locator("[data-email-said]").textContent()).includes("Tick the box first"), `${name}: the email box waits for the tick`);
    await box.getByRole("checkbox").check();
    await box.getByRole("button", { name: "Email it to me" }).click();
    const said = await box.locator("[data-email-said]").textContent();
    check(said.includes("Not sent") && said.includes("Your address was not sent or kept"), `${name}: it says plainly that nothing was sent`, said);
    check(api.length === 0 && (await box.locator("#report-email").inputValue()) === "", `${name}: nothing left the browser and the address was cleared`);
    check(!JSON.stringify(await events(page)).includes("example.com"), `${name}: the address is in no analytics event`);
    await shot(page, `3c-${name}-3-email`);
  }
  await page.addScriptTag({ path: axePath });
  const serious = await page.evaluate(async () => (await window.axe.run({ include: [['[data-testid="share-without-cv"]']] }, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target}`));
  check(serious.length === 0, `${name}: axe finds nothing serious or critical on the card`, serious.join("; "));
  const ev1 = (await events(page)).filter((e) => e.event === "report_share_action");
  check(ev1.length >= 2 && ev1.every((e) => REPORT_SHARE_ACTIONS.includes(e.action) && Object.keys(e).length === 2), `${name}: report_share_action carries one closed-list word`, ev1);

  // The shared page, as someone else would open it: a fresh browser.
  const other = await browser.newContext({ viewport });
  await other.route(/googletagmanager\.com|google-analytics\.com|clarity\.ms|sentry\.io|\/_vercel\/insights/, (r) => r.abort());
  const reqs = [];
  other.on("request", (r) => reqs.push(r.url()));
  const p2 = await other.newPage();
  await p2.goto(link.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
  const view = p2.getByTestId("shared-summary");
  await view.waitFor({ timeout: 15000 });
  check((await p2.locator("[data-shared-total]").textContent()) === String(report.total), `${name}: the shared page shows the score ${report.total}`);
  const rows = await p2.locator("[data-shared-check]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-shared-check"), e.getAttribute("data-status")]));
  check(rows.length === CHECK_IDS.length && rows.every(([id, st]) => report.checks.find((x) => x.id === id)?.status === st), `${name}: all ${CHECK_IDS.length} checks with the report's own statuses`);
  const body = await p2.locator("main").innerText();
  check(!personal.some((p) => body.includes(p)) && !report.checks.some((x) => x.evidence && body.includes(x.evidence)), `${name}: no name, contact detail, employer or evidence sentence on it`);
  check(!reqs.some((u) => u.includes("/api/") || u.includes("/report/")), `${name}: it fetches no report and calls no API`, reqs.filter((u) => u.includes("/api/")));
  check((await p2.getByRole("link", { name: /See what ATS sees in my CV/ }).first().getAttribute("href")) === "/resume-checker#resume-checker-dropzone", `${name}: it ends with a way to check your own CV`);
  const overflow = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll on the shared page`, `${overflow}px`);
  await shot(p2, `3c-${name}-2-shared-page`);
  // A broken link.
  await p2.goto(`${BASE}/resume-checker/shared#r=1.67.ppp`, { waitUntil: "networkidle" });
  await p2.reload({ waitUntil: "networkidle" });
  check((await p2.getByTestId("shared-invalid").count()) === 1, `${name}: a cut-off link says so and offers the checker`);
  await other.close();
  await ctx.close();
}

for (const [viewport, size] of [[{ width: 1280, height: 800 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  try {
    await run(viewport, size);
  } catch (err) {
    check(false, `${size} ran to the end`, String(err).split("\n").slice(0, 3).join(" | "));
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll report-share checks passed.");
process.exit(failures.length ? 1 : 0);
