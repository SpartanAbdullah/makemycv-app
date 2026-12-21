// Browser check of the Describe addendum (2026-12-20), at a 390px phone:
// a description's date of birth shows up as a field that can be removed,
// sentences that landed nowhere are listed, the imported sections are not
// "not started", the download dialog lists only what is really missing, and
// a file import behaves the same. The AI route is mocked; every person and
// employer is made up.
//
// Needs a production build with NEXT_PUBLIC_DESCRIBE_CV=1 running:
//   SMOKE_BASE=http://localhost:3273 npm run smoke:describe-leftovers
//   SMOKE_SHOTS=<folder> keeps pictures.

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SHOTS = process.env.SMOKE_SHOTS;
let passed = 0;
let failed = 0;
const check = (ok, label, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};
const shot = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

const TYPED =
  "My name is Sana Ali and I was born on 12 March 1995. I work as a sales associate at Qantara Malls in Dubai, " +
  "where I serve customers on the shop floor and handle the till. Before that I was a cashier at Safa Tree Hotels. " +
  "I finished a BBA at Sidra Valley University in 2019. I know POS systems, stock counts and customer service. " +
  "My brother runs a garage in Ajman and I help him with invoices at weekends.";
const DRAFT = {
  contact: { name: "Sana Ali" },
  summary: "Sales associate with experience on the shop floor and at the till.",
  experience: [
    { role: "Sales Associate", company: "Qantara Malls", location: "Dubai", bullets: ["Served customers on the shop floor", "Handled the till"] },
    { role: "Cashier", company: "Safa Tree Hotels", bullets: [] },
  ],
  education: [{ degree: "BBA", school: "Sidra Valley University", endDate: "2019" }],
  skills: ["POS systems", "Stock counts", "Customer service"],
  viaDescription: { dropped: 0 },
};

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const open = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts/, (r) => r.abort());
  const bodies = [];
  await ctx.route("**/api/describe", async (route) => {
    bodies.push(route.request().postData() ?? "");
    await route.fulfill({ json: { parsed: DRAFT } });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => check(false, "page error", String(e).slice(0, 160)));
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  return { ctx, page, bodies };
};
const bead = (page, name) => page.getByRole("navigation", { name: "CV builder progress" }).getByRole("button", { name: new RegExp(`^${name}`) }).getAttribute("aria-label");

// ── A description ─────────────────────────────────────────────────────────
{
  const { ctx, page, bodies } = await open();
  const entry = page.getByRole("button", { name: /Describe yourself/ });
  await entry.waitFor({ timeout: 30000 });
  const dialog = page.getByTestId("describe-dialog");
  for (let i = 0; i < 10 && !(await dialog.isVisible().catch(() => false)); i++) {
    await entry.click({ timeout: 2000 }).catch(() => {});
    await dialog.waitFor({ timeout: 3000 }).catch(() => {});
  }
  await page.getByTestId("describe-text").fill(TYPED);
  await page.getByTestId("describe-submit").click();
  await page.getByTestId("import-description-review-note").waitFor({ timeout: 20000 });

  // 1. Date of birth: a field with the typed date, and a way to remove it.
  const dob = page.getByTestId("import-dob");
  check((await dob.count()) === 1, "describe: the date of birth is shown as a field");
  check((await dob.locator("input").first().inputValue()) === "12 March 1995", "describe: with the date exactly as typed", await dob.locator("input").first().inputValue().catch(() => ""));
  check((await dob.getByRole("button", { name: /Remove/ }).count()) === 1, "describe: and a Remove button");
  await dob.scrollIntoViewIfNeeded();
  await shot(page, "01-describe-dob-field");

  // "We couldn't place this" holds the sentence that landed nowhere.
  const unplacedHelp = page.getByTestId("import-unplaced-help");
  check((await unplacedHelp.count()) === 1, 'describe: "We couldn\'t place this" is shown');
  const listed = await page.locator("textarea[readonly]").last().inputValue().catch(() => "");
  check(/garage in Ajman/.test(listed) && !/sales associate at Qantara/.test(listed), "describe: it lists the sentence that ended up in no field, and not one that was used", listed.slice(0, 120));
  check(/what you typed/.test((await unplacedHelp.innerText()) ?? ""), "describe: the line above it speaks of what was typed, not of a file");
  await unplacedHelp.scrollIntoViewIfNeeded();
  await shot(page, "02-describe-could-not-place");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "describe: nothing wider than the phone");
  check(bodies.length === 1 && Object.keys(JSON.parse(bodies[0])).join() === "text", "describe: the request still carries the text and nothing else");

  // Remove the date, then import.
  await dob.getByRole("button", { name: /Remove/ }).click();
  check((await dob.locator("input").first().inputValue().catch(() => "")) === "", "describe: Remove clears the date of birth");
  await page.getByRole("button", { name: /^Import/ }).last().click();
  await page.getByTestId("import-description-review-note").waitFor({ state: "hidden", timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(600);

  // 2. Section state.
  const exp = await bead(page, "Experience");
  const edu = await bead(page, "Education");
  const skills = await bead(page, "Skills");
  check(!/not started/.test(exp ?? ""), "after import: Experience is not 'not started'", exp ?? "");
  check(/needs attention/.test(exp ?? ""), "after import: Experience says it needs attention (a role has no dates)", exp ?? "");
  check(/completed/.test(edu ?? ""), "after import: Education, with its graduation year, is complete", edu ?? "");
  check(/completed/.test(skills ?? ""), "after import: Skills is complete", skills ?? "");
  await shot(page, "03-after-import-progress");

  // The download dialog lists only what is really missing.
  await page.getByRole("button", { name: "Download" }).first().click();
  const gate = page.getByRole("dialog").last();
  await gate.waitFor({ timeout: 8000 });
  const gateText = (await gate.innerText()).replace(/\s+/g, " ");
  check(!/Year is still empty|Start year|No education|No roles/.test(gateText), "download: nothing is said to be missing from Education or about roles being absent", gateText.slice(0, 200));
  check(/Start date is still empty/.test(gateText), "download: the roles' missing start dates are named", gateText.slice(0, 200));
  await shot(page, "04-download-dialog");
  await page.keyboard.press("Escape");

  // 3. Grammar, in the score panel.
  await page.locator(".cv-score-chip").click();
  const panel = (await page.getByRole("dialog", { name: "Score breakdown" }).innerText().catch(() => "")).replace(/\s+/g, " ");
  const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  check(!/\b1 role have\b/.test(body), 'score: no "1 role have" anywhere on the screen');
  if (/role has no bullets|roles have no bullets/.test(panel)) check(/\b1 role has no bullets\b/.test(panel), 'score: "1 role has no bullets"', panel.slice(0, 160));
  await shot(page, "05-score-panel");
  await ctx.close();
}

// ── A file import, the same checks ────────────────────────────────────────
{
  const { ctx, page } = await open();
  const button = page.getByRole("button", { name: /Import (existing|my) CV/ });
  await button.waitFor({ timeout: 30000 });
  let fc = null;
  for (let i = 0; i < 6 && !fc; i++) {
    const chooser = page.waitForEvent("filechooser", { timeout: 4000 }).catch(() => null);
    await button.click();
    fc = await chooser;
  }
  await fc.setFiles(path.join(process.cwd(), "__fixtures__", "import", "text-cv.pdf"));
  await page.getByRole("button", { name: /^Import \(/ }).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: /^Import \(/ }).click();
  await page.waitForTimeout(900);
  const exp = await bead(page, "Experience");
  const edu = await bead(page, "Education");
  check(!/not started/.test(exp ?? "") && !/not started/.test(edu ?? ""), "file import: Experience and Education are not 'not started'", `${exp} | ${edu}`);
  await page.getByRole("button", { name: "Download" }).first().click();
  await page.waitForTimeout(1200);
  const dialogs = await page.getByRole("dialog").allInnerTexts();
  const gateText = dialogs.join(" ").replace(/\s+/g, " ");
  check(!/Year is still empty|No education|No roles yet/.test(gateText), "file import: the download dialog reports nothing missing that the file held", gateText.slice(0, 200));
  await shot(page, "06-file-import-download");
  await ctx.close();
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
