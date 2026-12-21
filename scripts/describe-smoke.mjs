// "Describe yourself in your own words" smoke (2026-12-08).
//
// Drives the description dialog on the builder's Personal step in a real
// browser against a PRODUCTION build, with /api/describe answered by fixed
// replies. No model is called and nothing leaves the machine.
//
// The feature sits behind NEXT_PUBLIC_DESCRIBE_CV, which is inlined at build
// time, so the two halves need two builds:
//
//   NEXT_PUBLIC_DESCRIBE_CV=1 npm run build && npx next start -p 3221
//   npm run smoke:describe                          (flag on: the flow)
//
//   npm run build && npx next start -p 3221
//   SMOKE_DESCRIBE=off npm run smoke:describe       (flag off: no button, route 404)
//
//   SMOKE_BASE=http://localhost:3221 by default. Start the server WITHOUT the
//   real .env.local (the app-wt-pro-accounts launch entry uses
//   .env.smoke.local): the flag-off run posts to the real route.
//
// What the flag-on run checks, at 1280px and at 375px: the button and its
// line under the file import; the dialog (focus, the disclosure above the
// button, the button disabled until there is enough text); that the request
// carries the typed text WITHOUT the email address, phone number and link;
// that the draft opens the import review with its note; that the removed
// contact details are in the review anyway; that nothing is written to the
// CV before the import is confirmed; that Cancel on the review goes back to
// the text; that confirming writes the CV; "nothing to draft", the rate
// limit and a fault; the analytics events; and axe (no serious or critical
// violation) on the dialog and the review.
//
// Deliberately NOT a `test:*` script: `npm test` must stay runnable without a
// server or a browser. Uses the installed Google Chrome when present.

import { chromium } from "playwright";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3221";
const FLAG_ON = (process.env.SMOKE_DESCRIBE ?? "on") !== "off";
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

// ── Fixtures: one invented person ───────────────────────────────────────────
const EMAIL = "smoke.person@example.com";
const PHONE = "+971 50 000 0000";
const LINK = "linkedin.com/in/smoke-person";
const TYPED =
  "My name is Smoke Person. I work at Example Market in Dubai as cashier since March 2021, handling cash and " +
  `helping customers. Before that I was a sales assistant in Sharjah from 2018 to 2020. BCom 2017. Email ${EMAIL} ` +
  `phone ${PHONE} and ${LINK}. I speak English and Hindi.`;

const DRAFT = {
  contact: { name: "Smoke Person" },
  summary: "Cashier at Example Market in Dubai, handling cash and helping customers.",
  experience: [
    {
      role: "Cashier", company: "Example Market", location: "Dubai", startDate: "March 2021", endDate: "",
      isCurrent: true, bullets: ["Handle cash.", "Help customers."],
    },
    { role: "Sales Assistant", company: "", location: "Sharjah", startDate: "2018", endDate: "2020", isCurrent: false },
  ],
  education: [{ degree: "BCom", school: "", field: "", startDate: "", endDate: "2017" }],
  languages: ["English", "Hindi"],
  languageDetails: [{ name: "English" }, { name: "Hindi" }],
  viaDescription: { dropped: 2 },
};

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
}

const storedCv = (page) =>
  page.evaluate(() => {
    try {
      return JSON.parse(window.localStorage.getItem("makemycv:data") ?? "null");
    } catch {
      return null;
    }
  });

const events = (page) =>
  page.evaluate(() =>
    (window.dataLayer || [])
      .filter((e) => e && typeof e.event === "string")
      .map((e) => ({ ...e })),
  );

async function open(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const state = { reply: { json: { parsed: DRAFT } }, bodies: [] };
  if (FLAG_ON) {
    await ctx.route("**/api/describe", async (route) => {
      state.bodies.push(route.request().postData() ?? "");
      await route.fulfill(state.reply);
    });
  }
  // Google's tags never leave the browser; pushes still land in dataLayer.
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|vercel-insights\.com/, (route) =>
    route.abort("blockedbyclient"),
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fail(`page error @${width}`, String(e).slice(0, 160)));
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  return { ctx, page, state };
}

// The quiet row ("No CV yet? Describe yourself in your own words") or, on an
// empty CV since the guided start, the card ("Describe yourself").
const ENTRY = "Describe yourself";

async function openDialog(page) {
  const button = page.getByRole("button", { name: ENTRY });
  await button.waitFor({ state: "visible", timeout: 30_000 });
  const dialog = page.getByTestId("describe-dialog");
  // A click that lands before React has hydrated does nothing, and the
  // dialog's code loads on the first click: click, give it time, and click
  // again only while nothing covers the button.
  for (let i = 0; i < 10; i++) {
    await button.click({ timeout: 2_000 }).catch(() => {});
    const shown = await dialog
      .waitFor({ state: "visible", timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (shown) return;
  }
}

async function flagOn(browser, width) {
  const tag = `@${width}`;
  const { ctx, page, state } = await open(browser, width);
  try {
    // ── The way in ────────────────────────────────────────────────────────
    await page.getByRole("button", { name: ENTRY }).waitFor({ state: "visible", timeout: 30_000 });
    const entryText = await page.getByTestId("describe-entry").innerText();
    check(/Uses AI/.test(entryText), `${tag} the line under the button says it uses AI`, entryText);
    check(!/free|Pro\b|AED/i.test(entryText), `${tag} no price, "free" or "Pro" on the way in`, entryText);
    const order = await page.evaluate(() => {
      const all = [...document.querySelectorAll("button")].map((b) => b.textContent ?? "");
      return [all.findIndex((t) => /Import existing CV|Import my CV|Choose your CV file/.test(t)), all.findIndex((t) => /Describe yourself/.test(t))];
    });
    check(order[0] >= 0 && order[1] > order[0], `${tag} it sits under the file import`, JSON.stringify(order));

    // ── The dialog ────────────────────────────────────────────────────────
    await openDialog(page);
    const dialog = page.getByTestId("describe-dialog");
    check(await dialog.isVisible(), `${tag} the dialog opens`);
    check(
      await page.evaluate(() => document.activeElement?.id === "describe-text"),
      `${tag} the keyboard is in the text box`,
    );
    const submit = page.getByTestId("describe-submit");
    check(await submit.isDisabled(), `${tag} "Draft my CV" is off with nothing typed`);
    const text = page.getByTestId("describe-text");
    await text.fill("I am a cashier.");
    check(await submit.isDisabled(), `${tag} still off with one short sentence`);
    await text.fill(TYPED);
    check(await submit.isEnabled(), `${tag} on once there are a few sentences`);

    const disclosure = await page.getByTestId("describe-disclosure").innerText();
    check(
      /what you type here is sent securely to our AI provider/.test(disclosure) &&
        /Email addresses, phone numbers and links are removed in your browser first/.test(disclosure) &&
        /Not stored by MakeMyCV/.test(disclosure) &&
        /Privacy/.test(disclosure),
      `${tag} the disclosure says what is sent, what is removed and links the policy`,
      disclosure,
    );
    const above = await page.evaluate(() => {
      const d = document.querySelector('[data-testid="describe-disclosure"]').getBoundingClientRect();
      const b = document.querySelector('[data-testid="describe-submit"]').getBoundingClientRect();
      return d.bottom <= b.top + 1;
    });
    check(above, `${tag} the disclosure is above the button`);
    const fits = await page.evaluate(() => {
      const r = document.querySelector('[data-testid="describe-dialog"]').getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth && document.documentElement.scrollWidth <= window.innerWidth;
    });
    check(fits, `${tag} the dialog fits the screen`);
    await axe(page, `${tag} describe dialog`);

    // ── What is sent ──────────────────────────────────────────────────────
    const before = await storedCv(page);
    await submit.click();
    const review = page.getByRole("dialog", { name: /Import from your description/ });
    await review.waitFor({ state: "visible", timeout: 15_000 });
    check(state.bodies.length === 1, `${tag} one request`, String(state.bodies.length));
    const body = JSON.parse(state.bodies[0] || "{}");
    check(Object.keys(body).join() === "text", `${tag} the request carries the text and nothing else`, Object.keys(body).join());
    check(
      !body.text.includes(EMAIL) && !body.text.includes("50 000 0000") && !/linkedin/i.test(body.text) && !body.text.includes("@"),
      `${tag} no email address, phone number or link in the request`,
      body.text,
    );
    check(/Example Market in Dubai as cashier since March 2021/.test(body.text), `${tag} the rest of the text is sent as typed`);

    // ── The review ────────────────────────────────────────────────────────
    const note = await page.getByTestId("import-description-review-note").innerText();
    check(
      /This is a draft made from what you typed/.test(note) && /We left out 2 items we could not match to your own words/.test(note),
      `${tag} the review says it is a draft and what was left out`,
      note,
    );
    const values = await review.evaluate((el) =>
      [...el.querySelectorAll("input, textarea")].map((f) => f.value).filter(Boolean),
    );
    check(values.includes(EMAIL), `${tag} the email address is in the review, put there by the browser`, values.join(" | ").slice(0, 300));
    check(values.includes(PHONE), `${tag} so is the phone number`);
    check(values.some((v) => v.includes(LINK)), `${tag} and the LinkedIn link`);
    check(values.includes("Example Market") && values.includes("Cashier"), `${tag} the jobs are there to edit`);
    check(
      JSON.stringify(await storedCv(page)) === JSON.stringify(before),
      `${tag} nothing is written to the CV before the import is confirmed`,
    );
    await axe(page, `${tag} review of a description`);

    // ── Cancel goes back to the text ──────────────────────────────────────
    await review.getByRole("button", { name: "Cancel" }).first().click();
    await dialog.waitFor({ state: "visible", timeout: 5_000 });
    check((await text.inputValue()) === TYPED, `${tag} cancelling the review goes back to the text, unchanged`);

    // ── Nothing to draft, the limit, a fault ──────────────────────────────
    state.reply = {
      status: 422,
      json: { error: "nothing_to_draft", message: "We couldn't find a job, a course or a skill in what you typed. Say where you worked and what you did there, then try again." },
    };
    await submit.click();
    const nothing = page.getByTestId("describe-nothing");
    await nothing.waitFor({ state: "visible", timeout: 10_000 });
    check(/couldn't find a job, a course or a skill/.test(await nothing.innerText()), `${tag} "nothing to draft" is said in words`);
    const ink = await nothing.evaluate((el) => getComputedStyle(el).color);
    check(!/rgb\(185, 28, 28\)/.test(ink), `${tag} and not in red`, ink);
    check((await text.inputValue()) === TYPED, `${tag} the text is still there`);

    state.reply = {
      status: 429,
      headers: { "Retry-After": "600" },
      json: { error: "rate_limited", message: "You've used your CV drafts for now. They reset gradually.", supportUrl: "https://www.makemycv.ae/support", retryAfter: 600 },
    };
    await submit.click();
    const error = page.getByTestId("describe-error");
    await error.waitFor({ state: "visible", timeout: 10_000 });
    check(/used your CV drafts for now/.test(await error.innerText()), `${tag} the limit is said in words`);
    check((await error.getByRole("link").getAttribute("href")) === "https://www.makemycv.ae/support", `${tag} with the support link`);

    state.reply = { status: 502, json: { error: "Couldn't reach the writing service. Please try again." } };
    await submit.click();
    await page.waitForFunction(
      () => /Couldn't reach the writing service/.test(document.querySelector('[data-testid="describe-error"]')?.textContent ?? ""),
      null,
      { timeout: 10_000 },
    );
    const red = await error.evaluate((el) => getComputedStyle(el).color);
    check(/rgb\(185, 28, 28\)/.test(red), `${tag} a fault is in red`, red);
    await axe(page, `${tag} describe dialog with an error`);

    // ── Escape closes; the text survives; confirm writes the CV ───────────
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden", timeout: 5_000 });
    await openDialog(page);
    check((await text.inputValue()) === TYPED, `${tag} closing and reopening keeps the text`);
    state.reply = { json: { parsed: DRAFT } };
    await submit.click();
    await review.waitFor({ state: "visible", timeout: 15_000 });
    await review.getByRole("button", { name: /^(Import|Merge|Replace)/ }).last().click();
    await review.waitFor({ state: "hidden", timeout: 10_000 });
    await page.waitForTimeout(900); // the store saves on a debounce
    const cv = await storedCv(page);
    check(cv?.experience?.[0]?.company === "Example Market" && cv?.experience?.length === 2, `${tag} confirming writes the jobs to the CV`, JSON.stringify(cv?.experience)?.slice(0, 200));
    check(cv?.personal?.email === EMAIL && cv?.personal?.phone === PHONE, `${tag} with the contact details the server never saw`);
    check(cv?.personal?.firstName === "Smoke" && cv?.personal?.headline === "Cashier", `${tag} the name and the headline are filled`);
    check(cv?.experience?.[1]?.bullets?.length === 1 && cv.experience[1].bullets[0] === "", `${tag} a job with no bullets gets one empty line`);

    await openDialog(page);
    check((await text.inputValue()) === "", `${tag} after an import the text is let go`);
    await page.keyboard.press("Escape");

    // ── Analytics ─────────────────────────────────────────────────────────
    const ev = await events(page);
    const opens = ev.filter((e) => e.event === "cta_click" && e.cta_id === "describe_open");
    check(opens.length >= 1 && opens[0].cta_location === "builder_personal", `${tag} dataLayer: cta_click describe_open`, JSON.stringify(opens[0]));
    const imported = ev.filter((e) => e.event === "cv_import");
    check(imported.length === 1 && imported[0].file_type === "description", `${tag} dataLayer: one cv_import with file_type description`, JSON.stringify(imported));
    const failed = ev.filter((e) => e.event === "cv_import_failed");
    check(
      failed.length === 1 && failed[0].file_type === "description" && failed[0].error_reason === "mapping_empty",
      `${tag} dataLayer: nothing-to-draft is one cv_import_failed, reason mapping_empty`,
      JSON.stringify(failed),
    );
    const leaked = JSON.stringify(ev).match(/Example Market|smoke\.person|000 0000|Smoke Person/);
    check(!leaked, `${tag} dataLayer: none of the text in any event`, String(leaked));
  } catch (err) {
    fail(`${tag} run`, String(err).slice(0, 300));
  } finally {
    await ctx.close();
  }
}

async function flagOff(browser) {
  const { ctx, page } = await open(browser, 1280);
  try {
    await page.getByRole("button", { name: /Import (existing|my) CV/ }).waitFor({ state: "visible", timeout: 30_000 });
    check((await page.getByTestId("describe-entry").count()) === 0, "flag off: no describe button on the Personal step");
    check(!/Describe yourself/.test(await page.locator("body").innerText()), "flag off: the words are not on the page");
    const status = await page.evaluate(async () => {
      const res = await fetch("/api/describe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: "I worked as a cashier in a shop in Dubai for some time and helped customers there." }),
      });
      return res.status;
    });
    check(status === 404, "flag off: POST /api/describe answers 404", String(status));
  } catch (err) {
    fail("flag off run", String(err).slice(0, 300));
  } finally {
    await ctx.close();
  }
}

const browser = await launch();
try {
  if (FLAG_ON) {
    await flagOn(browser, 1280);
    await flagOn(browser, 375);
  } else {
    await flagOff(browser);
  }
} finally {
  await browser.close();
}

console.log(failures.length === 0 ? "\ndescribe-smoke: all checks passed." : `\ndescribe-smoke: ${failures.length} FAILED\n - ${failures.join("\n - ")}`);
process.exit(failures.length === 0 ? 0 : 1);
