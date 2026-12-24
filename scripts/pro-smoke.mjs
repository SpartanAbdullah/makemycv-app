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
// The identity is type (owner, 23 Dec 2026): the name and a gold PRO badge, with no icon beside it,
// no icon in a link, and no underline under the letters of the badge.
const inType = async (page, label, sel) => {
  const seen = await page.evaluate((q) => {
    const box = document.querySelector(q);
    return [...(box?.querySelectorAll("[data-pro-name]") ?? [])].map((name) => {
      const word = name.lastElementChild.firstElementChild;
      const css = getComputedStyle(word);
      return { text: name.textContent, icons: name.parentElement.querySelectorAll("svg, img").length, size: parseFloat(css.fontSize), caps: css.textTransform, box: css.display };
    });
  }, sel);
  check(seen.length >= 1 && seen.every((n) => n.text === "MakeMyCV Pro" && n.icons === 0 && n.size >= 11 && n.caps === "uppercase" && n.box === "inline-block"), `${label}: the name and the PRO badge in type, no icon`, seen);
  check((await page.locator("[data-pro-link] svg:not(.mi-relay svg), [data-pro-link] img").count()) === 0, `${label}: no icon in a Pro link but the arrow`);
};
const noSideScroll = async (page, label) =>
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${label}: nothing runs off the side`, await page.evaluate(() => document.documentElement.scrollWidth));

// The finished picture: every thread drawn, every word lit, whatever moved before.
const loomLit = async (page, label) => {
  await page.waitForTimeout(1800);
  const now = await page.evaluate(() => {
    const loom = [...document.querySelectorAll("[data-pro-loom]")][0];
    const clip = [...loom.querySelectorAll("svg")].map((s) => getComputedStyle(s).clipPath);
    const marks = [...loom.querySelectorAll("mark")].map((m) => getComputedStyle(m).backgroundColor);
    return { clip, marks };
  });
  check(now.clip.length >= 3 && now.clip.every((c) => c === "none" || !/100%/.test(c)) && now.marks.length >= 2 && now.marks.every((c) => c !== "rgba(0, 0, 0, 0)"), `${label}: the threads are drawn and the ad's words are lit`, now);
};

// The order of the drawing: no word is lit, and no knot tied, before a thread has reached it.
const loomOrder = async (page, label) => {
  const seen = await page.evaluate(() => {
    const loom = document.querySelector("[data-pro-loom]");
    const all = document.getAnimations().filter((a) => loom.contains(a.effect.target));
    const at = (ms) => {
      for (const a of all) { a.pause(); a.currentTime = ms; }
      return {
        lit: [...loom.querySelectorAll("mark")].filter((m) => getComputedStyle(m).backgroundColor !== "rgba(0, 0, 0, 0)").length,
        knots: [...loom.querySelectorAll("i")].filter((i) => Number(getComputedStyle(i).opacity) > 0).length,
      };
    };
    const [early, late] = [at(700), at(4000)];
    for (const a of all) a.finish();
    return { moving: all.length, early, late };
  });
  check(seen.moving > 6 && seen.early.lit === 0 && seen.early.knots === 0 && seen.late.lit >= 2 && seen.late.knots >= 3, `${label}: a word lights up only when its thread arrives`, seen);
};

async function proPage(base, where, w, h) {
  const name = `${where} /pro @${w}`;
  const { ctx, page, errors } = await open(w, h);
  const res = await page.goto(`${base}/pro`, { waitUntil: "networkidle" });
  check(res.status() === 200, `${name}: answers 200`);
  const text = (await page.locator("[data-pro-page]").innerText()).replace(/\s+/g, " ");
  check((await page.locator("h1").count()) === 1 && /One CV gets you seen\. Pro fits it to each job\./.test(text) && !/every job/i.test(text), `${name}: the headline`);
  check(["AED 29", "AED 59", "AED 99", "3,000 credits", "12,000 credits", "30,000 credits"].every((t) => text.includes(t)), `${name}: the three packs`);
  check((await page.locator("[data-pro-pack='job_hunter']").innerText()).includes("Recommended"), `${name}: Job Hunter is the recommended one`);
  check(/Job Hunter pack, at launch: 12 fitted CVs AED 59 once no subscription/.test(text) || OPEN, `${name}: the price beside the promise says "at launch"`, text.slice(0, 700));
  const names = Object.fromEntries(await page.locator("[data-pro-pack]").evaluateAll((els) => els.map((e) => [e.dataset.proPack, e.querySelector("h3").textContent.trim()])));
  check(names.pro === "Career Marathon" && names.job_hunter === "Job Hunter" && names.starter === "Starter", `${name}: the packs by name, and none is called Pro`, names);
  check(/AED 9\.67 for each fitted CV/.test(text) && /AED 4\.92 for each fitted CV/.test(text) && /AED 3\.30 for each fitted CV/.test(text), `${name}: the price of one fitted CV on each pack`);
  check(/30 fitted CVs/.test(text) && /12 fitted CVs/.test(text) && /3 fitted CVs/.test(text) && /Or 25 full job packs at AED 3\.96 each/.test(text) && /Or 10 full job packs at AED 5\.90 each/.test(text) && /Or 2 full job packs at AED 14\.50 each/.test(text), `${name}: fitted CVs lead, and the job packs with their price`);
  check(/Valid for 12 months/.test(text) && /Full price back within 30 days if you have used none of it/.test(text) && /Two of the three steps are free/.test(text), `${name}: validity, the refund and the free steps`);
  const later = page.locator("[data-pro-later]");
  if (!OPEN) check((await later.count()) === 1 && /Coming later Bullet-fix session/.test((await later.innerText()).replace(/\s+/g, " ")) && !/Bullet-fix/.test(await page.locator("[data-pro-spends]").innerText()), `${name}: the bullet-fix session stands apart, "Coming later"`);
  if (!OPEN) check(/At launch, with a free account/.test(text) && /a free account will be enough/.test(text) && !/With a free account/.test(text), `${name}: the dashboard is said to open at launch, everywhere the same`);
  await loomOrder(page, name);
  await loomLit(page, name);
  check(!/open at/.test(text) && /An account keeps your latest 30/.test(text), `${name}: no opening price is promised, and the limit of the list is said`);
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
  check(!/every job you apply for/i.test(await page.locator("[data-pro-page] table").innerText()), `${name}: the table promises no more than a pack holds`);
  await page.locator("[data-pro-link='pro_hero']").nth(1).click();
  await page.waitForTimeout(500);
  const top = await page.locator("#packs-title").boundingBox();
  const menu = await page.evaluate(() => [...document.querySelectorAll("nav, header")].filter((e) => getComputedStyle(e).position === "sticky").reduce((y, e) => Math.max(y, e.getBoundingClientRect().bottom), 0));
  check(top && top.y >= menu && top.y < h, `${name}: "See packs" brings the packs into view, clear of the menu`, { top, menu });
  const edges = await page.evaluate(() => [...document.querySelectorAll("[data-pro-page] h1, #packs-title, #dashboard-title, #free-vs-pro, [data-pro-benefits] h3, a img, a svg")].slice(0, 400).filter((e) => e.matches("h1, h2, h3") || e.closest("header, nav")).map((e) => Math.round(e.getBoundingClientRect().left)).filter((x) => x > 0));
  check(Math.min(...edges) >= 0 && (await page.evaluate(() => new Set([...document.querySelectorAll("[data-pro-page] h1, #packs-title, #dashboard-title, #free-vs-pro, #pro-faq")].map((e) => Math.round(e.getBoundingClientRect().left))).size)) === 1, `${name}: the sections share one left edge`, edges.slice(0, 12));
  const y = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-pro-pack]")].map((p) => [p.dataset.proPack, { top: p.getBoundingClientRect().top, name: p.querySelector("h3").getBoundingClientRect().top, per: p.querySelector("[data-pro-per] strong").getBoundingClientRect().top }])));
  if (w < 900 && !OPEN) check(y.job_hunter.top < y.pro.top && y.pro.top < y.starter.top, `${name}: the recommended pack comes first, then the largest`, y);
  else if (w < 900) check(y.pro.top < y.job_hunter.top && y.job_hunter.top < y.starter.top, `${name}: the packs stand in the order the keyboard goes`, y);
  else check([y.starter, y.pro].every((p) => Math.abs(p.name - y.job_hunter.name) <= 1 && Math.abs(p.per - y.job_hunter.per) <= 8), `${name}: names and prices for each CV line up`, y);
  const sticky = page.locator("[data-pro-sticky]");
  if (w < 900) {
    await sticky.waitFor({ timeout: 5000 }).catch(() => {});
    const bar = await sticky.boundingBox();
    check(bar && Math.abs(bar.y + bar.height - h) < 2 && bar.height < 110, `${name}: the button stays in reach below the first screen`, bar);
    await axe(page, `${name}, the button that stays`, "[data-pro-sticky]");
    // With the keyboard: nothing that has the focus is under the bar.
    await page.locator("#pro-faq").scrollIntoViewIfNeeded();
    await page.locator("[data-pro-page] summary").first().focus();
    const covered = [];
    for (let i = 0; i < 7; i++) {
      const at = await page.evaluate(() => ({ what: document.activeElement.textContent.slice(0, 40), bottom: document.activeElement.getBoundingClientRect().bottom, bar: document.querySelector("[data-pro-sticky]")?.getBoundingClientRect().top ?? innerHeight }));
      if (at.bottom > at.bar) covered.push(at);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(120);
    }
    check(covered.length === 0, `${name}: the question with the keyboard on it is never under the bar`, covered);
    await shot(page, `${where}-pro-${w}-sticky`);
  } else check(!(await sticky.isVisible().catch(() => false)), `${name}: no bar on a wide window`);
  await page.locator("details").first().locator("summary").click();
  check(await page.locator("details p").first().isVisible(), `${name}: a question opens`);
  await page.locator("[data-pro-link='pro_end']").last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  check((await sticky.count()) === 0 || !(await sticky.isVisible()), `${name}: it is gone where the same button is part of the page`);
  const ev = await events(page);
  check(["pro_hero", "pro_packs", "pro_end"].every((s) => ev.filter((e) => e.event === "pro_view" && e.surface === s).length === 1), `${name}: one pro_view for each part`, ev);
  check(ev.some((e) => e.event === "pro_cta_click" && e.surface === "pro_hero") && ev.every((e) => Object.keys(e).sort().join() === "event,page_type,surface" && e.page_type === "pro"), `${name}: events carry the surface and the kind of page, nothing else`, ev);
  await inType(page, name, "[data-pro-page]");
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
  check((await page.locator("[data-pro-hero-card]").count()) === 1 && (await page.locator("[data-pro-home]").count()) === 1, `${name}: the card in the hero and the section`);
  const cardTop = (await page.locator("[data-pro-hero-card]").boundingBox()).y;
  check(cardTop < h - 120, `${name}: the card is seen on the first screen`, String(cardTop));
  const free = await page.getByRole("link", { name: /Build my UAE CV/ }).locator("visible=true").last().boundingBox();
  check(free && (await page.locator("section").first().getByRole("link", { name: /Build my UAE CV/ }).first().boundingBox()).y < cardTop, `${name}: the free button comes before it`);
  check(/12 fitted CVs/.test(await page.locator("[data-pro-hero-card]").innerText()) && /first tailored CV is free/.test(await page.locator("[data-pro-hero-card]").innerText()), `${name}: what a pack holds, and that the first one is free`);
  const order = await page.evaluate(() => {
    const y = (el) => el.getBoundingClientRect().top + scrollY;
    const tailor = [...document.querySelectorAll("h2")].find((e) => /Tailor your CV to the ad/.test(e.textContent));
    return { h1: y(document.querySelector("h1")), strip: y(document.querySelector("[data-pro-hero-card]")), tailor: y(tailor), section: y(document.querySelector("[data-pro-home]")) };
  });
  check(order.h1 < order.strip && order.strip < order.tailor && order.tailor < order.section, `${name}: card under the headline, section after the tailoring section`, order);
  await noSideScroll(page, name);
  await shot(page, `www-home-${w}-top`);
  check(await page.locator("nav [data-pro-link='nav']").locator("visible=true").count() === 1, `${name}: one gold pill in the menu bar`);
  if (w < 1024) {
    await page.getByRole("button", { name: "Toggle menu" }).click();
    const link = page.locator("#mobile-menu [data-pro-link='nav_mobile']");
    check(await link.isVisible(), `${name}: "Pro" and what it does are in the phone menu`);
    await shot(page, `www-nav-${w}`);
    await page.getByRole("button", { name: "Toggle menu" }).click();
  } else {
    check(/Pro\s*:?\s*Fit your CV to each job/i.test(await page.locator("nav [data-pro-link='nav']").locator("visible=true").innerText()), `${name}: the pill says what Pro does`);
  }
  await page.locator("[data-pro-hero-card]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2200);
  if (w < 640) check(!(await page.locator("[data-pro-hero-card] [data-pro-loom]").isVisible()) && (await page.locator("[data-pro-hero-card] [data-pro-thread]").isVisible()) && (await page.locator("[data-pro-hero-card]").boundingBox()).height <= 440, `${name}: on a phone the card is one word and one line`, await page.locator("[data-pro-hero-card]").boundingBox());
  else await loomLit(page, name);
  check(/MakeMyCV\s*Pro/i.test(await page.locator("[data-pro-hero-card]").innerText()), `${name}: the card says whose it is`);
  await shot(page, `www-home-${w}-strip`);
  await page.locator("[data-pro-home]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  if (SHOTS) await page.locator("[data-pro-home]").screenshot({ path: path.join(SHOTS, `www-home-${w}-section.png`) });
  check((await page.getByText("Is there a paid plan?").count()) >= 1, `${name}: "Is there a paid plan?" is answered`);
  check(await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => s.textContent.includes("Is there a paid plan?"))), `${name}: and is in the FAQ schema`);
  await axe(page, `${name}, card`, "[data-pro-hero-card]");
  check(await page.locator("footer [data-pro-link]").evaluate((a) => a.textContent.replace(/\s+/g, " ").trim()) === "MakeMyCV Pro: a CV for each job", `${name}: the footer link reads as one sentence`);
  for (const q of ["[data-pro-hero-card]", "[data-pro-home]", "footer [data-pro-link]"]) await inType(page, `${name}, ${q}`, q);
  await axe(page, `${name}, footer link`, "footer [data-pro-link]");
  await axe(page, `${name}, menu pill`, "nav [data-pro-link='nav']");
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
  // Four pages at a time: all of them at once starve each other of the time to load.
  const places = [
    ["/gratuity-calculator", "tool_end", "tool", "Inventory control"], ["/notice-period-calculator", "tool_end", "tool"], ["/annual-leave-calculator", "tool_end", "tool"], ["/resignation-letter-generator", "tool_end", "tool"],
    ["/blog/cv-format-uae-2026", "blog", "blog"], ["/blog/nursing-cv-uae", "blog", "blog", "Patient triage"], ["/blog/ats-cv-checklist-uae", "blog", "blog"], ["/blog", "blog_index", "blog_index"],
    ["/templates", "templates", "templates"], ["/cv-examples-uae", "examples", "examples"], ["/cv-examples-uae/nurse", "example_role", "example_role", "Patient triage"], ["/cv-examples-uae/civil-engineer", "example_role", "example_role", "Site inspection"],
    ["/jd-match", "jd_match_page", "jd_match"], ["/resume-checker", "checker_page", "checker"], ["/free-cv-maker-dubai", "cv_maker", "cv_maker"], ["/uae-job-ads-study", "study", "study"],
  ];
  const visit = async ([url, id, type, ask]) => {
    const { ctx, page } = await open(w, h, { cv: false });
    await page.goto(`${SITE}${url}`, { waitUntil: "networkidle" });
    const card = page.locator(`[data-pro-card='${id}']`);
    await card.waitFor({ timeout: 15000 });
    check((await page.locator("[data-pro-card]").count()) === 1 && (await card.count()) === 1, `www ${url} @${w}: one Pro card`);
    const words = await card.innerText();
    check(/first (one|fitted CV|tailored CV)( is free|\.)|not to add anything/i.test(words) && /Made-up example/.test(words) && (OPEN || /Launching soon/.test(words)) && (!ask || words.includes(ask)), `www ${url} @${w}: it says free, made up and launching soon`, words);
    await card.scrollIntoViewIfNeeded();
    await noSideScroll(page, `www ${url} @${w}`);
    await inType(page, `www ${url} @${w}`, `[data-pro-card='${id}']`);
    await axe(page, `www ${url} @${w}, card`, `[data-pro-card='${id}']`);
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await card.screenshot({ path: path.join(SHOTS, `www-card-${id}${url.replace(/\W+/g, "-")}-${w}.png`) });
    }
    let ev = [];
    for (let i = 0; i < 25 && !ev.some((e) => e.event === "pro_view"); i++) {
      await page.waitForTimeout(200);
      ev = await events(page);
    }
    check(ev.filter((e) => e.event === "pro_view" && e.surface === id && e.page_type === type).length === 1 && ev.every((e) => Object.keys(e).length === 3), `www ${url} @${w}: counted once, with the kind of page`, ev);
    await ctx.close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let next; (next = places.shift()); ) await visit(next);
  }));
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
    await inType(page, `JD Match @${w}, card`, "[data-pro-card='jd_match_result']");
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
    check((await card.count()) === 1 && /first one is free/i.test(await card.innerText()), `checker report @${w}: the Pro card`);
    check(await page.locator("[data-pro-link='nav']").isVisible(), `checker report @${w}: the Pro link`);
    await card.scrollIntoViewIfNeeded();
    await noSideScroll(page, `checker report @${w}`);
    await inType(page, `checker report @${w}, card`, "[data-pro-card='checker_report']");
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
  const tall = (await review.boundingBox()).height;
  check(tall <= 300, `builder Review @${w}: the card is quiet in size too`, String(tall));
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
  await inType(page, `after a download @${w}, line`, "[data-pro-card='post_download']");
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
      for (let i = 0; i < 25 && !(await tab.getByLabel("Job description").inputValue()); i++) await tab.waitForTimeout(200);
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

// Laptop and phone side by side: each opens browsers of its own and shares nothing.
await Promise.all([[1280, 900], [390, 844]].flatMap(([w, h]) => [
  proPage(APP, "app", w, h).then(() => (SITE ? proPage(SITE, "www", w, h) : undefined)),
  app(w, h),
  SITE ? home(w, h).then(() => siteCards(w, h)) : undefined,
]));

// Less motion asked for, and no script at all: the picture is lit as it is sent.
for (const [label, options] of [["less motion", { reducedMotion: "reduce" }], ["no script", { javaScriptEnabled: false }]]) {
  for (const [url, base] of [["/pro", APP], ...(SITE ? [["/", SITE], ["/pro", SITE]] : [])]) {
    const ctx = await browser.newContext({ viewport: url === "/" ? { width: 1280, height: 900 } : { width: 390, height: 844 }, ...options });
    await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|_vercel/, (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto(`${base}${url}`, { waitUntil: "load" });
    if (options.javaScriptEnabled === false) {
      const html = await page.content();
      check(/data-pro-loom/.test(html) && !/data-light="wait"/.test(html) && /<mark/.test(html), `${base}${url}, ${label}: the whole picture is in the page`);
    } else {
      await page.locator("[data-pro-loom]").scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.closest("[data-pro-loom]")).length);
      check(moving === 0, `${base}${url}, ${label}: nothing in the picture moves`, String(moving));
    }
    await ctx.close();
  }
}

// A first visit on a phone: the button that stays in reach waits for the cookie banner.
for (const base of [APP, SITE].filter(Boolean)) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|_vercel/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${base}/pro`, { waitUntil: "networkidle" });
  await page.locator("#packs-title").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(700);
  const banner = page.getByRole("region", { name: "Cookie settings" });
  if (await banner.count()) {
    check((await page.locator("[data-pro-sticky]").count()) === 0, `${base}/pro @390, first visit: no second bar above the cookie banner`);
    await shot(page, `${base === APP ? "app" : "www"}-pro-390-banner`);
    await banner.getByRole("button").first().click();
    check(await page.locator("[data-pro-sticky]").waitFor({ timeout: 3000 }).then(() => true, () => false), `${base}/pro @390, first visit: it comes when the banner is answered, without a scroll`);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(200);
    check(!(await page.locator("[data-pro-sticky]").isVisible()), `${base}/pro, phone held sideways: no bar`);
  } else console.log(`SKIP  ${base}/pro: no cookie banner in this build (NEXT_PUBLIC_GTM_ID)`);
  await ctx.close();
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
      await inType(page, name, "footer");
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

// The narrowest phones (2026-12-23): a button held to one line pushed the home page sideways at 344px and below.
// The page has to fit by itself: cutting it off with overflow on the page does not count.
if (SITE) {
  await Promise.all([320, 344, 360].map(async (w) => {
    const { ctx, page } = await open(w, 800, { cv: false });
    for (const url of ["/", "/pro", "/templates", "/resume-checker", "/jd-match", "/free-cv-maker-dubai", "/about"]) {
      const name = `www ${url} @${w}`;
      await page.goto(`${SITE}${url}`, { waitUntil: "networkidle" });
      await noSideScroll(page, name);
      const cut = await page.evaluate(() => [document.documentElement, document.body].map((e) => getComputedStyle(e).overflowX).filter((o) => o !== "visible"));
      check(cut.length === 0, `${name}: the page is not cut off to fit`, cut);
      const wide = await page.locator("main [data-event='cta_click']").evaluateAll((els) => els.filter((e) => {
        const r = e.getBoundingClientRect(), box = e.parentElement.getBoundingClientRect();
        // In a row that scrolls sideways by itself (the template cards) the next card may stand outside the screen.
        let row = e.parentElement;
        while (row && !(row.scrollWidth > row.clientWidth && /auto|scroll/.test(getComputedStyle(row).overflowX))) row = row.parentElement;
        return r.width > 0 && (r.right > box.right + 0.5 || (!row && (r.left < -0.5 || r.right > innerWidth + 0.5)));
      }).map((e) => e.textContent));
      check(wide.length === 0, `${name}: no button is wider than the place it stands in`, wide);
    }
    await ctx.close();
  }));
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
