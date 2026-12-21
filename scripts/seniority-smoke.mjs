// Browser check of the seniority layer (2026-12): three made-up people, one
// per career stage, each on a laptop and on a 390px phone.
//
//   Aisha   early career   stage chips, summary advice, an AI bullet accepted
//                          WITHOUT its numbers, template and length advice
//   Rajesh  mid-level      nothing chosen (the default), notice period, a date
//                          of birth and a nationality that do not print until
//                          switched on, a photo that is not on the CV yet
//   Fatima  senior         stage read from the headline, the Executive field,
//                          6 months notice, a Board & Advisory seat in the CV
//
// The AI route is mocked. Needs a production build running:
//   SMOKE_BASE=http://localhost:3273 npm run smoke:seniority
//   SMOKE_SHOTS=<folder> keeps pictures.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { chromium } from "playwright";
import sharp from "sharp";

// A real picture to upload: a plain grey square, made here.
const PHOTO = path.join(os.tmpdir(), "mmcv-smoke-photo.jpg");
await sharp({ create: { width: 320, height: 320, channels: 3, background: "#9aa3ad" } }).jpeg().toFile(PHOTO);

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SHOTS = process.env.SMOKE_SHOTS;
let passed = 0;
let failed = 0;
const check = (ok, label, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};
const LAYER = ["stage_chosen", "board_opened", "board_added", "board_removed", "print_dob_on", "print_dob_off", "print_nationality_on", "print_nationality_off", "ai_accept_numbers_filled", "ai_accept_number_dropped"];
const SUGGESTIONS = [
  "Built dashboards tracking {{number}} mall assets, cutting report time by {{number}}%",
  "Presented a competitor pricing study to the revenue team",
];

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts/, (r) => r.abort());
  await ctx.route("**/api/ai-improve", (r) => r.fulfill({ json: { results: SUGGESTIONS } }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => check(false, `page error @${width}`, String(e).slice(0, 160)));
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("career-stage").waitFor({ timeout: 30000 });
  return { ctx, page };
}
const shot = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const go = async (page, name) => {
  await page.getByRole("navigation", { name: "CV builder progress" }).getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await page.waitForTimeout(500);
};
/** The saved CV, read from the browser's storage. */
const savedCv = (page) =>
  page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 900)); // the debounced save
    for (let i = 0; i < localStorage.length; i++) {
      try {
        const v = JSON.parse(localStorage.getItem(localStorage.key(i)));
        if (v && v.personal && v.settings) return v;
        if (v && v.data && v.data.personal) return v.data;
      } catch { /* not ours */ }
    }
    return null;
  });
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const layerPushes = (page) => page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "builder_layer_action"));
const stageChips = (page) => page.getByRole("group", { name: "Example headlines" }).getByRole("button").allInnerTexts();
const pressed = (page) => page.getByTestId("career-stage").locator('button[aria-pressed="true"]').allInnerTexts();

for (const [width, height, tag] of [[1440, 900, "desktop"], [390, 844, "390px"]]) {
  // ── Aisha: early career ────────────────────────────────────────────────
  {
    const { ctx, page } = await open(width, height);
    check((await pressed(page)).length === 0, `${tag} Aisha: no stage is chosen for her`);
    check((await stageChips(page)).join("|").includes("Operations Executive"), `${tag} Aisha: the examples start as they were`);
    await page.getByTestId("career-stage").getByRole("button", { name: "Early career" }).click();
    check((await pressed(page)).join() === "Early career", `${tag} Aisha: "Early career" is marked as chosen`);
    const chips = await stageChips(page);
    check(chips.includes("Business Graduate") && !chips.includes("Operations Executive"), `${tag} Aisha: the example headlines are early-career ones`, chips.join("|"));
    await shot(page, `01-${tag}-aisha-stage`);
    await page.getByRole("group", { name: "Example headlines" }).getByRole("button", { name: "Business Graduate" }).click();
    await page.getByPlaceholder("e.g. Muhammad").fill("Aisha");
    await page.getByPlaceholder("e.g. Al-Rashidi").fill("Al-Mansouri");
    check(await noSideScroll(page), `${tag} Aisha: first screen not wider than the screen`);

    await go(page, "Summary");
    const advice = await page.getByTestId("summary-stage-guidance").innerText();
    check(/Early in your career/.test(advice), `${tag} Aisha: the Summary step gives early-career advice`, advice);

    await go(page, "Experience");
    await page.getByPlaceholder("e.g. Operations Manager").first().fill("Business Analyst Intern");
    await page.getByPlaceholder("e.g. Emaar Properties").first().fill("Qantara Malls");
    await page.getByRole("button", { name: /Suggest bullets with AI/ }).first().click();
    const boxes = page.locator(".ff-number-fill");
    await boxes.first().waitFor({ timeout: 10000 });
    check((await boxes.count()) === 2, `${tag} Aisha: the suggestion shows a "How many?" box for each number`, String(await boxes.count()));
    check((await boxes.first().getAttribute("placeholder")) === "How many?", `${tag} Aisha: the box asks "How many?"`);
    const note = await page.getByTestId("without-number-note").first().innerText();
    check(/Built dashboards tracking mall assets, cutting report time/.test(note), `${tag} Aisha: she is shown what it reads without the numbers`, note);
    const accept = page.getByRole("button", { name: "Accept suggestion" }).first();
    check(await accept.isEnabled(), `${tag} Aisha: Accept is available with the boxes empty`);
    await shot(page, `02-${tag}-aisha-how-many`);
    await accept.click();
    let cv = await savedCv(page);
    const bullets = (cv?.experience?.[0]?.bullets ?? []).join(" | ");
    check(bullets.includes("Built dashboards tracking mall assets, cutting report time") && !/\{\{|\[x\]/i.test(bullets), `${tag} Aisha: a clean bullet is in her CV, with no placeholder`, bullets);
    // Regenerate, fill one number, accept: her figure goes in.
    await page.getByRole("button", { name: /Suggest bullets with AI/ }).first().click();
    await boxes.first().waitFor({ timeout: 10000 });
    await boxes.nth(0).fill("12");
    await boxes.nth(1).fill("50");
    // The suggestion that holds the boxes, not whichever is first in the queue.
    await boxes.first().locator('xpath=ancestor::div[.//button[@aria-label="Accept suggestion"]][1]').getByRole("button", { name: "Accept suggestion" }).click();
    cv = await savedCv(page);
    check((cv?.experience?.[0]?.bullets ?? []).some((b) => b === "Built dashboards tracking 12 mall assets, cutting report time by 50%"), `${tag} Aisha: with the boxes filled, her own figures are in the bullet`, (cv?.experience?.[0]?.bullets ?? []).join(" | "));
    check(await noSideScroll(page), `${tag} Aisha: Experience not wider than the screen`);

    await go(page, "Review");
    const guide = await page.getByTestId("stage-template-guidance").innerText();
    check(/Harvard/.test(guide) && /one page/i.test(guide), `${tag} Aisha: Review suggests Harvard or ATS Clean and one page`, guide);
    const acts = (await layerPushes(page)).map((e) => e.action);
    check(acts.includes("stage_chosen") && acts.includes("ai_accept_number_dropped") && acts.includes("ai_accept_numbers_filled"), `${tag} Aisha: analytics counted the stage, a dropped number and a filled one`, acts.join());
    await ctx.close();
  }

  // ── Rajesh: mid-level ──────────────────────────────────────────────────
  {
    const { ctx, page } = await open(width, height);
    await page.getByPlaceholder("e.g. Muhammad").fill("Rajesh");
    await page.getByPlaceholder("e.g. Al-Rashidi").fill("Kumar");
    await page.locator("#personal-headline").fill("Electrician");
    check((await pressed(page)).length === 0, `${tag} Rajesh: "Electrician" chooses no stage`);
    // A photo is saved but not printed.
    await page.getByRole("button", { name: /Add a photo/ }).click();
    await page.locator('#personal-photo-panel input[type="file"]').setInputFiles(PHOTO);
    const photoSwitch = page.getByRole("switch", { name: "Show photo on CV" });
    await page.waitForFunction(() => /saved but not on your CV/.test(document.querySelector('[data-testid="photo-print-note"]')?.textContent ?? ""), null, { timeout: 15000 }).catch(() => {});
    check((await photoSwitch.getAttribute("aria-checked")) === "false", `${tag} Rajesh: an uploaded photo is not switched on`);
    const photoNote = await page.getByTestId("photo-print-note").innerText();
    check(/saved but not on your CV/.test(photoNote), `${tag} Rajesh: and the screen says it is not on the CV yet`, photoNote);

    await go(page, "UAE Essentials");
    const notice = page.locator('select:has(option[value="90 days notice"])');
    const options = await notice.locator("option").allInnerTexts();
    check(options.includes("4 months notice") && options.includes("6 months notice"), `${tag} Rajesh: notice goes past 90 days`, options.join("|"));
    await notice.selectOption("90 days notice");
    await page.getByPlaceholder("e.g. Emirati, Pakistani, Indian").fill("Indian");
    const natSwitch = page.getByTestId("print-nationality").getByRole("switch");
    check((await natSwitch.getAttribute("aria-checked")) === "false", `${tag} Rajesh: "Print nationality" starts off`);
    check(/unfairly/.test(await page.getByTestId("print-bias-note").innerText()), `${tag} Rajesh: the note about unfair judging is there`);
    let cv = await savedCv(page);
    check(cv?.personal?.nationality === "" && cv?.personal?.nationalityHeld === "Indian", `${tag} Rajesh: his nationality is kept and not printed`, JSON.stringify([cv?.personal?.nationality, cv?.personal?.nationalityHeld]));
    await shot(page, `03-${tag}-rajesh-print-switches`);
    await natSwitch.click();
    cv = await savedCv(page);
    check(cv?.personal?.nationality === "Indian" && !cv?.personal?.nationalityHeld, `${tag} Rajesh: switched on, it prints`, JSON.stringify([cv?.personal?.nationality, cv?.personal?.nationalityHeld]));
    check((await page.getByPlaceholder("e.g. Emirati, Pakistani, Indian").inputValue()) === "Indian", `${tag} Rajesh: the box shows the same text either way`);
    // Date of birth, in the folded extras.
    const dobBox = page.getByPlaceholder("e.g. 15/03/1990");
    if (!(await dobBox.isVisible().catch(() => false))) await page.locator("button[aria-expanded]", { hasText: /extra|more|optional/i }).last().click().catch(() => {});
    await dobBox.fill("14/03/1990");
    cv = await savedCv(page);
    check(cv?.personal?.dateOfBirth === "" && cv?.personal?.dateOfBirthHeld === "14/03/1990", `${tag} Rajesh: his date of birth is kept and not printed`, JSON.stringify([cv?.personal?.dateOfBirth, cv?.personal?.dateOfBirthHeld]));
    await page.getByTestId("print-dob").getByRole("switch").click();
    await page.getByTestId("print-dob").getByRole("switch").click();
    cv = await savedCv(page);
    check(cv?.personal?.dateOfBirthHeld === "14/03/1990" && cv?.personal?.dateOfBirth === "", `${tag} Rajesh: on and off again, nothing is lost`, JSON.stringify([cv?.personal?.dateOfBirth, cv?.personal?.dateOfBirthHeld]));
    check(await noSideScroll(page), `${tag} Rajesh: UAE Essentials not wider than the screen`);

    await go(page, "Review");
    const guide = await page.getByTestId("stage-template-guidance").innerText();
    check(/Mid-level/.test(guide) && /Classic/.test(guide), `${tag} Rajesh: Review gives the mid-level advice it always gave`, guide);
    const pushes = await layerPushes(page);
    check(pushes.every((e) => LAYER.includes(e.action) && Object.keys(e).filter((k) => !["event", "action", "gtm.uniqueEventId"].includes(k)).every((k) => e[k] === undefined)), `${tag} Rajesh: every analytics push is one word from the list and nothing else`, JSON.stringify(pushes).slice(0, 200));
    check(!/Indian|1990|Kumar/.test(JSON.stringify(await page.evaluate(() => window.dataLayer ?? []))), `${tag} Rajesh: nothing he typed is in any analytics push`);
    await ctx.close();
  }

  // ── Fatima: senior ─────────────────────────────────────────────────────
  {
    const { ctx, page } = await open(width, height);
    await page.getByPlaceholder("e.g. Muhammad").fill("Fatima");
    await page.getByPlaceholder("e.g. Al-Rashidi").fill("Al-Zaabi");
    await page.locator("#personal-headline").fill("Chief Operating Officer");
    await page.locator("#personal-headline").blur();
    check((await pressed(page)).join() === "Senior or executive", `${tag} Fatima: her headline is read as senior`);
    check(/Read from your headline/.test(await page.getByTestId("career-stage").innerText()), `${tag} Fatima: and the screen says where that came from`);
    const domain = page.getByLabel("Choose the job domain to tailor this CV for").first();
    const fields = await domain.locator("option").allInnerTexts();
    check(fields.some((t) => /Executive & General Management/.test(t)), `${tag} Fatima: Executive & General Management is on the field list`);
    let cv = await savedCv(page);
    check(cv?.settings?.seniority === undefined, `${tag} Fatima: nothing was written to her CV for the reading`, String(cv?.settings?.seniority));
    await shot(page, `04-${tag}-fatima-stage`);

    await go(page, "UAE Essentials");
    await page.locator('select:has(option[value="90 days notice"])').selectOption("6 months notice");

    await go(page, "Summary");
    check(/scale you ran/.test(await page.getByTestId("summary-stage-guidance").innerText()), `${tag} Fatima: the Summary step gives senior advice`);

    await go(page, "Experience");
    const editor = page.getByTestId("board-editor");
    await editor.scrollIntoViewIfNeeded();
    check(await page.locator("#board-editor-panel").isVisible(), `${tag} Fatima: Board & advisory roles is open for a senior CV`);
    await page.getByTestId("board-add").click();
    const seat = page.getByTestId("board-role").first();
    await seat.getByPlaceholder("e.g. a company, charity or industry body").fill("Safa Tree Hotels");
    await seat.getByPlaceholder("e.g. Non-Executive Director").fill("Independent Board Member");
    await seat.getByPlaceholder("e.g. 2021").fill("2021");
    await seat.getByLabel("I hold this seat now").check();
    await seat.locator("textarea").fill("Chaired the audit committee\nAdvised on the regional expansion plan");
    cv = await savedCv(page);
    check(cv?.board?.[0]?.organisation === "Safa Tree Hotels" && cv?.board?.[0]?.bullets?.length === 2 && cv?.personal?.availability === "6 months notice", `${tag} Fatima: the seat and her 6 months notice are saved`, JSON.stringify(cv?.board ?? null).slice(0, 160));
    await shot(page, `05-${tag}-fatima-board-editor`);
    check(await noSideScroll(page), `${tag} Fatima: Experience not wider than the screen`);
    // The CV itself.
    if (tag !== "desktop") await page.getByRole("button", { name: "Preview" }).first().click().catch(() => {});
    await page.waitForFunction(() => [...document.querySelectorAll(".cv-print")].some((n) => /Board & Advisory/i.test(n.textContent ?? "")), null, { timeout: 10000 }).catch(() => {});
    const printed = (await page.locator(".cv-print").allInnerTexts()).join(" ").replace(/\s+/g, " ");
    check(/Board & Advisory/i.test(printed) && /Independent Board Member, Safa Tree Hotels \(2021 – Present\)/.test(printed) && /Chaired the audit committee/.test(printed), `${tag} Fatima: her CV prints Board & Advisory with the seat, its dates and its points`, printed.slice(-220));
    await shot(page, `06-${tag}-fatima-cv`);
    if (tag !== "desktop") await page.getByRole("button", { name: /Edit/ }).first().click().catch(() => {});

    await go(page, "Review");
    const guide = await page.getByTestId("stage-template-guidance").innerText();
    check(/Executive/.test(guide) && /two pages/i.test(guide) && /board/i.test(guide), `${tag} Fatima: Review suggests the executive templates and two pages`, guide);
    await shot(page, `07-${tag}-fatima-review`);
    const acts = (await layerPushes(page)).map((e) => e.action);
    check(acts.includes("board_added") && !acts.includes("stage_chosen"), `${tag} Fatima: analytics counted the seat, and no stage choice (she made none)`, acts.join());
    check(!/Safa Tree|Fatima|Chief Operating/.test(JSON.stringify(await page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "builder_layer_action")))), `${tag} Fatima: no organisation, name or title in those pushes`);
    await ctx.close();
  }
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
