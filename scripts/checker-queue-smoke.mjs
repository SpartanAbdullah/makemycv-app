// Fix-queue smoke (checker 3A, 2026-12-18).
//
// Drives the report and the builder's fix queue in a real browser, on a
// phone-sized screen and on a laptop-sized one, against the five made-up CVs
// of lib/resumeChecker/corpus.ts:
//   1. every report shows the engine's score and its one label, lists all 23
//      checks with evidence, and its counts are counts of the rows on the page;
//   2. no check is named twice; the queue is ordered and its last projected
//      score is 100;
//   3. a top fix and a queue card are buttons: they open the builder, the
//      import review, then the queue at that fix with the keyboard in its field;
//   4. Done reads the score again (before → after in the history), Done with
//      nothing changed says "Not there yet", Skip moves on and can be brought back;
//   5. "Fix n of m" counts up; the finished queue states start → end score;
//   6. analytics: only fix_queue_viewed / fix_queue_action with closed-list
//      values; nothing from the CV, no score, no report id in any payload;
//   7. axe-core: no serious or critical violation on the report or the panel.
//
// Needs the mock report store and a production build:
//   npx tsc -p tsconfig.test.json
//   node scripts/mock-report-store.mjs                      (port 4547)
//   npm run build
//   node --env-file=.env.smoke.local node_modules/next/dist/bin/next start -p 3241
//   SMOKE_BASE=http://localhost:3241 npm run smoke:queue
// SMOKE_SHOTS=<folder> keeps pictures. Not a `test:*` script (server + Chrome).

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { CORPUS } = require("../.test-build/resumeChecker/corpus.js");
const { buildChecks, buildFixQueue, ISSUE_CATEGORIES } = require("../.test-build/resumeChecker/checks.js");
const { GRADE_CHIP_LABELS } = require("../.test-build/scoreEngine.js");

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3241";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const failures = [];
const ok = (label) => console.log(`PASS  ${label}`);
const fail = (label, detail) => {
  failures.push(label);
  console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
};
const check = (cond, label, detail) => (cond ? ok(label) : fail(label, detail));
const shot = async (page, name, full = false) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });
};

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

async function axe(page, label, scope) {
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async (sel) => {
    const r = await window.axe.run(sel ? { include: [[sel]] } : { exclude: [["[inert]"], [".cv-print"]] }, { resultTypes: ["violations"] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0]?.target?.join(" ") }));
  }, scope ?? null);
  const serious = result.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(serious.length === 0, `axe ${label}: no serious/critical violations`, serious.map((v) => `${v.id}[${v.impact}] ×${v.n} ${v.target}`).join("; "));
}

async function newContext(viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  // A synthetic journey must never reach GA4, Clarity or Sentry.
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/,
    (route) => route.abort("blockedbyclient"),
  );
  // dataLayer is per document: mirror every push into sessionStorage.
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
  return ctx;
}
const events = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));

// ── 1 and 2: every report, on a phone ───────────────────────────────────
{
  const ctx = await newContext({ width: 375, height: 812 });
  const page = await ctx.newPage();
  for (const c of CORPUS) {
    const expected = buildChecks(c.cv, { mode: "checker", parseSignals: c.parseSignals });
    const queue = buildFixQueue(expected);
    await page.goto(`${BASE}/resume-checker/report/corpus-${c.id}`, { waitUntil: "networkidle" });
    const seen = await page.evaluate(() => ({
      score: document.querySelector('[aria-label^="Score "]')?.textContent?.trim(),
      label: document.querySelector('[aria-label^="Score "]')?.closest("aside")?.querySelector(".uppercase.tracking-wider.rounded-full")?.textContent?.trim(),
      rows: [...document.querySelectorAll("[data-check]")].map((r) => ({
        id: r.getAttribute("data-check"),
        status: r.getAttribute("data-status"),
        title: r.querySelector("h3")?.textContent?.trim(),
        evidence: r.querySelector("p")?.textContent?.trim() ?? "",
      })),
      counts: document.querySelector('[data-testid="check-counts"]')?.textContent ?? "",
      queue: [...document.querySelectorAll("[data-queue-item]")].map((q) => q.getAttribute("data-queue-item")),
      points: [...document.querySelectorAll("[data-queue-points]")].map((q) => q.textContent ?? ""),
      top: [...document.querySelectorAll('[data-testid="top-fixes"] button')].map((b) => b.getAttribute("data-fix")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    const tag = `report ${c.id}`;
    check(seen.score === String(expected.total), `${tag}: score ${expected.total}`, `page shows ${seen.score}`);
    check(seen.label?.toLowerCase() === GRADE_CHIP_LABELS[expected.grade].toLowerCase(), `${tag}: label "${GRADE_CHIP_LABELS[expected.grade]}"`, `page shows ${seen.label}`);
    check(seen.rows.length === expected.checks.length, `${tag}: all ${expected.checks.length} checks are listed`, `${seen.rows.length} rows`);
    check(seen.rows.every((r) => r.evidence.length > 10), `${tag}: every check shows what was found`);
    check(new Set(seen.rows.map((r) => r.title)).size === seen.rows.length, `${tag}: no check is named twice`);
    const passRows = seen.rows.filter((r) => r.status === "pass").length;
    const fixRows = seen.rows.filter((r) => r.status === "fail" || r.status === "partial").length;
    check(seen.counts.includes(`${fixRows} to fix`) && new RegExp(`${passRows} pass`).test(seen.counts), `${tag}: the counts are counts of the rows (${fixRows} to fix, ${passRows} pass)`, seen.counts);
    check(JSON.stringify(seen.queue) === JSON.stringify(queue.map((q) => q.id)), `${tag}: queue of ${queue.length} in the expected order`, seen.queue.join(","));
    if (queue.length) {
      check(seen.points[seen.points.length - 1].includes("about 100"), `${tag}: the last projected score is 100`);
      check(JSON.stringify(seen.top) === JSON.stringify(queue.slice(0, 3).map((q) => q.id)), `${tag}: the top fixes are buttons for the first ${Math.min(3, queue.length)}`);
    }
    check(seen.overflow <= 0, `${tag}: no sideways scroll at 375px`, `${seen.overflow}px`);
    await shot(page, `report-${c.id}-phone`, true);
  }
  await axe(page, "report (phone)");
  // On a phone the queue is below the score card: it counts as viewed when
  // it is scrolled to, not when the page loads.
  check(!(await events(page)).some((e) => e.event === "fix_queue_viewed"), "fix_queue_viewed is not sent before the queue is on screen");
  await page.locator("#fix-queue").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const sent = await events(page);
  const viewed = sent.filter((e) => e.event === "fix_queue_viewed");
  check(viewed.length === 1 && viewed[0].surface === "checker_report", "fix_queue_viewed is sent once per tab on the report");
  await ctx.close();
}

// ── 3 to 6: the journey, phone then laptop ──────────────────────────────
const GOOD_SUMMARY =
  "Sales coordinator with 6 years in retail order handling across Abu Dhabi. Processed about 40 customer orders a day and kept delivery complaints under 2 percent. Comfortable with stock systems, supplier follow-up and weekly sales reports for a team of 12 people in store operations.";

async function journey(viewport, name) {
  const ctx = await newContext(viewport);
  const page = await ctx.newPage();
  const c = CORPUS.find((x) => x.id === "weak_bullets");
  const start = buildChecks(c.cv, { mode: "builder", parseSignals: c.parseSignals });
  const queue = buildFixQueue(start);

  await page.goto(`${BASE}/resume-checker/report/corpus-weak_bullets`, { waitUntil: "networkidle" });
  // A queue card (not the first): metrics.
  await page.locator('[data-queue-item="metrics"] button[data-fix="metrics"]').click();
  await page.waitForURL(/\/builder/, { timeout: 20000 });
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 30000 });
  await review.getByRole("button", { name: /^Import/ }).click();
  const panel = page.getByTestId("fix-queue-panel");
  await panel.waitFor({ timeout: 15000 });
  const progress = () => page.getByTestId("fix-queue-progress").textContent();
  // The details (evidence, history) are folded on a phone: open them to read.
  const showDetails = async () => {
    if (!(await page.getByTestId("fix-queue-details").count())) await page.getByTestId("fix-queue-progress").click();
  };
  const inView = async (label) => {
    const box = await panel.locator("[data-queue-done]").boundingBox();
    check(Boolean(box) && box.y >= 0 && box.y + box.height <= viewport.height, `${name}: the queue's buttons are on screen ${label}`, JSON.stringify(box));
    const scrolled = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    check(scrolled <= 1, `${name}: the page itself does not scroll ${label}`, `${scrolled}px`);
  };
  check((await progress()) === `Fix 1 of ${queue.length}`, `${name}: the queue opens at "Fix 1 of ${queue.length}"`, await progress());
  check((await panel.locator("[data-queue-current]").getAttribute("data-queue-current")) === "metrics", `${name}: on the fix that was pressed`);
  await page.waitForURL(/step=experience/, { timeout: 10000 }).catch(() => {});
  await page.waitForFunction(() => /^experience\.\d+\./.test(document.activeElement?.getAttribute("name") ?? ""), null, { timeout: 8000 }).catch(() => {});
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("name"));
  check(/^experience\.0\./.test(focused ?? ""), `${name}: the builder opened at the field (${focused})`, `step ${page.url()}`);
  check((await page.getByTestId("fix-queue-score").textContent())?.includes(`Score ${start.total}`), `${name}: the queue shows the starting score ${start.total}`);
  await inView("after the builder opened at the field");
  await shot(page, `queue-${name}-1-opened`);

  // Done with nothing changed.
  await panel.locator("[data-queue-done]").click();
  await panel.getByText(/Not there yet/).waitFor({ timeout: 5000 }).then(() => ok(`${name}: Done with nothing changed says "Not there yet"`), () => fail(`${name}: Done with nothing changed says "Not there yet"`));
  check((await progress()) === `Fix 1 of ${queue.length}`, `${name}: and the queue does not move on`);

  // Skip, then bring back, then skip again.
  await panel.locator("[data-queue-skip]").click();
  check((await progress()) === `Fix 2 of ${queue.length}`, `${name}: Skip moves to "Fix 2 of ${queue.length}"`, await progress());
  await showDetails();
  const history = page.getByTestId("fix-queue-history");
  check((await history.textContent())?.includes("Skipped"), `${name}: the skip is in the history`);
  await history.getByRole("button", { name: "Bring back" }).click();
  check((await progress()) === `Fix 1 of ${queue.length}`, `${name}: "Bring back" returns to the skipped fix`);
  await panel.locator("[data-queue-skip]").click();

  // Fix 2 is the summary (the queue's own order after the pressed one).
  const second = await panel.locator("[data-queue-current]").getAttribute("data-queue-current");
  check(second === "summary", `${name}: next is the summary`, second);
  await panel.locator("[data-queue-go]").click();
  await page.waitForURL(/step=summary/, { timeout: 10000 });
  await page.waitForFunction(() => document.activeElement?.getAttribute("name") === "summary", null, { timeout: 8000 }).catch(() => {});
  check((await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "summary", `${name}: "Take me to it" puts the keyboard in the summary box`);
  await inView("with the summary box focused");
  await page.locator('textarea[name="summary"]').fill(GOOD_SUMMARY);
  await panel.locator("[data-queue-done]").click();
  await page.waitForFunction((n) => document.querySelector('[data-testid="fix-queue-progress"]')?.textContent?.startsWith(`Fix 3 of ${n}`), queue.length, { timeout: 8000 }).catch(() => {});
  check((await progress()) === `Fix 3 of ${queue.length}`, `${name}: Done on a real fix moves to "Fix 3 of ${queue.length}"`, await progress());
  await showDetails();
  const hist = (await history.textContent()) ?? "";
  const m = /Done\s*Professional summary\s*score (\d+) → (\d+)/.exec(hist);
  check(Boolean(m) && Number(m[2]) > Number(m[1]), `${name}: the history keeps before → after (${m?.[1]} → ${m?.[2]})`, hist);
  const scoreLine = (await page.getByTestId("fix-queue-score").textContent()) ?? "";
  check(m ? scoreLine.includes(`→ ${m[2]}`) : false, `${name}: the score line was read again (${scoreLine.trim()})`);
  const chip = await page.locator(".cv-score-chip").getAttribute("aria-label");
  check(m ? (chip ?? "").includes(`CV Score: ${m[2]} out of 100`) : false, `${name}: the builder's score chip shows the same number`, chip);
  await shot(page, `queue-${name}-2-after-summary`);
  await axe(page, `fix queue panel (${name})`, '[data-testid="fix-queue-panel"]');

  // Skip the rest: the queue finishes and states start → end.
  for (let i = 3; i <= queue.length; i++) await panel.locator("[data-queue-skip]").click();
  await page.getByTestId("fix-queue-finished").waitFor({ timeout: 5000 }).then(() => ok(`${name}: the finished queue states the start and end score`), () => fail(`${name}: finished queue summary`));
  await shot(page, `queue-${name}-3-finished`);

  // A reload keeps the progress (same tab).
  await page.reload({ waitUntil: "networkidle" });
  check((await page.getByTestId("fix-queue-progress").textContent())?.startsWith("Fix queue finished"), `${name}: a reload keeps the queue's progress`);

  // Analytics: closed lists only, nothing from the CV.
  const sent = (await events(page)).filter((e) => /^fix_queue_/.test(e.event));
  const actions = sent.filter((e) => e.event === "fix_queue_action");
  const allowedKeys = new Set(["event", "action", "fix_type", "surface", "changes"]);
  const badKey = sent.find((e) => Object.keys(e).some((k) => !allowedKeys.has(k)));
  check(!badKey, `${name}: queue events carry only action / fix_type / surface / changes`, JSON.stringify(badKey));
  check(actions.every((e) => ["opened", "done", "not_yet", "skipped"].includes(e.action) && ISSUE_CATEGORIES.includes(e.fix_type) && ["checker_report", "builder"].includes(e.surface)), `${name}: every value is on its closed list`);
  for (const a of ["opened", "done", "not_yet", "skipped"]) check(actions.some((e) => e.action === a), `${name}: fix_queue_action ${a} was sent`);
  const everything = JSON.stringify(await events(page));
  const personal = ["Placeholder", "maria.placeholder", "Palmgate", "corpus-weak_bullets", "Sales coordinator with 6 years"];
  const leaked = personal.filter((p) => everything.includes(p));
  check(leaked.length === 0, `${name}: no name, email, employer, typed text or report id in any analytics payload`, leaked.join(", "));
  await ctx.close();
}

await journey({ width: 375, height: 812 }, "phone");
await journey({ width: 1366, height: 820 }, "laptop");

// ── A Gulf blocker, from the sidebar's top fixes ────────────────────────
{
  const ctx = await newContext({ width: 375, height: 812 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/resume-checker/report/corpus-missing_gulf`, { waitUntil: "networkidle" });
  await shot(page, "report-missing_gulf-top");
  await page.locator('[data-testid="top-fixes"] button[data-fix="visa"]').click();
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 30000 });
  await review.getByRole("button", { name: /^Import/ }).click();
  const panel = page.getByTestId("fix-queue-panel");
  await panel.waitFor({ timeout: 15000 });
  await page.waitForFunction(() => document.activeElement?.getAttribute("name") === "visaStatus", null, { timeout: 8000 }).catch(() => {});
  check((await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "visaStatus", "Gulf blocker: a top fix opens the builder at the visa status field");
  check((await panel.textContent())?.includes("Gulf blocker"), "Gulf blocker: the card says so, with the plain reason");
  await page.locator('select[name="visaStatus"]').selectOption({ index: 1 });
  await panel.locator("[data-queue-done]").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="fix-queue-progress"]')?.textContent?.startsWith("Fix 2 of"), null, { timeout: 8000 }).catch(() => {});
  if (!(await page.getByTestId("fix-queue-details").count())) await page.getByTestId("fix-queue-progress").click();
  const hist = (await page.getByTestId("fix-queue-history").textContent()) ?? "";
  check(/Done\s*Visa status\s*score \d+ → \d+/.test(hist), "Gulf blocker: choosing a visa status and Done records before → after", hist);
  await shot(page, "queue-gulf-after-visa");
  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.log(`\n${failures.length} FAILED:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("\nALL PASSED");
