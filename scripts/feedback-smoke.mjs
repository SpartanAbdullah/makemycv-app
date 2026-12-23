// Browser check of "Did MakeMyCV help?" (23 Dec 2026): every place it stands,
// on a laptop and a phone, and every place it must not.
//
// Needs production builds, started with `next start`:
//   SMOKE_BASE    this app, NEXT_PUBLIC_APPLICATION_PACK=1, a NEXT_PUBLIC_GTM_ID,
//                 NEXT_PUBLIC_REVIEW_URL empty, reading scripts/mock-report-store.mjs
//   SMOKE_SITE    makemycv-site with a NEXT_PUBLIC_GTM_ID (optional)
//   SMOKE_REVIEW  this app with NEXT_PUBLIC_REVIEW_URL=https://example.test/review,
//                 NEXT_PUBLIC_KARAK_CREDITS=1 and NEXT_PUBLIC_PRO_ACCOUNTS=1:
//                 the review button and the dashboard (optional)
//   SMOKE_FULL_REPORT  the address of one checker report on an app with
//                 NEXT_PUBLIC_FEEDBACK, NEXT_PUBLIC_EMAIL_SIGNUP and
//                 NEXT_PUBLIC_HUMAN_REVIEW at 1, as in production: the end of
//                 the report. No face is tapped (optional)
//   SMOKE_SHOTS=<folder> keeps pictures.
// AI routes and accounts are mocked and analytics hosts blocked. No email is
// sent and no review page is opened.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const APP = process.env.SMOKE_BASE ?? "http://localhost:3000";
const { SMOKE_SITE: SITE, SMOKE_REVIEW: REVIEW, SMOKE_FULL_REPORT: FULL, SMOKE_SHOTS: SHOTS } = process.env;
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
let passed = 0;
let failed = 0;
const check = (ok, label, detail = "") => {
  if (ok) passed++;
  else failed++;
  if (!ok || process.env.SMOKE_VERBOSE) console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

const CV = {
  version: 3,
  personal: {
    firstName: "Sana", lastName: "Example", headline: "Accountant", email: "sana@example.com", phone: "+971 50 000 0000", location: "Dubai, UAE", website: "", linkedin: "",
    summary: "Accountant with five years of supplier payments, reconciliation and VAT work for trading companies in Dubai. Uses SAP and Excel every day.",
    visaStatus: "Employment visa", availability: "30 days notice",
  },
  experience: [{ id: "e1", role: "Accountant", company: "Rimal Motors Group", location: "Dubai", startDate: "Mar 2021", endDate: "", isCurrent: true, bullets: ["Checked supplier statements and invoices in SAP for about 40 vendors every month.", "Did the papers for VAT returns each quarter."] }],
  education: [{ id: "d1", degree: "BCom", field: "", school: "Sidra Valley University", startDate: "2014", endDate: "2017" }],
  skills: [{ id: "s1", name: "SAP" }, { id: "s2", name: "Excel" }, { id: "s3", name: "VAT returns" }],
  languages: [{ id: "l1", name: "English", level: "professional" }],
  certifications: [],
  projects: [],
  settings: { templateId: "classic" },
};
const REQUIREMENTS = { jobTitle: "Accounts Payable Accountant", hardSkills: ["Supplier reconciliation", "VAT returns"], tools: ["SAP", "Oracle"], certifications: [], softSkills: [], keywords: [] };
const AD = "Accounts Payable Accountant, Dubai. We need supplier reconciliation, accounts payable, SAP, VAT returns, Oracle and month-end close. You will prepare payment runs, check invoices and reconcile supplier statements. Experience with audit support and Excel is required. Arabic is a plus.";
const LETTER = "Dear Hiring Manager,\n\nI am applying for the role. I check supplier statements and invoices in SAP.\n\nI prepare the papers for VAT returns each quarter.\n\nKind regards,\nSana";
const MESSAGE = "Hello, I saw your ad for an accounts payable accountant in Dubai. I check supplier statements and invoices in SAP for about 40 vendors every month, and I prepare the papers for VAT returns each quarter. I am in Dubai and would be glad to send my CV if the role is still open. When would be a good time for a short call this week? Thank you for reading, and I look forward to your reply.";
const APPS = [1, 2, 3].map((n) => ({ id: `app-0000000${n}`, createdAt: `2026-12-1${n}T09:00:00.000Z`, title: ["Senior Accountant", "Finance Officer", "Accounts Payable Lead"][n - 1], jobText: AD, changes: n, cv: CV }));

/** banner: true leaves the consent question open, as on a first visit. */
async function open(w, h, { cv = true, banner = false, still = false, aiFails = false, apps = APPS, tracking = [] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, reducedMotion: still ? "reduce" : "no-preference" });
  if (!banner) await ctx.addCookies([APP, SITE, REVIEW, FULL && new URL(FULL).origin].filter(Boolean).map((url) => ({ name: "mmcv_consent", value: "denied", url })));
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts|_vercel/, (r) => r.abort());
  await ctx.route("**/api/jd-match", (r) => json(r, { requirements: REQUIREMENTS }));
  await ctx.route("**/api/cover-letter", (r) => (aiFails ? json(r, { error: "server_error" }, 500) : json(r, { letter: LETTER })));
  await ctx.route("**/api/linkedin-message", (r) => (aiFails ? json(r, { error: "server_error" }, 500) : json(r, { message: MESSAGE, variant: "message" })));
  await ctx.route("**/api/account", (r) => json(r, { signedIn: true, email: "sample.person@example.com", credits: 0 }));
  await ctx.route("**/api/account/applications", (r) => json(r, { accepted: [], applications: apps }));
  await ctx.route("**/api/account/applications/tracking", (r) => json(r, { tracking }));
  await ctx.route(/\/api\/credits(\?full=1)?$/, (r) => json(r, { signedIn: true, justPaid: false, justPaidCredits: 0, balance: 1300, refundableCredits: 0, nextExpiry: null, providers: ["ziina"], tailorTrial: false }));
  await ctx.route("**/api/credits/activity", (r) => json(r, { activity: [] }));
  await ctx.addInitScript((data) => {
    try {
      if (data && !localStorage.getItem("makemycv:data")) localStorage.setItem("makemycv:data", JSON.stringify(data));
    } catch { /* storage blocked */ }
    // A mailto: opens the visitor's email app. Here it is only written down.
    window.__mail = [];
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href^='mailto:']");
      if (a) {
        window.__mail.push(a.href);
        e.preventDefault();
      }
    });
  }, cv ? CV : null);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  return { ctx, page, errors };
}
const card = (page) => page.locator("section[data-feedback]");
const shotOf = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const events = (page) =>
  page.evaluate(() => (window.dataLayer || []).filter((e) => e && String(e.event).startsWith("feedback_")).map((e) => Object.fromEntries(Object.entries(e).filter(([k, v]) => v !== undefined && !k.startsWith("gtm")))));
const axe = async (page, label, sel) => {
  await page.evaluate(AXE);
  const bad = await page.evaluate(async (s) => (await window.axe.run({ include: [s] }, { resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 90)}`), sel);
  check(bad.length === 0, `${label}: axe finds nothing`, bad);
};
const center = (loc) => loc.evaluate((e) => e.scrollIntoView({ block: "center" }));
/** The same things on every card: words, one of it, targets, colours, the event. */
async function readCard(page, name, surface, context, review) {
  const c = card(page);
  const there = await c.waitFor({ timeout: 20000 }).then(() => true, () => false);
  check(there, `${name}: the card is there`, there ? "" : (await page.locator("body").innerText()).slice(0, 300));
  if (!there) return false;
  await center(c);
  await page.waitForTimeout(900);
  check((await c.count()) === 1 && (await c.getAttribute("data-feedback")) === surface, `${name}: one card, from ${surface}`);
  const text = (await c.innerText()).replace(/\s+/g, " ");
  check(text.includes("Did MakeMyCV help? Tell us what worked — and what annoyed you. We read every email. Email your experience"), `${name}: the owner's words`, text);
  check((await c.getByRole("link", { name: /Leave a review/ }).count()) === (review ? 1 : 0), `${name}: the review button is ${review ? "there" : "not drawn"}`);
  const small = await c.locator("a,button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.height < 44 || r.width < 44).length);
  check(small === 0, `${name}: every target is 44px or more`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: nothing runs off the side`);
  check((await page.locator("[role=dialog]:visible").count()) === 0, `${name}: nothing opened over the page`);
  const seen = (await events(page)).filter((e) => e.event === "feedback_view");
  check(JSON.stringify(seen) === JSON.stringify([{ event: "feedback_view", surface, context, action: review ? "email_review" : "email" }]), `${name}: one view, three closed words`, seen);
  await axe(page, name, "section[data-feedback]");
  await shotOf(page, name.replace(/[^\w]+/g, "-"));
  return true;
}
async function write(page, url) {
  const openAd = page.getByRole("button", { name: /Paste the job ad/ });
  if (await openAd.count()) await openAd.click();
  for (const box of await page.locator("textarea").all()) await box.fill(AD);
  if (url === "/cover-letter") {
    await page.getByLabel(/^Company/).fill("Rimal Motors Group");
    await page.getByLabel(/^Job title/).first().fill("Accounts Payable Accountant");
  }
  await page.getByRole("button", { name: /Write my (cover letter|message)/i }).click();
}

async function builder(w, h) {
  const name = `builder @${w}`;
  const { ctx, page, errors } = await open(w, h);
  await page.goto(`${APP}/builder?step=review`, { waitUntil: "networkidle" });
  const pdf = page.getByRole("button", { name: /Download my CV/i }).first();
  await pdf.waitFor();
  check((await card(page).count()) === 0, `${name}: no card before a download`);
  const get = () => Promise.all([page.waitForEvent("download", { timeout: 40000 }), pdf.click()]);
  const [file] = await get();
  check(file.suggestedFilename() === "CV_Sana_Example.pdf" && (await file.createReadStream()) !== null, `${name}: the PDF downloads, free`);
  if (await readCard(page, name, "post_download", "builder", false)) {
    const [b, c] = [await pdf.boundingBox(), await card(page).boundingBox()];
    check(c.y >= b.y + b.height, `${name}: the card is under the download button`, { b, c });
    const mail = card(page).getByRole("link", { name: "Email your experience" });
    const close = card(page).getByRole("button", { name: "Dismiss" });
    await mail.focus();
    await page.keyboard.press("Tab");
    check(await close.evaluate((e) => e === document.activeElement && getComputedStyle(e).outlineStyle === "solid"), `${name}: the keyboard goes on to Dismiss, with a ring`);
    await mail.click();
    const href = new URL((await page.evaluate(() => window.__mail))[0]);
    check(href.pathname === "hello@makemycv.ae" && href.searchParams.get("subject") === "My MakeMyCV experience" && href.searchParams.get("body").trim().split(/\s*\r\n\s*/).length === 4 && !/Sana|Rimal|971/.test(href.href), `${name}: the draft has the subject, four questions and nothing of the CV`, href.href);
    check(/Nothing opened\? Write to us at hello@makemycv\.ae/.test(await card(page).innerText()), `${name}: with no email app the address is there to copy`);
    await axe(page, `${name}, pressed`, "section[data-feedback]");
    await shotOf(page, `builder-${w}-pressed`);
    await close.click();
    const said = page.locator("[data-feedback-closed]");
    check(await said.evaluate((e) => e === document.activeElement), `${name}: dismissed, the line that replaced it has the keyboard`);
    check(/^Thank you\./.test(await said.innerText()), `${name}: closed after writing, it says thank you`);
    await shotOf(page, `builder-${w}-closed`);
    const ev = await events(page);
    check(ev.length === 2 && ev[1].event === "feedback_click" && ev[1].action === "email" && ev.every((e) => Object.keys(e).every((k) => ["event", "surface", "context", "action"].includes(k))), `${name}: a view and a click, closed words only; closing after an answer is not a "no"`, ev);
    const kept = JSON.parse(await page.evaluate(() => localStorage.getItem("mmcv_feedback_ask")));
    check(kept.state === "answered" && Object.keys(kept).length === 3, `${name}: only a state and a time are kept`, kept);
    await page.reload({ waitUntil: "networkidle" });
    await get();
    await page.waitForTimeout(800);
    check((await card(page).count()) === 0, `${name}: not asked again after a second download`);
  }
  check(errors.length === 0, `${name}: no page error`, errors);
  await ctx.close();
}
async function report(w, h) {
  const { ctx, page, errors } = await open(w, h, { cv: false });
  await page.goto(`${APP}/resume-checker/report/corpus-weak_bullets`, { waitUntil: "networkidle" });
  await readCard(page, `report @${w}`, "checker_report", "checker_report", false);
  check(!JSON.stringify(await events(page)).includes("corpus"), `report @${w}: the report's id is in no event`);
  check(errors.length === 0, `report @${w}: no page error`, errors);
  await ctx.close();
}
/** The tip pop-up is gone from reports (23 Dec 2026): not at the end, and not after the 45 seconds it also waited for. */
async function noPopUp(w, h) {
  const { ctx, page } = await open(w, h, { cv: false });
  await page.clock.install();
  await page.goto(`${APP}/resume-checker/report/corpus-weak_bullets`, { waitUntil: "load" });
  await card(page).waitFor();
  const dialogs = () => page.locator("[aria-modal='true'], [role='dialog']").count();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  // Real time: what watches the scrolling does not follow the page's clock.
  await page.waitForTimeout(1000);
  check((await dialogs()) === 0, `report @${w}: the end of the report opens nothing over it`);
  await page.clock.runFor(60000);
  await page.waitForTimeout(300);
  check((await dialogs()) === 0, `report @${w}: a minute on the report opens nothing over it`);
  await ctx.close();
}
/** The end of a report as production draws it: review line, faces with the email field, the card, the support link. */
async function reportEnd(w, h, withBanner) {
  const name = `report end @${w}${withBanner ? " with the cookie banner" : ""}`;
  const { ctx, page, errors } = await open(w, h, { cv: false, banner: withBanner });
  await page.goto(FULL, { waitUntil: "networkidle" });
  if (withBanner) await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue("--mmcv-consent-clear")) > 0);
  await card(page).waitFor();
  const parts = [
    ["review line", page.locator("section[aria-label='Human CV review']")],
    ["faces", page.locator("section[aria-label='Rate this report'] [data-rating-phase]")],
    ["email field", page.locator("section[aria-label='Rate this report'] input[type='email']")],
    ["card", card(page)],
    ["support link", page.getByRole("link", { name: "Built by a solo developer in Dubai" })],
  ];
  for (const [what, part] of parts) check((await part.count()) === 1 && (await part.isVisible()), `${name}: ${what} is there`);
  const y = [];
  for (const [, part] of parts) y.push(await part.boundingBox());
  check(y[0].y + y[0].height <= y[1].y && y[1].y < y[2].y && y[2].y + y[2].height <= y[3].y && y[3].y + y[3].height <= y[4].y, `${name}: in that order, none on another`, y);
  const rating = await page.locator("section[aria-label='Rate this report'] > *").boundingBox();
  check(Math.round(y[3].y - rating.y - rating.height) === 16 && Math.abs(rating.x - y[3].x) < 1 && Math.abs(rating.width - y[3].width) < 1, `${name}: the two cards line up, 16px apart`, { rating, card: y[3] });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nothing wider than the window`);
  // Scrolled to the very end, every control stands clear of what is pinned to the bottom.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(400);
  const top = await page.evaluate(() => Math.min(innerHeight, ...[...document.querySelectorAll("body *")].filter((e) => getComputedStyle(e).position === "fixed" && e.getBoundingClientRect().height > 30 && e.getBoundingClientRect().bottom >= innerHeight - 30).map((e) => e.getBoundingClientRect().top)));
  const last = await parts[4][1].boundingBox();
  check(last.y + last.height <= top, `${name}: the last line ends above the pinned bar`, { last, top });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/report-end-${w}${withBanner ? "-banner" : ""}.png` });
  check(errors.length === 0, `${name}: no page error`, errors);
  await ctx.close();
}
async function match(w, h) {
  const { ctx, page, errors } = await open(w, h);
  await page.goto(`${APP}/jd-match`, { waitUntil: "networkidle" });
  check((await card(page).count()) === 0, `JD Match @${w}: no card before a result`);
  await page.getByLabel("Job description").fill(AD);
  await page.getByRole("button", { name: "Find my gaps" }).click();
  if (await readCard(page, `JD Match @${w}`, "jd_match_result", "jd_match", false)) {
    await card(page).getByRole("button", { name: "Dismiss" }).click();
    check(/^No problem\. .*hello@makemycv\.ae\.$/.test(await page.locator("[data-feedback-closed]").innerText()), `JD Match @${w}: closed without an answer, it says where we are`);
    const ev = await events(page);
    check(ev.length === 2 && JSON.stringify(ev[1]) === JSON.stringify({ event: "feedback_dismiss", surface: "jd_match_result", context: "jd_match" }), `JD Match @${w}: one dismiss, closed words only`, ev);
    await shotOf(page, `JD-Match-${w}-dismissed`);
  }
  check(errors.length === 0, `JD Match @${w}: no page error`, errors);
  await ctx.close();
}
async function writing(url, surface, w, h) {
  const { ctx, page, errors } = await open(w, h);
  await page.goto(`${APP}${url}`, { waitUntil: "networkidle" });
  check((await card(page).count()) === 0, `${url} @${w}: no card before a result`);
  await write(page, url);
  await readCard(page, `${url} @${w}`, surface, url.slice(1).replace("-", "_"), false);
  check(errors.length === 0, `${url} @${w}: no page error`, errors);
  await ctx.close();
}
async function failing(url, w, h) {
  const { ctx, page } = await open(w, h, { aiFails: true });
  await page.goto(`${APP}${url}`, { waitUntil: "networkidle" });
  await write(page, url);
  await page.waitForTimeout(1500);
  check((await card(page).count()) === 0, `${url} @${w}: no card beside an error`);
  await ctx.close();
}
/** The application pack fails while the result is up; and a browser that refuses storage. */
async function packFails(w, h) {
  const { ctx, page } = await open(w, h);
  await ctx.route("**/api/tailor", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await page.goto(`${APP}/jd-match`, { waitUntil: "networkidle" });
  await page.getByLabel("Job description").fill(AD);
  await page.getByRole("button", { name: "Find my gaps" }).click();
  await card(page).waitFor();
  await page.locator("[data-application-pack='idle'] .cv-btn-primary").first().click();
  await card(page).waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  check((await card(page).count()) === 0, `JD Match @${w}: the tailoring failed: no card beside the error`);
  await ctx.close();
}
async function noStorage() {
  const { ctx, page, errors } = await open(390, 844, { cv: false });
  await ctx.addInitScript(() => {
    for (const m of ["getItem", "setItem"]) Storage.prototype[m] = () => { throw new Error("refused"); };
  });
  await page.goto(`${APP}/resume-checker/report/corpus-weak_bullets`, { waitUntil: "networkidle" });
  await card(page).waitFor({ timeout: 10000 }).catch(() => {});
  check((await card(page).count()) === 1 && !errors.some((e) => /feedback/i.test(e)), "storage refused: the card is there and nothing breaks", errors);
  await ctx.close();
}
/** First visit: the cookie banner is open. Every button can be scrolled clear of it. */
async function banner(base, url, sel, w, h, act) {
  const name = `${url} @${w} with the cookie banner`;
  const { ctx, page } = await open(w, h, { banner: true });
  await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
  await page.locator('[role="region"][aria-label="Cookie settings"]').waitFor({ timeout: 8000 }).catch(() => {});
  const up = await page.locator('[role="region"][aria-label="Cookie settings"]').isVisible();
  check(up, `${name}: the banner is up`);
  if (act) await act(page);
  const box = page.locator(sel);
  await box.waitFor({ timeout: 20000 });
  await center(box);
  await page.waitForTimeout(900);
  const hidden = await box.locator("a,button").evaluateAll((els) =>
    els.filter((e) => {
      const r = e.getClientRects()[0];
      return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }).map((e) => e.textContent || e.ariaLabel));
  check(hidden.length === 0, `${name}: nothing of the ask is under it`, hidden);
  await shotOf(page, `banner-${url.replace(/\W+/g, "-")}-${w}`);
  await ctx.close();
}
async function line(base, url, surface, context, w, h) {
  const name = `${base === SITE ? "www" : "app"} ${url} ${surface} @${w}`;
  const { ctx, page } = await open(w, h, { cv: false });
  await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
  const p = page.locator(`p[data-feedback='${surface}']`);
  check((await p.count()) === 1 && (await p.getByRole("link").count()) === 1, `${name}: one line, one link, no review link`);
  await center(p);
  await page.waitForTimeout(900);
  await p.getByRole("link").click();
  const ev = (await events(page)).filter((e) => e.surface === surface);
  const click = { event: "feedback_click", surface, context, action: "email" };
  check(JSON.stringify(ev) === JSON.stringify(surface === "footer" ? [click] : [{ ...click, event: "feedback_view" }, click]), `${name}: counted in closed words`, ev);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: nothing runs off the side`);
  await axe(page, name, `p[data-feedback='${surface}']`);
  await shotOf(page, name.replace(/\W+/g, "-"));
  await ctx.close();
}
async function reviewOn(w, h) {
  let { ctx, page } = await open(w, h);
  await page.goto(`${REVIEW}/dashboard`, { waitUntil: "networkidle" });
  if (await readCard(page, `dashboard @${w}`, "dashboard", "dashboard", true)) {
    const link = card(page).getByRole("link", { name: /Leave a review/ });
    check((await link.getAttribute("href")) === "https://example.test/review" && (await link.getAttribute("target")) === "_blank" && /noopener/.test(await link.getAttribute("rel")), `dashboard @${w}: the review button opens the set page in a new tab`);
  }
  await ctx.close();
  ({ ctx, page } = await open(w, h, { apps: APPS.slice(0, 2), tracking: [{ id: "app-00000001", status: "offer", company: "", scoreBefore: null, scoreAfter: null }] }));
  await page.goto(`${REVIEW}/dashboard`, { waitUntil: "networkidle" });
  await page.locator("[data-application]").first().waitFor();
  check((await card(page).count()) === 0, `dashboard @${w}: two applications, one with an offer: not asked`);
  await page.goto(`${REVIEW}/credits`, { waitUntil: "networkidle" });
  check((await page.locator("[data-feedback]").count()) === 0, `/credits @${w}: nothing about feedback where people pay`);
  await ctx.close();
}
async function motion() {
  for (const still of [false, true]) {
    const { ctx, page } = await open(390, 844, { still });
    await page.goto(`${APP}/linkedin-message`, { waitUntil: "networkidle" });
    await write(page, "/linkedin-message");
    await card(page).waitFor();
    check((await card(page).evaluate((e) => getComputedStyle(e).animationName)) === "none" === still, `reduced motion ${still ? "on: the card does not move" : "off: it fades in once"}`);
    await ctx.close();
  }
}

const jobs = [motion, noStorage, () => packFails(1280, 900)];
for (const [w, h] of [[1280, 900], [390, 844]]) {
  jobs.push(
    () => builder(w, h),
    () => report(w, h),
    () => noPopUp(w, h),
    () => match(w, h),
    () => writing("/cover-letter", "cover_letter_end", w, h),
    () => writing("/linkedin-message", "linkedin_message_end", w, h),
    () => failing("/cover-letter", w, h),
    () => failing("/linkedin-message", w, h),
    () => line(APP, "/pro", "pro_page", "pro", w, h),
    () => banner(APP, "/linkedin-message", "section[data-feedback]", w, h, (page) => write(page, "/linkedin-message")),
    () => banner(APP, "/resume-checker/report/corpus-weak_bullets", "section[data-feedback]", w, h),
    () => banner(APP, "/pro", "p[data-feedback]", w, h),
  );
  if (REVIEW) jobs.push(() => reviewOn(w, h));
  if (FULL) jobs.push(() => reportEnd(w, h, false), () => reportEnd(w, h, true));
  if (SITE)
    jobs.push(
      () => line(SITE, "/about", "about", "about", w, h),
      () => line(SITE, "/pro", "pro_page", "pro", w, h),
      () => line(SITE, "/", "footer", "home", w, h),
      () => line(SITE, "/blog/cv-format-uae-2026", "footer", "blog", w, h),
      () => banner(SITE, "/pro", "p[data-feedback='footer']", w, h),
    );
}
// Four at a time: each has a browser context of its own.
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((e) => check(false, "a check stopped", String(e).slice(0, 400)));
  }),
);
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
