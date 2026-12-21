// Checker 3B smoke (2026-12-20): AI rewrites in the fix queue, the report's
// job panel, the carry to JD Match, "Not mine" and the exact Undo.
//
// Four made-up journeys, each on a laptop-sized and a 390px screen:
//   weak bullets  report → a wording fix → the builder's queue: consent before
//                 the first call, Accept (never blocked by an empty "How
//                 many?" box), Undo (exact), Edit, Skip, an honest "no", a limit;
//   fresher       the summary rewritten from the person's own facts;
//   manager       the report's job panel: job title words, the ad's heatmap,
//                 no place listed as a skill, then "Tailor my CV to this job";
//   job ad        JD Match opens with the ad: "Not mine", Accept all, the CV
//                 score either side, and Undo back to the very same CV.
// The two AI routes are answered by this script (no key, no cost); what the
// page SENDS to them is read and checked. Analytics hosts are blocked.
//
//   npx tsc -p tsconfig.test.json
//   node scripts/mock-report-store.mjs                      (port 4547)
//   NEXT_PUBLIC_AI_FIXES=1 npm run build, then next start with
//   KV_REST_API_URL=http://localhost:4547 and KV_REST_API_TOKEN=smoke
//   SMOKE_BASE=http://localhost:3273 npm run smoke:fix-rewrite
// With a build made WITHOUT the switch: SMOKE_FIXES=off npm run smoke:fix-rewrite
// (no "Rewrite with AI" in the queue, the route answers 404; the job panel,
// "Not mine" and Undo are checked as usual).
// SMOKE_SHOTS=<folder> keeps pictures. Not a `test:*` script (server + Chrome).

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { CORPUS } = require("../.test-build/resumeChecker/corpus.js");
const { FIX_REWRITE_ACTIONS } = require("../.test-build/analyticsEvents.js");
const { FIX_KINDS } = require("../.test-build/fixRewrite/shared.js");

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const failures = [];
const check = (cond, label, detail) => {
  if (cond) console.log(`PASS  ${label}`);
  else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
};
const shot = async (page, name, full = false) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });
};

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
async function axe(page, label, scope) {
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async (sel) => {
    const r = await window.axe.run({ include: [[sel]] }, { resultTypes: ["violations"] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0]?.target?.join(" ") }));
  }, scope);
  const serious = result.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(serious.length === 0, `axe ${label}: no serious/critical violations`, serious.map((v) => `${v.id}[${v.impact}] ×${v.n} ${v.target}`).join("; "));
}

const AD =
  "Finance Manager, Dubai, UAE.\nWe need a Finance Manager for our trading group based in Dubai. You will own month-end close, VAT returns and bank reconciliation, " +
  "prepare IFRS reports in SAP and lead budgeting. CMA preferred. Power BI is a plus.";
const REQUIREMENTS = {
  jobTitle: "Finance Manager",
  hardSkills: ["month-end close", "VAT returns", "bank reconciliation", "IFRS", "budgeting"],
  tools: ["SAP", "Power BI"],
  certifications: ["CMA"],
  softSkills: [],
  keywords: ["Dubai", "UAE", "trading"],
};

async function newContext(viewport, mode = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/,
    (route) => route.abort("blockedbyclient"),
  );
  const sent = { fix: [], jd: [], other: [] };
  await ctx.route("**/api/fix-rewrite", async (route) => {
    const body = route.request().postDataJSON();
    sent.fix.push(body);
    if (mode.next === "nothing") {
      mode.next = null;
      return route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ error: "nothing_to_rewrite", message: "There was no honest way to reword this line without adding something you did not write. It is left as it is." }) });
    }
    if (mode.next === "limit") {
      mode.next = null;
      return route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "rate_limited", message: "You've used your AI rewrites for now. They reset gradually. Your CV is unchanged, and you can still edit each line yourself.", retryAfter: 60 }) });
    }
    const rewrite =
      body.kind === "summary"
        ? "Mechanical engineering graduate with project work in pump sizing, looking for a first role in the UAE."
        : body.kind === "metrics"
          ? `Handled {{number}} customer orders a day (${sent.fix.length})`
          : `Handled customer orders and delivery follow-up (${sent.fix.length})`;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ rewrite }) });
  });
  await ctx.route("**/api/jd-match", async (route) => {
    sent.jd.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requirements: REQUIREMENTS }) });
  });
  await ctx.addInitScript(() => {
    const KEY = "__smoke_events";
    const keep = (e) => {
      try {
        if (!e || typeof e !== "object" || Array.isArray(e) || typeof e.event !== "string") return;
        const all = JSON.parse(sessionStorage.getItem(KEY) || "[]");
        all.push(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
        sessionStorage.setItem(KEY, JSON.stringify(all));
      } catch {}
    };
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...items) => {
      items.forEach(keep);
      return push(...items);
    };
  });
  return { ctx, sent, mode };
}
let lastPage = null;
const events = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));
const bullets = (page) => page.evaluate(() => [...document.querySelectorAll("textarea")].map((t) => t.value.trim()).filter(Boolean));

async function intoQueue(page, corpusId, fixId) {
  await page.goto(`${BASE}/resume-checker/report/corpus-${corpusId}`, { waitUntil: "networkidle" });
  await page.locator(`[data-queue-item="${fixId}"] button[data-fix="${fixId}"]`).click();
  await page.waitForURL(/\/builder/, { timeout: 20000 });
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 30000 });
  await review.getByRole("button", { name: /^Import/ }).click();
  await page.getByTestId("fix-queue-panel").waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  if (!(await page.getByTestId("fix-queue-rewrites").count())) await page.getByTestId("fix-queue-progress").click();
  await page.getByTestId("fix-rewrites").waitFor({ timeout: 8000 });
}

// ── 1. weak bullets ─────────────────────────────────────────────────────
async function weakBullets(viewport, name) {
  const { ctx, sent, mode } = await newContext(viewport);
  const page = await ctx.newPage();
  lastPage = page;
  const cv = CORPUS.find((c) => c.id === "weak_bullets").cv;
  await intoQueue(page, "weak_bullets", "metrics");
  const box = page.getByTestId("fix-rewrites");
  const items = box.locator("[data-fix-item]");
  check((await items.count()) >= 3, `${name}: the person's own bullets are listed for the finding`, `${await items.count()}`);
  const first = items.nth(0);
  const original = (await first.locator("[data-fix-original]").textContent()).trim();
  check(cv.experience.some((e) => e.bullets.some((b) => b.trim() === original)), `${name}: the first line is a bullet of the CV, word for word`);
  check((await box.getByTestId("fix-rewrites-disclosure").textContent()).includes("Nothing changes in your CV until you press Accept"), `${name}: the box says nothing changes before Accept`);

  // Consent before the first call.
  await first.locator("[data-fix-rewrite]").click();
  await page.getByTestId("fix-consent").waitFor();
  check(sent.fix.length === 0, `${name}: nothing is sent before the consent press`);
  await shot(page, `3b-${name}-1-consent`);
  await page.getByTestId("fix-consent").getByRole("button", { name: "Not now" }).click();
  check(sent.fix.length === 0 && (await page.getByTestId("fix-consent").count()) === 0, `${name}: "Not now" sends nothing`);
  await first.locator("[data-fix-rewrite]").click();
  await page.getByTestId("fix-consent").getByRole("button", { name: "Send it and rewrite" }).click();
  await first.locator("[data-fix-proposal]").waitFor();
  check(sent.fix.length === 1, `${name}: one request after the press`);
  check(JSON.stringify(Object.keys(sent.fix[0]).sort()) === JSON.stringify(["bullet", "kind", "role"]), `${name}: the request is the bullet, its job title and the finding`, Object.keys(sent.fix[0]).join(","));
  const raw = JSON.stringify(sent.fix[0]);
  check(![cv.personal.firstName, cv.personal.lastName, cv.personal.email, cv.personal.phone, ...cv.experience.map((e) => e.company)].filter(Boolean).some((s) => raw.includes(s)), `${name}: no name, contact detail or employer in the request`);
  check(sent.fix[0].bullet === original, `${name}: the bullet sent is the one shown`);

  // A "How many?" box, and Accept is never blocked.
  const fill = first.locator(".ff-number-fill");
  check((await fill.count()) === 1, `${name}: the blank for a figure is a "How many?" box`);
  const accept = first.locator("[data-fix-accept]");
  check(await accept.isEnabled(), `${name}: Accept is enabled with the box empty`);
  await shot(page, `3b-${name}-2-proposal`);
  const before = await bullets(page);
  await accept.click();
  await first.locator("[data-fix-replaced]").waitFor();
  await page.waitForTimeout(500);
  const after = await bullets(page);
  const added = after.filter((b) => !before.includes(b));
  check(added.length === 1 && !added[0].includes("{{") && /Handled customer orders a day|Handled\s+customer orders a day/.test(added[0].replace(/\s+/g, " ")), `${name}: Accept with the box empty replaces the bullet with no blank and no figure`, JSON.stringify(added));
  check(!after.includes(original) && after.length === before.length, `${name}: the bullet is replaced, not added`);
  await shot(page, `3b-${name}-3-replaced`);
  await first.locator("[data-fix-undo]").click();
  await page.waitForTimeout(900);
  check(JSON.stringify(await bullets(page)) === JSON.stringify(before), `${name}: Undo puts back the exact line`);

  // A figure typed into the box is the person's own and is kept.
  const second = items.nth(1);
  await second.locator("[data-fix-rewrite]").click();
  check((await page.getByTestId("fix-consent").count()) === 0, `${name}: consent is asked once per browser`);
  await second.locator("[data-fix-proposal]").waitFor();
  await second.locator(".ff-number-fill").fill("40");
  await second.locator("[data-fix-accept]").click();
  await second.locator("[data-fix-replaced]").waitFor();
  await page.waitForTimeout(500);
  check((await bullets(page)).some((b) => /Handled 40 customer orders a day/.test(b)), `${name}: a figure the person typed is printed`);

  // Edit, then Accept.
  const third = items.nth(2);
  await third.locator("[data-fix-rewrite]").click();
  await third.locator("[data-fix-proposal]").waitFor();
  await third.locator("[data-fix-edit]").click();
  await third.getByLabel("Edit the suggestion").fill("Took customer orders by phone for the Abu Dhabi shop");
  await third.locator("[data-fix-accept]").click();
  await third.locator("[data-fix-replaced]").waitFor();
  await page.waitForTimeout(500);
  check((await bullets(page)).includes("Took customer orders by phone for the Abu Dhabi shop"), `${name}: an edited suggestion is what is saved`);

  // Typing in the form afterwards must not bring an old line back.
  const now = await bullets(page);
  const ta = page.locator("textarea").first();
  if (await ta.isVisible().catch(() => false)) {
    await ta.focus();
    await page.keyboard.press("End");
    await page.keyboard.type(" ");
    await page.waitForTimeout(900);
    const later = await bullets(page);
    check(later.includes("Took customer orders by phone for the Abu Dhabi shop") && later.length === now.length, `${name}: typing in the form afterwards keeps the accepted lines`);
  }

  // Skip, an honest no, and a limit.
  const rest = box.locator("[data-fix-item]:has([data-fix-rewrite])");
  if ((await rest.count()) >= 1) {
    const key = await rest.nth(0).getAttribute("data-fix-item");
    const a = box.locator(`[data-fix-item="${key}"]`);
    const text = (await a.locator("[data-fix-original]").textContent()).trim();
    await a.locator("[data-fix-rewrite]").click();
    await a.locator("[data-fix-proposal]").waitFor();
    await a.locator("[data-fix-skip]").click();
    check((await a.locator("[data-fix-proposal]").count()) === 0 && (await bullets(page)).includes(text), `${name}: Skip leaves the line as it is`);
    mode.next = "nothing";
    await a.locator("[data-fix-rewrite]").click();
    await a.locator('[data-fix-said="plain"]').waitFor();
    const colour = await a.locator('[data-fix-said="plain"]').evaluate((el) => getComputedStyle(el).color);
    check(!/rgb\((2[0-9]{2}|1[89][0-9]), ([0-9]|[1-6][0-9]), /.test(colour), `${name}: an honest "no" is said in plain ink, not red`, colour);
    mode.next = "limit";
    await a.getByRole("button", { name: "Try again" }).click();
    await a.locator('[data-fix-said="warn"]').waitFor();
    check((await a.locator('[data-fix-said="warn"]').textContent()).includes("Your CV is unchanged"), `${name}: a limit says the CV is unchanged, and the line can be tried again`);
    await shot(page, `3b-${name}-4-limit`);
  }
  await axe(page, `fix rewrites (${name})`, '[data-testid="fix-queue-panel"]');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll`, `${overflow}px`);

  const ev = (await events(page)).filter((e) => e.event === "fix_rewrite_action");
  check(ev.length > 0 && ev.every((e) => FIX_REWRITE_ACTIONS.includes(e.action) && FIX_KINDS.includes(e.fix_type) && Object.keys(e).every((k) => ["event", "action", "fix_type"].includes(k))), `${name}: fix_rewrite_action carries closed-list words only`, JSON.stringify(ev.slice(0, 3)));
  for (const a of ["consented", "requested", "accepted", "accepted_edited", "undone", "skipped", "nothing", "rate_limited"]) check(ev.some((e) => e.action === a), `${name}: "${a}" is counted`);
  const helper = (await events(page)).filter((e) => e.event === "ai_helper_used" && e.helper === "fix_rewrite");
  check(helper.length === sent.fix.length, `${name}: one ai_helper_used per request (${sent.fix.length})`, `${helper.length}`);
  await ctx.close();
}

// ── 2. fresher: the summary ─────────────────────────────────────────────
async function fresher(viewport, name) {
  const { ctx, sent } = await newContext(viewport);
  const page = await ctx.newPage();
  const cv = CORPUS.find((c) => c.id === "fresher").cv;
  await intoQueue(page, "fresher", "summary");
  const item = page.getByTestId("fix-rewrites").locator("[data-fix-item]").first();
  check((await item.locator("[data-fix-original]").textContent()).trim() === cv.personal.summary.trim(), `${name}: the summary shown is the person's own`);
  await item.locator("[data-fix-rewrite]").click();
  check((await page.getByTestId("fix-consent").textContent()).includes("Not your name, contact details or employers"), `${name}: the summary's notice says what is and is not sent`);
  await page.getByTestId("fix-consent").getByRole("button", { name: "Send it and rewrite" }).click();
  await item.locator("[data-fix-proposal]").waitFor();
  const body = sent.fix[0];
  check(body.kind === "summary" && body.summary === cv.personal.summary.trim(), `${name}: the request is the summary`);
  const raw = JSON.stringify(body);
  check(![cv.personal.firstName, cv.personal.lastName, cv.personal.email, cv.personal.phone, ...cv.education.map((e) => e.school)].filter(Boolean).some((s) => raw.includes(s)), `${name}: no name, contact detail or school in the request`);
  await shot(page, `3b-${name}-1-summary`);
  await item.locator("[data-fix-accept]").click();
  await item.locator("[data-fix-replaced]").waitFor();
  await page.waitForTimeout(600);
  const stored = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join("\n"));
  check(stored.includes("Mechanical engineering graduate with project work in pump sizing"), `${name}: Accept saves the new summary`);
  await item.locator("[data-fix-undo]").click();
  await page.waitForTimeout(900);
  const back = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join("\n"));
  check(back.includes(JSON.stringify(cv.personal.summary.trim()).slice(1, -1)) && !back.includes("pump sizing, looking"), `${name}: Undo puts the summary back exactly`);
  await ctx.close();
}

// ── 3 and 4. manager: the report's job panel, then JD Match ─────────────
async function manager(viewport, name) {
  const { ctx, sent } = await newContext(viewport);
  const page = await ctx.newPage();
  lastPage = page;
  await page.goto(`${BASE}/resume-checker/report/corpus-clean_ats`, { waitUntil: "networkidle" });
  const panel = page.getByTestId("report-job-target");
  await panel.scrollIntoViewIfNeeded();
  await panel.getByRole("button", { name: /Applying for a particular job/ }).click();
  await panel.getByLabel(/Job title you are aiming for/).fill("Finance Manager");
  await panel.getByLabel(/The job ad/).fill(AD);
  check(sent.jd.length === 0, `${name}: nothing is sent while typing`);
  await panel.locator("[data-target-check]").click();
  await page.getByTestId("target-heatmap").waitFor({ timeout: 15000 });
  check(sent.jd.length === 1 && JSON.stringify(Object.keys(sent.jd[0])) === JSON.stringify(["jobText"]), `${name}: only the ad's text is sent to be read`);
  const words = await page.getByTestId("target-role-words").textContent();
  check(/manager/.test(words) && /finance/.test(words), `${name}: the job title's words are placed (headline, elsewhere or nowhere)`);
  const missing = (await page.getByTestId("target-missing").textContent().catch(() => "")) ?? "";
  const marks = await page.getByTestId("target-heatmap-text").locator("mark").evaluateAll((els) => els.map((e) => [e.getAttribute("data-heat"), e.firstChild?.textContent]));
  check(marks.length >= 4 && marks.some((m) => m[0] === "matched") && marks.some((m) => m[0] === "missing"), `${name}: the ad is shown with found and not-found words marked`, JSON.stringify(marks));
  check(!/Dubai|UAE/.test(missing) && !marks.some((m) => /^(Dubai|UAE)$/.test(m[1] ?? "")), `${name}: a place is never listed or marked as a skill`, missing);
  const text = await panel.textContent();
  check(!/\+\s*\d+\s*%|\d+\s*%/.test(text), `${name}: no percentage is promised`);
  await shot(page, `3b-${name}-1-report-job`, false);
  await axe(page, `report job panel (${name})`, '[data-testid="report-job-target"]');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll on the report`, `${overflow}px`);

  // Carry: builder import review, then JD Match with the ad in the box.
  await panel.locator("[data-target-tailor]").click();
  await page.waitForURL(/\/builder/, { timeout: 20000 });
  check(!decodeURIComponent(page.url()).includes("Finance"), `${name}: the ad is not in the address`);
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 30000 });
  await review.getByRole("button", { name: /^Import/ }).click();
  await page.waitForURL(/\/jd-match/, { timeout: 20000 });
  const box = page.locator("textarea").first();
  await box.waitFor();
  await page.waitForFunction(() => (document.querySelector("textarea")?.value ?? "").includes("Finance Manager"), null, { timeout: 8000 }).catch(() => {});
  check((await box.inputValue()) === AD, `${name}: JD Match opens with the ad in the box and the CV loaded`);
  check(sent.jd.length === 1, `${name}: nothing is analysed until the button is pressed`);
  check((await page.evaluate(() => sessionStorage.getItem("makemycv:jdCarry"))) === null, `${name}: the carried ad is read once`);

  await page.getByRole("button", { name: "Find my gaps" }).click();
  await page.locator("[data-decline]").first().waitFor({ timeout: 15000 });
  const body = await page.locator("body").textContent();
  // SMOKE_CREDITS=on: the build also has Karak Credits, where Accept all keeps a CV for this job and never writes the builder's (lib/jdMatch/jobVersion.ts).
  const JOB = process.env.SMOKE_CREDITS === "on";
  check(/Not mine/.test(body) && /Undo/.test(body) && (JOB ? /Your main CV in the builder is not changed/.test(body) : /main CV untouched/.test(body)), `${name}: the page says how the main CV is kept and how to say "not mine"`);

  // "Not mine": the coach's current gap is declined and never comes back.
  const term = (await page.evaluate(() => document.querySelector("[data-decline]")?.getAttribute("title") ?? "")).match(/“(.+?)”/)?.[1] ?? "";
  await page.locator("[data-decline]").first().click();
  await page.waitForTimeout(400);
  const nextTitle = await page.evaluate(() => document.querySelector("[data-decline]")?.getAttribute("title") ?? "");
  check(term.length > 0 && !nextTitle.includes(`“${term}”`), `${name}: a gap marked "Not mine" (${term}) is not put forward again`, nextTitle);
  check((await page.evaluate(() => localStorage.getItem("mmcv_declined_terms")))?.includes(term.toLowerCase()), `${name}: it is remembered in this browser`);
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("textarea").first().fill(AD);
  await page.getByRole("button", { name: "Find my gaps" }).click();
  await page.locator("[data-decline]").first().waitFor({ timeout: 15000 });
  const afterReload = await page.evaluate(() => document.querySelector("[data-decline]")?.getAttribute("title") ?? "");
  check(!afterReload.includes(`“${term}”`), `${name}: and not after a reload either`);
  await shot(page, `3b-${name}-2-jd-match`);
  // The main CV as it is saved in this browser, before any change is kept.
  const savedCv = () => page.evaluate(() => localStorage.getItem("makemycv:data") ?? "");
  const cvBefore = await savedCv();
  check(cvBefore.includes("Testwell"), `${name}: the main CV is saved in this browser`);

  // Add one true term, Accept all, the score either side, Undo.
  const add = page.getByRole("button", { name: /^Add to (skills|certifications)$/ }).first();
  if (await add.count()) {
    await add.click();
    const confirm = page.getByRole("button", { name: /Yes|I have|Add it|Confirm/ }).first();
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await page.getByRole("button", { name: /Accept all/ }).first().click();
    const note = page.getByTestId("jd-saved-note");
    await note.waitFor({ timeout: 8000 });
    check((JOB ? /Its match with this job (is still \d+|went from \d+ to \d+)\./ : /Your CV score (is still \d+|went from \d+ to \d+)\./).test(await note.textContent()), `${name}: after Accept all the ${JOB ? "match" : "CV"} score is stated either side`, await note.textContent());
    await page.waitForTimeout(900);
    const changed = await savedCv();
    if (JOB) check(changed === cvBefore, `${name}: Accept all did NOT change the main CV (a CV for this job was kept instead)`);
    else check(changed !== cvBefore, `${name}: Accept all changed the main CV`);
    await shot(page, `3b-${name}-3-accepted`);
    await page.getByTestId("jd-undo-accept").click();
    await page.waitForTimeout(1200);
    const strip = (s) => s.replace(/"(updatedAt|savedAt|lastSaved[A-Za-z]*)":("[^"]*"|\d+),?/g, "");
    const restored = await savedCv();
    let i = 0;
    while (i < restored.length && restored[i] === cvBefore[i]) i++;
    check(strip(restored) === strip(cvBefore), `${name}: Undo puts the main CV back exactly`, `first difference at ${i}: …${cvBefore.slice(Math.max(0, i - 30), i + 60)}… vs …${restored.slice(Math.max(0, i - 30), i + 60)}…`);
  } else check(false, `${name}: an Add button to stage a change`);
  const bad = (await events(page)).filter((e) => JSON.stringify(e).includes("Finance") || JSON.stringify(e).includes(term));
  check(bad.length === 0, `${name}: no word of the ad or the CV is in any analytics event`);
  await ctx.close();
}

const OFF = process.env.SMOKE_FIXES === "off";
async function switchedOff(viewport, name) {
  const { ctx } = await newContext(viewport);
  await ctx.unroute("**/api/fix-rewrite");
  const page = await ctx.newPage();
  await page.goto(`${BASE}/resume-checker/report/corpus-weak_bullets`, { waitUntil: "networkidle" });
  await page.locator('[data-queue-item="metrics"] button[data-fix="metrics"]').click();
  await page.waitForURL(/\/builder/, { timeout: 20000 });
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 30000 });
  await review.getByRole("button", { name: /^Import/ }).click();
  await page.getByTestId("fix-queue-panel").waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  if (!(await page.getByTestId("fix-queue-details").count())) await page.getByTestId("fix-queue-progress").click();
  check((await page.getByTestId("fix-rewrites").count()) === 0 && (await page.getByText("Rewrite with AI").count()) === 0, `${name}: with the switch off the queue offers no AI rewrite`);
  const status = await page.evaluate(async () => (await fetch("/api/fix-rewrite", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status);
  check(status === 404, `${name}: with the switch off the route answers 404`, String(status));
  await ctx.close();
}

for (const [viewport, name] of [[{ width: 1280, height: 800 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const [fn, label] of OFF ? [[switchedOff, "switch off"], [manager, "manager + job ad"]] : [[weakBullets, "weak bullets"], [fresher, "fresher"], [manager, "manager + job ad"]]) {
    try {
      await fn(viewport, `${label} ${name}`.replace(/[ +]+/g, "-"));
    } catch (err) {
      check(false, `${label} (${name}) ran to the end`, String(err).split("\n").slice(0, 4).join(" | "));
      if (process.env.SMOKE_DEBUG && lastPage) console.log(await lastPage.locator("body").innerText().catch(() => ""));
    }
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll fix-rewrite checks passed.");
process.exit(failures.length ? 1 : 0);
