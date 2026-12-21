// Pro accounts smoke (2026-12-07).
//
// Drives sign-in by email code, the move of saved applications into the
// account, sign-out, "Start a new CV" and "Delete account" in a real browser
// against a PRODUCTION build. The database and the email service are
// scripts/mock-account-backend.mjs: no real service is called and nothing
// leaves the machine.
//
// The feature sits behind NEXT_PUBLIC_PRO_ACCOUNTS (and needs the application
// pack), both inlined at build time:
//
//   npx tsc -p tsconfig.test.json && node scripts/mock-account-backend.mjs
//   NEXT_PUBLIC_APPLICATION_PACK=1 NEXT_PUBLIC_PRO_ACCOUNTS=1 npm run build
//   node --env-file=.env.smoke.local node_modules/next/dist/bin/next start -p 3221
//   npm run smoke:account                              (flag on: the flows)
//
//   NEXT_PUBLIC_APPLICATION_PACK=1 npm run build       (accounts off)
//   node --env-file=.env.smoke.local node_modules/next/dist/bin/next start -p 3221
//   SMOKE_ACCOUNTS=off npm run smoke:account           (nothing of it shows)
//
// `.env.smoke.local` (git-ignored) holds four variables that point the app at
// the mock; they are listed at the top of the mock. SMOKE_BASE is
// http://localhost:3221 and SMOKE_MOCK is http://localhost:4546 by default.
//
// Without a rate-limit store the app falls back to three requests an hour per
// caller (lib/server/spendGuard.ts), so every browser here says it comes from
// its own address and each flow stays inside three sign-in requests and three
// writes per person. Start the server fresh for each run.
//
// What the flag-on run checks: the entry and the notice above the button;
// that nothing is sent before the button is pressed; a bad address, a wrong
// code and the right one; the cookie (HttpOnly, Secure, SameSite=Lax,
// invisible to scripts); that what was in the browser is now in the account
// and no longer in the browser, without a photo; rename, download and delete
// against the account; the list on a second "device" with no CV; sign-out,
// also one the server never hears (no connection);
// "Start a new CV" ending the session; "Delete account" removing every row;
// the analytics events (no address, no code); requests from another origin
// being refused; no sideways scroll at 375px; and axe on every state.
//
// Deliberately NOT a `test:*` script: `npm test` must stay runnable without a
// server or a browser. Uses the installed Google Chrome when present.

import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3221";
const MOCK = process.env.SMOKE_MOCK ?? "http://localhost:4546";
const FLAG_ON = (process.env.SMOKE_ACCOUNTS ?? "on") !== "off";
const RUN = Date.now().toString(36);
const failures = [];
const ok = (label) => console.log(`PASS  ${label}`);
const fail = (label, detail) => {
  failures.push(label);
  console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
};
const check = (cond, label, detail) => (cond ? ok(label) : fail(label, typeof detail === "function" ? detail() : detail));

async function launch() {
  try {
    return await chromium.launch({ channel: "chrome" });
  } catch {
    return await chromium.launch();
  }
}

const CV = {
  version: 3,
  personal: {
    firstName: "Pack",
    lastName: "Smoke",
    headline: "Accountant",
    email: "pack.smoke@example.com",
    phone: "+971 50 000 0000",
    location: "Dubai, UAE",
    website: "",
    linkedin: "",
    summary: "Accountant with 6 years in UAE trading companies.",
    visaStatus: "Employment visa",
    availability: "30 days notice",
  },
  experience: [
    {
      id: "role-1",
      company: "Example Trading LLC",
      role: "Accountant",
      location: "Dubai",
      startDate: "Mar 2021",
      endDate: "",
      isCurrent: true,
      bullets: ["Prepare monthly management accounts for two entities.", "File quarterly VAT returns."],
    },
  ],
  education: [
    { id: "edu-1", school: "Example University", degree: "Bachelor of Commerce", field: "", startDate: "2014", endDate: "2018" },
  ],
  skills: ["Microsoft Excel", "VAT Returns", "Month-end Close"].map((name, i) => ({ id: `skill-${i + 1}`, name, level: "intermediate" })),
  languages: [{ id: "lang-1", name: "English", level: "professional" }],
  certifications: [],
  projects: [],
  settings: { templateId: "classic" },
};
const JOB_TEXT = "Senior Accountant, Example Distribution LLC, Dubai. You will own the month-end close and the VAT returns.";
const APPLICATIONS_KEY = "makemycv:applications";
const application = (id, title, day) => ({
  id,
  createdAt: `2026-12-0${day}T08:00:00.000Z`,
  title,
  jobText: JOB_TEXT,
  changes: 4,
  cv: CV,
});
const seeded = (...items) => JSON.stringify({ v: 1, items });
const TINY_PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/* ─── The mock ────────────────────────────────────────────────────────────── */

const mock = async (what) => (await fetch(`${MOCK}/__${what}`)).json();
const emailsTo = async (address) => (await mock("emails")).filter((e) => e.to?.[0] === address);
const codeFor = async (address) => {
  const mine = await emailsTo(address);
  return /^(\d{6}) is your MakeMyCV sign-in code$/.exec(mine[mine.length - 1]?.subject ?? "")?.[1] ?? null;
};
const userRow = async (address) => (await mock("tables")).pro_users.find((u) => u.email === address) ?? null;
const rowsOf = async (table, userId) => (await mock("tables"))[table].filter((r) => r.user_id === userId);

/* ─── The browser ─────────────────────────────────────────────────────────── */

const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

async function axe(page, label) {
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
  await page.waitForTimeout(150);
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () => {
    const r = await window.axe.run({ exclude: [["[inert]"], [".cv-print"]] }, { resultTypes: ["violations"] });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      n: v.nodes.length,
      target: v.nodes[0]?.target?.[0] ?? "",
      why: (v.nodes[0]?.any?.[0]?.message ?? "").slice(0, 160),
    }));
  });
  const serious = result.filter((v) => v.impact === "serious" || v.impact === "critical");
  if (serious.length === 0) ok(`axe ${label}: no serious/critical violations (${result.length} minor)`);
  else fail(`axe ${label}`, serious.map((v) => `${v.id}[${v.impact}] ×${v.n} ${v.target} (${v.why})`).join("; "));
  await shot(page, label);
}

/** SMOKE_SHOTS=<folder> keeps a picture of the account block at every axe point. */
async function shot(page, label) {
  const dir = process.env.SMOKE_SHOTS;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  const name = label.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  const block = page.locator("[data-saved-applications]").first();
  const target = (await block.count()) > 0 ? block : page.locator("body");
  await target.screenshot({ path: path.join(dir, `${name}.png`) }).catch(() => {});
}

const events = (page) =>
  page.evaluate(() => (window.dataLayer || []).filter((e) => e && typeof e.event === "string").map((e) => ({ ...e })));
const stored = (page, key) => page.evaluate((k) => window.localStorage.getItem(k), key);
const text = async (locator) => ((await locator.textContent()) ?? "").replace(/\s+/g, " ").trim();
const noSidewaysScroll = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const focusedIs = (page, selector) => page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector);

/**
 * A fresh browser at `width` that says it comes from `ip`. `cv` false is a
 * device nobody has built a CV on; `seed` is extra localStorage.
 */
async function open(browser, width, ip, { cv = true, seed = {} } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    acceptDownloads: true,
    extraHTTPHeaders: { "x-forwarded-for": ip },
  });
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|vercel-insights\.com/, (route) =>
    route.abort("blockedbyclient"),
  );
  const page = await ctx.newPage();
  const requests = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) requests.push(`${r.method()} ${u.pathname}`);
  });
  page.on("pageerror", (e) => fail(`page error @${width}`, String(e).slice(0, 160)));
  await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ([data, extra]) => {
      if (data) window.localStorage.setItem("makemycv:data", JSON.stringify(data));
      for (const [k, v] of Object.entries(extra)) window.localStorage.setItem(k, v);
    },
    [cv ? CV : null, seed],
  );
  requests.length = 0;
  await page.reload({ waitUntil: "domcontentloaded" });
  return { ctx, page, requests };
}

const entry = (page, state) => page.locator(`[data-account-entry="${state}"]`);

/** From the closed entry to signed in. Uses one code request and one check. */
async function signIn(page, address) {
  await entry(page, "out").getByRole("button", { name: "Sign in with email" }).click();
  await entry(page, "email").getByLabel("Email address").fill(address);
  await entry(page, "email").getByRole("button", { name: "Email me a code" }).click();
  await entry(page, "code").waitFor({ timeout: 8000 });
  await entry(page, "code").getByLabel("Code from the email").fill((await codeFor(address)) ?? "");
  await entry(page, "code").getByRole("button", { name: "Sign in", exact: true }).click();
  await entry(page, "in").waitFor({ timeout: 8000 });
}

// ── A: a browser with two saved applications signs in ───────────────────────
async function firstDevice(browser, address) {
  const tag = "@1280 first device";
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "account-smoke-"));
  const { ctx, page, requests } = await open(browser, 1280, "10.20.0.1", {
    seed: {
      [APPLICATIONS_KEY]: seeded(application("app-new", "Senior Accountant", 5), application("app-old", "Finance Officer", 2)),
    },
  });
  try {
    const list = page.locator("[data-saved-applications]");
    await entry(page, "out").waitFor({ timeout: 10000 });

    // 1. Signed out: the list is the browser's, and the offer sits under it.
    check((await list.locator("[data-application-row]").count()) === 2, `${tag} the browser's two applications are listed`);
    check(/Saved in this browser only, the latest 12\./.test(await text(list)), `${tag} the list says it is in this browser only`);
    check(
      /These are saved in this browser only\. Sign in to keep them in your account and open them on any device\./.test(
        await text(entry(page, "out")),
      ),
      `${tag} the offer says what signing in would do`,
      () => "",
    );
    check(
      requests.filter((r) => r === "GET /api/account").length === 1 && !requests.some((r) => r.includes("/applications")),
      `${tag} signed out: one question to the server ("who is signed in?") and nothing else`,
      requests.join(", "),
    );
    await axe(page, `${tag} signed out`);

    // 2. The form, and the notice above its button.
    await entry(page, "out").getByRole("button", { name: "Sign in with email" }).click();
    const emailForm = entry(page, "email");
    await emailForm.waitFor({ timeout: 5000 });
    check(await focusedIs(page, 'input[type="email"]'), `${tag} the keyboard lands in the email field`);
    const notice = await text(emailForm.locator("[data-account-disclosure]"));
    check(
      /there is no password/.test(notice) &&
        /stores your email address and your saved applications on our server in the EU/.test(notice) &&
        /without your photo, and the job ad/.test(notice) &&
        /The CV you edit in the builder stays in this browser/.test(notice) &&
        /delete your account and everything in it at any time/.test(notice),
      `${tag} the notice names what is stored, where, and how to undo it`,
      notice,
    );
    check(
      (await emailForm.getByRole("link", { name: "Privacy page" }).getAttribute("href")) === "https://www.makemycv.ae/privacy",
      `${tag} the notice links to the privacy page`,
    );
    await axe(page, `${tag} email step`);

    // 3. A bad address goes nowhere.
    await emailForm.getByLabel("Email address").fill("not-an-address");
    await emailForm.getByRole("button", { name: "Email me a code" }).click();
    await emailForm.getByRole("alert").getByText("Check the email address and try again.").waitFor({ timeout: 3000 });
    check(!requests.some((r) => r.startsWith("POST")), `${tag} a bad address is stopped in the browser: nothing is sent`, requests.join(", "));

    // 4. The code is emailed; the address is tidied.
    await emailForm.getByLabel("Email address").fill(`  ${address.toUpperCase()} `);
    await emailForm.getByRole("button", { name: "Email me a code" }).click();
    const codeForm = entry(page, "code");
    await codeForm.waitFor({ timeout: 8000 });
    check((await text(codeForm)).includes(`We sent a 6-digit code to ${address}. It works for 10 minutes.`), `${tag} the code step names the tidied address`, await text(codeForm));
    check(await focusedIs(page, 'input[autocomplete="one-time-code"]'), `${tag} the keyboard lands in the code field`);
    const mail = await emailsTo(address);
    const code = await codeFor(address);
    check(mail.length === 1 && code !== null, `${tag} one email went to the address, with a six-digit code in its subject`, JSON.stringify(mail.map((m) => m.subject)));
    check(
      !/Pack|Smoke|Accountant/.test(JSON.stringify(mail)),
      `${tag} the email carries nothing from the CV`,
    );
    await axe(page, `${tag} code step`);

    // 5. A wrong code, then the right one.
    const wrong = code === "000000" ? "000001" : "000000";
    await codeForm.getByLabel("Code from the email").fill(wrong);
    await codeForm.getByRole("button", { name: "Sign in", exact: true }).click();
    await codeForm.getByRole("alert").getByText("That code is not right. Check the email and try again.").waitFor({ timeout: 5000 });
    check((await ctx.cookies()).every((c) => c.name !== "mmcv_session"), `${tag} a wrong code signs nobody in`);

    await codeForm.getByLabel("Code from the email").fill(`${code.slice(0, 3)} ${code.slice(3)}`);
    await codeForm.getByRole("button", { name: "Sign in", exact: true }).click();
    const signedIn = entry(page, "in");
    await signedIn.waitFor({ timeout: 8000 });
    check((await text(signedIn.locator("[data-account-email]"))) === `Signed in as ${address}.`, `${tag} signed in, and the page says as whom`);
    check(await focusedIs(page, "[data-account-email]"), `${tag} the keyboard is on that line, not lost with the form`);

    // 6. The cookie.
    const cookie = (await ctx.cookies()).find((c) => c.name === "mmcv_session");
    check(
      Boolean(cookie) && cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax" && cookie.path === "/",
      `${tag} the session cookie is HttpOnly, Secure and SameSite=Lax`,
      JSON.stringify(cookie),
    );
    check(
      !(await page.evaluate(() => document.cookie)).includes("mmcv_session"),
      `${tag} no script on the page can read it`,
    );

    // 7. What was in the browser is in the account, and not in the browser.
    await signedIn.locator("[data-account-status]").getByText("2 applications from this browser are now in your account.").waitFor({ timeout: 8000 });
    check((await stored(page, APPLICATIONS_KEY)) === null, `${tag} the browser's own copy is gone`);
    check((await list.locator("[data-application-row]").count()) === 2, `${tag} the list still shows both`);
    check(/Saved in your account, the latest 30, so you can open them on any device\./.test(await text(list)), `${tag} the list now says it is in the account`);
    const user = await userRow(address);
    const mine = user ? await rowsOf("pro_applications", user.id) : [];
    check(mine.length === 2 && mine.every((r) => r.cv?.personal?.firstName === "Pack"), `${tag} the account holds both, each with its CV`, String(mine.length));
    check(user?.disclosure_version === "2026-12-07", `${tag} the account records which notice was agreed to`, String(user?.disclosure_version));
    const tables = JSON.stringify(await mock("tables"));
    check(!tables.includes(code) && !tables.includes(cookie?.value ?? "x"), `${tag} neither the code nor the cookie's token is stored as it is`);
    const seen = await events(page);
    const names = seen.map((e) => e.event);
    check(
      names.filter((n) => n === "account_code_sent").length === 1 &&
        names.filter((n) => n === "account_signed_in").length === 1 &&
        seen.some((e) => e.event === "cta_click" && e.cta_id === "account_sign_in" && e.cta_location === "applications"),
      `${tag} dataLayer: the click that opened the form, account_code_sent, account_signed_in`,
      names.join(", "),
    );
    check(
      !JSON.stringify(seen).toLowerCase().includes(address) && !JSON.stringify(seen).includes(code),
      `${tag} dataLayer: no address and no code`,
    );
    await axe(page, `${tag} signed in`);

    // 8. Rename, against the account.
    const first = list.locator("[data-application-row]").first();
    const title = first.locator("[data-application-title]");
    await title.fill("Senior Accountant, Example Distribution");
    await title.press("Enter");
    await page.waitForTimeout(700);
    check(
      (await rowsOf("pro_applications", user.id)).some((r) => r.title === "Senior Accountant, Example Distribution"),
      `${tag} a rename reaches the account`,
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await entry(page, "in").waitFor({ timeout: 10000 });
    await list.locator("[data-application-row]").first().waitFor({ timeout: 8000 });
    check(
      (await list.locator("[data-application-title]").first().inputValue()) === "Senior Accountant, Example Distribution" &&
        (await list.locator("[data-application-row]").count()) === 2 &&
        (await stored(page, APPLICATIONS_KEY)) === null,
      `${tag} after a reload the list comes from the account: both rows, the new name, nothing in the browser`,
    );

    // 9. A download of an account application is the page's own download.
    try {
      const [file] = await Promise.all([
        page.waitForEvent("download", { timeout: 45000 }),
        list.locator("[data-application-row]").first().getByRole("button", { name: /^Download CV/ }).click(),
      ]);
      const target = path.join(tmp, file.suggestedFilename());
      await file.saveAs(target);
      check(
        file.suggestedFilename() === "CV_Pack_Smoke.pdf" && fs.statSync(target).size > 1000,
        `${tag} an application from the account downloads as CV_Pack_Smoke.pdf`,
        file.suggestedFilename(),
      );
      const after = await events(page);
      check(
        after.filter((e) => e.event === "cv_export").length === 1 && after.filter((e) => e.event === "application_download").length === 1,
        `${tag} …and is one cv_export, counted by the page's own record`,
      );
    } catch (e) {
      fail(`${tag} download from the account`, String(e).slice(0, 160));
    }

    // 10. Delete, against the account.
    const last = list.locator("[data-application-row]").nth(1);
    await last.getByRole("button", { name: /^Delete,/ }).click();
    await last.getByRole("button", { name: "Delete it" }).click();
    await page.waitForTimeout(700);
    check((await list.locator("[data-application-row]").count()) === 1, `${tag} a delete removes the row`);
    check((await rowsOf("pro_applications", user.id)).length === 1, `${tag} …and the record in the account`);

    // 11. Sign out.
    await page.reload({ waitUntil: "domcontentloaded" });
    await entry(page, "in").waitFor({ timeout: 10000 });
    await entry(page, "in").getByRole("button", { name: "Sign out" }).click();
    await entry(page, "out").waitFor({ timeout: 8000 });
    check((await ctx.cookies()).every((c) => c.name !== "mmcv_session"), `${tag} signing out clears the cookie`);
    check((await rowsOf("pro_sessions", user.id)).length === 0, `${tag} …and ends the session on the server`);
    check(
      (await page.locator("[data-application-row]").count()) === 0 &&
        /Saved applications on another device\? Sign in to see them here\./.test(await text(entry(page, "out"))),
      `${tag} the account's applications leave the page with the session`,
    );
    check((await rowsOf("pro_applications", user.id)).length === 1, `${tag} …and stay in the account`);
    check(await focusedIs(page, "[data-account-open]"), `${tag} the keyboard is on "Sign in with email"`);
    await page.reload({ waitUntil: "domcontentloaded" });
    await entry(page, "out").waitFor({ timeout: 10000 });
    ok(`${tag} a reload is still signed out`);
    await axe(page, `${tag} signed out, nothing in this browser`);
  } catch (e) {
    fail(`${tag} flow`, String(e).slice(0, 300));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  await ctx.close();
}

// ── B: the same person on a phone that has never seen their CV ──────────────
async function secondDevice(browser, address) {
  const tag = "@375 second device";
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "account-smoke-"));
  const { ctx, page } = await open(browser, 375, "10.20.0.2", { cv: false });
  try {
    await page.getByRole("heading", { name: "Match your CV to a job ad" }).waitFor({ timeout: 10000 });
    await entry(page, "out").waitFor({ timeout: 10000 });
    check(
      (await page.locator('[data-saved-applications="account-only"]').count()) === 1 &&
        /Saved applications on another device\? Sign in to see them here\./.test(await text(entry(page, "out"))),
      `${tag} with no CV in this browser, the way in to an account is under the guide`,
    );
    check(await noSidewaysScroll(page), `${tag} no sideways scroll, signed out`);
    await axe(page, `${tag} signed out`);

    await signIn(page, address);
    const list = page.locator("[data-saved-applications]");
    await list.locator("[data-application-row]").first().waitFor({ timeout: 8000 });
    check(
      (await list.locator("[data-application-row]").count()) === 1 &&
        (await list.locator("[data-application-title]").first().inputValue()) === "Senior Accountant, Example Distribution",
      `${tag} the application saved on the first device is here, under its new name`,
    );
    check((await stored(page, APPLICATIONS_KEY)) === null, `${tag} nothing is copied into this browser's storage`);
    check(await noSidewaysScroll(page), `${tag} no sideways scroll, signed in`);
    await axe(page, `${tag} signed in`);

    const row = list.locator("[data-application-row]").first();
    await row.getByRole("button", { name: /^Show the job ad/ }).click();
    check((await text(row.locator("[data-application-ad]"))).startsWith("Senior Accountant, Example Distribution LLC"), `${tag} the job ad opens`);

    // The builder is empty here; the saved CV is complete, so it downloads.
    try {
      const [file] = await Promise.all([
        page.waitForEvent("download", { timeout: 45000 }),
        row.getByRole("button", { name: /^Word,/ }).click(),
      ]);
      const target = path.join(tmp, file.suggestedFilename());
      await file.saveAs(target);
      check(
        file.suggestedFilename() === "CV_Pack_Smoke.docx" && fs.statSync(target).size > 1000,
        `${tag} it downloads with no CV in the builder: the saved CV, named by the one rule`,
        file.suggestedFilename(),
      );
    } catch (e) {
      fail(`${tag} download with an empty builder`, String(e).slice(0, 160));
    }
    check((await stored(page, "makemycv:data")) === null || !(await stored(page, "makemycv:data")).includes("Pack"), `${tag} …and the builder's own CV is still empty`);

    // Delete the account.
    const user = await userRow(address);
    const signedIn = entry(page, "in");
    await signedIn.getByRole("button", { name: "Delete account" }).click();
    const question = signedIn.locator("[data-account-confirm]");
    await question.waitFor({ timeout: 3000 });
    check(
      /Delete your account and the application saved in it\? This cannot be undone\. The CV in your builder is not touched\./.test(await text(question)),
      `${tag} the delete question says what goes and what does not`,
      await text(question),
    );
    check((await page.evaluate(() => document.activeElement?.textContent ?? "")).trim() === "Keep my account", `${tag} the keyboard lands on "Keep my account", not on the destructive button`);
    check(await noSidewaysScroll(page), `${tag} no sideways scroll, delete question`);
    await axe(page, `${tag} delete question`);
    await page.keyboard.press("Escape");
    check((await question.count()) === 0 && (await userRow(address)) !== null, `${tag} Escape keeps the account`);

    await signedIn.getByRole("button", { name: "Delete account" }).click();
    await signedIn.getByRole("button", { name: "Delete everything" }).click();
    await entry(page, "out").waitFor({ timeout: 8000 });
    const tables = await mock("tables");
    const left = JSON.stringify(tables);
    check(
      (await userRow(address)) === null && !left.includes(user.id) && !left.toLowerCase().includes(address),
      `${tag} deleting the account removes the person, their applications and their sessions`,
      `users ${tables.pro_users.length}, applications ${tables.pro_applications.length}, sessions ${tables.pro_sessions.length}`,
    );
    check((await ctx.cookies()).every((c) => c.name !== "mmcv_session"), `${tag} …and signs this browser out`);
    check((await page.locator("[data-application-row]").count()) === 0, `${tag} …and the list is gone from the page`);
    const names = (await events(page)).map((e) => e.event);
    check(names.includes("account_deleted") && !names.includes("account_signed_out"), `${tag} dataLayer: account_deleted`, names.join(", "));
  } catch (e) {
    fail(`${tag} flow`, String(e).slice(0, 300));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  await ctx.close();
}

// ── C: "Start a new CV" on a shared computer ────────────────────────────────
async function startOver(browser, address) {
  const tag = "@1280 start a new CV";
  const { ctx, page } = await open(browser, 1280, "10.20.0.3", {
    seed: { [APPLICATIONS_KEY]: seeded(application("app-shared", "Payroll Officer", 3)) },
  });
  try {
    await entry(page, "out").waitFor({ timeout: 10000 });
    await signIn(page, address);
    await entry(page, "in").locator("[data-account-status]").getByText("1 application from this browser is now in your account.").waitFor({ timeout: 8000 });
    const user = await userRow(address);

    // A photo on the current CV is never part of what the account holds.
    await page.evaluate((photo) => {
      const cv = JSON.parse(window.localStorage.getItem("makemycv:data"));
      cv.personal.photo = photo;
      window.localStorage.setItem("makemycv:data", JSON.stringify(cv));
    }, TINY_PHOTO);
    check(!JSON.stringify(await mock("tables")).includes("data:image"), `${tag} no photo in the account`);

    // The builder has never asked who is signed in; the session must end anyway.
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    await page.getByTestId("start-over").click();
    const dialog = page.getByRole("dialog", { name: "Start a new CV?" });
    await dialog.waitFor({ timeout: 5000 });
    const said = await text(dialog.locator("#start-over-body"));
    check(
      /The CV in the builder is not kept in any account/.test(said) &&
        /If you are signed in, it also signs you out in this browser\. Applications saved in your account are kept; sign in again to see them\./.test(said) &&
        !/There is no account/.test(said),
      `${tag} the dialog says the browser is signed out and the account is kept`,
      said.slice(-220),
    );
    await axe(page, `${tag} dialog`);
    await dialog.getByRole("button", { name: "Clear this CV and start new" }).click();
    await page.waitForURL(/step=personal/, { timeout: 5000 });
    await page.waitForTimeout(1200);
    check((await rowsOf("pro_sessions", user.id)).length === 0, `${tag} "Start a new CV" ends the session on the server`);
    check((await ctx.cookies()).every((c) => c.name !== "mmcv_session"), `${tag} …and the cookie is gone`);
    check((await rowsOf("pro_applications", user.id)).length === 1, `${tag} …and the account keeps its application`);

    await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
    await entry(page, "out").waitFor({ timeout: 10000 });
    check((await page.locator("[data-application-row]").count()) === 0, `${tag} the next person at this computer finds no applications and nobody signed in`);
  } catch (e) {
    fail(`${tag} flow`, String(e).slice(0, 300));
  }
  await ctx.close();
}

// ── C2: a sign-out the server never hears (no connection) ───────────────────
async function signOutOffline(browser, address) {
  const tag = "@375 sign out with no connection";
  const { ctx, page } = await open(browser, 375, "10.20.0.5");
  const PENDING = "mmcv_sign_out_pending";
  const hasCookie = async () => (await ctx.cookies()).some((c) => c.name === "mmcv_session");
  try {
    await entry(page, "out").waitFor({ timeout: 10000 });
    await signIn(page, address);
    const user = await userRow(address);

    // The request is lost on the way: the server cannot clear the cookie.
    await ctx.route("**/api/account/sign-out", (route) => route.abort("internetdisconnected"));
    await entry(page, "in").getByRole("button", { name: "Sign out" }).click();
    await entry(page, "out").waitFor({ timeout: 8000 });
    const said = await text(entry(page, "out").locator("[data-account-status]"));
    check(
      said === "You are signed out on this page. We could not reach our server, so this browser will finish signing you out the next time it is online.",
      `${tag} the page shows nobody signed in and says the sign-out is not finished`,
      said,
    );
    check((await hasCookie()) && (await rowsOf("pro_sessions", user.id)).length === 1, `${tag} (the cookie and the session are still there: that is the case being tested)`);
    check((await stored(page, PENDING)) === "1", `${tag} the browser has written down that a sign-out is owed`);
    check(await noSidewaysScroll(page), `${tag} no sideways scroll`);
    await axe(page, `${tag} notice`);

    // Reload, still no connection to the sign-out: the old cookie must not show the account.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    check(
      (await page.locator("[data-account-entry]").count()) === 0 && !(await page.locator("body").innerText()).includes(address),
      `${tag} a reload that still cannot reach the server shows no account and no address`,
    );

    // Online again: the page ends the session before it asks who is signed in.
    await ctx.unroute("**/api/account/sign-out");
    await page.reload({ waitUntil: "domcontentloaded" });
    await entry(page, "out").waitFor({ timeout: 10000 });
    check(!(await hasCookie()), `${tag} back online, the next page clears the cookie`);
    check((await rowsOf("pro_sessions", user.id)).length === 0, `${tag} …and ends the session on the server`);
    check((await stored(page, PENDING)) === null, `${tag} …and nothing is owed any more`);
    check(!(await page.locator("body").innerText()).includes(address), `${tag} nobody is signed in`);
  } catch (e) {
    fail(`${tag} flow`, String(e).slice(0, 300));
  }
  await ctx.close();
}

// ── D: requests that are not from our own page ──────────────────────────────
async function strangers() {
  const tag = "requests from elsewhere";
  const call = (method, pathName, headers = {}, body) =>
    fetch(`${BASE}${pathName}`, {
      method,
      headers: { "x-forwarded-for": "10.20.0.9", ...(body ? { "content-type": "application/json" } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  const own = new URL(BASE).origin;
  try {
    const noOrigin = await call("POST", "/api/account/code", {}, { email: "nobody@example.test" });
    const otherSite = await call("POST", "/api/account/code", { origin: "https://www.makemycv.ae" }, { email: "nobody@example.test" });
    check(noOrigin.status === 403 && otherSite.status === 403, `${tag}: a code request with no Origin, or from the marketing site, is refused`, `${noOrigin.status}, ${otherSite.status}`);
    check((await emailsTo("nobody@example.test")).length === 0, `${tag}: …and no email is sent`);

    const list = await call("GET", "/api/account/applications");
    const write = await call("POST", "/api/account/applications", { origin: own }, { records: [] });
    const rename = await call("PATCH", "/api/account/applications/abc", { origin: own }, { title: "x" });
    const remove = await call("DELETE", "/api/account", { origin: own });
    check(
      [list, write, rename, remove].every((r) => r.status === 401),
      `${tag}: without a session, the list, a save, a rename and a delete all answer 401`,
      [list, write, rename, remove].map((r) => r.status).join(", "),
    );
    const forged = await call("GET", "/api/account", { cookie: `mmcv_session=${"A".repeat(43)}` });
    const body = await forged.json();
    check(forged.status === 200 && body.signedIn === false, `${tag}: a made-up cookie is nobody`, JSON.stringify(body));
    check((forged.headers.get("cache-control") ?? "").includes("no-store"), `${tag}: answers are never cached`);
  } catch (e) {
    fail(tag, String(e).slice(0, 300));
  }
}

// ── Flag off: nothing of it shows ───────────────────────────────────────────
async function flagOff(browser, width) {
  const tag = `@${width} accounts off`;
  const { ctx, page, requests } = await open(browser, width, "10.20.0.4", {
    seed: { [APPLICATIONS_KEY]: seeded(application("app-new", "Senior Accountant", 5)) },
  });
  try {
    await page.locator("[data-saved-applications]").waitFor({ timeout: 10000 });
    await page.waitForTimeout(1200);
    check((await page.locator("[data-account-entry]").count()) === 0, `${tag}: no sign-in entry`);
    check(/Saved in this browser only, the latest 12\./.test(await text(page.locator("[data-saved-applications]"))), `${tag}: the list is the browser's, as before`);
    check(!requests.some((r) => r.includes("/api/account")), `${tag}: the page asks the server nothing about accounts`, requests.join(", "));
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    await page.getByTestId("start-over").click();
    const said = await text(page.getByRole("dialog", { name: "Start a new CV?" }).locator("#start-over-body"));
    check(/There is no account/.test(said) && !/signed in/.test(said), `${tag}: the start-over dialog is what it was`, said.slice(0, 200));
  } catch (e) {
    fail(tag, String(e).slice(0, 300));
  }
  await ctx.close();
}

async function routesOff() {
  const own = new URL(BASE).origin;
  const calls = [
    ["GET", "/api/account"],
    ["DELETE", "/api/account"],
    ["POST", "/api/account/code"],
    ["POST", "/api/account/verify"],
    ["POST", "/api/account/sign-out"],
    ["GET", "/api/account/applications"],
    ["POST", "/api/account/applications"],
    ["PATCH", "/api/account/applications/abc"],
    ["DELETE", "/api/account/applications/abc"],
  ];
  const statuses = [];
  for (const [method, pathName] of calls) {
    const res = await fetch(`${BASE}${pathName}`, { method, headers: { origin: own, "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
    statuses.push(res.status);
  }
  check(statuses.every((s) => s === 404), `accounts off: every account route answers 404`, statuses.join(", "));
}

const browser = await launch();
console.log(`Pro accounts smoke against ${BASE} (flag ${FLAG_ON ? "on" : "off"}), mock at ${MOCK}\n`);
if (FLAG_ON) {
  const amina = `amina.${RUN}@example.test`;
  const omar = `omar.${RUN}@example.test`;
  await firstDevice(browser, amina);
  await secondDevice(browser, amina);
  await startOver(browser, omar);
  await signOutOffline(browser, `sara.${RUN}@example.test`);
  await strangers();
} else {
  for (const width of [1280, 375]) await flagOff(browser, width);
  await routesOff();
}
await browser.close();

console.log(failures.length === 0 ? "\nAll checks passed." : `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}`);
process.exit(failures.length === 0 ? 0 : 1);
