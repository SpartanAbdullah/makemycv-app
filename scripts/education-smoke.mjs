// Education step smoke (2026-12-20): parity with the Experience step (4A).
//
// Two made-up people, each at 1280 and 390 px:
//   fresher  one entry: labels with required / optional, month and year,
//            a year alone is a whole date, the city takes a suggestion or
//            any text, the achievement is optional and its line never
//            becomes an error, Continue goes on with it empty;
//   manager  two entries and an empty third card: Continue ignores the
//            empty card, removes it with a toast that sits clear of the
//            Continue bar, Undo puts it back; a touched entry with gaps
//            stops Continue with messages that name the labels; reversed
//            dates offer "Swap the dates" and block nothing; the preview
//            prints "School, City".
//
//   npm run build, next start, SMOKE_BASE=http://localhost:3273 npm run smoke:education
// SMOKE_SHOTS=<folder> keeps pictures.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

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
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

async function newPage(viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/,
    (route) => route.abort("blockedbyclient"),
  );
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
  const page = await ctx.newPage();
  return { ctx, page };
}
const events = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));
const stored = async (page) => {
  await page.waitForTimeout(1300);
  return page.evaluate(() => JSON.parse(localStorage.getItem("makemycv:data") || "{}").education ?? []);
};
const pressContinue = (page) => page.getByRole("button", { name: "Continue →" }).click();
const atStep = (page, step) => page.waitForURL(new RegExp(`step=${step}`), { timeout: 6000 }).then(() => true).catch(() => false);
const toastOverBar = (page) =>
  page.evaluate(() => {
    const toasts = [...document.querySelectorAll('.ff-toaster [role="status"]')].map((t) => t.getBoundingClientRect());
    const buttons = [...document.querySelectorAll("[data-sticky-nav] button")].filter((b) => b.getClientRects().length > 0).map((b) => ({ name: b.textContent.trim(), r: b.getBoundingClientRect() }));
    const hit = [];
    for (const t of toasts) for (const b of buttons) if (t.bottom > b.r.top && t.top < b.r.bottom && t.right > b.r.left && t.left < b.r.right) hit.push(b.name);
    return { toasts: toasts.length, hit };
  });

async function open(page) {
  await page.goto(`${BASE}/builder?step=education`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Continue →" }).waitFor({ timeout: 60000 });
  await page.getByLabel("Qualification").first().waitFor({ timeout: 15000 });
}

async function fresher(viewport, name) {
  const { ctx, page } = await newPage(viewport);
  await open(page);
  const text = await page.locator("form").innerText();
  for (const [label, mark] of [["Qualification", "required"], ["School or university", "required"], ["Field of study", "optional"], ["Start date", "required"], ["End date", "optional"], ["City", "optional"], ["Achievement or grade", "optional"]]) {
    check(new RegExp(`${label}\\s*${mark}`).test(text), `${name}: "${label}" is marked ${mark}`);
  }
  check(!/Start year|End year|Notes\b/.test(text), `${name}: the old words (Start year, End year, Notes) are gone`);
  check((await page.locator('input[type="date"]').count()) === 0 && (await page.getByLabel("Start date, month").count()) === 1 && (await page.getByLabel("Start date, year").getAttribute("inputmode")) === "numeric", `${name}: the dates are a month list and a year box with the number keyboard`);
  check(text.includes("Optional. A grade, an award or a final project helps if you have one."), `${name}: the achievement has one gentle line`);
  await shot(page, `edu-${name}-1-empty`);

  // An empty step goes on.
  await pressContinue(page);
  check(await atStep(page, "skills"), `${name}: Continue on the untouched step goes on`, page.url());
  await open(page);

  await page.getByLabel("Qualification").fill("Bachelor of Engineering");
  await page.getByLabel("School or university").fill("Example Institute of Technology");
  await page.getByLabel("Start date, year").fill("2022");
  await page.getByLabel("End date, month").selectOption({ label: "Jun" });
  await page.getByLabel("End date, year").fill("2026");
  // The city: a suggestion is offered, and any text is taken.
  const city = page.getByLabel("City");
  check((await city.getAttribute("list")) === "education-city-suggestions" && (await page.locator("#education-city-suggestions option").count()) > 20, `${name}: the city box offers suggestions`);
  check((await page.locator('#education-city-suggestions option[value="Sharjah"]').count()) === 1, `${name}: the emirates are among them`);
  await city.fill("Pune");
  const saved = await stored(page);
  check(saved[0]?.startDate === "2022" && saved[0]?.endDate === "Jun 2026", `${name}: a year alone is a whole date; month and year are saved as before ("Jun 2026")`, JSON.stringify([saved[0]?.startDate, saved[0]?.endDate]));
  check(saved[0]?.location === "Pune", `${name}: a city that is not on the list is taken as typed`);
  const hintBefore = await page.getByLabel("Achievement or grade").evaluate((el) => ({ invalid: el.getAttribute("aria-invalid"), y: Math.round(el.getBoundingClientRect().y - el.closest("form").getBoundingClientRect().y) }));
  await page.getByLabel("Achievement or grade").focus();
  await page.getByLabel("City").focus();
  const hintAfter = await page.getByLabel("Achievement or grade").evaluate((el) => ({ invalid: el.getAttribute("aria-invalid"), y: Math.round(el.getBoundingClientRect().y - el.closest("form").getBoundingClientRect().y) }));
  check(hintAfter.invalid !== "true" && hintBefore.y === hintAfter.y, `${name}: leaving the achievement empty marks nothing and moves nothing`);
  await shot(page, `edu-${name}-2-filled`);
  await page.addScriptTag({ path: axePath });
  const serious = await page.evaluate(async () => (await window.axe.run({ include: [["form"]] }, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target}`));
  check(serious.length === 0, `${name}: axe finds nothing serious or critical`, serious.join("; "));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll`, `${overflow}px`);
  await pressContinue(page);
  check(await atStep(page, "skills"), `${name}: Continue goes on with the achievement empty`, page.url());
  await ctx.close();
}

async function manager(viewport, name) {
  const { ctx, page } = await newPage(viewport);
  await open(page);
  await page.getByLabel("Qualification").fill("MBA");
  await page.getByLabel("School or university").fill("Example Business School");
  await page.getByLabel("Start date, year").fill("2016");
  await page.getByLabel("End date, year").fill("2014");
  const reversed = page.getByTestId("dates-reversed");
  await reversed.waitFor({ timeout: 4000 });
  check((await reversed.textContent()).includes("The end date is earlier than the start date."), `${name}: reversed dates are said in plain words`);
  await shot(page, `edu-${name}-1-reversed`);
  await reversed.getByRole("button", { name: "Swap the dates" }).click();
  await page.waitForTimeout(300);
  check((await page.getByLabel("Start date, year").inputValue()) === "2014" && (await page.getByLabel("End date, year").inputValue()) === "2016" && (await reversed.count()) === 0, `${name}: "Swap the dates" puts them right in one press`);
  await page.getByLabel("City").fill("Dub");
  await page.getByLabel("City").fill("Dubai");
  await page.getByLabel("Achievement or grade").fill("Dean's list");

  // A second card that is never typed in.
  await page.getByRole("button", { name: "Add education" }).click();
  await page.waitForTimeout(300);
  check((await stored(page)).length === 2, `${name}: a second, empty card is on the list`);
  await pressContinue(page);
  check(await atStep(page, "skills"), `${name}: Continue ignores the empty card and goes on`, page.url());
  const toast = page.locator(".ff-toaster").getByText("1 empty education entry removed");
  check((await toast.count()) === 1, `${name}: a toast says the empty entry was removed`);
  const over = await toastOverBar(page);
  check(over.toasts >= 1 && over.hit.length === 0, `${name}: the toast sits clear of the Continue bar`, JSON.stringify(over));
  await shot(page, `edu-${name}-2-toast`);
  check((await stored(page)).length === 1, `${name}: the empty card is gone from the CV`);
  await page.locator(".ff-toaster").getByRole("button", { name: "Undo" }).click();
  check((await stored(page)).length === 2, `${name}: Undo puts it back`);

  // A touched card with gaps stops Continue, by label.
  await open(page);
  await page.getByRole("button", { name: /^Education 2$/ }).click().catch(() => {});
  await page.getByLabel("Field of study").last().fill("Finance");
  await pressContinue(page);
  await page.waitForTimeout(500);
  const text = await page.locator("form").innerText();
  check(/step=education/.test(page.url()) && text.includes("Qualification is required") && text.includes("School or university is required") && text.includes("Start date or end date is required: the year is enough"), `${name}: a started entry with gaps stops Continue, and each message names its label`);
  await shot(page, `edu-${name}-3-messages`);
  check(!text.includes("Achievement or grade is required") && !text.includes("City is required"), `${name}: the achievement and the city are never asked for`);

  // The preview prints the city after the school.
  const preview = await page.evaluate(() => document.querySelector(".cv-print")?.textContent ?? "");
  if (viewport.width >= 1280) check(preview.includes("Example Business School, Dubai"), `${name}: the preview prints "School, City"`, preview.slice(0, 200));
  const ev = (await events(page)).filter((e) => e.event === "builder_education_action");
  const allowed = ["continue_blocked", "empty_entries_removed", "empty_entries_restored", "dates_swapped", "skip_clicked"];
  check(ev.length >= 4 && ev.every((e) => allowed.includes(e.action) && Object.keys(e).length === 2), `${name}: builder_education_action carries one closed-list word`, JSON.stringify(ev));
  for (const a of ["continue_blocked", "empty_entries_removed", "empty_entries_restored", "dates_swapped"]) check(ev.some((e) => e.action === a), `${name}: "${a}" is counted`);
  await ctx.close();
}

for (const [viewport, size] of [[{ width: 1280, height: 800 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const [fn, label] of [[fresher, "fresher"], [manager, "manager"]]) {
    try {
      await fn(viewport, `${label}-${size}`);
    } catch (err) {
      check(false, `${label} (${size}) ran to the end`, String(err).split("\n").slice(0, 3).join(" | "));
    }
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll education checks passed.");
process.exit(failures.length ? 1 : 0);
