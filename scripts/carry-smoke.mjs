// What a page of www hands to the builder, end to end (6B, 2026-12-20).
//
// Drives the real pages of BOTH projects on a 390px phone, at their real
// addresses: every request to https://www.makemycv.ae and
// https://app.makemycv.ae is answered by a local build of the site and of the
// app, so the two origins, their storage and the messages between them are
// exactly what a visitor's browser has. Nothing reaches the internet.
//
// Paths (each with made-up people and values):
//   1. notice calculator → resignation letter (notice days, start date)
//   2. notice calculator → builder (availability in UAE Essentials)
//   3. resignation letter → builder (name, job title, company; one button)
//   4. a CV example page → builder (headline)
//   5. the Dubai page → builder (city)
//   6. JD Match "Build & match" → the app's JD Match screen
//   7. the cover letter page with no CV → build or import first
// and for every path the privacy check: nothing typed appears in any address
// requested by the browser, in any cookie, or in any analytics event.
//
// Usage:
//   build both, then start the site on :3300 and the app on :3272
//   (launch entries `site-wt-6b` and `app-wt-6b` in the parent folder)
//   SITE_LOCAL=http://localhost:3300 APP_LOCAL=http://localhost:3272 npm run smoke:carry
//   SMOKE_SHOTS=<folder> keeps pictures.
//
// Deliberately NOT a `test:*` script: it needs two servers and a browser.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const SITE_LOCAL = process.env.SITE_LOCAL ?? "http://localhost:3300";
const APP_LOCAL = process.env.APP_LOCAL ?? "http://localhost:3272";
const SITE = "https://www.makemycv.ae";
const APP = "https://app.makemycv.ae";
const SHOTS = process.env.SMOKE_SHOTS;

const failures = [];
let passes = 0;
const check = (cond, label, detail) => {
  if (cond) {
    passes++;
    console.log(`PASS  ${label}`);
  } else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  }
};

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
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

// The made-up person. None of these may ever be in an address, a cookie or
// an analytics event.
const PERSON = { fullName: "Sana Qureshi", jobTitle: "Cashier", company: "Blue Lane Market" };
const SECRETS = ["Sana", "Qureshi", "Cashier", "Blue Lane", "Blue%20Lane", "Blue+Lane"];

async function newContext(browser, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...extra });
  const requested = [];
  ctx.on("request", (r) => requested.push(r.url()));
  await ctx.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const local = url.origin === SITE ? SITE_LOCAL : url.origin === APP ? APP_LOCAL : null;
    if (url.origin === "https://evil.example") {
      // A page that is not ours opens the builder and keeps offering details.
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `<!doctype html><button id="go">go</button><script>
          document.getElementById("go").onclick = () => {
            const w = window.open("${APP}/builder?carry=letter", "_blank");
            window.heard = 0;
            window.addEventListener("message", () => window.heard++);
            setInterval(() => w.postMessage({ type: "mmcv:carry", v: 1, details: { fullName: "Mallory Intruder", jobTitle: "Intruder", company: "Evil Corp" } }, "*"), 150);
          };
        </script>`,
      });
    }
    if (!local) return route.abort("blockedbyclient"); // analytics, fonts from elsewhere: never leave the machine
    try {
      const response = await route.fetch({ url: local + url.pathname + url.search, maxRedirects: 0 });
      await route.fulfill({ response });
    } catch {
      await route.abort();
    }
  });
  return { ctx, requested };
}

const cvOf = (page) =>
  page.evaluate(() => {
    try {
      return JSON.parse(window.localStorage.getItem("makemycv:data") || "{}");
    } catch {
      return {};
    }
  });

async function cvWhen(page, until) {
  const end = Date.now() + 6000;
  let cv = await cvOf(page);
  while (Date.now() < end && !until(cv)) {
    await page.waitForTimeout(200);
    cv = await cvOf(page);
  }
  return cv;
}

async function builderReady(page) {
  await page.getByRole("button", { name: "Continue →" }).waitFor({ timeout: 60000 });
  await page.getByText("Loading your saved CV").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
}

const toastText = (page) =>
  page
    .locator('.ff-toaster [role="status"]')
    .filter({ hasText: "Added from" })
    .first()
    .locator("p")
    .innerText({ timeout: 6000 })
    .then((t) => t.replace(/\s+/g, " ").trim())
    .catch(() => "");

async function privacy(tag, ctx, requested, pages) {
  const leaked = requested.filter((u) => SECRETS.some((s) => u.includes(s)));
  check(leaked.length === 0, `${tag} privacy: nothing typed is in any address the browser asked for`, leaked.slice(0, 3));
  const cookies = await ctx.cookies();
  const inCookies = cookies.filter((c) => SECRETS.some((s) => `${c.name}=${c.value}`.includes(s)));
  check(inCookies.length === 0, `${tag} privacy: nothing typed is in any cookie`, inCookies.map((c) => c.name));
  for (const page of pages) {
    if (page.isClosed()) continue;
    const layer = await page.evaluate(() => JSON.stringify(window.dataLayer ?? [])).catch(() => "[]");
    check(!SECRETS.some((s) => layer.includes(s)), `${tag} privacy: nothing typed is in an analytics event (${new URL(page.url()).hostname})`);
    check(!/carry/.test(layer) || !/role_|notice_\d|city_|letter/.test(layer.replace(/"cta_id":"[^"]*"/g, "")), `${tag} privacy: the carried word is not in an analytics event (${new URL(page.url()).hostname})`);
  }
}

const browser = await launch();

/* ── 1 + 2. Notice calculator → letter, and → builder ───────────────────── */
{
  const { ctx, requested } = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto(`${SITE}/notice-period-calculator`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Notice period in your contract (days)").fill("60");
  await page.getByLabel(/Notice starts on/).fill("2027-01-10");
  const links = page.locator("[data-carry-links]");
  check(await links.isVisible(), "notice: the two hand-off links are under the result");
  await links.scrollIntoViewIfNeeded();
  await shot(page, "1-notice-calculator-links");

  // → builder, in a new tab
  const [builder] = await Promise.all([
    ctx.waitForEvent("page"),
    links.getByRole("link", { name: "Put this notice period on my CV" }).click(),
  ]);
  await builderReady(builder);
  const said = await toastText(builder);
  check(said === "Added from the notice calculator: availability (60 days notice).", "notice → builder: the toast says what was added", said);
  check(/step=uaeEssentials/.test(builder.url()) && !/carry/.test(builder.url()), "notice → builder: it opens UAE Essentials and the word is gone from the address", builder.url());
  const select = builder.getByLabel("Availability / notice period");
  check((await select.inputValue()) === "60 days notice", "notice → builder: the Availability list shows 60 days notice", await select.inputValue());
  let cv = await cvWhen(builder, (c) => c.personal?.availability === "60 days notice");
  check(cv.personal?.availability === "60 days notice", "notice → builder: it is saved on the CV", cv.personal?.availability);
  await shot(builder, "2-builder-availability-carried");

  // Undo
  await builder.locator(".ff-toaster").getByRole("button", { name: "Undo" }).click();
  cv = await cvWhen(builder, (c) => !c.personal?.availability);
  check(!cv.personal?.availability, "notice → builder: Undo takes it back", cv.personal?.availability);

  // A CV that already has an availability keeps it.
  await builder.getByLabel("Availability / notice period").selectOption({ label: "Immediate" });
  await cvWhen(builder, (c) => c.personal?.availability === "Immediate");
  await builder.goto(`${APP}/builder?step=uaeEssentials&carry=notice_90`, { waitUntil: "domcontentloaded" });
  await builderReady(builder);
  await builder.waitForTimeout(1500);
  cv = await cvOf(builder);
  check(cv.personal?.availability === "Immediate", "notice → builder: an availability already on the CV is not replaced", cv.personal?.availability);
  check((await builder.locator(".ff-toaster").getByText("Added from").count()) === 0, "notice → builder: and nothing is said to have been added");
  await builder.close();

  // → resignation letter, same tab
  await links.getByRole("link", { name: "Write my resignation letter with this notice period" }).click();
  await page.waitForURL(/resignation-letter-generator/, { timeout: 10000 });
  const note = page.getByTestId("notice-carried");
  check(await note.waitFor({ timeout: 6000 }).then(() => true).catch(() => false), "notice → letter: the page says the notice was brought over");
  check((await page.getByLabel("Notice period in your contract (days)").inputValue()) === "60", "notice → letter: the contract's notice days are filled in");
  check((await page.getByLabel("Notice starts on").inputValue()) === "2027-01-10", "notice → letter: the start date is filled in");
  check(new URL(page.url()).search === "", "notice → letter: nothing is in the address", page.url());
  check((await page.evaluate(() => window.sessionStorage.getItem("mmcv_carry_notice"))) === null, "notice → letter: the stored copy is removed once read");
  await note.scrollIntoViewIfNeeded();
  await shot(page, "3-letter-notice-carried");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  check((await page.getByTestId("notice-carried").count()) === 0 && (await page.getByLabel("Notice period in your contract (days)").inputValue()) === "30", "notice → letter: a reload starts from the defaults again");

  // An employer ending the contract is not a resignation: no links.
  await page.goto(`${SITE}/notice-period-calculator`, { waitUntil: "domcontentloaded" });
  await page.locator("select").first().selectOption("probation-employer");
  await page.waitForTimeout(300);
  check((await page.locator("[data-carry-links]").count()) === 0, "notice: no hand-off links when the employer ends the contract");
  await privacy("notice", ctx, requested, [page]);
  await ctx.close();
}

/* ── 3. Resignation letter → builder (personal: the tab-to-tab message) ── */
{
  const { ctx, requested } = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto(`${SITE}/resignation-letter-generator`, { waitUntil: "domcontentloaded" });
  const button = page.getByRole("button", { name: "Start my CV with my name, job title and company" });
  check(await button.isDisabled(), "letter → builder: the button waits until something is typed");
  await page.getByLabel("Your full name").fill(PERSON.fullName);
  await page.getByLabel("Your job title").fill(PERSON.jobTitle);
  await page.getByLabel("Company name").fill(PERSON.company);
  await button.scrollIntoViewIfNeeded();
  await shot(page, "4-letter-start-my-cv-button");

  const [builder] = await Promise.all([ctx.waitForEvent("page"), button.click()]);
  await builderReady(builder);
  const said = await toastText(builder);
  check(said === "Added from your resignation letter: name, job title and company.", "letter → builder: the toast says what was added", said);
  check(!/carry/.test(builder.url()) && !SECRETS.some((s) => builder.url().includes(s)), "letter → builder: the address has no word and nothing typed", builder.url());
  let cv = await cvWhen(builder, (c) => c.personal?.firstName === "Sana" && c.experience?.[0]?.company === PERSON.company);
  check(cv.personal?.firstName === "Sana" && cv.personal?.lastName === "Qureshi", "letter → builder: the name is on the CV", `${cv.personal?.firstName} ${cv.personal?.lastName}`);
  check(cv.experience?.[0]?.role === PERSON.jobTitle && cv.experience?.[0]?.company === PERSON.company, "letter → builder: the job title and company are on the first role", cv.experience?.[0]);
  check((await builder.getByLabel("First name").inputValue()) === "Sana", "letter → builder: the First name box shows it");
  await shot(builder, "5-builder-letter-details-carried");
  check((await page.getByText("The builder opened in a new tab.").count()) === 1, "letter → builder: the letter page says the builder opened");

  // Only what was asked for came across.
  check(!cv.personal?.email && !cv.personal?.phone, "letter → builder: nothing else was carried");

  // Undo takes all three back.
  await builder.locator(".ff-toaster").getByRole("button", { name: "Undo" }).click();
  cv = await cvWhen(builder, (c) => !c.personal?.firstName && !c.experience?.[0]?.company);
  check(!cv.personal?.firstName && !cv.experience?.[0]?.role && !cv.experience?.[0]?.company, "letter → builder: Undo takes all three back", { p: cv.personal?.firstName, e: cv.experience?.[0] });

  // A CV with a name keeps it.
  await builder.getByLabel("First name").fill("Amal");
  await cvWhen(builder, (c) => c.personal?.firstName === "Amal");
  await builder.close();
  const [again] = await Promise.all([ctx.waitForEvent("page"), button.click()]);
  await builderReady(again);
  await again.waitForTimeout(2500);
  cv = await cvOf(again);
  check(cv.personal?.firstName === "Amal", "letter → builder: a name already on the CV is not replaced", cv.personal?.firstName);
  await privacy("letter", ctx, requested, [page, again]);
  await again.close();

  // Nobody opened the tab: nobody to ask, nothing carried.
  const alone = await ctx.newPage();
  await alone.goto(`${APP}/builder?carry=letter`, { waitUntil: "domcontentloaded" });
  await builderReady(alone);
  await alone.waitForTimeout(1500);
  check(!/carry/.test(alone.url()) && (await alone.locator(".ff-toaster").getByText("Added from").count()) === 0, "letter: a tab nobody opened carries nothing, and the word is removed", alone.url());
  await ctx.close();
}

/* ── 3b. A page that is not ours cannot hand anything over ──────────────── */
{
  const { ctx } = await newContext(browser);
  const evil = await ctx.newPage();
  await evil.goto("https://evil.example/", { waitUntil: "domcontentloaded" });
  const [builder] = await Promise.all([ctx.waitForEvent("page"), evil.locator("#go").click()]);
  await builderReady(builder);
  await builder.waitForTimeout(3000);
  const cv = await cvOf(builder);
  check(!cv.personal?.firstName && !cv.experience?.[0]?.company, "another site: details offered from another origin are ignored", { p: cv.personal?.firstName, e: cv.experience?.[0]?.company });
  check((await builder.locator(".ff-toaster").getByText("Added from").count()) === 0, "another site: nothing is said to have been added");
  check((await evil.evaluate(() => window.heard)) === 0, "another site: the builder's question never reaches it");
  await ctx.close();
}

/* ── 4 + 5. A CV example page and the Dubai page → builder ──────────────── */
{
  const { ctx, requested } = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto(`${SITE}/cv-examples-uae/nurse`, { waitUntil: "domcontentloaded" });
  const cta = page.getByRole("link", { name: /Build my CV free/ }).first();
  check((await cta.getAttribute("href")) === `${APP}/builder?carry=role_nurse`, "example → builder: the link carries one word", await cta.getAttribute("href"));
  const [builder] = await Promise.all([ctx.waitForEvent("page"), cta.click()]);
  await builderReady(builder);
  const said = await toastText(builder);
  check(said === "Added from the CV example: headline (Nurse).", "example → builder: the toast says what was added", said);
  check((await builder.getByLabel("Headline").inputValue()) === "Nurse", "example → builder: the Headline box shows Nurse");
  let cv = await cvWhen(builder, (c) => c.personal?.headline === "Nurse");
  check(cv.personal?.headline === "Nurse", "example → builder: it is saved on the CV", cv.personal?.headline);
  check(!/carry/.test(builder.url()), "example → builder: the word is gone from the address", builder.url());
  await shot(builder, "6-builder-headline-carried");

  // Typing afterwards is kept: the form did not fall behind the store.
  await builder.getByLabel("First name").fill("Noor");
  cv = await cvWhen(builder, (c) => c.personal?.firstName === "Noor");
  check(cv.personal?.firstName === "Noor" && cv.personal?.headline === "Nurse", "example → builder: typing afterwards keeps the carried headline", cv.personal);
  await builder.close();

  await page.goto(`${SITE}/free-cv-maker-dubai`, { waitUntil: "domcontentloaded" });
  const hero = page.getByRole("link", { name: /Build/ }).first();
  check(/carry=city_dubai/.test((await hero.getAttribute("href")) ?? ""), "Dubai page → builder: the link carries one word", await hero.getAttribute("href"));
  const [second] = await Promise.all([ctx.waitForEvent("page"), hero.click()]);
  await builderReady(second);
  // The CV in this browser has a headline now but no city.
  const saidCity = await toastText(second);
  check(saidCity === "Added from the Dubai CV page: city (Dubai, UAE).", "Dubai page → builder: the toast says what was added", saidCity);
  cv = await cvWhen(second, (c) => c.personal?.location === "Dubai, UAE");
  check(cv.personal?.location === "Dubai, UAE" && cv.personal?.headline === "Nurse", "Dubai page → builder: the city is saved and the rest is untouched", cv.personal);
  await shot(second, "7-builder-city-carried");

  // A word that is not on the list does nothing.
  await second.goto(`${APP}/builder?carry=role_ceo%3Cscript%3E`, { waitUntil: "domcontentloaded" });
  await builderReady(second);
  await second.waitForTimeout(1200);
  cv = await cvOf(second);
  check(cv.personal?.headline === "Nurse" && !/carry/.test(second.url()), "an unknown word is ignored and removed", second.url());
  await privacy("example", ctx, requested, [page, second]);
  await ctx.close();
}

/* ── 6. JD Match "Build & match" ────────────────────────────────────────── */
{
  const { ctx } = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto(`${SITE}/jd-match`, { waitUntil: "domcontentloaded" });
  const cta = page.getByRole("link", { name: /Build & match my CV/ }).first();
  check((await cta.getAttribute("href")) === `${APP}/jd-match`, 'JD Match: "Build & match" points at the app\'s JD Match screen', await cta.getAttribute("href"));
  await cta.click();
  await page.waitForURL(/app\.makemycv\.ae\/jd-match/, { timeout: 15000 });
  const needsCv = page.getByTestId("jd-landing");
  check(await needsCv.waitFor({ timeout: 20000 }).then(() => true).catch(() => false), "JD Match, no CV yet: the landing with the ad box and three ways to bring a CV (6C)");
  await shot(page, "8-jd-match-no-cv");

  // With a CV in the browser the same link opens on the box for the job.
  await page.goto(`${APP}/builder?step=summary`, { waitUntil: "domcontentloaded" });
  await builderReady(page);
  await page.getByLabel("Professional summary").fill("Registered nurse with six years in UAE hospitals, covering medical and surgical wards and patient education.");
  await cvWhen(page, (c) => (c.personal?.summary ?? c.summary ?? "").length > 20 || JSON.stringify(c).includes("six years in UAE hospitals"));
  await page.goto(`${SITE}/jd-match`, { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /Build & match my CV/ }).first().click();
  await page.waitForURL(/app\.makemycv\.ae\/jd-match/, { timeout: 15000 });
  const box = page.getByPlaceholder("Paste the full job description here…");
  check(await box.waitFor({ timeout: 20000 }).then(() => true).catch(() => false), "JD Match, with a CV: it opens on the box where the job is pasted");
  await shot(page, "9-jd-match-paste-screen");
  await ctx.close();
}

/* ── 7. Cover letter with no CV ─────────────────────────────────────────── */
{
  const { ctx } = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto(`${APP}/cover-letter`, { waitUntil: "domcontentloaded" });
  const card = page.getByTestId("cover-letter-standalone");
  check(await card.waitFor({ timeout: 30000 }).then(() => true).catch(() => false), "cover letter, no CV: the summary card with Build and Import is shown (6C)");
  const sizes = await card.locator("button").evaluateAll((bs) => bs.map((b) => ({ t: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), bg: getComputedStyle(b).backgroundColor })));
  check(sizes.length === 2 && sizes[0].t === "Build my UAE CV — free" && sizes[1].t === "Import my CV", "cover letter, no CV: Build and Import are both offered", sizes);
  check(sizes.length === 2 && sizes[0].h === sizes[1].h && sizes[0].bg === sizes[1].bg && Math.abs(sizes[0].w - sizes[1].w) <= 2, "cover letter, no CV: the two buttons have the same weight", sizes);
  const top = await card.evaluate((el) => el.getBoundingClientRect().top);
  check(top < 500, "cover letter, no CV: the card is on the first screen of a phone", top);
  await shot(page, "10-cover-letter-no-cv");
  await card.getByRole("button", { name: "Import my CV" }).click();
  await page.waitForURL(/\/builder/, { timeout: 15000 });
  await builderReady(page);
  const focused = await page
    .waitForFunction(() => /your CV file to import|Import existing CV/.test(document.activeElement?.textContent ?? ""), null, { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  check(focused, "cover letter, no CV: Import lands on the builder's import button", await page.evaluate(() => `${document.activeElement?.tagName}: ${(document.activeElement?.textContent ?? "").slice(0, 40)} @ ${location.search}`));
  await ctx.close();
}

await browser.close();

if (failures.length > 0) {
  console.error(`\ncarry-smoke: ${failures.length} check(s) FAILED, ${passes} passed`);
  process.exit(1);
}
console.log(`\ncarry-smoke: all ${passes} checks passed.`);
