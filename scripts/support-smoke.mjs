// Browser check of the tip link (24 Dec 2026): where it is, how often, and
// where it is not. Real downloads in the builder; Ko-fi itself is never opened.
//
//   SMOKE_BASE=http://localhost:3241 SMOKE_SITE=http://localhost:3411 npm run smoke:support
//   SMOKE_OPEN=1 when both builds have Pro on sale. SMOKE_SHOTS=<folder> keeps pictures.
import fs from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const APP = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SITE = process.env.SMOKE_SITE;
const OPEN = process.env.SMOKE_OPEN === "1";
const SHOTS = process.env.SMOKE_SHOTS;
const KOFI = "https://ko-fi.com/makemycv_ae";
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
let passed = 0, failed = 0;
const check = (ok, label, detail = "") => { if (ok) passed++; else failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const context = async (width, height) => {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, reducedMotion: "reduce" });
  await ctx.addCookies([APP, SITE].filter(Boolean).map((url) => ({ name: "mmcv_consent", value: "denied", url })));
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts|ko-fi\.com/, (r) => r.abort());
  return ctx;
};
/** A few pages at a time: twenty at once starve a local server, and whatever else is using it. */
const few = async (list, fn) => { for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(fn)); };
const shot = async (target, name, opts = {}) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await target.screenshot({ path: `${SHOTS}/${name}.png`, ...opts }); } };
const axe = async (page, scope) => { await page.addScriptTag({ path: axePath }); return page.evaluate(async (s) => (await window.axe.run(s, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`), scope); };
const tips = (page) => page.evaluate(() => (window.dataLayer ?? []).filter((e) => e?.event === "tip_click").map((e) => Object.fromEntries(Object.entries(e).filter(([k, v]) => v !== undefined && !k.startsWith("gtm")))));
/** Presses the link without leaving the page. */
const press = (link) => link.evaluate((a) => { a.addEventListener("click", (e) => e.preventDefault(), { once: true }); a.click(); });

async function builder(w, h) {
  const ctx = await context(w, h);
  const page = await ctx.newPage();
  await page.goto(`${APP}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  await page.getByPlaceholder("e.g. Muhammad").fill("Sana", { timeout: 30000 });
  await page.getByPlaceholder("e.g. Al-Rashidi").fill("Ali");
  await page.getByPlaceholder("e.g. yourname@email.com").fill("sana.ali@example.test");
  await page.waitForTimeout(1200);
  const card = page.locator("[data-download-support-card]");
  const download = async () => {
    await page.goto(`${APP}/builder?step=review`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("review-check-cv").waitFor({ timeout: 30000 });
    const file = page.waitForEvent("download", { timeout: 60000 });
    await page.getByRole("button", { name: "Download" }).first().click();
    await page.getByRole("button", { name: /Export anyway|Download anyway/ }).first().click({ timeout: 6000 }).catch(() => {});
    const name = (await file).suggestedFilename();
    await card.waitFor({ timeout: 20000 });
    await page.waitForTimeout(300);
    return { name, tip: await card.locator("[data-support-link]").count(), pro: await card.locator("a[href*='/pro'], [data-next-step-featured]").count(), dialogs: await page.locator("[role=dialog]:visible").count() };
  };
  const first = await download();
  check(first.name === "CV_Sana_Ali.pdf" && first.tip === 0, `builder @${w}: the first download works and asks for no tip`, first);
  const second = await download();
  check(second.tip === 1 && second.pro === 0 && second.dialogs === 0, `builder @${w}: the second has the link once, no Pro offer beside it, nothing on top`, second);
  const link = card.locator("[data-support-link]");
  const line = (await card.locator("[data-support-line]").innerText()).replace(/\s+/g, " ").trim();
  check(line.startsWith("Tips help cover hosting and AI. Free stays free. Support the free builder"), `builder @${w}: its words`, line);
  check((await link.getAttribute("href")) === KOFI && (await link.getAttribute("target")) === "_blank" && /noopener/.test((await link.getAttribute("rel")) ?? ""), `builder @${w}: it opens Ko-fi in a new tab`);
  const bad = await axe(page, "[data-download-support-card]");
  check(bad.length === 0, `builder @${w}: the card passes axe`, bad);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `builder @${w}: nothing wider than the screen`);
  await shot(page, `download-${w}`);
  await press(link);
  const sent = await tips(page);
  check(sent.length === 1 && sent[0].rail === "kofi" && sent[0].context === "post_export" && Object.keys(sent[0]).length === 3, `builder @${w}: one tip_click, with its place and nothing else`, sent);
  const later = [await download(), await download()];
  check(later.every((d) => d.tip === 0 && d.name === first.name), `builder @${w}: the third and the fourth download do not ask again`, later);
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem("mmcv_export_asks")); r.supportAt -= 31 * 86400000; localStorage.setItem("mmcv_export_asks", JSON.stringify(r)); });
  const month = [await download(), await download()];
  check(month[0].tip === 0 && month[1].tip === 1, `builder @${w}: a month later it is offered once more`, month);
  const foot = page.locator('.ff-support-footer [data-support-link="footer"]');
  check((await foot.count()) === 1 && (await foot.getAttribute("href")) === KOFI, `builder @${w}: one quiet link at the foot of the form`);
  await shot(page.locator(".ff-support-footer"), `builder-footer-${w}`);
  await ctx.close();
}

async function pages(w, h) {
  const ctx = await context(w, h);
  const visit = async (url) => { const page = await ctx.newPage(); const res = await page.goto(url, { waitUntil: "load" }); return { page, status: res.status() }; };
  const asks = (page) => page.evaluate(() => [...document.querySelectorAll("a")].filter((a) => /ko-fi\.com|paypal\.me|\/support$/.test(a.href)).map((a) => a.dataset.supportLink ?? `${new URL(a.href).host.replace(/^www\./, "")}${new URL(a.href).pathname}`));
  // Nothing that sells, on either side, asks for a tip.
  const none = [`${APP}/pro`, `${APP}/jd-match`, `${APP}/cover-letter`, `${APP}/linkedin-message`, `${APP}/resume-checker`, ...(OPEN ? [`${APP}/credits`, `${APP}/dashboard`] : [])];
  if (SITE) none.push(`${SITE}/pro`, `${SITE}/human-cv-review`, ...(OPEN ? [`${SITE}/terms`, `${SITE}/refunds`] : []));
  await few(none, async (url) => {
    const { page, status } = await visit(url);
    await page.waitForTimeout(600);
    const got = await asks(page);
    check(status === 200 && got.length === 0, `${url.replace(/^https?:\/\//, "")} @${w}: no tip link`, { status, got });
    await page.close();
  });
  if (SITE) {
    // A missing address has the prebuilt 404 page: its footer must not change under React.
    await few(["/credits", "/dashboard", "/pro/missing", "/nope", ...(OPEN ? [] : ["/terms", "/refunds"])], async (path) => {
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
      const res = await page.goto(SITE + path, { waitUntil: "load" });
      await page.waitForTimeout(800);
      check(res.status() === 404 && errors.length === 0, `www ${path} @${w}: a clean 404`, { status: res.status(), errors });
      await page.close();
    });
    for (const [query, tip] of [["", true], ["?subscribed=1", false], ["?subscribed=expired", false], ["?unsubscribed=1", false]]) {
      const { page } = await visit(`${SITE}/thanks${query}`);
      await page.waitForTimeout(500);
      const said = /Your tip helps/.test(await page.locator("main").innerText());
      check(said === tip, `www /thanks${query} @${w}: ${tip ? "thanks for the tip" : "no word of a tip nobody gave"}`, said);
      await page.close();
    }
    const plain = ["footer", "/support"];
    for (const [path, want] of [["/", [...plain, "kofi"]], ["/about", [...plain, "about", "/support"]], ["/resume-checker", plain], ["/blog", plain], ["/jd-match", plain]]) {
      const { page } = await visit(SITE + path);
      const got = (await asks(page)).map((a) => (a.startsWith("ko-fi") ? "kofi" : a.replace(/^[^/]*(?=\/support)/, "")));
      check([...got].sort().join() === [...want].sort().join(), `www ${path} @${w}: the footer's links${want.length > 2 ? " and the page's own" : ""}, no more`, got);
      if (path === "/" ) {
        const q = page.locator("[data-supporter]");
        check(/Helped me to create an ATS compliant CV\.[\s\S]*Mohamed Shazin, supporter\./.test(await q.innerText()) && (await q.locator("a").getAttribute("href")) === KOFI, `www / @${w}: Mohamed Shazin's message, name and link`);
        await q.scrollIntoViewIfNeeded();
        await shot(q, `quote-${w}`);
        const foot = page.locator('footer [data-support-link="footer"]');
        await foot.scrollIntoViewIfNeeded();
        await page.waitForTimeout(3500); // the click listener loads when the page is idle
        await press(foot);
        const sent = await tips(page);
        check(sent.length === 1 && sent[0].rail === "kofi" && sent[0].context === "footer" && Object.keys(sent[0]).length === 3, `www / @${w}: one tip_click with context=footer`, sent);
        const bad = await axe(page, "footer");
        check(bad.length === 0, `www / @${w}: the footer passes axe`, bad);
        await shot(page.locator("footer"), `footer-${w}`);
      }
      if (path === "/about") {
        const a = page.locator('[data-support-link="about"]');
        await a.scrollIntoViewIfNeeded();
        await page.waitForTimeout(3500);
        await press(a);
        const sent = await tips(page);
        check(sent.length === 1 && sent[0].context === "about", `www /about @${w}: one tip_click with context=about`, sent);
        const bad = await axe(page, "main");
        check(bad.length === 0, `www /about @${w}: the page passes axe`, bad);
        await shot(page.locator("div:has(> h2:text-is('How it is free')), section:has(h2:text-is('How it is free'))").last(), `about-${w}`);
      }
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `www ${path} @${w}: nothing wider than the screen`);
      await page.close();
    }
    // Going from a free page to /pro without a reload: the footer follows.
    const { page } = await visit(`${SITE}/about`);
    await page.locator("footer a[href='/pro']").click();
    await page.waitForURL(/\/pro$/);
    await page.waitForTimeout(500);
    check((await asks(page)).length === 0, `www @${w}: from /about to /pro by the menu, the tip links go`, await asks(page));
  }
  await ctx.close();
}

await Promise.all([builder(1440, 900), builder(390, 844), pages(1440, 900), pages(390, 844)]);
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
