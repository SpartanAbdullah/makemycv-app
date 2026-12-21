// The Experience step on a phone and a laptop (4A, 2026-12-20).
//
// Drives the real step in a browser and fails when:
//   - a fresher's empty step does not go on, or shows anything in red;
//   - an empty Role 2 beside a filled Role 1 stops Continue, is not removed,
//     or cannot be put back with Undo;
//   - a message names a field by another word than the label on the screen;
//   - the dates are not a month list and a number box, a reversed range is
//     printed, or "Swap the dates" does not fix it;
//   - a toast sits on a button of the Continue bar;
//   - there is more than one AI bullets button, or Accept / Reject are not
//     written in words;
//   - with the keyboard up (a 390px window cut to 460px tall) the field being
//     typed in or the Continue button is off the screen;
//   - an analytics event of this step carries anything but its closed lists.
//
// Three made-up people: a fresher (nothing to enter), a cashier with an empty
// second role, and a role whose dates are the wrong way round.
//
// Usage:
//   npm run build && npx next start -p 3271        (or the app-wt-4a launch entry)
//   SMOKE_BASE=http://localhost:3271 npm run smoke:experience
//   SMOKE_SHOTS=<folder> keeps pictures.
//
// Deliberately NOT a `test:*` script: `npm test` must stay runnable without a
// server or a browser.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SHOTS = process.env.SMOKE_SHOTS;
const failures = [];
let passes = 0;
const ok = (label) => {
  passes++;
  console.log(`PASS  ${label}`);
};
const fail = (label, detail) => {
  failures.push(label);
  console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
};
const check = (cond, label, detail) => (cond ? ok(label) : fail(label, detail));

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
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

const TYPED = ["Cashier", "Example Market", "Handled cash for a 12-till store", "Sales Assistant", "Blue Lane"];

const AI_REPLY = {
  type: "bullets",
  results: [
    "Served customers at the till during peak evening hours.",
    "Balanced the cash drawer at the end of each shift.",
  ],
};

async function newPage(browser, viewport, phone) {
  const ctx = await browser.newContext({ viewport, hasTouch: phone, isMobile: phone });
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|vercel-scripts\.com/,
    (route) => route.abort("blockedbyclient"),
  );
  // The AI route is never called for real: this check is about the page.
  await ctx.route("**/api/ai-improve", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(AI_REPLY) }),
  );
  const page = await ctx.newPage();
  return { ctx, page };
}

async function openExperience(page) {
  await page.goto(`${BASE}/builder?step=experience`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Continue →" }).waitFor({ timeout: 60000 });
  await page.getByText("Loading your saved CV").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
  await page.getByLabel("Job title").first().waitFor({ timeout: 15000 });
}

const storedNow = (page) =>
  page.evaluate(() => {
    try {
      return JSON.parse(window.localStorage.getItem("makemycv:data") || "{}").experience ?? [];
    } catch {
      return [];
    }
  });

// The form writes to the store after 250ms and the store to the browser
// after 500ms more: wait for the save to settle, or for what is expected.
async function stored(page, until) {
  const end = Date.now() + 4000;
  let last = await storedNow(page);
  if (!until) {
    await page.waitForTimeout(1300);
    return storedNow(page);
  }
  while (Date.now() < end) {
    last = await storedNow(page);
    if (until(last)) return last;
    await page.waitForTimeout(150);
  }
  return last;
}

const pressContinue = (page) => page.getByRole("button", { name: "Continue →" }).click();
const atStep = (page, step) => page.waitForURL(new RegExp(`step=${step}`), { timeout: 6000 }).then(() => true).catch(() => false);

async function fillRole(page, { title, company, month, year, achievement }) {
  if (title !== undefined) await page.getByLabel("Job title").first().fill(title);
  if (company !== undefined) await page.getByLabel("Company").first().fill(company);
  if (month !== undefined) await page.getByLabel("Start date, month").first().selectOption({ label: month });
  if (year !== undefined) await page.getByLabel("Start date, year").first().fill(year);
  if (achievement !== undefined) await page.getByLabel("Achievement 1").first().fill(achievement);
}

// No button of the Continue bar shares a pixel with a toast.
const toastOverBar = (page) =>
  page.evaluate(() => {
    const toasts = [...document.querySelectorAll('.ff-toaster [role="status"]')].map((t) => t.getBoundingClientRect());
    const buttons = [...document.querySelectorAll("[data-sticky-nav] button")]
      .filter((b) => b.getClientRects().length > 0)
      .map((b) => ({ name: b.textContent.trim(), r: b.getBoundingClientRect() }));
    const hit = [];
    for (const t of toasts) {
      for (const b of buttons) {
        if (t.bottom > b.r.top && t.top < b.r.bottom && t.right > b.r.left && t.left < b.r.right) hit.push(b.name);
      }
    }
    return { toasts: toasts.length, buttons: buttons.length, hit };
  });

const browser = await launch();

for (const [where, viewport, phone] of [
  ["phone-390", { width: 390, height: 844 }, true],
  ["laptop-1440", { width: 1440, height: 900 }, false],
]) {
  /* ── A. A fresher: nothing to enter ─────────────────────────────────── */
  {
    const { ctx, page } = await newPage(browser, viewport, phone);
    await openExperience(page);
    await shot(page, `${where}-1-empty-step`);

    // Labels: what is asked for and what is not.
    // The label's own words, then its mark ("required" / "optional").
    const labels = await page.evaluate(() =>
      [...document.querySelectorAll(".cv-entry-card .cv-field")].map((f) => {
        const label = f.querySelector("label, span");
        const mark = label?.querySelector("span");
        const own = [...(label?.childNodes ?? [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
        return `${own} ${mark?.textContent.trim() ?? ""}`.trim();
      }),
    );
    for (const want of ["Job title required", "Company required", "Start date required", "End date optional", "City optional"]) {
      check(labels.includes(want), `${where} fresher: label "${want}"`, labels.join(" | "));
    }
    check(await page.getByRole("button", { name: "Skip for now" }).isVisible(), `${where} fresher: "Skip for now" is there`);

    await pressContinue(page);
    check(await atStep(page, "education"), `${where} fresher: Continue on the empty step goes on`, page.url());
    const exp = await stored(page);
    check(exp.length <= 1, `${where} fresher: the one empty card is left as it was`, `${exp.length} cards`);
    const removedToast = await page.locator(".ff-toaster").getByText(/empty roles? removed/).count();
    check(removedToast === 0, `${where} fresher: nothing is said to have been removed`);

    // Back on the step: nothing in red.
    await openExperience(page);
    const red = await page.evaluate(() => document.querySelectorAll('[aria-invalid="true"], [role="alert"], .cv-input-error').length);
    check(red === 0, `${where} fresher: nothing on the step is in red`, `${red} marked`);
    await ctx.close();
  }

  /* ── B. A filled Role 1 and an empty Role 2 ─────────────────────────── */
  {
    const { ctx, page } = await newPage(browser, viewport, phone);
    await openExperience(page);
    await fillRole(page, { title: "Cashier", company: "Example Market", month: "Mar", year: "2021", achievement: "Handled cash for a 12-till store." });
    await page.getByRole("button", { name: "Add another role" }).click();
    await page.waitForTimeout(400);
    await shot(page, `${where}-2-empty-second-role`);

    await pressContinue(page);
    check(await atStep(page, "education"), `${where} empty Role 2: one press of Continue goes on`, page.url());
    const toast = page.locator(".ff-toaster").getByText("1 empty role removed");
    check(await toast.waitFor({ timeout: 4000 }).then(() => true).catch(() => false), `${where} empty Role 2: "1 empty role removed" is said`);
    await page.waitForTimeout(700);
    const over = await toastOverBar(page);
    check(over.toasts > 0 && over.buttons > 0 && over.hit.length === 0, `${where}: the toast is not on the Continue bar`, JSON.stringify(over));
    await shot(page, `${where}-3-removed-toast-clear-of-continue`);

    let exp = await stored(page, (e) => e.length === 1);
    check(exp.length === 1 && exp[0].role === "Cashier", `${where} empty Role 2: the saved CV has the one real role`, JSON.stringify(exp.map((e) => e.role)));

    await page.locator(".ff-toaster").getByRole("button", { name: "Undo" }).click();
    exp = await stored(page, (e) => e.length === 2);
    check(exp.length === 2 && exp[0].role === "Cashier" && exp[1].role === "", `${where} empty Role 2: Undo puts the empty card back, in its place`, JSON.stringify(exp.map((e) => e.role)));

    // Analytics: closed lists only, nothing typed.
    const events = await page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "builder_experience_action"));
    const actions = events.map((e) => e.action);
    check(actions.includes("empty_roles_removed") && actions.includes("empty_roles_restored"), `${where} analytics: removed and restored are counted`, actions.join(", "));
    const allowedKeys = new Set(["event", "action", "error_reason"]);
    const allowedValues = new Set(["builder_experience_action", "continue_blocked", "empty_roles_removed", "empty_roles_restored", "dates_swapped", "skip_clicked", "title_missing", "company_missing", "start_missing", "achievements_missing", "several", "other"]);
    const stray = events.flatMap((e) => Object.entries(e).filter(([k, v]) => v !== undefined && (!allowedKeys.has(k) || !allowedValues.has(v))));
    check(stray.length === 0, `${where} analytics: only listed keys and values`, JSON.stringify(stray));
    const whole = await page.evaluate(() => JSON.stringify(window.dataLayer ?? []));
    check(!TYPED.some((t) => whole.includes(t)), `${where} analytics: nothing typed is in any event`);
    await ctx.close();
  }

  /* ── C. A half-filled role: messages in the labels' own words ───────── */
  {
    const { ctx, page } = await newPage(browser, viewport, phone);
    await openExperience(page);
    await fillRole(page, { title: "Sales Assistant" });
    await pressContinue(page);
    await page.waitForTimeout(600);
    check(/step=experience/.test(page.url()), `${where} half-filled role: Continue waits`);
    const said = await page.evaluate(() =>
      [...document.querySelectorAll(".cv-entry-card .cv-field span, .cv-entry-card [role='alert']")]
        .map((e) => e.textContent.trim())
        .filter((t) => / is required$|^Achievements: /.test(t)),
    );
    for (const want of ["Company is required", "Start date is required", "Achievements: add at least one line, or use Skip for now"]) {
      check(said.includes(want), `${where} half-filled role: says "${want}"`, said.join(" | "));
    }
    check(!said.includes("Job title is required"), `${where} half-filled role: the filled job title is not asked for`);
    const labelWords = ["Job title", "Company", "Start date", "End date", "City", "Achievements"];
    check(said.every((m) => labelWords.some((l) => m.startsWith(l))), `${where} half-filled role: every message starts with a label on the screen`, said.join(" | "));
    await shot(page, `${where}-4-messages-match-labels`);

    const blocked = await page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "builder_experience_action").map((e) => `${e.action}:${e.error_reason}`));
    check(blocked.includes("continue_blocked:several"), `${where} analytics: a stopped Continue is one category`, blocked.join(", "));

    // Fixing a field clears its message without another press.
    await page.getByLabel("Company").first().fill("Blue Lane");
    await page.waitForTimeout(300);
    const still = await page.evaluate(() => [...document.querySelectorAll(".cv-entry-card .cv-field span")].some((e) => e.textContent.trim() === "Company is required"));
    check(!still, `${where} half-filled role: the message goes when the field is filled`);

    await page.getByRole("button", { name: "Skip for now" }).click();
    check(await atStep(page, "education"), `${where} half-filled role: "Skip for now" still goes on`);
    await ctx.close();
  }

  /* ── D. Dates: month list, number box, Present, the wrong way round ─── */
  {
    const { ctx, page } = await newPage(browser, viewport, phone);
    await openExperience(page);
    const year = page.getByLabel("Start date, year").first();
    const attrs = await year.evaluate((el) => ({ inputmode: el.getAttribute("inputmode"), pattern: el.getAttribute("pattern"), type: el.getAttribute("type") ?? "text", max: el.getAttribute("maxlength") }));
    check(attrs.inputmode === "numeric" && attrs.pattern === "[0-9]*" && attrs.max === "4", `${where} dates: the year opens the number keyboard`, JSON.stringify(attrs));
    check((await page.getByLabel("Start date, month").first().evaluate((el) => el.tagName)) === "SELECT", `${where} dates: the month is a list`);

    await year.fill("");
    await year.pressSequentially("20a2x3");
    check((await year.inputValue()) === "2023", `${where} dates: letters do not get into the year`, await year.inputValue());

    await fillRole(page, { title: "Cashier", company: "Example Market", month: "Mar", achievement: "Handled cash for a 12-till store." });
    await page.waitForTimeout(700);
    let exp = await stored(page, (e) => e[0]?.startDate === "Mar 2023");
    check(exp[0]?.startDate === "Mar 2023", `${where} dates: stored as "Mar 2023"`, exp[0]?.startDate);

    // Half a year is never stored.
    await year.fill("20");
    exp = await stored(page, (e) => e[0]?.startDate === "");
    check(exp[0]?.startDate === "", `${where} dates: half a year is not stored`, exp[0]?.startDate);
    await year.fill("2023");

    // End before start.
    await page.getByLabel("End date, month").first().selectOption({ label: "Jan" });
    await page.getByLabel("End date, year").first().fill("2021");
    const prompt = page.getByTestId("dates-reversed").first();
    check(await prompt.waitFor({ timeout: 3000 }).then(() => true).catch(() => false), `${where} dates: an end before the start is pointed out`);
    await shot(page, `${where}-5-dates-reversed`);
    await page.waitForTimeout(700);

    // What the CV prints meanwhile: never the range backwards.
    if (!phone) {
      const body = await page.evaluate(() => [...document.querySelectorAll(".cv-print")].map((e) => e.innerText).join("\n"));
      check(body.length > 0, `${where} dates: the CV preview is on the page`);
      check(!/Mar 2023\s*[–-]\s*Jan 2021/.test(body), `${where} dates: the preview does not print "Mar 2023 – Jan 2021"`);
      check(/Jan 2021\s*[–-]\s*Mar 2023/.test(body), `${where} dates: the preview prints "Jan 2021 – Mar 2023"`);
    }

    await prompt.getByRole("button", { name: "Swap the dates" }).click();
    await page.waitForTimeout(800);
    check((await page.getByTestId("dates-reversed").count()) === 0, `${where} dates: "Swap the dates" clears the prompt`);
    exp = await stored(page, (e) => e[0]?.startDate === "Jan 2021" && e[0]?.endDate === "Mar 2023");
    check(exp[0]?.startDate === "Jan 2021" && exp[0]?.endDate === "Mar 2023", `${where} dates: the two dates changed places`, `${exp[0]?.startDate} / ${exp[0]?.endDate}`);
    check((await page.getByLabel("Start date, year").first().inputValue()) === "2021", `${where} dates: the boxes show the swapped dates`);

    // Present.
    await page.locator('input[name="experience.0.isCurrent"]').check();
    const present = page.locator('[data-date-field="endDate"] input').first();
    check((await present.inputValue()) === "Present" && (await present.isDisabled()), `${where} dates: "I currently work here" makes the end "Present"`);
    check((await page.getByTestId("dates-reversed").count()) === 0, `${where} dates: a current role is never called reversed`);
    await page.locator('input[name="experience.0.isCurrent"]').uncheck();

    // "Type it instead" keeps words the list cannot hold.
    await page.locator('[data-date-field="endDate"]').first().getByRole("button", { name: "Type it instead" }).click();
    const typedEnd = page.locator('[data-date-field="endDate"] input').first();
    await typedEnd.fill("Summer 2024");
    exp = await stored(page, (e) => e[0]?.endDate === "Summer 2024");
    check(exp[0]?.endDate === "Summer 2024", `${where} dates: a typed date is stored as typed`, exp[0]?.endDate);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByLabel("Job title").first().waitFor({ timeout: 30000 });
    await page.getByText("Loading your saved CV").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const after = await page.locator('[data-date-field="endDate"] input').first().inputValue();
    check(after === "Summer 2024", `${where} dates: after a reload the typed date is shown as it is, unchanged`, after);

    await pressContinue(page);
    check(await atStep(page, "education"), `${where} dates: Continue goes on`);
    await ctx.close();
  }

  /* ── E. One AI button; Accept and Reject in words ───────────────────── */
  {
    const { ctx, page } = await newPage(browser, viewport, phone);
    await openExperience(page);
    await fillRole(page, { title: "Cashier", company: "Example Market" });
    const ai = page.getByRole("button", { name: "Suggest bullets with AI" });
    check((await ai.count()) === 1, `${where} AI: one "Suggest bullets with AI" button`, `${await ai.count()} found`);
    check((await page.getByText("Uses AI: this text is sent securely").count()) === 1, `${where} AI: the sentence about what is sent is beside it`);
    await ai.click();
    const accept = page.getByRole("button", { name: "Accept suggestion" });
    check(await accept.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false), `${where} AI: suggestions arrive`);
    const words = await page.evaluate(() => [...document.querySelectorAll(".cv-btn-suggestion")].map((b) => b.textContent.trim()));
    check(words.filter((w) => w === "Accept").length === 2 && words.filter((w) => w === "Reject").length === 2 && words.filter((w) => w === "Edit").length === 2, `${where} AI: Accept, Edit and Reject are written on the buttons`, words.join(", "));
    const small = await page.evaluate(() => [...document.querySelectorAll(".cv-btn-suggestion")].filter((b) => b.getBoundingClientRect().height < 36).length);
    check(small === 0, `${where} AI: each of those buttons is at least 36px tall`);
    await shot(page, `${where}-6-ai-suggestions-in-words`);

    await page.getByRole("button", { name: "Reject suggestion" }).first().click();
    await page.waitForTimeout(300);
    check((await accept.count()) === 1, `${where} AI: Reject takes the suggestion away`);
    await accept.first().click();
    await page.waitForTimeout(500);
    const bullets = await page.evaluate(() => [...document.querySelectorAll('textarea[aria-label^="Achievement"]')].map((t) => t.value));
    check(bullets.includes("Balanced the cash drawer at the end of each shift."), `${where} AI: Accept adds the line to the achievements`, JSON.stringify(bullets));
    await ctx.close();
  }
}

/* ── F. A phone with the keyboard up ─────────────────────────────────────
   Playwright has no on-screen keyboard. What a keyboard does to the page is
   take the lower part of the window away, so the window is cut from 844px to
   460px tall after the field takes the keyboard, as Chrome on Android does. */
{
  const { ctx, page } = await newPage(browser, { width: 390, height: 844 }, true);
  await openExperience(page);
  await fillRole(page, { title: "Cashier", company: "Example Market" });
  const year = page.getByLabel("Start date, year").first();
  await year.tap();
  await page.setViewportSize({ width: 390, height: 460 });
  await page.waitForTimeout(500);
  await year.pressSequentially("2021");
  await page.waitForTimeout(400);
  const state = await page.evaluate(() => {
    const field = document.activeElement.getBoundingClientRect();
    const bar = document.querySelector("[data-sticky-nav]").getBoundingClientRect();
    const cont = [...document.querySelectorAll("[data-sticky-nav] button")].find((b) => b.textContent.includes("Continue"));
    const c = cont.getBoundingClientRect();
    const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
    return {
      active: document.activeElement.getAttribute("aria-label"),
      fieldTop: field.top,
      fieldBottom: field.bottom,
      barTop: bar.top,
      vh: window.innerHeight,
      continueInWindow: c.top >= 0 && c.bottom <= window.innerHeight,
      continueTappable: hit === cont || cont.contains(hit),
    };
  });
  check(state.active === "Start date, year", "keyboard up: the year box still has the keyboard", state.active);
  check(state.fieldTop >= 0 && state.fieldBottom <= state.barTop, "keyboard up: the box being typed in is on screen, above the Continue bar", JSON.stringify(state));
  check(state.continueInWindow && state.continueTappable, "keyboard up: Continue is on screen and takes a tap", JSON.stringify(state));
  await shot(page, "phone-390-7-keyboard-up-year");

  const bullet = page.getByLabel("Achievement 1").first();
  await bullet.tap();
  await bullet.pressSequentially("Handled cash for a 12-till store.");
  await page.waitForTimeout(400);
  const b = await page.evaluate(() => {
    const field = document.activeElement.getBoundingClientRect();
    const bar = document.querySelector("[data-sticky-nav]").getBoundingClientRect();
    return { top: field.top, bottom: field.bottom, barTop: bar.top };
  });
  check(b.top >= 0 && b.bottom <= b.barTop + 1, "keyboard up: the achievement being typed is above the Continue bar", JSON.stringify(b));
  await shot(page, "phone-390-8-keyboard-up-achievement");

  await page.getByRole("button", { name: "Continue →" }).tap();
  check(await atStep(page, "education"), "keyboard up: one tap on Continue goes on");
  const exp = await stored(page);
  check(exp[0]?.startDate === "2021", "keyboard up: a year alone is stored as the year", exp[0]?.startDate);
  await ctx.close();
}

await browser.close();

if (failures.length > 0) {
  console.error(`\nexperience-smoke: ${failures.length} check(s) FAILED, ${passes} passed`);
  process.exit(1);
}
console.log(`\nexperience-smoke: all ${passes} checks passed.`);
