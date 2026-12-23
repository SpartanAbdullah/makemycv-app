// NEEDS A BUILD WITH NEXT_PUBLIC_AI_FIXES=1. On a build without that switch
// run it as SMOKE_FIXES=off, or the four "Improve this bullet" checks fail
// (they did in the merge rehearsal of 22 Dec, run the wrong way).
//
// Experience 4B smoke (2026-12-20): coaching on a bullet, and Part A (no
// promised percentage on JD Match).
//
// Two made-up people, each on a laptop-sized and a 390px screen:
//   fresher   first job title → example bullets with blanks (never figures) →
//             one is used and edited; a duty line gets a tip that can be
//             hidden and never blocks; a line with no figure gets number
//             chips that add the person's own number and nothing without one;
//   manager   "Improve this bullet": consent before the first call, what is
//             sent, a "How many?" box, Accept (never blocked), exact Undo,
//             Edit, Skip, an honest "no" and a limit; then JD Match, where
//             the coach shows no "+N%".
// The AI routes are answered by this script; analytics hosts are blocked.
//
//   npx tsc -p tsconfig.test.json
//   NEXT_PUBLIC_AI_FIXES=1 npm run build, next start
//   SMOKE_BASE=http://localhost:3273 npm run smoke:bullet-coach
// With a build made WITHOUT the switch: SMOKE_FIXES=off (no "Improve this
// bullet"; tips, examples and chips as usual).

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { BULLET_COACH_ACTIONS, BULLET_COACH_KINDS } = require("../.test-build/analyticsEvents.js");

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
const OFF = process.env.SMOKE_FIXES === "off";
// SMOKE_CREDITS=on when the build also had NEXT_PUBLIC_KARAK_CREDITS=1 (with the pack and accounts switches).
const CREDITS = process.env.SMOKE_CREDITS === "on";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const failures = [];
const check = (cond, label, detail) => {
  if (cond) console.log(`PASS  ${label}`);
  else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
};
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
async function axe(page, label) {
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () => {
    const r = await window.axe.run({ include: [["form"]], exclude: [["[inert]"], [".cv-print"]] }, { resultTypes: ["violations"] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0]?.target?.join(" ") }));
  });
  const serious = result.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(serious.length === 0, `axe ${label}: no serious/critical violations`, serious.map((v) => `${v.id}[${v.impact}] ×${v.n} ${v.target}`).join("; "));
}

const REQUIREMENTS = { jobTitle: "Finance Manager", hardSkills: ["budgeting", "IFRS", "month-end close"], tools: ["SAP"], certifications: ["CMA"], softSkills: [], keywords: ["trading"] };
const AD = "Finance Manager for a trading group. You will own month-end close, prepare IFRS reports in SAP and lead budgeting. CMA preferred.";

async function newContext(viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/,
    (route) => route.abort("blockedbyclient"),
  );
  const sent = { fix: [], next: null, headers: [] };
  // With Karak Credits on as well (SMOKE_CREDITS=on): a signed-in person with credits.
  await ctx.route("**/api/account", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(process.env.SMOKE_CREDITS === "on" ? { signedIn: true, email: "sample.person@example.com", credits: 0 } : { signedIn: false }) }));
  await ctx.route("**/api/account/applications", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ applications: [] }) }));
  await ctx.route(/\/api\/credits(\?full=1)?$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ signedIn: true, justPaid: false, justPaidCredits: 0, balance: 500, refundableCredits: 500, nextExpiry: null, providers: ["ziina"], tailorTrial: false }) }));
  await ctx.route("**/api/fix-rewrite", async (route) => {
    const body = route.request().postDataJSON();
    sent.fix.push(body);
    const h = route.request().headers();
    sent.headers.push({ ref: h["x-credits-ref"] ?? null, action: h["x-credits-action"] ?? null, pack: h["x-credits-pack"] ?? null });
    const json = (status, payload) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
    if (sent.next === "nothing") {
      sent.next = null;
      return json(422, { error: "nothing_to_rewrite", message: "There was no honest way to reword this line without adding something you did not write. It is left as it is." });
    }
    if (sent.next === "limit") {
      sent.next = null;
      return json(429, { error: "rate_limited", message: "You've used your AI rewrites for now. They reset gradually. Your CV is unchanged, and you can still edit each line yourself.", retryAfter: 60 });
    }
    // A paid session, as the server answers one (lib/server/spendGate.ts): the paying request, then the ones that name it.
    const h2 = route.request().headers();
    if (h2["x-credits-action"] === "bullet_fix_session" || h2["x-credits-pack"]) {
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "x-credits-used": h2["x-credits-pack"] ? "included" : "paid" }, body: JSON.stringify({ rewrite: "Led the month-end close for the trading group" }) });
    }
    return json(200, { rewrite: body.kind === "metrics" ? "Prepared {{number}} management reports a month for the finance director" : "Led the month-end close for the trading group" });
  });
  await ctx.route("**/api/jd-match", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requirements: REQUIREMENTS }) }));
  await ctx.addInitScript(() => {
    const KEY = "__smoke_events";
    const keep = (e) => {
      try {
        if (!e || typeof e !== "object" || Array.isArray(e) || typeof e.event !== "string") return;
        const all = JSON.parse(sessionStorage.getItem(KEY) || "[]");
        all.push(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
        sessionStorage.setItem(KEY, JSON.stringify(all));
      } catch {}
    };
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...items) => {
      items.forEach(keep);
      return push(...items);
    };
  });
  return { ctx, sent };
}
const events = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));

async function openExperience(page, title) {
  await page.goto(`${BASE}/builder?step=experience`, { waitUntil: "networkidle" });
  const role = page.locator('input[name="experience.0.role"]');
  await role.waitFor({ timeout: 20000 });
  await role.fill(title);
  return {
    bullet: (i) => page.locator(`textarea[name="experience.0.bullets.${i}"]`),
    coach: () => page.locator("[data-bullet-coach]"),
  };
}
const setBullet = async (box, text) => {
  await box.fill(text);
  await box.page().waitForTimeout(250);
};
const savedCv = (page) => page.evaluate(() => localStorage.getItem("makemycv:data") ?? "");

// ── fresher: examples, the tip, the number chips ────────────────────────
async function fresher(viewport, name) {
  const { ctx, sent } = await newContext(viewport);
  const page = await ctx.newPage();
  const { bullet, coach } = await openExperience(page, "Sales Assistant");
  const starters = page.locator("[data-starter-bullets]");
  await starters.waitFor({ timeout: 8000 });
  const examples = await starters.locator("[data-starter]").allTextContents();
  check(examples.length >= 1 && examples.length <= 3, `${name}: the first job shows up to three examples`, String(examples.length));
  check(examples.every((e) => !/\d/.test(e)), `${name}: no example states a figure`, examples.join(" | "));
  check((await starters.textContent()).includes("examples, not facts about you"), `${name}: they are called examples`);
  await shot(page, `4b-${name}-1-examples`);
  await starters.locator("[data-starter]").first().click();
  await page.waitForTimeout(300);
  check((await bullet(0).inputValue()) === examples[0], `${name}: a picked example lands in the box, to edit`);
  check((await starters.count()) === 0, `${name}: the examples go once the job has a bullet`);
  check((await coach().count()) === 0, `${name}: a line with a blank still to fill gets no tip`);

  // A duty line.
  await setBullet(bullet(0), "Responsible for helping customers and the shop floor");
  const tip = coach().first();
  await tip.waitFor({ timeout: 5000 });
  check((await tip.getAttribute("data-bullet-coach")) === "duty" && (await tip.locator("[data-coach-message]").textContent()).includes("“Responsible for”"), `${name}: a duty line gets one plain tip that names its opening words`);
  const red = await bullet(0).evaluate((el) => ({ invalid: el.getAttribute("aria-invalid"), border: getComputedStyle(el).borderColor }));
  check(red.invalid !== "true", `${name}: the box is not marked as an error`, JSON.stringify(red));
  check(OFF ? (await tip.locator("[data-coach-improve]").count()) === 0 : (await tip.locator("[data-coach-improve]").count()) === 1, `${name}: "Improve this bullet" is ${OFF ? "not offered with the switch off" : "offered"}`);
  await shot(page, `4b-${name}-2-duty-tip`);
  await tip.locator("[data-coach-dismiss]").click();
  check((await coach().count()) === 0, `${name}: "Hide tip" hides it`);
  await bullet(0).press("End");
  await bullet(0).type(" daily");
  await page.waitForTimeout(250);
  check((await coach().count()) === 0, `${name}: and it stays hidden while the line is still that kind of line`);

  // No figure: the chips.
  await setBullet(bullet(0), "Managed the till and the customer returns desk");
  await coach().first().waitFor({ timeout: 5000 });
  check((await coach().first().getAttribute("data-bullet-coach")) === "no_figure", `${name}: an action with no figure gets the number tip`);
  const chips = coach().first().locator("[data-coach-chip]");
  check((await chips.count()) === 5, `${name}: five number chips`);
  await coach().first().locator('[data-coach-chip="per_day"]').click();
  const before = await bullet(0).inputValue();
  await coach().first().locator("[data-coach-add-number]").click();
  check((await bullet(0).inputValue()) === before, `${name}: with no number typed, nothing is added`);
  await coach().first().locator("[data-coach-number] input").fill("lots");
  await coach().first().locator("[data-coach-add-number]").click();
  check((await bullet(0).inputValue()) === before, `${name}: a word is not a number: nothing is added`);
  await coach().first().locator("[data-coach-number] input").fill("60");
  await shot(page, `4b-${name}-3-number-chip`);
  await coach().first().locator("[data-coach-add-number]").click();
  await page.waitForTimeout(1500);
  check((await bullet(0).inputValue()) === "Managed the till and the customer returns desk, about 60 a day", `${name}: the person's own number is added to the line`, await bullet(0).inputValue());
  check((await coach().count()) === 0, `${name}: the tip goes once the line has a figure`);
  check((await savedCv(page)).includes("about 60 a day"), `${name}: and the line is saved in this browser`);
  check(sent.fix.length === 0, `${name}: none of this sent anything to the AI route`);

  // Nothing blocks: the tip is not a validation error.
  await setBullet(bullet(0), "Responsible for the shop floor and the stock room");
  await page.waitForTimeout(1500);
  check((await savedCv(page)).includes("Responsible for the shop floor and the stock room"), `${name}: a weak line is saved like any other`);
  await axe(page, `experience step (${name})`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll`, `${overflow}px`);
  const ev = (await events(page)).filter((e) => e.event === "bullet_coach_action");
  check(ev.every((e) => BULLET_COACH_ACTIONS.includes(e.action) && BULLET_COACH_KINDS.includes(e.fix_type) && Object.keys(e).length === 3), `${name}: bullet_coach_action carries closed-list words only`, JSON.stringify(ev.slice(0, 3)));
  for (const a of ["nudge_shown", "nudge_dismissed", "number_inserted", "starter_inserted"]) check(ev.some((e) => e.action === a), `${name}: "${a}" is counted`);
  check(ev.filter((e) => e.action === "nudge_shown").length === 1, `${name}: "nudge_shown" once per page load`);
  await ctx.close();
}

// ── manager: improve this bullet, then JD Match ─────────────────────────
async function manager(viewport, name) {
  const { ctx, sent } = await newContext(viewport);
  const page = await ctx.newPage();
  const { bullet, coach } = await openExperience(page, "Finance Manager");
  await page.locator('input[name="experience.0.company"]').fill("Harbourline Trading LLC");
  const line = "Responsible for the month-end close for the trading group";
  await setBullet(bullet(0), line);
  const tip = coach().first();
  await tip.waitFor({ timeout: 5000 });

  if (!OFF) {
    await tip.locator("[data-coach-improve]").click();
    await tip.locator("[data-coach-consent]").waitFor();
    check(sent.fix.length === 0, `${name}: nothing is sent before the consent press`);
    check((await tip.locator("[data-coach-consent]").textContent()).includes("Nothing else from your CV is sent"), `${name}: the notice says what is sent`);
    await shot(page, `4b-${name}-1-consent`);
    await tip.getByRole("button", { name: "Not now" }).click();
    check(sent.fix.length === 0, `${name}: "Not now" sends nothing`);
    await tip.locator("[data-coach-improve]").click();
    await tip.getByRole("button", { name: "Send it and rewrite" }).click();
    await tip.locator("[data-coach-proposal]").waitFor();
    check(sent.fix.length === 1 && JSON.stringify(Object.keys(sent.fix[0]).sort()) === JSON.stringify(["bullet", "kind", "role"]), `${name}: the request is the bullet, its job title and the finding`);
    check(sent.fix[0].bullet === line && sent.fix[0].role === "Finance Manager" && !JSON.stringify(sent.fix[0]).includes("Harbourline"), `${name}: the bullet as typed, the job title, and no employer`);
    check((await bullet(0).inputValue()) === line, `${name}: the line is untouched while the suggestion is shown`);
    await shot(page, `4b-${name}-2-proposal`);
    await tip.locator("[data-coach-accept]").click();
    const replaced = page.locator('[data-bullet-coach="replaced"]');
    await replaced.waitFor();
    check((await bullet(0).inputValue()) === "Led the month-end close for the trading group", `${name}: Accept replaces the line in the box`);
    await page.waitForTimeout(1500);
    check((await savedCv(page)).includes("Led the month-end close for the trading group") && !(await savedCv(page)).includes(line), `${name}: and in the saved CV`);
    await shot(page, `4b-${name}-3-replaced`);
    await replaced.locator("[data-coach-undo]").click();
    await page.waitForTimeout(1500);
    check((await bullet(0).inputValue()) === line && (await savedCv(page)).includes(line), `${name}: Undo puts back the exact line`);

    // A figure the model cannot know: a box, and Accept is not blocked.
    await setBullet(bullet(0), "Prepared management reports for the finance director");
    await coach().first().locator("[data-coach-improve]").click();
    check((await page.locator("[data-coach-consent]").count()) === 0, `${name}: consent is asked once per browser`);
    const proposal = coach().first().locator("[data-coach-proposal]");
    await proposal.waitFor();
    check((await proposal.locator(".ff-number-fill").count()) === 1 && (await proposal.locator("[data-coach-accept]").isEnabled()), `${name}: a "How many?" box, and Accept is enabled with it empty`);
    await proposal.locator("[data-coach-accept]").click();
    await page.waitForTimeout(400);
    const noBlank = await bullet(0).inputValue();
    check(!noBlank.includes("{{") && !/\d/.test(noBlank) && /^Prepared\s+management reports a month/.test(noBlank.replace(/\s+/g, " ")), `${name}: accepted with the box empty: no blank and no figure`, noBlank);
    await page.locator("[data-coach-undo]").click();
    await page.waitForTimeout(300);
    await coach().first().locator("[data-coach-improve]").click();
    await coach().first().locator("[data-coach-proposal]").waitFor();
    await coach().first().locator(".ff-number-fill").fill("12");
    await coach().first().locator("[data-coach-accept]").click();
    await page.waitForTimeout(400);
    check((await bullet(0).inputValue()) === "Prepared 12 management reports a month for the finance director", `${name}: a figure the person typed is kept`, await bullet(0).inputValue());

    // Edit, Skip, an honest no, a limit.
    await setBullet(bullet(0), "Responsible for budgeting across the group companies");
    await coach().first().locator("[data-coach-improve]").click();
    await coach().first().locator("[data-coach-proposal]").waitFor();
    await coach().first().locator("[data-coach-edit]").click();
    await coach().first().getByLabel("Edit the suggestion").fill("Ran the yearly budget for the group companies");
    await coach().first().locator("[data-coach-accept]").click();
    await page.waitForTimeout(400);
    check((await bullet(0).inputValue()) === "Ran the yearly budget for the group companies", `${name}: an edited suggestion is what is kept`);
    await setBullet(bullet(0), "Responsible for supplier payments and bank letters");
    await coach().first().locator("[data-coach-improve]").click();
    await coach().first().locator("[data-coach-proposal]").waitFor();
    await coach().first().locator("[data-coach-skip]").click();
    check((await bullet(0).inputValue()) === "Responsible for supplier payments and bank letters" && (await page.locator("[data-coach-proposal]").count()) === 0, `${name}: Skip leaves the line as it is`);
    sent.next = "nothing";
    await coach().first().locator("[data-coach-improve]").click();
    await coach().first().locator('[data-coach-said="plain"]').waitFor();
    check(true, `${name}: an honest "no" is said in plain ink`);
    sent.next = "limit";
    await coach().first().getByRole("button", { name: "Try again" }).click();
    await coach().first().locator('[data-coach-said="warn"]').waitFor();
    check((await coach().first().locator('[data-coach-said="warn"]').textContent()).includes("Your CV is unchanged"), `${name}: a limit says the CV is unchanged`);
    await shot(page, `4b-${name}-4-limit`);
    // The free rewrites are used up. With Karak Credits on too, a paid
    // session is offered as an extra; with them off, nothing about credits.
    const offer = coach().first().locator("[data-fix-session-offer]");
    if (CREDITS) {
      await offer.waitFor({ timeout: 10000 });
      const words = (await offer.innerText()).replace(/\s+/g, " ");
      check(words.includes("Carry on: 10 more rewrites for 100 credits") && words.includes("Your free rewrites come back by themselves, and you can always edit the line yourself."), `${name}: past the free rewrites a session is offered, with its price, and never as a wall`, words);
      check(!/\b500\b/.test(words) && (await page.getByTestId("credits-pill").count()) === 0, `${name}: no balance is shown in the builder`);
      const sentBefore = sent.headers.length;
      check(sent.headers.every((x) => x.ref === null && x.action === null && x.pack === null), `${name}: until the person chooses it, no request carries anything about credits`);
      await offer.getByRole("button").click();
      await coach().first().locator("[data-coach-proposal]").waitFor({ timeout: 10000 });
      const paying = sent.headers[sentBefore];
      check(paying && paying.action === "bullet_fix_session" && /^[a-f0-9]{32}$/.test(paying.ref ?? "") && paying.pack === null, `${name}: the first rewrite of the session names the action and an id, never a price`, paying);
      await coach().first().locator("[data-coach-skip]").click();
      await coach().first().locator("[data-coach-improve]").click();
      await coach().first().locator("[data-coach-proposal]").waitFor({ timeout: 10000 });
      const next = sent.headers[sentBefore + 1];
      check(next && next.pack === paying.ref && next.ref === null && next.action === null, `${name}: the next rewrite names the session and is not charged again`, next);
      await coach().first().locator("[data-coach-skip]").click();
      await shot(page, `4b-${name}-5-session`);
    } else {
      check((await offer.count()) === 0 && !/credits/i.test(await coach().first().innerText()), `${name}: with Karak Credits off the limit message offers nothing and says nothing about credits`);
      check(sent.headers.every((x) => x.ref === null && x.action === null && x.pack === null), `${name}: and no request carries anything about credits`);
    }
    const ev = (await events(page)).filter((e) => e.event === "bullet_coach_action");
    for (const a of ["consented", "requested", "accepted", "accepted_edited", "undone", "skipped", "nothing", "rate_limited"]) check(ev.some((e) => e.action === a), `${name}: "${a}" is counted`);
    check(ev.every((e) => BULLET_COACH_ACTIONS.includes(e.action) && BULLET_COACH_KINDS.includes(e.fix_type) && Object.keys(e).length === 3), `${name}: closed-list words only`);
    const helper = (await events(page)).filter((e) => e.event === "ai_helper_used" && e.helper === "fix_rewrite");
    check(helper.length === sent.fix.length, `${name}: one ai_helper_used per request (${sent.fix.length})`, String(helper.length));
    await axe(page, `experience step with a tip (${name})`);
  } else {
    check((await tip.locator("[data-coach-improve]").count()) === 0, `${name}: with the switch off there is no "Improve this bullet"`);
  }

  // Part A: JD Match states no uplift.
  await setBullet(bullet(0), "Led the month-end close for 3 entities");
  await page.waitForTimeout(800);
  await page.goto(`${BASE}/jd-match`, { waitUntil: "networkidle" });
  await page.locator("textarea").first().fill(AD);
  await page.getByRole("button", { name: "Find my gaps" }).click();
  await page.locator("[data-decline]").first().waitFor({ timeout: 15000 });
  const text = await page.evaluate(() => {
    const cv = document.querySelector(".cv-print");
    return [...document.querySelectorAll("body *")].filter((el) => !cv?.contains(el) && el.children.length === 0).map((el) => el.textContent ?? "").join("\n");
  });
  const promises = text.match(/\+\s*\d+\s*%/g) ?? [];
  check(promises.length === 0, `${name}: JD Match shows no "+N%" anywhere`, promises.join(" "));
  check(/Hard skills|Tools & software|Certifications & licences|Other keywords/.test(text), `${name}: the coach names the kind of requirement instead`);
  await shot(page, `4b-${name}-5-jd-match`);
  await ctx.close();
}

for (const [viewport, size] of [[{ width: 1280, height: 800 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const [fn, label] of [[fresher, "fresher"], [manager, "manager"]]) {
    try {
      await fn(viewport, `${label}-${size}`);
    } catch (err) {
      check(false, `${label} (${size}) ran to the end`, String(err).split("\n").slice(0, 3).join(" | "));
    }
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll bullet-coach checks passed.");
process.exit(failures.length ? 1 : 0);
