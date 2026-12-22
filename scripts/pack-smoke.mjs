// Application pack smoke (2026-12-05).
//
// Drives "Prepare my application for this job" on JD Match in a real browser
// against a PRODUCTION build, with /api/jd-match and /api/tailor answered by
// fixed replies. No model is called and nothing leaves the machine.
//
// The feature sits behind NEXT_PUBLIC_APPLICATION_PACK, which is inlined at
// build time, so the two halves need two builds:
//
//   NEXT_PUBLIC_APPLICATION_PACK=1 npm run build && npx next start -p 3220
//   npm run smoke:pack                                  (flag on: the flow)
//
//   npm run build && npx next start -p 3220
//   SMOKE_PACK=off npm run smoke:pack                   (flag off: the card is absent)
//
//   SMOKE_BASE=http://localhost:3220 by default.
//
// The pack price question (2026-12-06) has its own flag, also inlined at
// build time, so it needs a third build:
//
//   NEXT_PUBLIC_APPLICATION_PACK=1 NEXT_PUBLIC_PACK_PRICE_TEST=1 npm run build
//   npx next start -p 3220
//   SMOKE_PRICE=on npm run smoke:pack      (the question, then the whole flow
//                                           again for a browser that answered)
//
// RETIRED 22 Dec 2026 (PACK_PRICE_RETIRED in lib/config/packPriceTest.ts): the
// question is never asked now, so SMOKE_PRICE=on fails until that is false.
// Without SMOKE_PRICE the flag-on run also checks that the question never
// appears on a build that has the price flag off.
//
// What the flag-on run checks, at 1280px and at 375px: the card and the
// disclosure above its button; what the request carries; a before and an
// after for every change; that nothing is written before "Accept all"; that
// Skip removes one change without moving the rows; the licence guard on the
// "ad also asks for" list; that accepting writes the kept changes to the
// stored CV and leaves the skipped one alone; the pack card's three actions
// and its download; the "nothing to change" note; the analytics events; and
// axe (no serious or critical violation) on every state.
//
// Saved applications (2026-12-06), in the same run: accepting a pack saves
// one and says so in the card; the name is a field and a rename survives a
// reload; the list shows before any match; "Show the job ad" opens the ad;
// PDF and Word of a saved application come out of the page's own download
// path (named by the one rule, one cv_export each) and are the SAVED CV, not
// the current one; Delete asks once, inline; a browser that refuses the write
// is told the application was not saved; and "Start a new CV" clears the list.
//
// Deliberately NOT a `test:*` script: `npm test` must stay runnable without a
// server or a browser. Uses the installed Google Chrome when present.

import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3220";
const FLAG_ON = (process.env.SMOKE_PACK ?? "on") !== "off";
// The build under test also has NEXT_PUBLIC_PACK_PRICE_TEST=1.
const PRICE_ON = process.env.SMOKE_PRICE === "on";
// A LIST of saved applications. With accounts on and their server reachable
// (production), a signed-out person with nothing saved still gets the
// section, holding only the sign-in line: data-saved-applications=
// "account-only". That is not a list and never held an application, so "no
// list" means no section of the other kind. Until 2026-12-21 these checks
// counted every section and failed on production for the sign-in line.
const SAVED_LIST = '[data-saved-applications]:not([data-saved-applications="account-only"])';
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

// ── Fixtures: one invented CV, one invented advert, fixed replies ───────────
const B0 = "Prepare monthly management accounts for 3 group entities and submit them by the 7th working day.";
const B1 = "Responsible for accounts payable, processing around 450 supplier invoices a month in Tally.";
const B2 = "Helped the external auditors during the year-end audit.";
const C0 = "Posted daily sales and purchase entries and matched them to delivery notes.";
const SUMMARY =
  "Accountant with 6 years of experience in UAE trading companies. Handles month-end close, VAT returns and bank reconciliations.";

const B0_NEW = "Prepare month-end management accounts for 3 group entities and submit them by the 7th working day.";
const B1_NEW = "Process around 450 supplier invoices a month in Tally as part of accounts payable.";
const C0_NEW = "Posted daily sales and purchase entries and reconciled them to delivery notes.";
const SUMMARY_NEW =
  "Accountant with 6 years of experience in UAE trading companies, covering month-end close, VAT returns and bank reconciliations.";

const SKILLS = ["Time Management", "Tally", "Microsoft Excel", "VAT Returns", "Month-end Close"];
const SKILLS_NEW = ["Month-end Close", "VAT Returns", "Microsoft Excel", "Tally", "Time Management"];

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
    summary: SUMMARY,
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
      bullets: [B0, B1, B2],
    },
    {
      id: "role-2",
      company: "Sample Foods LLC",
      role: "Junior Accountant",
      location: "Sharjah",
      startDate: "Aug 2018",
      endDate: "Feb 2021",
      isCurrent: false,
      bullets: [C0],
    },
  ],
  education: [
    { id: "edu-1", school: "Example University", degree: "Bachelor of Commerce", field: "", startDate: "2014", endDate: "2018" },
  ],
  skills: SKILLS.map((name, i) => ({ id: `skill-${i + 1}`, name, level: "intermediate" })),
  languages: [{ id: "lang-1", name: "English", level: "professional" }],
  certifications: [],
  projects: [],
  settings: { templateId: "classic" },
};

const JOB_TEXT =
  "Senior Accountant, Example Distribution LLC, Dubai. You will own the month-end close and the VAT returns, " +
  "prepare IFRS management reporting in SAP, and support budgeting. ACCA is required. Strong Microsoft Excel.";

const REQUIREMENTS = {
  jobTitle: "Senior Accountant",
  hardSkills: ["Month-end close", "IFRS", "VAT returns"],
  tools: ["SAP", "Microsoft Excel"],
  certifications: ["ACCA"],
  softSkills: [],
  keywords: ["Budgeting"],
};

const PLAN_REPLY = {
  plan: {
    summary: SUMMARY_NEW,
    bullets: [
      { roleId: "role-2", index: 0, original: C0, text: C0_NEW },
      { roleId: "role-1", index: 0, original: B0, text: B0_NEW },
      { roleId: "role-1", index: 1, original: B1, text: B1_NEW },
      // Written from a bullet this CV does not have: must not be offered.
      { roleId: "role-1", index: 2, original: "Supported the year-end audit.", text: "Led the year-end audit." },
    ],
    skillOrder: SKILLS_NEW,
    missing: ["IFRS", "SAP", "ACCA"],
  },
  dropped: {
    bullets: { total: 0, invalid: 0, unchanged: 0, cosmetic: 0, tooLong: 0, numbers: 0, lostNumbers: 0, products: 0, credentials: 0, strongerClaim: 0 },
    summary: [],
    skills: 0,
    missing: 0,
  },
};
const CHANGES = 5; // summary + 3 bullets + the skill order

const NOTHING_REPLY = {
  status: 422,
  json: { error: "nothing_to_change", message: "Nothing to change for this ad." },
};

// A saved application as lib/applications.ts stores it, for the runs that
// start from "this browser already has one".
const APPLICATIONS_KEY = "makemycv:applications";
const SEEDED_APPLICATIONS = JSON.stringify({
  v: 1,
  items: [
    {
      id: "seeded-application",
      createdAt: "2026-12-01T08:00:00.000Z",
      title: "Senior Accountant",
      jobText: JOB_TEXT,
      changes: 4,
      cv: CV,
    },
  ],
});
const ANSWERED_PRICE = JSON.stringify({ v: 1, choice: "none" });
// A 1×1 PNG: the smallest thing that counts as "the current CV has a photo".
const TINY_PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

async function axe(page, label) {
  // Buttons here fade over 0.2 s between their disabled and enabled looks, and
  // a headless page that paints no frames can sit part-way through a fade
  // (seen as a one-in-five false contrast failure on "Find my gaps"). Colours
  // are measured at rest: end every transition, then look.
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
  await page.waitForTimeout(150);
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () => {
    // Same exclusions as builder-smoke: the rendered CV document's colours are
    // a template design decision, not app chrome.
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
      .map((e) => ({
        event: e.event,
        changes: e.changes,
        format: e.format,
        outcome: e.outcome,
        cta_id: e.cta_id,
        cta_location: e.cta_location,
      })),
  );

const stored = (page, key) => page.evaluate((k) => window.localStorage.getItem(k), key);
const storedApplications = async (page) => {
  try {
    return JSON.parse((await stored(page, APPLICATIONS_KEY)) ?? "null");
  } catch {
    return null;
  }
};

/**
 * A fresh context at `width` with the CV seeded and both routes mocked.
 * `seed` is extra localStorage for this browser; `refuseKey` makes the
 * browser refuse every write to that key, as a full store would.
 */
async function open(browser, width, { seed = {}, refuseKey = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
  if (refuseKey) {
    await ctx.addInitScript((key) => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === key) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
        return setItem.call(this, k, v);
      };
    }, refuseKey);
  }
  const state = { tailorReply: { json: PLAN_REPLY }, tailorBodies: [], tailorCalls: 0 };
  await ctx.route("**/api/jd-match", (route) => route.fulfill({ json: { requirements: REQUIREMENTS } }));
  await ctx.route("**/api/tailor", async (route) => {
    state.tailorCalls += 1;
    state.tailorBodies.push(route.request().postData() ?? "");
    await route.fulfill(state.tailorReply);
  });
  // Google's tags never leave the browser; pushes still land in dataLayer.
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|vercel-insights\.com/, (route) =>
    route.abort("blockedbyclient"),
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fail(`page error @${width}`, String(e).slice(0, 160)));
  await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ([cv, extra]) => {
      window.localStorage.setItem("makemycv:data", JSON.stringify(cv));
      for (const [k, v] of Object.entries(extra)) window.localStorage.setItem(k, v);
    },
    [CV, seed],
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  return { ctx, page, state };
}

async function analyse(page) {
  // A fill that lands before React has hydrated is lost (the box shows the
  // text, the state does not), so type again until the button comes alive.
  const box = page.getByLabel("Job description");
  const button = page.getByRole("button", { name: "Find my gaps" });
  for (let i = 0; i < 20; i++) {
    await box.fill("");
    await box.fill(JOB_TEXT);
    if (await button.isEnabled()) break;
    await page.waitForTimeout(250);
  }
  await button.click();
  await page.getByText("This compares your CV with this one job ad.").waitFor({ timeout: 10000 });
}

// ── Flag off: the page is what it was ───────────────────────────────────────
async function flagOff(browser, width) {
  // This browser has a saved application and a pack count from a time the
  // flag was on. With the flag off none of it may show.
  const { ctx, page, state } = await open(browser, width, {
    seed: { [APPLICATIONS_KEY]: SEEDED_APPLICATIONS, mmcv_pack_count: JSON.stringify({ v: 1, count: 3 }) },
  });
  const tag = `flag off @${width}`;
  try {
    await page.waitForTimeout(600);
    check(
      (await page.locator("[data-saved-applications]").count()) === 0 && (await page.getByText("Your applications").count()) === 0,
      `${tag}: no "Your applications" before a match, even with one in storage`,
    );
    await analyse(page);
    await page.waitForTimeout(400);
    check(
      (await page.locator("[data-saved-applications]").count()) === 0 && (await page.locator("[data-pack-price]").count()) === 0,
      `${tag}: no "Your applications" and no price question after a match`,
    );
    check((await stored(page, APPLICATIONS_KEY)) === SEEDED_APPLICATIONS, `${tag}: the stored list is left as it was`);
    const cards = await page.locator("[data-application-pack]").count();
    const words = await page.getByText("Prepare my application for this job").count();
    check(cards === 0 && words === 0, `${tag}: no application pack card after a match`, `cards=${cards}, heading=${words}`);
    check(state.tailorCalls === 0, `${tag}: /api/tailor is never called`, `${state.tailorCalls} call(s)`);
    check(
      (await page.getByText("Download for this job").count()) > 0,
      `${tag}: the page's own tailored download is still there`,
    );
    const packEvents = (await events(page)).filter((e) => e.event.startsWith("pack_") || e.event.startsWith("application_"));
    check(packEvents.length === 0, `${tag}: no pack_* or application_* event`, JSON.stringify(packEvents));
  } catch (e) {
    fail(tag, String(e).slice(0, 200));
  }
  await ctx.close();
}

// ── Flag on: the whole flow ─────────────────────────────────────────────────
async function flow(browser, width) {
  const desktop = width >= 1024;
  // On a build with the price question on, this run is a browser that has
  // already answered it: the flow must be exactly what it is without the flag.
  const { ctx, page, state } = await open(browser, width, PRICE_ON ? { seed: { mmcv_pack_price: ANSWERED_PRICE } } : {});
  const tag = `@${width}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mmcv-pack-"));
  const pack = page.locator("[data-application-pack]");
  const minHeight = async (locator) => Math.round((await locator.boundingBox())?.height ?? 0);
  const noSideScroll = async (label) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    check(w <= width, `${tag} ${label}: no horizontal page scroll`, `scrollWidth ${w}`);
  };

  try {
    await analyse(page);

    // 1. The card, and the disclosure above its button.
    await page.locator('[data-application-pack="idle"]').waitFor({ timeout: 5000 });
    ok(`${tag} the card shows after a match`);
    check(
      (await pack.getByRole("heading", { name: "Prepare my application for this job" }).count()) === 1,
      `${tag} heading "Prepare my application for this job"`,
    );
    const disclosure = ((await pack.locator("[data-pack-disclosure]").textContent()) ?? "").replace(/\s+/g, " ").trim();
    check(
      disclosure ===
        "This sends your headline, summary, job history, skills, certifications, visa status and availability, plus the job ad, to our AI service. Your name, contact details and photo are not sent, and we keep none of it.",
      `${tag} the disclosure says what is sent`,
      disclosure,
    );
    const above = await page.evaluate(() => {
      const d = document.querySelector("[data-pack-disclosure]");
      const b = [...document.querySelectorAll("[data-application-pack] button")].find((x) => /Tailor my CV/.test(x.textContent ?? ""));
      return !!d && !!b && !!(d.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    check(above, `${tag} the disclosure sits above the "Tailor my CV" button`);
    const tailorBtn = pack.getByRole("button", { name: "Tailor my CV" });
    check((await minHeight(tailorBtn)) >= 44, `${tag} "Tailor my CV" is at least 44px high`, `${await minHeight(tailorBtn)}px`);
    await noSideScroll("offer");
    await axe(page, `${tag} pack offer`);

    // 2. One click: the request, then the plan.
    await page.waitForTimeout(900); // let the page's own load-time save settle first
    const before = JSON.stringify(await storedCv(page));
    await tailorBtn.click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 8000 });
    const body = state.tailorBodies[0] ?? "";
    let sent = null;
    try {
      sent = JSON.parse(body);
    } catch {
      /* reported below */
    }
    check(
      !!sent && Object.keys(sent).sort().join() === "cv,jobText" &&
        Object.keys(sent.cv).sort().join() === "availability,certifications,headline,roles,skills,summary,visaStatus",
      `${tag} the request is the job ad and the disclosed excerpt, nothing else`,
      body.slice(0, 200),
    );
    check(
      !/Pack|Smoke|pack\.smoke@example\.com|\+971 50 000 0000|Dubai, UAE|Example University|Bachelor of Commerce/.test(body.replace(JOB_TEXT, "")),
      `${tag} no name, contact detail or education in the request`,
    );
    check(state.tailorCalls === 1, `${tag} one click, one request`, `${state.tailorCalls}`);

    const focusId = await page.evaluate(() => document.activeElement?.id ?? "");
    check(focusId === "pack-heading", `${tag} focus moves to the review's heading`, `focus on "${focusId}"`);

    const rows = pack.locator("[data-pack-change]");
    const rowTexts = await rows.evaluateAll((els) =>
      els.map((el) => ({
        kind: el.getAttribute("data-pack-change"),
        before: (el.querySelector("[data-pack-before]")?.textContent ?? "").trim(),
        after: (el.querySelector("[data-pack-after]")?.textContent ?? "").trim(),
        kept: el.getAttribute("data-kept"),
      })),
    );
    check(rowTexts.length === CHANGES, `${tag} the plan renders ${CHANGES} changes`, `${rowTexts.length}`);
    check(
      rowTexts.every((r) => r.before && r.after && r.before !== r.after && r.kept === "true"),
      `${tag} every change shows a before and an after`,
      JSON.stringify(rowTexts).slice(0, 300),
    );
    const want = [
      ["summary", SUMMARY, SUMMARY_NEW],
      ["bullet", B0, B0_NEW],
      ["bullet", B1, B1_NEW],
      ["bullet", C0, C0_NEW],
      ["skillOrder", SKILLS.join(" · "), SKILLS_NEW.join(" · ")],
    ];
    check(
      JSON.stringify(rowTexts.map((r) => [r.kind, r.before, r.after])) === JSON.stringify(want),
      `${tag} summary, each bullet and the skill order are separate changes, in the CV's order`,
      JSON.stringify(rowTexts.map((r) => [r.kind, r.before.slice(0, 30)])),
    );
    check(
      !(await pack.textContent()).includes("Led the year-end audit."),
      `${tag} a rewrite of a bullet the CV does not have is not offered`,
    );
    const groups = await pack.getByRole("group", { name: /^Change \d of 5/ }).count();
    check(groups === CHANGES, `${tag} each change has its own labelled Keep / Skip group`, `${groups} groups`);

    await page.waitForTimeout(900); // longer than the store's 500 ms save
    check(JSON.stringify(await storedCv(page)) === before, `${tag} nothing is written to the saved CV before accepting`);

    const header = page.locator("header");
    check(
      (await header.getByRole("button", { name: `Accept all (${CHANGES})` }).count()) === 1,
      `${tag} the page's own "Accept all" counts the staged changes (${CHANGES})`,
    );
    if (desktop) {
      const preview = page.getByRole("region", { name: "Your CV preview" });
      check((await preview.textContent()).includes(SUMMARY_NEW), `${tag} the preview shows the staged summary`);
      await header.getByRole("button", { name: "Hide changes" }).click();
      check((await preview.textContent()).includes(SUMMARY), `${tag} "Hide changes" shows the CV as it is saved`);
      await header.getByRole("button", { name: "Show changes" }).click();
      check((await preview.textContent()).includes(SUMMARY_NEW), `${tag} "Show changes" brings the staged CV back`);
    }

    // 3. Skip one change (the accounts-payable bullet). The rows must not move.
    const third = pack.getByRole("group", { name: /^Change 3 of 5/ });
    const fourthSkip = pack.getByRole("group", { name: /^Change 4 of 5/ }).getByRole("button", { name: "Skip" });
    const skip = third.getByRole("button", { name: "Skip" });
    check((await minHeight(skip)) >= 44, `${tag} Keep / Skip are at least 44px high`, `${await minHeight(skip)}px`);
    await skip.scrollIntoViewIfNeeded();
    const yBefore = (await fourthSkip.boundingBox())?.y;
    await skip.click();
    const yAfter = (await fourthSkip.boundingBox())?.y;
    check(Math.abs((yBefore ?? 0) - (yAfter ?? -99)) < 1, `${tag} skipping does not move the next row`, `${yBefore} → ${yAfter}`);
    check(
      (await rows.nth(2).getAttribute("data-kept")) === "false" && (await skip.getAttribute("aria-pressed")) === "true",
      `${tag} Skip takes that one change off the staged list`,
    );
    check(
      (await header.getByRole("button", { name: `Accept all (${CHANGES - 1})` }).count()) === 1,
      `${tag} "Accept all" now counts ${CHANGES - 1}`,
    );
    check((await rows.count()) === CHANGES, `${tag} the skipped change stays on screen, so it can be kept again`);
    if (desktop) {
      const text = await page.getByRole("region", { name: "Your CV preview" }).textContent();
      check(text.includes(B1) && !text.includes(B1_NEW), `${tag} the preview shows the skipped bullet as the CV has it`);
    }

    // 4. "The ad also asks for these": ticked by the user, never by us.
    const missing = pack.locator("[data-pack-missing]");
    check(
      ((await missing.locator("legend").textContent()) ?? "").trim() === "The ad also asks for these. Tick only what is true for you.",
      `${tag} the missing list asks, in the agreed words`,
    );
    const boxes = missing.getByRole("checkbox");
    check(
      (await boxes.count()) === 3 && (await boxes.evaluateAll((els) => els.every((el) => !el.checked))),
      `${tag} three missing items, none ticked for the user`,
    );
    const firstLabel = missing.locator("label").first();
    check((await minHeight(firstLabel)) >= 44, `${tag} each missing item is a 44px target`, `${await minHeight(firstLabel)}px`);
    await missing.getByLabel(/^IFRS/).check();
    check(await missing.getByLabel(/^IFRS/).isChecked(), `${tag} ticking a skill stages it`);
    // A certification waits for "I hold it".
    await missing.getByLabel(/^ACCA/).click();
    const guard = page.getByRole("dialog", { name: "Do you hold ACCA?" });
    const guarded = await guard.waitFor({ timeout: 3000 }).then(() => true).catch(() => false);
    check(guarded, `${tag} ticking a certification opens the licence guard`);
    if (guarded) await guard.getByRole("button", { name: "Cancel" }).click();
    check(!(await missing.getByLabel(/^ACCA/).isChecked()), `${tag} cancelling the guard leaves it unticked`);
    await noSideScroll("review");
    await axe(page, `${tag} pack review`);

    // 5. Accept: kept changes are written, the skipped one is not.
    await pack.getByRole("button", { name: /^Accept all \(5\)$/ }).click(); // 4 kept changes + the IFRS tick
    await page.locator('[data-application-pack="done"]').waitFor({ timeout: 5000 });
    await page.waitForTimeout(1000);
    const saved = await storedCv(page);
    const r1 = saved?.experience?.find((e) => e.id === "role-1");
    const r2 = saved?.experience?.find((e) => e.id === "role-2");
    check(saved?.personal?.summary === SUMMARY_NEW, `${tag} accepted: the summary is saved`, saved?.personal?.summary);
    check(r1?.bullets?.[0] === B0_NEW && r2?.bullets?.[0] === C0_NEW, `${tag} accepted: the kept bullets are saved`);
    check(r1?.bullets?.[1] === B1, `${tag} accepted: the skipped bullet is left alone`, r1?.bullets?.[1]);
    check(r1?.bullets?.[2] === B2 && r1?.bullets?.length === 3 && r2?.bullets?.length === 1, `${tag} accepted: no bullet added, none removed`);
    check(
      JSON.stringify(saved?.skills?.map((s) => s.name)) === JSON.stringify([...SKILLS_NEW, "IFRS"]),
      `${tag} accepted: the skills are re-ordered and the ticked one added`,
      JSON.stringify(saved?.skills?.map((s) => s.name)),
    );
    check(
      (saved?.certifications ?? []).length === 0 && !JSON.stringify(saved).includes("SAP"),
      `${tag} accepted: nothing the user did not tick is on the CV`,
    );
    check(
      saved?.personal?.firstName === "Pack" && saved?.personal?.email === "pack.smoke@example.com" && saved?.education?.length === 1,
      `${tag} accepted: the rest of the CV is untouched`,
    );

    // 6. "Your application pack".
    check(
      (await page.evaluate(() => document.activeElement?.id ?? "")) === "pack-heading" &&
        (await pack.getByRole("heading", { name: "Your application pack" }).count()) === 1,
      `${tag} the pack card replaces the review and takes focus`,
    );
    const letter = pack.getByRole("link", { name: "Write the cover letter" });
    const message = pack.getByRole("link", { name: "Write the recruiter message" });
    const download = pack.getByRole("button", { name: "Download the tailored CV" });
    check(
      (await letter.getAttribute("href")) === "/cover-letter" &&
        (await message.getAttribute("href")) === "/linkedin-message" &&
        (await download.count()) === 1,
      `${tag} three actions: tailored CV, cover letter, recruiter message`,
    );
    check(
      (await minHeight(download)) >= 44 && (await minHeight(letter)) >= 44 && (await minHeight(message)) >= 44,
      `${tag} the three actions are at least 44px high`,
    );
    // 6b. Accepting saved this application on the device, and the card says so.
    const savedNote = pack.locator("[data-pack-saved]");
    check(
      ((await savedNote.locator("p").first().textContent()) ?? "").trim() === "Saved to your applications on this device.",
      `${tag} the pack card says "Saved to your applications on this device."`,
    );
    const packTitle = savedNote.getByLabel("Name of this application");
    check((await packTitle.inputValue()) === "Senior Accountant", `${tag} the application is named after the job title, in a field`, await packTitle.inputValue());
    check((await minHeight(packTitle)) >= 44, `${tag} the name field is at least 44px high`, `${await minHeight(packTitle)}px`);
    const apps = await storedApplications(page);
    const first = apps?.items?.[0];
    check(apps?.v === 1 && apps.items.length === 1, `${tag} one application is stored, in a versioned record`, JSON.stringify(apps).slice(0, 120));
    check(
      first?.title === "Senior Accountant" && first?.changes === CHANGES - 1 && first?.jobText === JOB_TEXT && !Number.isNaN(Date.parse(first?.createdAt)),
      `${tag} it holds the title, the ${CHANGES - 1} changes kept, the pasted ad and the date`,
      JSON.stringify({ ...first, cv: undefined }).slice(0, 200),
    );
    check(
      first?.cv?.personal?.summary === SUMMARY_NEW &&
        first?.cv?.experience?.[0]?.bullets?.[1] === B1 &&
        JSON.stringify(first?.cv?.skills?.map((x) => x.name)) === JSON.stringify([...SKILLS_NEW, "IFRS"]),
      `${tag} its CV is the tailored CV as it was accepted`,
    );
    check(!("photo" in (first?.cv?.personal ?? { photo: 1 })), `${tag} the snapshot carries no photo`);
    check((await events(page)).filter((e) => e.event === "application_saved").length === 1, `${tag} dataLayer: application_saved once`);

    const list = page.locator("[data-saved-applications]");
    const listRows = list.locator("[data-application-row]");
    check(
      (await list.getByRole("heading", { name: "Your applications" }).count()) === 1 && (await listRows.count()) === 1,
      `${tag} "Your applications" lists it`,
    );
    check(
      /^\d{1,2} \w{3} \d{4} · 4 changes kept$/.test(((await listRows.first().locator("[data-application-meta]").textContent()) ?? "").trim()),
      `${tag} the row shows the date and the number of changes`,
      (await listRows.first().locator("[data-application-meta]").textContent()) ?? "",
    );
    check((await list.locator("[data-application-photo-note]").count()) === 0, `${tag} no line about the photo while the CV has none`);

    // Rename in the card: Enter saves it, the list follows, nothing moves.
    const downloadY = (await download.boundingBox())?.y;
    await packTitle.fill("  Example Distribution   Senior Accountant ");
    await packTitle.press("Enter");
    check(
      (await packTitle.inputValue()) === "Example Distribution Senior Accountant" &&
        (await storedApplications(page))?.items?.[0]?.title === "Example Distribution Senior Accountant",
      `${tag} Enter renames the application (trimmed, one line)`,
      await packTitle.inputValue(),
    );
    check(
      (await listRows.first().locator("[data-application-title]").inputValue()) === "Example Distribution Senior Accountant",
      `${tag} the list shows the new name`,
    );
    check(Math.abs(((await download.boundingBox())?.y ?? -99) - (downloadY ?? 0)) < 1, `${tag} renaming does not move the buttons below it`);

    // The link to the list: same page, no address change, keyboard on the heading.
    const seeList = savedNote.locator("[data-pack-applications-link]");
    check(((await seeList.textContent()) ?? "").trim() === "See your applications", `${tag} the pack card links to "Your applications"`);
    check((await minHeight(seeList)) >= 44, `${tag} that link is at least 44px high`, `${await minHeight(seeList)}px`);
    const urlBefore = page.url();
    await seeList.click();
    await page.waitForFunction(() => document.activeElement?.id === "applications-heading", null, { timeout: 4000 }).catch(() => {});
    check(
      (await page.evaluate(() => document.activeElement?.id)) === "applications-heading",
      `${tag} the link puts the keyboard on the "Your applications" heading`,
    );
    check(page.url() === urlBefore, `${tag} the link does not change the address`, page.url());
    await page.waitForFunction(
      () => {
        const r = document.getElementById("applications-heading")?.getBoundingClientRect();
        return !!r && r.top >= 0 && r.bottom <= window.innerHeight;
      },
      null,
      { timeout: 4000 },
    ).catch(() => {});
    check(
      await page.evaluate(() => {
        const r = document.getElementById("applications-heading")?.getBoundingClientRect();
        return !!r && r.top >= 0 && r.bottom <= window.innerHeight;
      }),
      `${tag} the heading is on screen after the link`,
    );
    // The smallest scroll that shows the list: the page's top bar stays put.
    check((await page.evaluate(() => window.scrollY)) === 0 || width < 1024, `${tag} the link does not scroll the window on a desktop`, String(await page.evaluate(() => window.scrollY)));
    check(
      (await events(page)).filter((e) => e.event === "cta_click" && e.cta_id === "pack_applications" && e.cta_location === "pack_card").length === 1,
      `${tag} dataLayer: the link is one cta_click with pack_applications`,
    );
    await download.scrollIntoViewIfNeeded();
    await noSideScroll("pack card");
    await axe(page, `${tag} pack card`);

    // The download is the page's own: named by the one rule, counted once.
    try {
      const [file] = await Promise.all([page.waitForEvent("download", { timeout: 45000 }), download.click()]);
      const target = path.join(tmp, file.suggestedFilename());
      await file.saveAs(target);
      const size = fs.statSync(target).size;
      check(size > 1000 && path.basename(target) === "CV_Pack_Smoke.pdf", `${tag} tailored download: CV_Pack_Smoke.pdf (${size} bytes)`, path.basename(target));
      await pack.locator("[data-download-support-card]").waitFor({ timeout: 4000 });
      ok(`${tag} the post-download card appears under the pack's download`);
    } catch (e) {
      fail(`${tag} tailored download`, String(e).slice(0, 160));
    }

    // 7. Analytics: names and counts, never text.
    const seen = await events(page);
    const count = (name) => seen.filter((e) => e.event === name);
    check(count("pack_started").length === 1, `${tag} dataLayer: pack_started once`);
    check(count("pack_plan_shown")[0]?.changes === CHANGES, `${tag} dataLayer: pack_plan_shown { changes: ${CHANGES} }`, JSON.stringify(count("pack_plan_shown")));
    check(count("pack_accepted")[0]?.changes === CHANGES - 1, `${tag} dataLayer: pack_accepted { changes: ${CHANGES - 1} }`, JSON.stringify(count("pack_accepted")));
    check(count("cv_export").length === 1 && count("cv_export_started").length === 1, `${tag} dataLayer: the download is one cv_export`);
    const leaked = await page.evaluate(
      (needles) =>
        (window.dataLayer || [])
          .filter((e) => e && typeof e.event === "string" && e.event.startsWith("pack_"))
          .some((e) => needles.some((n) => JSON.stringify(e).includes(n))),
      ["Accountant", "IFRS", "month-end", "Tally"],
    );
    check(!leaked, `${tag} dataLayer: no CV or advert text in a pack_* event`);

    // 7b. Every plan shown is counted for this browser, whichever flags are on.
    check(
      (await stored(page, "mmcv_pack_count")) === JSON.stringify({ v: 1, count: 1 }),
      `${tag} the plan shown was counted for this browser (mmcv_pack_count)`,
      (await stored(page, "mmcv_pack_count")) ?? "none",
    );

    // 7c. Coming back: the list is there before any match, with the new name.
    // In between, the current CV changed (a new first name, and a photo), so
    // the checks below can tell the saved CV from the current one.
    await page.evaluate((photo) => {
      const cv = JSON.parse(window.localStorage.getItem("makemycv:data"));
      cv.personal.firstName = "Changed";
      cv.personal.photo = photo;
      cv.personal.showPhoto = true;
      window.localStorage.setItem("makemycv:data", JSON.stringify(cv));
    }, TINY_PHOTO);
    await page.reload({ waitUntil: "domcontentloaded" });
    await list.waitFor({ timeout: 8000 });
    const row = listRows.first();
    const rowTitle = row.locator("[data-application-title]");
    check(
      (await page.locator("[data-application-pack]").count()) === 0 && (await listRows.count()) === 1,
      `${tag} after a reload the list shows before any match is run`,
    );
    check((await rowTitle.inputValue()) === "Example Distribution Senior Accountant", `${tag} the rename survived the reload`, await rowTitle.inputValue());
    check(
      ((await list.locator("[data-application-photo-note]").textContent()) ?? "").trim() ===
        "Your photo is not kept with them: a download uses the photo on your current CV.",
      `${tag} with a photo on the current CV, one line says which photo a download uses`,
    );

    // Rename in the list: leaving the field saves it; an empty name falls back.
    await rowTitle.fill("ADNOC finance role");
    await rowTitle.blur();
    check((await storedApplications(page))?.items?.[0]?.title === "ADNOC finance role", `${tag} leaving the field renames it`);
    await rowTitle.fill("   ");
    await rowTitle.press("Enter");
    check((await rowTitle.inputValue()) === "Application", `${tag} an empty name becomes "Application"`, await rowTitle.inputValue());
    await rowTitle.fill("Senior Accountant, Example Distribution");
    await rowTitle.press("Enter");
    await page.reload({ waitUntil: "domcontentloaded" });
    await list.waitFor({ timeout: 8000 });
    check(
      (await rowTitle.inputValue()) === "Senior Accountant, Example Distribution",
      `${tag} a rename in the list persists across a reload`,
      await rowTitle.inputValue(),
    );

    // The four actions, each a 44px target with its own name.
    const pdfBtn = row.getByRole("button", { name: "Download CV, Senior Accountant, Example Distribution" });
    const wordBtn = row.getByRole("button", { name: "Word, Senior Accountant, Example Distribution" });
    const adBtn = row.getByRole("button", { name: /^Show the job ad/ });
    const deleteBtn = row.getByRole("button", { name: /^Delete, / });
    for (const [name, button] of [["Download CV", pdfBtn], ["Word", wordBtn], ["Show the job ad", adBtn], ["Delete", deleteBtn]]) {
      check((await button.count()) === 1 && (await minHeight(button)) >= 44, `${tag} "${name}" is there and at least 44px high`, `${await button.count()} found`);
    }
    check((await minHeight(rowTitle)) >= 44, `${tag} the row's name field is at least 44px high`);

    // "Show the job ad" opens the saved ad under its own button.
    const ad = row.locator("[data-application-ad]");
    check((await adBtn.getAttribute("aria-expanded")) === "false" && !(await ad.isVisible()), `${tag} the ad starts closed`);
    await adBtn.scrollIntoViewIfNeeded();
    const adBtnY = (await adBtn.boundingBox())?.y;
    await adBtn.focus();
    await page.keyboard.press("Enter");
    check(
      (await ad.isVisible()) && ((await ad.textContent()) ?? "") === JOB_TEXT,
      `${tag} "Show the job ad" expands the saved ad (keyboard)`,
      ((await ad.textContent()) ?? "").slice(0, 60),
    );
    const hideBtn = row.getByRole("button", { name: /^Hide the job ad/ });
    check(
      (await hideBtn.getAttribute("aria-expanded")) === "true" && Math.abs(((await hideBtn.boundingBox())?.y ?? -99) - (adBtnY ?? 0)) < 1,
      `${tag} the button says it is open and has not moved`,
    );
    await noSideScroll("applications");
    await axe(page, `${tag} your applications`);
    await hideBtn.click();
    check(!(await ad.isVisible()), `${tag} "Hide the job ad" closes it`);

    // Downloads: the page's own path, and the SAVED CV (its name, not "Changed").
    for (const [kind, button, fileName] of [["pdf", pdfBtn, "CV_Pack_Smoke.pdf"], ["docx", wordBtn, "CV_Pack_Smoke.docx"]]) {
      try {
        const [file] = await Promise.all([page.waitForEvent("download", { timeout: 45000 }), button.click()]);
        const target = path.join(tmp, `saved-${file.suggestedFilename()}`);
        await file.saveAs(target);
        const size = fs.statSync(target).size;
        check(
          size > 1000 && file.suggestedFilename() === fileName,
          `${tag} a saved application downloads as ${fileName} (${size} bytes): the saved CV, named by the one rule`,
          file.suggestedFilename(),
        );
        await row.locator("[data-application-status]").getByText("Downloaded. It is the CV saved with this application.").waitFor({ timeout: 5000 });
        const mine = (await events(page)).filter((e) => e.event === "application_download");
        check(mine[mine.length - 1]?.format === kind, `${tag} dataLayer: application_download { format: ${kind} }`, JSON.stringify(mine));
      } catch (e) {
        fail(`${tag} saved application download (${kind})`, String(e).slice(0, 160));
      }
    }
    const afterDownloads = await events(page);
    const n = (name) => afterDownloads.filter((e) => e.event === name).length;
    check(
      n("cv_export") === 2 && n("cv_export_started") === 2 && n("application_download") === 2,
      `${tag} dataLayer: each saved download is one cv_export, counted by the page's own record`,
      `cv_export ${n("cv_export")}, started ${n("cv_export_started")}, application_download ${n("application_download")}`,
    );
    check(
      (await list.locator("[data-download-support-card]").count()) === 1,
      `${tag} the post-download card appears under the list`,
    );
    check(
      (await storedCv(page))?.personal?.firstName === "Changed",
      `${tag} downloading a saved application does not touch the current CV`,
    );

    // Delete asks once, inline, with the keyboard on "Keep it".
    const rawBeforeDelete = await stored(page, APPLICATIONS_KEY);
    await deleteBtn.click();
    const confirm = row.locator("[data-application-confirm]");
    check(
      (await confirm.isVisible()) &&
        (await page.getByRole("dialog").count()) === 0 &&
        (await page.evaluate(() => (document.activeElement?.textContent ?? "").trim())) === "Keep it",
      `${tag} Delete asks once, inline (no dialog), with the keyboard on "Keep it"`,
    );
    check((await stored(page, APPLICATIONS_KEY)) === rawBeforeDelete, `${tag} nothing is deleted before the answer`);
    check((await minHeight(confirm.getByRole("button", { name: "Delete it" }))) >= 44, `${tag} the two answers are at least 44px high`);
    await axe(page, `${tag} delete question`);
    await confirm.getByRole("button", { name: "Keep it" }).focus();
    await page.keyboard.press("Enter");
    check(
      (await listRows.count()) === 1 && (await page.evaluate(() => (document.activeElement?.textContent ?? "").trim())) === "Delete",
      `${tag} "Keep it" keeps the row and returns the keyboard to Delete`,
    );
    await deleteBtn.click();
    await confirm.getByRole("button", { name: "Delete it" }).click();
    check(
      (await listRows.count()) === 0 && (await stored(page, APPLICATIONS_KEY)) === null,
      `${tag} "Delete it" removes the application from the list and from storage`,
      (await stored(page, APPLICATIONS_KEY)) ?? "",
    );
    check(
      ((await list.locator("[data-application-list-status]").textContent()) ?? "").trim() === "Deleted. No saved applications on this device." &&
        (await page.evaluate(() => document.activeElement?.id ?? "")) === "applications-heading",
      `${tag} the deletion is said, and the keyboard is on the list's heading`,
    );
    check((await events(page)).filter((e) => e.event === "application_deleted").length === 1, `${tag} dataLayer: application_deleted once`);
    const leakedApp = await page.evaluate(
      (needles) =>
        (window.dataLayer || [])
          .filter((e) => e && typeof e.event === "string" && e.event.startsWith("application_"))
          .some((e) => needles.some((x) => JSON.stringify(e).includes(x))),
      ["Accountant", "Example Distribution", "IFRS", "Smoke"],
    );
    check(!leakedApp, `${tag} dataLayer: no title, CV or advert text in an application_* event`);
    await axe(page, `${tag} empty list after a delete`);

    // 8. "Nothing to change" is a note, not an error.
    state.tailorReply = NOTHING_REPLY;
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await pack.getByRole("button", { name: "Tailor my CV" }).click();
    await page.locator('[data-application-pack="nothing"]').waitFor({ timeout: 8000 });
    const note = pack.locator("[data-pack-nothing-note]");
    const noteStyle = await note.evaluate((el) => ({ text: el.textContent ?? "", color: getComputedStyle(el).color }));
    const red = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--ff-red)";
      document.body.appendChild(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    check(
      /^Nothing to change for this ad\./.test(noteStyle.text) && noteStyle.color !== red && (await pack.getByRole("alert").count()) === 0,
      `${tag} "nothing to change" renders as a note in normal ink`,
      JSON.stringify(noteStyle),
    );
    const gaps = await pack.locator("[data-pack-missing] label").allTextContents();
    check(
      gaps.some((t) => t.trim().startsWith("SAP")) && gaps.some((t) => t.trim().startsWith("ACCA")),
      `${tag} the note lists what the ad asks for that the CV does not show`,
      JSON.stringify(gaps),
    );
    check((await events(page)).some((e) => e.event === "pack_nothing_to_change"), `${tag} dataLayer: pack_nothing_to_change`);
    check(
      (await page.locator("[data-pack-price]").count()) === 0 && !(await events(page)).some((e) => e.event.startsWith("pack_price_")),
      PRICE_ON
        ? `${tag} a browser that answered the price question is not asked on its second pack`
        : `${tag} price flag off: no price question on the second pack, and no pack_price_* event`,
    );
    check((await page.locator(SAVED_LIST).count()) === 0, `${tag} "nothing to change" saves no application`);
    check((await page.evaluate(() => document.activeElement?.id ?? "")) === "pack-heading", `${tag} focus moves to the note's heading`);
    await axe(page, `${tag} nothing to change`);

    // 9. A fault is said as one, and the offer stays.
    state.tailorReply = { status: 502, json: { error: "Couldn't reach the writing service. Please try again." } };
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await pack.getByRole("button", { name: "Tailor my CV" }).click();
    const alert = pack.getByRole("alert");
    const alerted = await alert.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
    check(
      alerted && /Couldn't reach the writing service/.test((await alert.textContent()) ?? "") && (await pack.getAttribute("data-application-pack")) === "idle",
      `${tag} a failed request shows its message and keeps the offer`,
    );
    await axe(page, `${tag} pack error`);

    // 10. "Start a new CV" clears the saved applications too, and says so.
    await page.evaluate(([k, v]) => window.localStorage.setItem(k, v), [APPLICATIONS_KEY, SEEDED_APPLICATIONS]);
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    await page.getByTestId("start-over").click();
    const startOver = page.getByRole("dialog", { name: "Start a new CV?" });
    await startOver.waitFor({ timeout: 5000 });
    check(
      /It also deletes the 1 saved application on this device, and the backup file does not include it\./.test(
        ((await startOver.textContent()) ?? "").replace(/\s+/g, " "),
      ),
      `${tag} the start-over dialog says the saved application goes too`,
      ((await startOver.locator("#start-over-body").textContent()) ?? "").replace(/\s+/g, " ").slice(-140),
    );
    await startOver.getByRole("button", { name: "Clear this CV and start new" }).click();
    await page.waitForURL(/step=personal/, { timeout: 5000 });
    await page.waitForTimeout(800);
    check((await stored(page, APPLICATIONS_KEY)) === null, `${tag} "Start a new CV" removes the saved applications`);
    check(
      (await stored(page, "mmcv_pack_count")) !== null,
      `${tag} …and leaves the browser's own records (the pack count) alone`,
    );
  } catch (e) {
    fail(`${tag} flow`, String(e).slice(0, 300));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  await ctx.close();
}

// ── A browser that refuses the write is told, and nothing else breaks ───────
async function saveRefused(browser, width) {
  const { ctx, page } = await open(browser, width, {
    refuseKey: APPLICATIONS_KEY,
    seed: PRICE_ON ? { mmcv_pack_price: ANSWERED_PRICE } : {},
  });
  const tag = `storage full @${width}`;
  const pack = page.locator("[data-application-pack]");
  try {
    await analyse(page);
    await pack.getByRole("button", { name: "Tailor my CV" }).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 8000 });
    await pack.getByRole("button", { name: /^Accept all/ }).click();
    await page.locator('[data-application-pack="done"]').waitFor({ timeout: 5000 });
    check(
      ((await pack.locator("[data-pack-save-failed]").textContent()) ?? "").replace(/\s+/g, " ").trim() ===
        "This application could not be saved on this device. Your CV changes are saved, and you can still download it here.",
      `${tag}: the card says the application could not be saved on this device`,
    );
    check(
      (await pack.locator("[data-pack-saved]").count()) === 0 && (await page.locator(SAVED_LIST).count()) === 0,
      `${tag}: it does not claim a save, and no list appears`,
    );
    await page.waitForTimeout(900);
    check((await storedCv(page))?.personal?.summary === SUMMARY_NEW, `${tag}: the accepted changes are still saved to the CV`);
    const seen = await events(page);
    check(
      seen.some((e) => e.event === "pack_accepted") && !seen.some((e) => e.event === "application_saved"),
      `${tag}: pack_accepted is counted, application_saved is not`,
    );
    check((await pack.getByRole("button", { name: "Download the tailored CV" }).count()) === 1, `${tag}: the pack's download is still offered`);
    await axe(page, `${tag}`);
  } catch (e) {
    fail(tag, String(e).slice(0, 300));
  }
  await ctx.close();
}

// ── The pack price question (both flags on) ─────────────────────────────────
const PRICE_BUTTONS = ["3 packs · AED 19", "10 packs · AED 49", "Not for me"];

async function priceFlow(browser, width, choice) {
  const { ctx, page, state } = await open(browser, width);
  const tag = `price "${choice}" @${width}`;
  const pack = page.locator("[data-application-pack]");
  const question = page.locator('[data-pack-price="ask"]');
  const thanks = page.locator('[data-pack-price="thanks"]');
  const priceEvents = async () => (await events(page)).filter((e) => e.event.startsWith("pack_price_"));
  try {
    // 1. The first pack: no question, nothing in its way.
    await analyse(page);
    await page.locator('[data-application-pack="idle"]').waitFor({ timeout: 5000 });
    check(
      (await question.count()) === 0 && (await pack.getByRole("button", { name: "Tailor my CV" }).count()) === 1,
      `${tag}: the first pack shows the offer, not the question`,
    );
    await pack.getByRole("button", { name: "Tailor my CV" }).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 8000 });
    check((await stored(page, "mmcv_pack_count")) === JSON.stringify({ v: 1, count: 1 }), `${tag}: the plan shown is counted`);
    check((await question.count()) === 0, `${tag}: no question during the review`);
    await pack.getByRole("button", { name: /^Accept all/ }).click();
    await page.locator('[data-application-pack="done"]').waitFor({ timeout: 5000 });
    check((await question.count()) === 0 && (await priceEvents()).length === 0, `${tag}: no question and no pack_price_* event on the first pack`);

    // 2. Coming back for another: the question stands where the offer was.
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-application-pack="price"]').waitFor({ timeout: 5000 });
    check(
      (await pack.getByRole("heading", { name: "Your first pack was free" }).count()) === 1 &&
        (await pack.getByRole("heading", { name: "Prepare my application for this job" }).count()) === 0,
      `${tag}: the second visit to the card shows the question instead of the offer`,
    );
    const said = ((await question.locator("p").first().textContent()) ?? "").replace(/\s+/g, " ").trim();
    check(
      said ===
        "We plan to sell more packs as credits, with no subscription, and credits will never expire. They are not on sale yet, so nothing is charged and packs stay free for now. Which would you choose?",
      `${tag}: it says the credits are not on sale and nothing is charged`,
      said,
    );
    const buttons = question.getByRole("group", { name: "Which would you choose?" }).getByRole("button");
    check(
      JSON.stringify((await buttons.allTextContents()).map((t) => t.trim())) === JSON.stringify(PRICE_BUTTONS),
      `${tag}: three answers, with the prices from the one list`,
      JSON.stringify(await buttons.allTextContents()),
    );
    check(
      (await pack.getByRole("button", { name: "Tailor my CV" }).count()) === 0 &&
        (await pack.getByRole("link").count()) === 0 &&
        (await pack.locator("input, form, a").count()) === 0,
      `${tag}: no "Tailor my CV" button, no link and no field while the question stands`,
    );
    check(state.tailorCalls === 1, `${tag}: no request is made before an answer`, `${state.tailorCalls} call(s)`);
    let lowest = 999;
    for (let i = 0; i < 3; i++) lowest = Math.min(lowest, Math.round((await buttons.nth(i).boundingBox())?.height ?? 0));
    check(lowest >= 44, `${tag}: the three answers are at least 44px high`, `${lowest}px`);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    check(w <= width, `${tag}: no horizontal page scroll`, `scrollWidth ${w}`);
    await question.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => (window.dataLayer || []).some((e) => e && e.event === "pack_price_view"), null, { timeout: 5000 }).catch(() => {});
    const viewed = (await priceEvents()).filter((e) => e.event === "pack_price_view");
    check(viewed.length === 1, `${tag}: dataLayer: pack_price_view once the question is on screen`, JSON.stringify(await priceEvents()));
    await axe(page, `${tag} question`);

    // 3. Any answer: recorded, thanked, and the offer is back.
    const label = choice === "three" ? PRICE_BUTTONS[0] : choice === "ten" ? PRICE_BUTTONS[1] : PRICE_BUTTONS[2];
    await question.getByRole("button", { name: label }).click();
    await page.locator('[data-application-pack="idle"]').waitFor({ timeout: 5000 });
    check(
      ((await thanks.textContent()) ?? "").trim() === "Thanks, that helps us decide. Packs stay free for now.",
      `${tag}: the answer is thanked, and packs stay free`,
      (await thanks.textContent()) ?? "",
    );
    check(
      (await page.evaluate(() => document.activeElement?.getAttribute("data-pack-price") ?? "")) === "thanks",
      `${tag}: the keyboard is on the thanks, not dropped`,
    );
    const tailorBtn = pack.getByRole("button", { name: "Tailor my CV" });
    check(
      (await pack.getByRole("heading", { name: "Prepare my application for this job" }).count()) === 1 &&
        (await tailorBtn.isEnabled()) &&
        (await pack.locator("[data-pack-disclosure]").count()) === 1,
      `${tag}: the normal offer is back, with its disclosure and its button`,
    );
    const chosen = (await priceEvents()).filter((e) => e.event === "pack_price_choice");
    check(chosen.length === 1 && chosen[0].outcome === choice, `${tag}: dataLayer: pack_price_choice { outcome: ${choice} }`, JSON.stringify(chosen));
    check(
      (await stored(page, "mmcv_pack_price")) === JSON.stringify({ v: 1, choice }),
      `${tag}: the answer is stored for this browser`,
      (await stored(page, "mmcv_pack_price")) ?? "none",
    );
    check(state.tailorCalls === 1, `${tag}: answering makes no request`);
    await axe(page, `${tag} thanks and offer`);

    // 4. Carry on: the pack works as before.
    await tailorBtn.click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 8000 });
    check(state.tailorCalls === 2 && (await thanks.count()) === 0, `${tag}: "Tailor my CV" carries on to the plan`);

    // 5. Never again in this browser.
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-application-pack="idle"]').waitFor({ timeout: 5000 });
    await page.waitForTimeout(300);
    check(
      (await page.locator("[data-pack-price]").count()) === 0 && (await priceEvents()).length === 0,
      `${tag}: a reload does not ask again`,
    );
  } catch (e) {
    fail(tag, String(e).slice(0, 300));
  }
  await ctx.close();
}

const browser = await launch();
console.log(`application pack smoke against ${BASE} (flag ${FLAG_ON ? "on" : "off"})\n`);
console.log(`price question: ${PRICE_ON ? "on" : "off"}\n`);
for (const width of [1280, 375]) {
  if (!FLAG_ON) {
    await flagOff(browser, width);
    continue;
  }
  if (PRICE_ON) for (const choice of ["three", "ten", "none"]) await priceFlow(browser, width, choice);
  await flow(browser, width);
  await saveRefused(browser, width);
}
await browser.close();

if (failures.length) {
  console.log(`\n${failures.length} failure(s)`);
  process.exit(1);
}
console.log(`\npack smoke (flag ${FLAG_ON ? "on" : "off"}): all checks passed`);
