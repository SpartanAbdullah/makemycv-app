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
// What the flag-on run checks, at 1280px and at 375px: the card and the
// disclosure above its button; what the request carries; a before and an
// after for every change; that nothing is written before "Accept all"; that
// Skip removes one change without moving the rows; the licence guard on the
// "ad also asks for" list; that accepting writes the kept changes to the
// stored CV and leaves the skipped one alone; the pack card's three actions
// and its download; the "nothing to change" note; the analytics events; and
// axe (no serious or critical violation) on every state.
//
// Deliberately NOT a `test:*` script: `npm test` must stay runnable without a
// server or a browser. Uses the installed Google Chrome when present.

import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3220";
const FLAG_ON = (process.env.SMOKE_PACK ?? "on") !== "off";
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
    bullets: { total: 0, invalid: 0, unchanged: 0, tooLong: 0, numbers: 0, lostNumbers: 0, products: 0, credentials: 0 },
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
      .map((e) => ({ event: e.event, changes: e.changes })),
  );

/** A fresh context at `width` with the CV seeded and both routes mocked. */
async function open(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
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
  await page.evaluate((cv) => window.localStorage.setItem("makemycv:data", JSON.stringify(cv)), CV);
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
  const { ctx, page, state } = await open(browser, width);
  const tag = `flag off @${width}`;
  try {
    await analyse(page);
    await page.waitForTimeout(400);
    const cards = await page.locator("[data-application-pack]").count();
    const words = await page.getByText("Prepare my application for this job").count();
    check(cards === 0 && words === 0, `${tag}: no application pack card after a match`, `cards=${cards}, heading=${words}`);
    check(state.tailorCalls === 0, `${tag}: /api/tailor is never called`, `${state.tailorCalls} call(s)`);
    check(
      (await page.getByText("Download for this job").count()) > 0,
      `${tag}: the page's own tailored download is still there`,
    );
    const packEvents = (await events(page)).filter((e) => e.event.startsWith("pack_"));
    check(packEvents.length === 0, `${tag}: no pack_* event`, JSON.stringify(packEvents));
  } catch (e) {
    fail(tag, String(e).slice(0, 200));
  }
  await ctx.close();
}

// ── Flag on: the whole flow ─────────────────────────────────────────────────
async function flow(browser, width) {
  const desktop = width >= 1024;
  const { ctx, page, state } = await open(browser, width);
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
        "This sends your headline, summary, job history, skills, certifications, visa status and availability, plus the job ad, to our AI service. Your name, contact details and photo are not sent, and nothing is stored.",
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
  } catch (e) {
    fail(`${tag} flow`, String(e).slice(0, 300));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  await ctx.close();
}

const browser = await launch();
console.log(`application pack smoke against ${BASE} (flag ${FLAG_ON ? "on" : "off"})\n`);
for (const width of [1280, 375]) {
  if (FLAG_ON) await flow(browser, width);
  else await flagOff(browser, width);
}
await browser.close();

if (failures.length) {
  console.log(`\n${failures.length} failure(s)`);
  process.exit(1);
}
console.log(`\npack smoke (flag ${FLAG_ON ? "on" : "off"}): all checks passed`);
