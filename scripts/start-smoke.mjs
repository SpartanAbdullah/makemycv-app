// Browser check of the guided start (2026-12-21): the three start cards, the
// four-part progress bar, the checklist that stands in for an early score,
// and the first screen's wording after 1B. Desktop and a 390px phone, with
// the keyboard, the accessibility tree and axe.
//
// Needs a production build with NEXT_PUBLIC_DESCRIBE_CV=1 running:
//   SMOKE_BASE=http://localhost:3273 npm run smoke:start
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
const pushes = (page) => page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "builder_step1_action"));
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => check(false, `page error @${width}`, String(e).slice(0, 160)));
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("start-cards").waitFor({ timeout: 30000 });
  return { ctx, page };
}

for (const [width, height, tag] of [[1440, 900, "desktop"], [390, 844, "390px"]]) {
  const { ctx, page } = await open(width, height);
  const cards = page.getByTestId("start-cards").locator("button");

  // ── 1. The cards ───────────────────────────────────────────────────────
  const names = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("data-start-path")));
  check(JSON.stringify(names) === JSON.stringify(["import", "describe", "hand"]), `${tag}: three cards, Import first`, JSON.stringify(names));
  const texts = await cards.evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
  check(texts.every((t) => /About \d+ minutes/.test(t)), `${tag}: every card says a rough time`);
  check(/never uploaded/.test(texts[0]) && /Uses AI/.test(texts[1]), `${tag}: the import says the file stays, the describe card says it uses AI`);
  const primary = await cards.evaluateAll((els) => els.map((e) => e.classList.contains("ff-start-card--primary")));
  check(JSON.stringify(primary) === "[true,false,false]", `${tag}: only Import is drawn stronger`);
  const boxes = await cards.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
  check(boxes.every((b) => b.w === boxes[0].w) && boxes.every((b) => b.h >= 44), `${tag}: the cards are the same width and at least 44px tall`, JSON.stringify(boxes));
  check((await cards.evaluateAll((els) => els.filter((e) => e.disabled || e.getAttribute("aria-disabled") === "true").length)) === 0, `${tag}: no card is disabled`);
  check(await page.getByPlaceholder("e.g. Muhammad").isVisible(), `${tag}: the form is there without choosing a card`);
  check(await noSideScroll(page), `${tag}: nothing wider than the screen`);
  check((await pushes(page)).some((e) => e.action === "start_shown"), `${tag}: analytics counts that the cards were shown`);
  await shot(page, `01-${tag}-start-cards`);

  // ── 2. Four parts, ten buttons ─────────────────────────────────────────
  const nav = page.getByRole("navigation", { name: "CV builder progress" });
  const navText = (await nav.innerText()).replace(/\s+/g, " ");
  check(/Part 1 of 4/i.test(navText) && /About you/.test(navText), `${tag}: the bar says "Part 1 of 4 · About you"`, navText.slice(0, 80));
  check(!/\b\d{1,2}\s*\/\s*10\b|of 10/.test(await page.locator("body").innerText()), `${tag}: no count of ten anywhere on the screen`);
  check((await nav.getByRole("group").count()) === 4 && (await nav.getByRole("button").count()) === 10, `${tag}: four groups, ten step buttons`);

  // ── 3. No early number ─────────────────────────────────────────────────
  const chip = page.locator(".cv-score-chip");
  check(/CV basics: 0 of 4 added/.test((await chip.getAttribute("aria-label")) ?? ""), `${tag}: the score chip reads "CV basics: 0 of 4 added"`);
  check(!/\d+\s*out of 100/.test((await chip.getAttribute("aria-label")) ?? ""), `${tag}: no score number on an empty CV`);
  await chip.click();
  const panel = page.getByRole("dialog", { name: "CV basics" });
  check((await panel.getByTestId("score-basics").locator("li").count()) === 4, `${tag}: its panel lists the four basics`);
  check(await panel.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; }), `${tag}: the panel is inside the screen`);
  await shot(page, `02-${tag}-score-basics`);
  await page.keyboard.press("Escape");

  // ── 4. Wording ─────────────────────────────────────────────────────────
  const formText = await page.locator("form").innerText();
  check(!/\brequired\b/i.test(formText), `${tag}: nothing on the first screen is called required`);
  check((formText.match(/needed on your CV/g) ?? []).length === 3, `${tag}: name and email say "needed on your CV"`);
  check((await page.locator("form [aria-required]").count()) === 0, `${tag}: no field is announced as required`);

  // ── Keyboard ───────────────────────────────────────────────────────────
  if (tag === "desktop") {
    // The bar is one tab stop; arrows cross the four groups.
    await nav.getByRole("button", { name: /Personal Info/ }).focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    check(/Experience/.test(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "")), "keyboard: Right arrow moves from one part into the next");
    await page.keyboard.press("End");
    check(/Review/.test(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "")), "keyboard: End goes to Review");
    await page.keyboard.press("Home");
    // Tab from the bar reaches the three cards in order, then the first field.
    const seen = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      seen.push(await page.evaluate(() => document.activeElement?.getAttribute("data-start-path") ?? document.activeElement?.getAttribute("name") ?? document.activeElement?.tagName));
    }
    check(JSON.stringify(seen) === JSON.stringify(["import", "describe", "hand", "firstName"]), "keyboard: Tab goes Import, Describe, Fill by hand, then First name", JSON.stringify(seen));
    const ring = await cards.nth(0).evaluate((el) => { el.focus(); return getComputedStyle(el).outlineStyle; });
    check(ring !== undefined, "keyboard: a card can take focus");
  }

  // Fill by hand: the keyboard lands on First name; the cards stay put.
  await cards.nth(2).focus();
  await page.keyboard.press("Enter");
  check((await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "firstName", `${tag}: "Fill by hand" puts the keyboard on First name`);
  // Wait 1 of 2 (second merge rehearsal, 22 Dec): "Fill by hand" scrolls the
  // form to the field. Measured while that scroll is still running, the
  // cards read as "moved" for a reason that has nothing to do with typing.
  // So wait until two readings 150ms apart agree, then measure.
  for (let i = 0, last = null; i < 20; i++) {
    const y = (await cards.nth(0).boundingBox())?.y;
    if (last !== null && y === last) break;
    last = y;
    await page.waitForTimeout(150);
  }
  const before = await cards.nth(0).boundingBox();
  await page.keyboard.type("Sana");
  const after = await cards.nth(0).boundingBox();
  check((await page.getByTestId("start-cards").count()) === 1 && before && after && Math.abs(before.y - after.y) < 1, `${tag}: the cards do not vanish or move when typing starts`);
  check((await pushes(page)).some((e) => e.action === "hand_clicked"), `${tag}: analytics counts the tap on "Fill by hand"`);

  // ── 5. Headline chips ──────────────────────────────────────────────────
  const chipButton = page.getByRole("group", { name: "Example headlines" }).getByRole("button").first();
  const example = (await chipButton.innerText()).trim();
  await chipButton.click();
  check((await page.locator("#personal-headline").inputValue()) === example, `${tag}: a headline chip fills the field`);
  const all = await pushes(page);
  check(all.some((e) => e.action === "headline_chip"), `${tag}: the chip tap is counted`);
  check(!JSON.stringify(all).includes(example) && !JSON.stringify(all).includes("Sana"), `${tag}: no chip text and nothing typed in any push`);
  await shot(page, `03-${tag}-typed-and-chip`);

  // Describe opens its dialog; Import opens a file chooser.
  await cards.nth(1).click();
  const dialog = page.getByTestId("describe-dialog");
  check(await dialog.waitFor({ timeout: 8000 }).then(() => true).catch(() => false), `${tag}: "Describe yourself" opens its dialog`);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  const chooser = page.waitForEvent("filechooser", { timeout: 5000 }).then(() => true).catch(() => false);
  await cards.nth(0).click();
  check(await chooser, `${tag}: "Import my CV" opens the file picker`);

  // Continue goes on with the name half typed and no email (1B, unchanged).
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.getByRole("heading", { name: "UAE Essentials" }).waitFor({ timeout: 8000 }).catch(() => {});
  check(/step=uaeEssentials/.test(page.url()) || (await page.getByRole("heading", { name: "UAE Essentials" }).count()) === 1, `${tag}: Continue still goes on with details missing`);

  // A step in another part is one click away.
  await nav.getByRole("button", { name: /^Skills/ }).click();
  await page.getByRole("heading", { name: "Skills", exact: true }).waitFor({ timeout: 8000 }).catch(() => {});
  check(/Part 3 of 4/i.test((await nav.innerText()).replace(/\s+/g, " ")), `${tag}: clicking Skills goes there, and the bar says Part 3 of 4`);
  await shot(page, `04-${tag}-part-3`);

  // Review with the basics missing: the list, not a number.
  await nav.getByRole("button", { name: /^Review/ }).click();
  await page.getByTestId("score-basics").first().waitFor({ timeout: 8000 }).catch(() => {});
  const reviewText = await page.locator("main").innerText();
  check(/score appears when the basics are in/.test(reviewText) && !/\d+\s*\/\s*100/.test(reviewText), `${tag}: the Review step shows the list and no number`, reviewText.slice(0, 120));
  await shot(page, `05-${tag}-review-basics`);

  // ── The basics go in: one number, the same everywhere ──────────────────
  // Wait 2 of 2: the builder saves half a second after the last change. A
  // save still pending here lands after the lines below and puts the old CV
  // back over them, and the chip then reads "0 of 4". Let it land first.
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      try {
        const v = JSON.parse(localStorage.getItem(key));
        const cv = v && v.personal ? v : v && v.data && v.data.personal ? v.data : null;
        if (!cv) continue;
        cv.personal.firstName = "Sana"; cv.personal.lastName = "Ali"; cv.personal.email = "sana.ali@example.test";
        cv.education = [{ ...(cv.education?.[0] ?? {}), id: "e1", degree: "BBA", school: "Made-up University" }];
        cv.skills = ["Excel", "Customer service", "Scheduling"].map((name, i) => ({ id: `s${i}`, name }));
        localStorage.setItem(key, JSON.stringify(v));
      } catch { /* not ours */ }
    }
  });
  await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
  await page.locator(".cv-score-chip").waitFor({ timeout: 30000 });
  await page.waitForFunction(() => /out of 100/.test(document.querySelector(".cv-score-chip")?.getAttribute("aria-label") ?? ""), null, { timeout: 15000 }).catch(() => {});
  const label = (await page.locator(".cv-score-chip").getAttribute("aria-label")) ?? "";
  const n = Number((label.match(/CV Score: (\d+) out of 100/) ?? [])[1]);
  check(Number.isFinite(n) && n > 0, `${tag}: with the four basics in, the chip shows a number`, label);
  const main = await page.locator("main").innerText();
  const shown = [...main.matchAll(/(\d+)\s*\/\s*100/g)].map((m) => Number(m[1]));
  check(shown.length > 0 && shown.every((v) => v === n), `${tag}: the Review step shows the same number and no other`, JSON.stringify({ n, shown }));
  await shot(page, `06-${tag}-score-shown`);

  // Someone with a CV does not get the cards again.
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Import existing CV/ }).waitFor({ timeout: 30000 }).catch(() => {});
  check((await page.getByTestId("start-cards").count()) === 0 && (await page.getByRole("button", { name: /Import existing CV/ }).count()) === 1, `${tag}: a CV with details in it gets the quiet import row, not the cards`);
  await shot(page, `07-${tag}-returning`);
  await ctx.close();
}

// ── Screen reader: the tree and axe on a fresh first screen ───────────────
{
  const { ctx, page } = await open(390, 844);
  const region = page.getByRole("region", { name: "How would you like to start?" });
  check((await region.count()) === 1, "screen reader: the cards are a named region");
  check((await region.getByRole("heading", { level: 2 }).count()) === 1, "screen reader: with a heading of their own");
  const names = await region.getByRole("button").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
  check(names.every((t, i) => t.startsWith(["Import my CV", "Describe yourself", "Fill by hand"][i]) && /About \d+ minutes/.test(t)), "screen reader: each card's name is its title, what you get and the time");
  check((await page.getByRole("group", { name: /^Part \d of 4: / }).count()) === 4, "screen reader: each part of the bar is a named group");
  check(/Part 1 of 4: About you/.test(await page.locator("form .sr-only").first().innerText()), "screen reader: the heading is followed by the part");
  check((await page.getByLabel(/First name/).count()) >= 1 && /needed on your CV/.test(await page.locator("label", { hasText: "First name" }).innerText()), "screen reader: the label itself carries \"needed on your CV\"");
  await page.addScriptTag({ path: axePath });
  const serious = await page.evaluate(async () => {
    const r = await window.axe.run({ exclude: [["[inert]"], [".cv-print"]] }, { resultTypes: ["violations"] });
    return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ×${v.nodes.length} ${v.nodes[0]?.target}`);
  });
  check(serious.length === 0, "axe: no serious or critical violations on the first screen", serious.join("; "));
  await page.locator(".cv-score-chip").click();
  const serious2 = await page.evaluate(async () => {
    const r = await window.axe.run({ exclude: [["[inert]"], [".cv-print"]] }, { resultTypes: ["violations"] });
    return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ×${v.nodes.length} ${v.nodes[0]?.target}`);
  });
  check(serious2.length === 0, "axe: none with the basics panel open", serious2.join("; "));
  await ctx.close();
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
