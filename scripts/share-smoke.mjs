// Browser check of the share-first card (2026-12): after a download the card
// leads with Open / WhatsApp / Email / Copy, the support line comes after,
// and "Check this CV" walks the PDF to the checker, which asks first.
// Laptop and a 390px phone, with the fallbacks: no native share, native
// share present, a refused clipboard, a blocked new tab.
//
// Needs a production build running:
//   SMOKE_BASE=http://localhost:3273 npm run smoke:share
//   SMOKE_SHOTS=<folder> keeps pictures.

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
// The tallest the post-download card may be on a phone, not counting its support line. SMOKE_CARD_MAX overrides it (to see the check fail).
const CARD_MAX = Number(process.env.SMOKE_CARD_MAX ?? 412);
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
const RECRUITER = "Hello, I would like to apply for the [job title] role. My CV is attached. I am happy to send anything else you need. Thank you.";

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

async function open(width, height, { nativeShare = false, clipboard = true, popups = true } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    acceptDownloads: true,
    permissions: clipboard ? ["clipboard-read", "clipboard-write"] : [],
  });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts/, (r) => r.abort());
  const parseBodies = [];
  await ctx.route("**/api/resume-checker/parse", async (route) => {
    parseBodies.push(route.request().postData() ?? "");
    await route.fulfill({ status: 503, json: { error: "This feature is temporarily unavailable. Please try again later." } });
  });
  await ctx.addInitScript(({ nativeShare, clipboard, popups }) => {
    if (nativeShare) {
      navigator.canShare = () => true;
      navigator.share = async (d) => { window.__shared = { files: (d.files ?? []).length, name: d.files?.[0]?.name, text: d.text }; };
    } else {
      try { delete Navigator.prototype.canShare; } catch { /* not there */ }
      navigator.canShare = undefined;
    }
    if (!clipboard) Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) }, configurable: true });
    if (!popups) window.open = () => null;
  }, { nativeShare, clipboard, popups });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => check(false, `page error @${width}`, String(e).slice(0, 160)));
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  await page.getByPlaceholder("e.g. Muhammad").waitFor({ timeout: 30000 });
  await page.getByPlaceholder("e.g. Muhammad").fill("Sana");
  await page.getByPlaceholder("e.g. Al-Rashidi").fill("Ali");
  await page.getByPlaceholder("e.g. yourname@email.com").fill("sana.ali@example.test");
  // Enough made-up content for a CV the checker will read (it turns away
  // a file with under 200 characters of text), then straight to Review.
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      try {
        const v = JSON.parse(localStorage.getItem(key));
        const cv = v && v.personal ? v : v && v.data && v.data.personal ? v.data : null;
        if (!cv) continue;
        cv.personal.headline = "Sales Associate";
        cv.personal.summary = "Sales associate with four years on the shop floor in Dubai malls, looking after customers, the till and daily stock counts for a team of six.";
        cv.experience = [{ ...(cv.experience?.[0] ?? {}), id: "x1", role: "Sales Associate", company: "Qantara Malls", location: "Dubai", startDate: "Mar 2021", endDate: "", isCurrent: true, bullets: ["Served customers on the shop floor and at the till", "Counted stock every evening and reported gaps to the store manager"] }];
        cv.education = [{ ...(cv.education?.[0] ?? {}), id: "e1", degree: "BBA", school: "Sidra Valley University", startDate: "2015", endDate: "2019" }];
        cv.skills = ["Customer service", "POS systems", "Stock counts"].map((name, i) => ({ id: `s${i}`, name }));
        localStorage.setItem(key, JSON.stringify(v));
      } catch { /* not ours */ }
    }
  });
  await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("review-check-cv").waitFor({ timeout: 30000 });
  await page.waitForTimeout(500);
  return { ctx, page, parseBodies };
}

/** Press Download and get past the "still missing" dialog. Returns the saved file's name. */
async function download(page) {
  const dl = page.waitForEvent("download", { timeout: 60000 });
  await page.getByRole("button", { name: "Download" }).first().click();
  const anyway = page.getByRole("button", { name: /Export anyway|Download anyway/ });
  await anyway.first().click({ timeout: 8000 }).catch(() => {});
  const d = await dl;
  await page.locator("[data-download-support-card]").waitFor({ timeout: 20000 });
  return d.suggestedFilename();
}
const pushes = (page) => page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "cta_click" && String(e.cta_id).startsWith("post_export")).map((e) => e.cta_id));

for (const [width, height, tag] of [[1440, 900, "desktop"], [390, 844, "390px"]]) {
  // ── The card, without native share ─────────────────────────────────────
  {
    const { ctx, page } = await open(width, height);
    const filename = await download(page);
    check(filename === "CV_Sana_Ali.pdf", `${tag}: the file still downloads, under its usual name`, filename);
    const card = page.locator("[data-download-support-card]");
    const order = await card.evaluate((el) => {
      const pos = (sel) => { const n = el.querySelector(sel); return n ? n.getBoundingClientRect().top : -1; };
      return { confirm: pos("[data-download-confirmation]"), share: pos('[data-testid="share-row"]'), support: pos("[data-support-line]") };
    });
    check(order.confirm >= 0 && order.share > order.confirm && order.support > order.share, `${tag}: the card says it downloaded, then the share row, then the support line`, JSON.stringify(order));
    // How much of a phone the card takes (2026-12-21). The support line is
    // one of two sentences and they wrap differently ("buy us a karak" is
    // one line at 390px, the paid-review sentence two), so the limit is on
    // everything ELSE: the card without that line is at most CARD_MAX tall.
    // Measured at 390px, signed out, first export, after the trim of 21 Dec:
    // 403px on a local build, 402px on production; 427px before the trim.
    if (width < 600) {
      const size = await card.evaluate((el) => ({ card: Math.round(el.getBoundingClientRect().height), support: Math.round(el.querySelector("[data-support-line]")?.getBoundingClientRect().height ?? 0), shareActions: el.querySelectorAll("[data-share]").length }));
      check(size.card - size.support <= CARD_MAX, `${tag}: the card without its support line is at most ${CARD_MAX}px tall`, JSON.stringify(size));
      check(size.shareActions >= 5, `${tag}: and it still has its share actions (${size.shareActions})`);
    }
    const labels = (await page.getByTestId("share-row").locator("[data-share]").allInnerTexts()).map((t) => t.trim());
    check(labels.join("|") === "Open CV|WhatsApp|Email|Copy recruiter message|Copy cover note|Tailor for a job", `${tag}: Open CV, WhatsApp, Email, the two copy buttons, Tailor for a job, in that order`, labels.join("|"));
    check((await page.getByTestId("share-row").locator('[data-share="file"]').count()) === 0, `${tag}: no "Share file" where the browser cannot share files`);
    const sizes = await page.getByTestId("share-row").locator("[data-share]").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    check(sizes.every((h) => h >= 44), `${tag}: every share button is at least 44px tall`, sizes.join());
    const wa = await page.locator('[data-share="whatsapp"]').getAttribute("href");
    const mail = await page.locator('[data-share="email"]').getAttribute("href");
    const text = new URL(wa).searchParams.get("text");
    check(wa.startsWith("https://wa.me/?text=") && text === "Hello, please find my CV attached: CV_Sana_Ali.pdf", `${tag}: WhatsApp opens with one line that names the file`, wa);
    check(mail.startsWith("mailto:?subject=") && decodeURIComponent(mail).includes("CV_Sana_Ali.pdf") && !mail.includes("@"), `${tag}: Email opens a draft with no recipient`, mail);
    check(!/sana\.ali|example\.test/.test(wa + mail), `${tag}: no email address or other CV detail in either link`);
    check(/Attach it from your Downloads/.test(await page.getByTestId("share-help").innerText()), `${tag}: the line under the buttons says to attach the file`);
    await shot(page, `01-${tag}-card`);

    const popup = page.waitForEvent("popup", { timeout: 8000 }).catch(() => null);
    await page.locator('[data-share="open"]').click();
    const tab = await popup;
    check(Boolean(tab) && /^blob:/.test(tab?.url() ?? ""), `${tag}: Open CV opens the file in a new tab`, tab?.url() ?? "no tab");
    await tab?.close().catch(() => {});

    await page.locator('[data-share="copy-recruiter"]').click();
    await page.getByRole("button", { name: "Copied" }).waitFor({ timeout: 3000 }).catch(() => {});
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
    check(clip === RECRUITER, `${tag}: Copy recruiter message puts the note on the clipboard`, String(clip).slice(0, 80));
    await page.locator('[data-share="copy-cover"]').click();
    const clip2 = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    check(/Dear Hiring Manager/.test(clip2) && /\[job title\]/.test(clip2.replace(/\r/g, "")), `${tag}: Copy cover note does the same`);
    check((await page.locator('[data-share="tailor"]').getAttribute("href")) === "/jd-match", `${tag}: Tailor for a job goes to JD Match, where the CV already is`);
    check((await page.getByTestId("email-my-cv").count()) === 0, `${tag}: "Email me this CV" is not drawn (its switch is off)`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${tag}: nothing wider than the screen`);
    const ids = await pushes(page);
    check(["post_export_open", "post_export_copy_recruiter", "post_export_copy_cover"].every((i) => ids.includes(i)), `${tag}: each tap is counted as a word`, ids.join());
    check(!/Sana|Ali\b|example\.test|Hiring Manager/.test(JSON.stringify(await page.evaluate(() => window.dataLayer ?? []))), `${tag}: no name, address or message text in any analytics push`);
    await card.getByRole("button", { name: "Dismiss" }).click();
    check((await page.locator("[data-download-support-card]").count()) === 0, `${tag}: the card can be dismissed`);
    await ctx.close();
  }

  // ── Fallbacks ──────────────────────────────────────────────────────────
  {
    const { ctx, page } = await open(width, height, { nativeShare: true, clipboard: false, popups: false });
    await download(page);
    const share = page.locator('[data-share="file"]');
    check((await share.count()) === 1, `${tag}: where the browser can share files, "Share file" is offered`);
    await share.click();
    const shared = await page.evaluate(() => window.__shared);
    check(shared?.files === 1 && shared?.name === "CV_Sana_Ali.pdf", `${tag}: it hands the CV file itself to the share sheet`, JSON.stringify(shared));
    await page.locator('[data-share="copy-recruiter"]').click();
    const manual = page.getByTestId("share-manual-copy");
    await manual.waitFor({ timeout: 3000 }).catch(() => {});
    check((await manual.locator("textarea").inputValue().catch(() => "")) === RECRUITER, `${tag}: a refused clipboard shows the text to copy by hand`);
    await page.locator('[data-share="open"]').click();
    check(/blocked the new tab/.test(await page.getByTestId("share-note").innerText()), `${tag}: a blocked new tab is said, not ignored`);
    await shot(page, `02-${tag}-fallbacks`);
    await ctx.close();
  }

  // ── Check this CV ──────────────────────────────────────────────────────
  {
    const { ctx, page, parseBodies } = await open(width, height);
    await page.getByTestId("review-check-cv").scrollIntoViewIfNeeded();
    await page.getByTestId("review-check-cv").click();
    await page.waitForURL(/\/resume-checker/, { timeout: 60000 });
    const handed = page.getByTestId("checker-handed-cv");
    await handed.waitFor({ timeout: 20000 });
    check(/CV_Sana_Ali\.pdf/.test(await handed.innerText()) && /sends that text to our AI service/.test(await handed.innerText()), `${tag}: the checker shows the CV from the builder and says what checking sends`);
    await page.waitForTimeout(1200);
    check(parseBodies.length === 0, `${tag}: nothing is sent before the person presses the button`);
    await shot(page, `03-${tag}-checker-handed`);
    await handed.getByRole("button", { name: "Check this CV" }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid="checker-handed-cv"]') === null, null, { timeout: 5000 }).catch(() => {});
    for (let i = 0; i < 40 && parseBodies.length === 0; i++) await page.waitForTimeout(500);
    const body = parseBodies[0] ? JSON.parse(parseBodies[0]) : null;
    check(Boolean(body) && /Sana/.test(body.rawText ?? "") && Object.keys(body).sort().join() === "fileName,rawText", `${tag}: after the press, the same request an upload makes (text and file name)`, parseBodies[0]?.slice(0, 80) ?? "no request");

    // Turned down: the file is gone and the usual upload box is what is left.
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("review-check-cv").waitFor({ timeout: 30000 });
    await page.getByTestId("review-check-cv").click();
    await page.waitForURL(/\/resume-checker/, { timeout: 60000 });
    await page.getByTestId("checker-handed-cv").getByRole("button", { name: "Use another file" }).click();
    check((await page.getByTestId("checker-handed-cv").count()) === 0 && parseBodies.length === 1, `${tag}: "Use another file" drops it and sends nothing`);
    await ctx.close();
  }
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
