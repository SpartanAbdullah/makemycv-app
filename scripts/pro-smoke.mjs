// Browser check of MakeMyCV Pro (22 Dec 2026): the /pro page, the home page of
// www, the menus, and every quiet card in the app, on a laptop and a phone.
//
// Needs production builds of this app (NEXT_PUBLIC_APPLICATION_PACK=1) and,
// for the www half, of makemycv-site:
//   SMOKE_BASE=http://localhost:3412 SMOKE_SITE=http://localhost:3411 npm run smoke:pro
//   SMOKE_REPORT_BASE=<a server reading the made-up report store> adds the report.
//   SMOKE_SHOTS=<folder> keeps pictures.  SMOKE_OPEN=1 when Karak Credits is on.
// Every AI route is mocked and every analytics host is blocked, so it can run
// against production. It never presses a rating.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const APP = process.env.SMOKE_BASE ?? "http://localhost:3412";
const SITE = process.env.SMOKE_SITE;
const SHOTS = process.env.SMOKE_SHOTS;
const OPEN = process.env.SMOKE_OPEN === "1";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
let passed = 0;
let failed = 0;
const check = (ok, label, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
};
const shot = async (page, name, fullPage = false) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage });
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

const CV = {
  version: 3,
  personal: {
    firstName: "Sana", lastName: "Example", headline: "Accountant", email: "sana@example.com", phone: "+971 50 000 0000", location: "Dubai, UAE", website: "", linkedin: "",
    summary: "Accountant with five years of supplier payments, reconciliation and VAT work for trading companies in Dubai. Uses SAP and Excel every day.",
    visaStatus: "Employment visa", availability: "30 days notice",
  },
  experience: [
    { id: "e1", role: "Accountant", company: "Rimal Motors Group", location: "Dubai", startDate: "Mar 2021", endDate: "", isCurrent: true, bullets: ["Checked supplier statements and invoices in SAP for about 40 vendors every month.", "Did the papers for VAT returns each quarter."] },
  ],
  education: [{ id: "d1", degree: "BCom", field: "", school: "Sidra Valley University", startDate: "2014", endDate: "2017" }],
  skills: [{ id: "s1", name: "SAP" }, { id: "s2", name: "Excel" }, { id: "s3", name: "VAT returns" }],
  languages: [{ id: "l1", name: "English", level: "professional" }],
  certifications: [],
  projects: [],
  settings: { templateId: "classic" },
};
const REQUIREMENTS = { jobTitle: "Accounts Payable Accountant", hardSkills: ["Supplier reconciliation", "VAT returns"], tools: ["SAP", "Oracle"], certifications: [], softSkills: [], keywords: [] };
const AD = "Accounts Payable Accountant, Dubai. We need supplier reconciliation, accounts payable, SAP, VAT returns, Oracle and month-end close. You will prepare payment runs, check invoices and reconcile supplier statements. Experience with audit support and Excel is required. Arabic is a plus.";

async function open(width, height, { cv = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  await ctx.addCookies([APP, SITE].filter(Boolean).map((url) => ({ name: "mmcv_consent", value: "denied", url })));
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts|_vercel/, (r) => r.abort());
  await ctx.route("**/api/jd-match", (r) => r.fulfill({ json: { requirements: REQUIREMENTS } }));
  await ctx.route("**/api/cover-letter", (r) => r.fulfill({ json: { letter: "Dear Hiring Manager,\n\nI am applying for the role. I check supplier statements and invoices in SAP.\n\nI prepare the papers for VAT returns each quarter.\n\nKind regards,\nSana" } }));
  await ctx.route("**/api/linkedin-message", (r) => r.fulfill({ json: { message: "Hello, I saw your ad for an accounts payable accountant in Dubai. I check supplier statements and invoices in SAP for about 40 vendors every month, and I prepare the papers for VAT returns each quarter. I am in Dubai and would be glad to send my CV if the role is still open. When would be a good time for a short call this week? Thank you for reading, and I look forward to your reply.", variant: "message" } }));
  await ctx.addInitScript((data) => {
    try {
      if (data && !localStorage.getItem("makemycv:data")) localStorage.setItem("makemycv:data", JSON.stringify(data));
    } catch { /* storage blocked */ }
  }, cv ? CV : null);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  return { ctx, page, errors };
}
const events = (page) =>
  page.evaluate(() => (window.dataLayer || []).filter((e) => e && String(e.event).startsWith("pro_")).map((e) => Object.fromEntries(Object.entries(e).filter(([k, v]) => v !== undefined && !k.startsWith("gtm")))));
const axe = async (page, label, include) => {
  await page.evaluate(AXE);
  const bad = await page.evaluate(async (sel) => (await window.axe.run(sel ? { include: [sel] } : document, { resultTypes: ["violations"] })).violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 90)).join(" | ")}`), include);
  check(bad.length === 0, `${label}: axe finds nothing serious`, bad);
};
const noSideScroll = async (page, label) =>
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${label}: nothing runs off the side`, await page.evaluate(() => document.documentElement.scrollWidth));

async function proPage(base, where, w, h) {
  const name = `${where} /pro @${w}`;
  const { ctx, page, errors } = await open(w, h);
  const res = await page.goto(`${base}/pro`, { waitUntil: "networkidle" });
  check(res.status() === 200, `${name}: answers 200`);
  const text = (await page.locator("[data-pro-page]").innerText()).replace(/\s+/g, " ");
  check((await page.locator("h1").count()) === 1 && /One CV gets you seen\. Pro fits it to each job\./.test(text), `${name}: the headline`);
  check(["AED 29", "AED 59", "AED 99", "3,000 credits", "12,000 credits", "30,000 credits"].every((t) => text.includes(t)), `${name}: the three packs`);
  check((await page.locator("[data-pro-pack='job_hunter']").innerText()).includes("Recommended"), `${name}: Job Hunter is the recommended one`);
  check(!/open at/.test(text) && /Your latest 30 are kept/.test(text), `${name}: no opening price is promised, and the limit of the list is said`);
  check(/Made-up example/.test(text) && /Preview with made-up data/.test(text), `${name}: the example and the dashboard are labelled as made up`);
  check((await page.locator("[data-pro-page] s, [data-pro-page] del").count()) === 0, `${name}: no crossed-out price`);
  check(!/shortlisted|launch offer|any offer|\d+% off|half price/i.test(text) && (await page.locator("[data-pro-offer]").count()) === 0, `${name}: no discount is named and no result is promised`);
  if (!OPEN) {
    check((await page.locator("[data-pro-open='no']").count()) === 1 && /Packs are not on sale yet/.test(text), `${name}: says packs are not on sale yet`);
    check((await page.locator("[data-pro-page] a[href*='credits'], [data-pro-page] button, [data-pro-page] form").count()) === 0, `${name}: nothing on it buys anything`);
  }
  const box = await page.locator("[data-pro-link='pro_hero']").first().boundingBox();
  check(box && box.y + box.height <= h, `${name}: the main button is on the first screen`, box);
  check((await page.locator("[data-pro-link='pro_hero']").first().getAttribute("href")).endsWith("/jd-match"), `${name}: it leads to JD Match`);
  await noSideScroll(page, name);
  await shot(page, `${where}-pro-${w}-top`);
  await page.locator("[data-pro-link='pro_hero']").nth(1).click();
  await page.waitForTimeout(500);
  const top = await page.locator("#packs-title").boundingBox();
  check(top && top.y >= 0 && top.y < h, `${name}: "See packs" brings the packs into view`, top);
  await page.locator("details").first().locator("summary").click();
  check(await page.locator("details p").first().isVisible(), `${name}: a question opens`);
  await page.locator("[data-pro-link='pro_end']").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const ev = await events(page);
  check(["pro_hero", "pro_packs", "pro_end"].every((s) => ev.filter((e) => e.event === "pro_view" && e.surface === s).length === 1), `${name}: one pro_view for each part`, ev);
  check(ev.some((e) => e.event === "pro_cta_click" && e.surface === "pro_hero") && ev.every((e) => Object.keys(e).sort().join() === "event,surface"), `${name}: events carry the surface and nothing else`, ev);
  await axe(page, name);
  await shot(page, `${where}-pro-${w}`, true);
  check(errors.length === 0, `${name}: no page error`, errors);
  await ctx.close();
}

async function home(w, h) {
  const name = `www home @${w}`;
  const { ctx, page, errors } = await open(w, h, { cv: false });
  await page.goto(`${SITE}/`, { waitUntil: "networkidle" });
  check((await page.title()) === "UAE CV Format 2026: Free ATS CV Builder, No Sign-Up | MakeMyCV.ae", `${name}: the title is unchanged`, await page.title());
  check((await page.locator("[data-pro-strip]").count()) === 1 && (await page.locator("[data-pro-home]").count()) === 1, `${name}: the strip and the section`);
  const order = await page.evaluate(() => {
    const y = (el) => el.getBoundingClientRect().top + scrollY;
    const tailor = [...document.querySelectorAll("h2")].find((e) => /Tailor your CV to the ad/.test(e.textContent));
    return { h1: y(document.querySelector("h1")), strip: y(document.querySelector("[data-pro-strip]")), tailor: y(tailor), section: y(document.querySelector("[data-pro-home]")) };
  });
  check(order.h1 < order.strip && order.strip < order.tailor && order.tailor < order.section, `${name}: strip under the hero, section after the tailoring section`, order);
  await noSideScroll(page, name);
  await shot(page, `www-home-${w}-top`);
  if (w < 1024) {
    await page.getByRole("button", { name: "Toggle menu" }).click();
    const link = page.locator("#mobile-menu").getByRole("link", { name: "Pro", exact: true });
    check(await link.isVisible(), `${name}: "Pro" is in the phone menu`);
    await shot(page, `www-nav-${w}`);
    await page.getByRole("button", { name: "Toggle menu" }).click();
  } else {
    check(await page.locator("nav").getByRole("link", { name: "Pro", exact: true }).isVisible(), `${name}: "Pro" is in the menu`);
  }
  await page.locator("[data-pro-strip]").scrollIntoViewIfNeeded();
  await shot(page, `www-home-${w}-strip`);
  await page.locator("[data-pro-home]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  if (SHOTS) await page.locator("[data-pro-home]").screenshot({ path: path.join(SHOTS, `www-home-${w}-section.png`) });
  check((await page.getByText("Is there a paid plan?").count()) >= 1, `${name}: "Is there a paid plan?" is answered`);
  check(await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => s.textContent.includes("Is there a paid plan?"))), `${name}: and is in the FAQ schema`);
  await axe(page, `${name}, strip`, "[data-pro-strip]");
  await axe(page, `${name}, section`, "[data-pro-home]");
  const foot = page.locator("footer a[href='/pro']");
  check((await foot.count()) === 1, `${name}: the footer link`);
  await foot.click();
  await page.waitForURL("**/pro");
  check((await events(page)).some((e) => e.event === "pro_cta_click" && e.surface === "footer"), `${name}: the footer link is counted`, await events(page));
  check(errors.length === 0, `${name}: no page error`, errors);
  await ctx.close();
}

async function siteCards(w, h) {
  for (const [url, id] of [["/gratuity-calculator", "tool_end"], ["/resignation-letter-generator", "tool_end"], ["/blog/cv-format-uae-2026", "blog"]]) {
    const { ctx, page } = await open(w, h, { cv: false });
    await page.goto(`${SITE}${url}`, { waitUntil: "networkidle" });
    const card = page.locator(`[data-pro-card='${id}']`);
    check((await card.count()) === 1 && /Your first one is free/.test(await card.innerText()), `www ${url} @${w}: the Pro card`);
    await card.scrollIntoViewIfNeeded();
    await noSideScroll(page, `www ${url} @${w}`);
    await axe(page, `www ${url} @${w}, card`, `[data-pro-card='${id}']`);
    await shot(page, `www-card-${id}${url.replace(/\W+/g, "-")}-${w}`);
    await ctx.close();
  }
}

async function app(w, h) {
  // JD Match: header, introduction, result.
  let { ctx, page, errors } = await open(w, h);
  await page.goto(`${APP}/jd-match`, { waitUntil: "networkidle" });
  const nav = page.locator("[data-pro-link='nav']");
  check(await nav.isVisible(), `JD Match @${w}: "MakeMyCV Pro" is in the header`);
  check((await page.locator("[data-pro-card='jd_match_intro']").count()) === 1, `JD Match @${w}: the introduction says what Pro is`);
  const head = await page.locator("header").first().evaluate((h) => h.offsetHeight);
  check(w > 500 || head <= 170, `JD Match @${w}: the link adds no row to the header`, String(head));
  await shot(page, `app-jd-match-${w}-intro`);
  await page.getByLabel("Job description").fill(AD);
  await page.getByRole("button", { name: "Find my gaps" }).click();
  const result = page.locator("[data-pro-card='jd_match_result']");
  const matched = await result.waitFor({ timeout: 20000 }).then(() => true, () => false);
  if (matched) {
    check(true, `JD Match @${w}: the result ends with the Pro card`);
    await result.scrollIntoViewIfNeeded();
    await shot(page, `app-jd-match-${w}-result`);
    await axe(page, `JD Match @${w}, card`, "[data-pro-card='jd_match_result']");
  } else check(false, `JD Match @${w}: the result ends with the Pro card`, (await page.locator("main").innerText()).slice(0, 400));
  await noSideScroll(page, `JD Match @${w}`);
  // Work that is only in memory survives every Pro link: each opens a new tab.
  const staged = page.getByRole("button", { name: /^Add to skills/ }).first();
  if (await staged.count()) await staged.click();
  const acceptAll = page.getByRole("button", { name: /^Accept all \(\d+\)/ });
  check((await acceptAll.count()) === 1, `JD Match @${w}: a change is staged`);
  for (const sel of ["[data-pro-link='nav']", "[data-pro-link='jd_match_intro']", "[data-pro-link='jd_match_result']"]) {
    const [tab] = await Promise.all([ctx.waitForEvent("page"), page.locator(sel).first().click()]);
    await tab.waitForURL("**/pro", { timeout: 20000 }).catch(() => {});
    check(tab.url().endsWith("/pro") && page.url().includes("/jd-match") && (await acceptAll.count()) === 1, `JD Match @${w}: ${sel} opens a new tab and the staged change is still here`, tab.url());
    await tab.close();
  }
  check(errors.length === 0, `JD Match @${w}: no page error`, errors);
  await ctx.close();

  // JD Match with no CV.
  ({ ctx, page } = await open(w, h, { cv: false }));
  await page.goto(`${APP}/jd-match`, { waitUntil: "networkidle" });
  check((await page.locator("[data-pro-card='jd_match_intro']").count()) === 1, `JD Match with no CV @${w}: the Pro card`);
  await ctx.close();

  // The checker's own page: the link, and no card or number.
  ({ ctx, page } = await open(w, h, { cv: false }));
  await page.goto(`${APP}/resume-checker`, { waitUntil: "networkidle" });
  check(await page.locator("[data-pro-link='nav']").isVisible(), `ATS checker @${w}: the Pro link`);
  await shot(page, `app-checker-${w}`);
  await ctx.close();

  // A report, when the server reads the made-up store (scripts/mock-report-store.mjs).
  if (process.env.SMOKE_REPORT_BASE) {
    ({ ctx, page } = await open(w, h, { cv: false }));
    await page.goto(`${process.env.SMOKE_REPORT_BASE}/resume-checker/report/corpus-weak_bullets`, { waitUntil: "networkidle" });
    const card = page.locator("[data-pro-card='checker_report']");
    check((await card.count()) === 1 && /first one free/i.test(await card.innerText()), `checker report @${w}: the Pro card`);
    check(await page.locator("[data-pro-link='nav']").isVisible(), `checker report @${w}: the Pro link`);
    await card.scrollIntoViewIfNeeded();
    await noSideScroll(page, `checker report @${w}`);
    await axe(page, `checker report @${w}, card`, "[data-pro-card='checker_report']");
    await shot(page, `app-checker-report-${w}`);
    await ctx.close();
  }

  // Builder: nothing on Step 1, one card on Review, one row after a download.
  ({ ctx, page, errors } = await open(w, h));
  await page.goto(`${APP}/builder`, { waitUntil: "networkidle" });
  check((await page.locator("[data-pro-card], [data-pro-link]").count()) === 0, `builder Step 1 @${w}: no word about Pro`);
  await page.goto(`${APP}/builder?step=review`, { waitUntil: "networkidle" });
  const review = page.locator("[data-pro-card='review_step']");
  await review.waitFor({ timeout: 15000 });
  check((await page.locator("[data-pro-card]").count()) === 1, `builder Review @${w}: one quiet card`);
  const pdf = page.getByRole("button", { name: /Download my CV/i }).first();
  const above = await page.evaluate(() => document.querySelector("[data-pro-card='review_step']").getBoundingClientRect().top);
  check((await pdf.boundingBox()).y < above, `builder Review @${w}: the download is above it`);
  await review.scrollIntoViewIfNeeded();
  await shot(page, `app-review-${w}`);
  await pdf.scrollIntoViewIfNeeded();
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 40000 }), pdf.click()]);
  check(/^CV_Sana_Example\.pdf$/.test(file.suggestedFilename()), `builder @${w}: the PDF downloads, free, with no question about Pro`, file.suggestedFilename());
  const row = page.locator("[data-pro-card='post_download']");
  await row.waitFor({ timeout: 15000 });
  const y = await page.evaluate(() => {
    const card = document.querySelector("[data-pro-card='post_download']");
    const share = [...document.querySelectorAll("a,button")].find((e) => /WhatsApp/.test(e.textContent));
    return { row: card.getBoundingClientRect().top, share: share?.getBoundingClientRect().bottom };
  });
  check(y.share !== undefined && y.row >= y.share - 1, `after a download @${w}: the Pro line is under the share actions`, y);
  await row.scrollIntoViewIfNeeded();
  await shot(page, `app-post-download-${w}`);
  await axe(page, `after a download @${w}, line`, "[data-pro-card='post_download']");
  check(errors.length === 0, `builder @${w}: no page error`, errors);
  await ctx.close();

  // The two writing tools: the link, and the card at the end.
  for (const [url, id, button] of [["/cover-letter", "cover_letter_end", /Write my cover letter/i], ["/linkedin-message", "linkedin_message_end", /Write my message/i]]) {
    ({ ctx, page } = await open(w, h));
    await page.goto(`${APP}${url}`, { waitUntil: "networkidle" });
    check(await page.locator("[data-pro-link='nav']").isVisible(), `${url} @${w}: the Pro link`);
    check((await page.locator(`[data-pro-card='${id}']`).count()) === 0, `${url} @${w}: no card before the result`);
    const openAd = page.getByRole("button", { name: /Paste the job ad/ });
    if (await openAd.count()) await openAd.click();
    for (const box of await page.locator("textarea").all()) await box.fill(AD);
    if (id === "cover_letter_end") {
      await page.getByLabel(/^Company/).fill("Rimal Motors Group");
      await page.getByLabel(/^Job title/).first().fill("Accounts Payable Accountant");
    }
    await page.getByRole("button", { name: button }).click();
    const card = page.locator(`[data-pro-card='${id}']`);
    const shown = await card.waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(shown, `${url} @${w}: the card is at the end of the result`, shown ? "" : (await page.locator("main").innerText()).slice(-400));
    if (shown) {
      await card.scrollIntoViewIfNeeded();
      await shot(page, `app-${id}-${w}`);
      const [tab] = await Promise.all([ctx.waitForEvent("page"), card.getByRole("link").click()]);
      await tab.getByLabel("Job description").waitFor({ timeout: 20000 });
      await tab.waitForTimeout(500);
      check((await tab.getByLabel("Job description").inputValue()) === AD, `${url} @${w}: "Tailor my CV to the ad" opens JD Match with the ad in the box`);
      check(await card.isVisible(), `${url} @${w}: and the text just written is still here`);
      await tab.close();
      await page.waitForTimeout(2300);
      check((await page.evaluate(() => sessionStorage.getItem("makemycv:jdCarry"))) === null, `${url} @${w}: the ad is not left behind in this tab`);
    }
    await noSideScroll(page, `${url} @${w}`);
    await ctx.close();
  }
}

for (const [w, h] of [[1280, 900], [390, 844]]) {
  await proPage(APP, "app", w, h);
  await app(w, h);
  if (SITE) {
    await proPage(SITE, "www", w, h);
    await home(w, h);
    await siteCards(w, h);
  }
}
if (SITE) {
  // The menu at the narrowest width it is drawn in full.
  const { ctx, page } = await open(1024, 768, { cv: false });
  await page.goto(`${SITE}/`, { waitUntil: "networkidle" });
  const fits = await page.evaluate(() => {
    const row = document.querySelector("nav > div");
    const boxes = [...row.querySelectorAll("a")].map((a) => a.getBoundingClientRect()).filter((b) => b.width);
    const gaps = boxes.slice(1).map((b, i) => Math.round(b.left - boxes[i].right));
    return { ok: Math.min(...gaps) >= 8 && row.offsetHeight < 76 && row.scrollWidth <= row.clientWidth, gaps, height: row.offsetHeight };
  });
  check(fits.ok, "www menu @1024: every link on one line, with room between them", fits);
  await shot(page, "www-nav-1024");
  await ctx.close();
}
// The narrowest common phone: the tools' headers keep one row for the logo, Back and Pro.
for (const url of ["/cover-letter", "/linkedin-message"]) {
  const { ctx, page } = await open(360, 740);
  await page.goto(`${APP}${url}`, { waitUntil: "networkidle" });
  const high = await page.locator("[data-pro-link='nav']").evaluate((a) => a.closest("header, div[style*='flex']").offsetHeight);
  const [link, back] = [await page.locator("[data-pro-link='nav']").boundingBox(), await page.getByRole("button", { name: "Back to the builder" }).first().boundingBox()];
  check(Math.abs(link.y + link.height / 2 - (back.y + back.height / 2)) < 12, `${url} @360: Pro sits beside Back, not under it`, { link, back, high });
  await ctx.close();
}
if (SITE) {
  // Enlarged text: every pack's price stays inside its box.
  const { ctx, page } = await open(390, 844, { cv: false });
  await page.goto(`${SITE}/`, { waitUntil: "networkidle" });
  const out = await page.evaluate(() => {
    const root = document.querySelector("[data-pro-home]");
    const sizes = [...root.querySelectorAll("*")].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]);
    for (const [e, px] of sizes) e.style.fontSize = `${px * 1.5}px`;
    return [...root.querySelectorAll("li b")].map((b) => Math.round(b.closest("ul").getBoundingClientRect().right - b.getBoundingClientRect().right));
  });
  check(out.length === 3 && out.every((d) => d >= 0), "www home @390, text at 150%: every price is inside the box", out);
  await ctx.close();
}
// The pages a buyer reads before paying: there only once packs are on sale.
if (SITE) {
  for (const [route, words] of [
    ["/terms", ["AED 29", "AED 59", "AED 99", "12 months", "cannot be exchanged for cash", "cannot promise an interview", "UAE law applies"]],
    ["/refunds", ["first 30 days", "Up to day 60", "After day 60", "AED 44.25", "do not limit the rights", "5 years"]],
    ["/privacy", ["Ziina and PayPal (payments for Pro packs)", "5 years after that", "90 days", "never receive or store your card number"]],
  ]) {
    for (const [w, h] of [[1280, 900], [390, 844]]) {
      const name = `www ${route} @${w}`;
      const { ctx, page, errors } = await open(w, h, { cv: false });
      const res = await page.goto(`${SITE}${route}`, { waitUntil: "networkidle" });
      const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      if (!OPEN) {
        check(route === "/privacy" ? res.status() === 200 && !/Ziina|Pro pack/.test(text) : res.status() === 404, `${name}: closed, it says nothing about paying`, String(res.status()));
        await ctx.close();
        continue;
      }
      check(res.status() === 200 && words.every((x) => text.includes(x)), `${name}: the rules are on it`, words.filter((x) => !text.includes(x)));
      check(!/launching soon|not on sale yet/i.test(text), `${name}: nothing says "launching soon"`);
      const links = await page.locator("main a[href^='/'], a[href='/terms'], a[href='/refunds']").evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("href").split("#")[0]))]);
      const dead = [];
      for (const l of links) if ((await fetch(`${SITE}${l}`)).status !== 200) dead.push(l);
      check(dead.length === 0, `${name}: every link on it opens`, dead);
      await noSideScroll(page, name);
      await axe(page, name);
      if (route === "/privacy") await page.locator("#pro").scrollIntoViewIfNeeded();
      await shot(page, `www${route.replace("/", "-")}-${w}`, route !== "/privacy");
      check(errors.length === 0, `${name}: no page error`, errors);
      await ctx.close();
    }
  }
  const llms = await (await fetch(`${SITE}/llms.txt`)).text();
  check(OPEN ? /AED 29, AED 59 or AED 99/.test(llms) && !/not on sale/.test(llms) : /not on sale yet/.test(llms), "www /llms.txt says whether packs are on sale");
}

// The checkout route takes a POST. Switched off it answers 404 before it reads anything.
for (const [url, method] of [["/credits", "GET"], ["/dashboard", "GET"], ["/api/credits", "GET"], ["/api/credits/activity", "GET"], ["/api/credits/checkout", "POST"], ["/api/cron/payments", "GET"], ["/api/admin/payments", "POST"]]) {
  if (OPEN) break;
  const res = await fetch(`${APP}${url}`, { method, redirect: "manual" });
  check(res.status === 404, `${method} ${url} answers 404`, String(res.status));
}
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
