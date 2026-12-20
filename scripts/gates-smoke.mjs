// Karak Credits, part 2 (2026-12-21): the dashboard, the pricing page, the
// cost line on the tailor card, the insufficient-balance state and "use
// credits" on the cover letter tool, at 1280 and 390 px.
// The answers the browser gets are in gates-smoke-lib.mjs.
//
//   NEXT_PUBLIC_APPLICATION_PACK=1 NEXT_PUBLIC_PRO_ACCOUNTS=1 NEXT_PUBLIC_KARAK_CREDITS=1 npm run build
//   next start, then SMOKE_BASE=http://localhost:3273 npm run smoke:gates
// With a build that has the pack and accounts on but NOT credits:
//   SMOKE_CREDITS=off npm run smoke:gates

import { APPS, BASE, EMAIL, OFF, PLAN_REPLY, analyse, axe, browser, check, events, failures, fillLetterForm, noSideScroll, open, shot, storedCv } from "./gates-smoke-lib.mjs";

const pressed = (page, card, status, want) =>
  page
    .waitForFunction(([i, s, w]) => document.querySelectorAll("[data-application]")[i]?.querySelector(`[data-status="${s}"]`)?.getAttribute("aria-pressed") === w, [card, status, want], { timeout: 5000 })
    .catch(() => {});

// ── The dashboard ──────────────────────────────────────────────────────
async function dashboard(viewport, name) {
  const { ctx, page, state } = await open(viewport, { balance: 1300, nextExpiry: { credits: 300, days: 14 } });
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  const root = page.getByTestId("dashboard");
  await root.waitFor({ timeout: 30000 });
  await page.locator("[data-application]").first().waitFor({ timeout: 15000 });
  await page.locator("[data-score]").waitFor({ timeout: 8000 }).catch(() => {});
  const cvBefore = await storedCv(page);

  const tailor = page.getByTestId("dashboard-tailor");
  check((await tailor.innerText()) === "Tailor for a new job" && (await tailor.getAttribute("href")) === "/jd-match", `${name} dashboard: "Tailor for a new job" leads to JD Match`);
  check((await root.locator(".cv-btn-primary").count()) === 1 && (await tailor.getAttribute("class")).includes("cv-btn-primary"), `${name} dashboard: it is the one primary button on the screen`);
  const order = await root.evaluate((el) => {
    const y = (sel) => el.querySelector(sel)?.getBoundingClientRect().top ?? -1;
    return [y('[data-testid="dashboard-tailor"]'), y('[data-testid="dashboard-balance"]'), y("[data-application]")];
  });
  check(order[0] > 0 && order[0] < order[1] && order[1] < order[2], `${name} dashboard: the button, then the balance, then the cards`, order);
  check((await page.locator("[data-balance]").innerText()) === "1,300", `${name} dashboard: the balance is shown`);
  check((await page.getByRole("link", { name: "Top up" }).getAttribute("href")) === "/credits", `${name} dashboard: Top up leads to the credits page`);
  check((await page.getByTestId("dashboard-expiry").innerText()) === "300 of them expire in 14 days.", `${name} dashboard: credits about to expire are named`);

  const cards = page.locator("[data-application]");
  check((await cards.count()) === APPS.length, `${name} dashboard: one card per application`);
  const first = cards.nth(0);
  const text = await first.innerText();
  check(/Senior Accountant/.test(text) && /Saved 18 Dec 2026/.test(text) && /tailored copy, 3 changes/.test(text), `${name} dashboard: a card has the role, the date and the CV version`, text.slice(0, 140));
  check(/match 41 → 73/.test(text), `${name} dashboard: the match score before and after is on the card that has one`);
  check(!/match \d/.test(await cards.nth(1).innerText()), `${name} dashboard: a card with no score shows none`);
  const statuses = await first.locator("[data-status]").evaluateAll((els) => els.map((e) => e.textContent.trim()));
  check(JSON.stringify(statuses) === JSON.stringify(["Applied", "Interview", "Offer", "Rejected"]), `${name} dashboard: four statuses`, statuses);

  // A tap changes the status.
  const interview = first.locator('[data-status="interview"]');
  await interview.click();
  await pressed(page, 0, "interview", "true");
  check((await interview.getAttribute("aria-pressed")) === "true", `${name} dashboard: one tap sets the status`);
  check(JSON.stringify(state.puts.at(-1)) === JSON.stringify({ id: "app-00000001", status: "interview" }), `${name} dashboard: the tap sends the id and the status, nothing else`, state.puts.at(-1));
  const offer = first.locator('[data-status="offer"]');
  await offer.click();
  await pressed(page, 0, "offer", "true");
  check((await offer.getAttribute("aria-pressed")) === "true" && (await interview.getAttribute("aria-pressed")) === "false", `${name} dashboard: another tap changes it; one status at a time`);
  await offer.click();
  await pressed(page, 0, "offer", "false");
  check(state.puts.at(-1).status === null, `${name} dashboard: tapping the chosen status clears it`);

  // Saving moves nothing.
  const yBefore = await cards.nth(1).evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  await first.locator('[data-status="applied"]').click();
  await pressed(page, 0, "applied", "true");
  const yAfter = await cards.nth(1).evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  check(Math.abs(yAfter - yBefore) < 1, `${name} dashboard: saving a status moves nothing`, `${yBefore} → ${yAfter}`);

  // Company.
  const company = first.getByLabel("Company (optional)");
  await company.fill("Example Distribution LLC");
  await company.blur();
  await page.waitForTimeout(700);
  check(state.puts.some((p) => p.company === "Example Distribution LLC" && Object.keys(p).length === 2), `${name} dashboard: a company name is saved when the field is left`, state.puts.at(-1));
  check((await cards.nth(0).getByLabel("Company (optional)").inputValue()) === "Example Distribution LLC", `${name} dashboard: and stays in the field`);
  check((await cards.nth(0).locator('[data-status="applied"]').getAttribute("aria-pressed")) === "true", `${name} dashboard: and the status is still there`);

  // A failed save says so.
  state.trackingFails = true;
  const rejected = cards.nth(1).locator('[data-status="rejected"]');
  await rejected.click();
  await page.getByText("That was not saved.").waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.getByText("That was not saved. Check your connection and tap again.").count()) === 1 && (await rejected.getAttribute("aria-pressed")) === "false", `${name} dashboard: a save that failed says so and shows no status it does not have`);
  state.trackingFails = false;

  const small = await root.evaluate((el) =>
    [...el.querySelectorAll("button, a.cv-btn-primary, a.cv-btn-secondary, input")]
      .map((e) => [e.textContent.trim().slice(0, 20) || e.tagName, Math.round(e.getBoundingClientRect().height)])
      .filter(([, h]) => h > 0 && h < 44),
  );
  check(small.length === 0, `${name} dashboard: every control is at least 44px tall`, small);
  await noSideScroll(page, `${name} dashboard`);
  check((await page.getByTestId("dashboard-master-note").innerText()).includes("nothing on this page changes it"), `${name} dashboard: it says the main CV is not changed here`);
  check((await storedCv(page)) === cvBefore && cvBefore.length > 500, `${name} dashboard: THE MAIN CV IS BYTE-IDENTICAL after every tap`);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => /status|tracking|dashboard|credit/i.test(k)));
  check(keys.length === 0, `${name} dashboard: nothing about a status or credits is kept in the browser`, keys);
  await axe(page, `${name} dashboard`, '[data-testid="dashboard"]');
  await shot(page, `dashboard-${name}-1`);

  const ev = await events(page);
  const dash = ev.filter((e) => e.event === "dashboard_action");
  check(
    dash.some((e) => e.action === "view") && dash.some((e) => e.action === "status" && e.outcome === "interview") && dash.some((e) => e.action === "status" && e.outcome === "cleared") && dash.some((e) => e.action === "company"),
    `${name} dashboard: dashboard_action is sent for the view, a status and a company`,
    dash.map((e) => `${e.action}:${e.outcome ?? ""}`),
  );
  const all = JSON.stringify(ev);
  check(!all.includes("Example Distribution") && !all.includes("Accountant") && !all.includes(EMAIL) && !all.includes("1300") && !all.includes("app-0000"), `${name} dashboard: no title, company, address, balance or id in any event`);
  check(dash.every((e) => Object.keys(e).every((k) => ["event", "action", "outcome"].includes(k))), `${name} dashboard: the events carry an action and an outcome only`, dash[0]);

  await page.getByRole("button", { name: "Delete account" }).click();
  const question = (await page.locator("[data-account-confirm] p").first().innerText()).replace(/\s+/g, " ");
  check(/Delete your account and the 2 applications saved in it\?/.test(question) && /Your 1,300 unused credits are refunded in proportion to what you paid, to the card or account you paid with\./.test(question) && !/not refunded/.test(question), `${name} dashboard: deleting the account says what happens to unused credits`, question);
  await ctx.close();

  {
    const s = await open(viewport, { balance: 0, apps: [], tracking: [], trial: true });
    await s.page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    await s.page.getByTestId("dashboard-empty").waitFor({ timeout: 15000 }).catch(() => {});
    check((await s.page.getByTestId("dashboard-empty").count()) === 1 && (await s.page.locator("[data-application]").count()) === 0, `${name} dashboard: with no applications it says how one gets here`);
    check((await s.page.getByText("Your first tailored CV is free.").count()) === 1, `${name} dashboard: an unused free tailoring is mentioned`);
    await shot(s.page, `dashboard-${name}-2-empty`);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { signedIn: false });
    await s.page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    await s.page.getByTestId("dashboard").waitFor({ timeout: 15000 });
    const signIn = s.page.getByRole("button", { name: /Sign in with email/ });
    await signIn.waitFor({ timeout: 8000 }).catch(() => {});
    check((await signIn.count()) === 1 && (await s.page.locator("[data-application], [data-balance]").count()) === 0, `${name} dashboard: signed out, it offers the sign-in and shows no one's data`);
    check((await s.page.getByTestId("dashboard-tailor").count()) === 1, `${name} dashboard: signed out, tailoring is still one tap away`);
    await s.ctx.close();
  }
}

// ── The pricing page ───────────────────────────────────────────────────
async function pricing(viewport, name) {
  const { ctx, page } = await open(viewport, { balance: 0 });
  await page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
  await page.locator('[data-pack="job_hunter"] [data-pay="ziina"]').waitFor({ timeout: 20000 });
  const free = await page.getByTestId("credits-free-list").locator("li").evaluateAll((els) => els.map((e) => e.textContent.replace(/^✓\s*/, "").trim()));
  check(free.length === 6 && /Download as PDF and Word, with no watermark/.test(free[1]) && /No sign-up/.test(free[2]) && /first AI-tailored CV/.test(free[4]), `${name} pricing: six lines say what is free`, free);
  const ys = await page.evaluate(() => [document.querySelector('[data-testid="credits-free-list"]').getBoundingClientRect().top, document.querySelector("[data-pack]").getBoundingClientRect().top]);
  check(ys[0] < ys[1], `${name} pricing: the free list is above the packs`, ys);
  const packs = await page.locator("[data-pack]").evaluateAll((els) =>
    els.map((e) => ({
      id: e.getAttribute("data-pack"),
      hero: e.hasAttribute("data-hero"),
      w: Math.round(e.getBoundingClientRect().width),
      y: Math.round(e.getBoundingClientRect().top),
      primary: e.querySelectorAll(".cv-btn-primary").length,
      price: e.querySelector("[data-price]").textContent.trim(),
      priceSize: parseFloat(getComputedStyle(e.querySelector("[data-price]")).fontSize),
      struck: e.querySelectorAll("s").length,
    })),
  );
  check(packs[0].id === "job_hunter" && packs[0].hero && packs.filter((p) => p.hero).length === 1, `${name} pricing: Job Hunter is first and is the hero`, packs.map((p) => p.id));
  check(packs[0].primary === 1 && packs[1].primary === 0 && packs[2].primary === 0, `${name} pricing: the one primary button is the hero's`);
  check(packs[0].priceSize > packs[1].priceSize && packs[0].w >= packs[1].w && packs[0].y < packs[1].y, `${name} pricing: the hero is larger and above the other two`, packs.map((p) => [p.w, p.y, p.priceSize]));
  check(JSON.stringify(packs.map((p) => p.price)) === JSON.stringify(["AED 59", "AED 29", "AED 99"]) && packs.every((p) => p.struck === 0), `${name} pricing: full prices, and nothing crossed out while no offer is dated`, packs.map((p) => p.price));
  const spend = (await page.getByTestId("credits-spend-list").innerText()).replace(/\s+/g, " ");
  check(/1,000/.test(spend) && /1,200/.test(spend) && /300/.test(spend) && /200/.test(spend) && !/bullet|template/i.test(spend), `${name} pricing: prices are listed only for what can be bought today`, spend);
  const refund = await page.getByTestId("credits-refund").innerText();
  check(/in full within 30 days/.test(refund) && /in proportion to what you paid/.test(refund) && /never stops you building or downloading your CV/.test(refund), `${name} pricing: the refund rule and the free promise are on the page`, refund);
  check((await page.getByRole("link", { name: "My applications" }).getAttribute("href")) === "/dashboard", `${name} pricing: a link to the dashboard`);
  await noSideScroll(page, `${name} pricing`);
  await axe(page, `${name} pricing`, '[data-testid="credits-page"]');
  await shot(page, `pricing-${name}`);
  await ctx.close();
}

// ── The tailor card and the cover letter tool ──────────────────────────
async function tailorCard(viewport, name) {
  const tailorButton = (page) => page.locator("[data-application-pack]").getByRole("button", { name: "Tailor my CV" });

  // 1. The free one, with no account.
  {
    const { ctx, page, state } = await open(viewport, { signedIn: false, trial: true });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="trial"]').waitFor({ timeout: 8000 }).catch(() => {});
    const t = (await page.locator("[data-tailor-cost]").innerText()).replace(/\s+/g, " ");
    check(/Your first tailored CV is free\. After that, tailoring costs 1,000 credits\. Building and downloading your CV is always free\./.test(t), `${name} trial: the free one is offered in words, with what comes after`, t);
    await tailorButton(page).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
    check(state.tailor.length === 1 && state.tailor[0].action === null && state.tailor[0].ref === null, `${name} trial: the free one sends no credits`, state.tailor);
    await page.waitForTimeout(700);
    const ev = await events(page);
    check(ev.some((e) => e.event === "credits_spent" && e.action === "trial" && e.context === "none"), `${name} trial: credits_spent says "trial"`, ev.filter((e) => e.event.startsWith("credits")));
    await ctx.close();
  }

  // 2. Not enough credits.
  {
    const { ctx, page, state } = await open(viewport, { balance: 300 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="short"]').waitFor({ timeout: 8000 }).catch(() => {});
    const cost = page.locator("[data-tailor-cost]");
    const costText = (await cost.innerText()).replace(/\s+/g, " ");
    check(
      /You have 300 credits\./.test(costText) && /Tailored CV: 1,000 credits/.test(costText) && /Full job pack: 1,200 credits, adds a cover letter and a recruiter message \(1,500 if bought one by one\)/.test(costText),
      `${name} short: the balance and both prices are shown before the button`,
      costText,
    );
    check(/That is 700 more than you have\. Top up\. Your CV and its downloads stay free either way\./.test(costText), `${name} short: it says how many are missing, and that the CV stays free`, costText);
    check((await cost.getByRole("link", { name: "Top up" }).getAttribute("href")) === "/credits", `${name} short: Top up leads to the credits page`);
    check(await tailorButton(page).isEnabled(), `${name} short: the button is not disabled; the server decides`);
    await tailorButton(page).click();
    const alert = page.locator("[data-application-pack] [role=alert]");
    await alert.waitFor({ timeout: 8000 });
    check((await alert.locator("p").innerText()) === "This costs 1,000 credits. You have 300. Nothing was charged. Your CV and its downloads stay free.", `${name} short: the refusal says the price, the balance, and that nothing was charged`, await alert.innerText());
    check((await alert.locator("[data-pack-credits-link]").getAttribute("href")) === "/credits", `${name} short: with a link to the credits page`);
    check(state.tailor[0].action === "tailor" && /^[a-f0-9]{32}$/.test(state.tailor[0].ref ?? ""), `${name} short: the request names the action and an id, never a price`, state.tailor[0]);
    check(state.balance === 300, `${name} short: the balance is unchanged`);
    await page.locator("[data-application-pack]").scrollIntoViewIfNeeded();
    await shot(page, `insufficient-${name}`);
    await axe(page, `${name} short`, "[data-application-pack]");
    await noSideScroll(page, `${name} short`);

    // THE FREE DOWNLOAD STILL WORKS.
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    const builderDl = page.getByRole("button", { name: "Download CV as PDF" }).first();
    await builderDl.waitFor({ timeout: 30000 });
    const body = await page.locator("body").innerText();
    check((await builderDl.isEnabled()) && !/credits/i.test(body), `${name} short: the builder's download is enabled and the builder does not mention credits`);
    const got = page.waitForEvent("download", { timeout: 90000 }).catch(() => null);
    await builderDl.click();
    const anyway = page.getByRole("button", { name: /Export anyway|Download anyway/ });
    await anyway.first().click({ timeout: 4000 }).catch(() => {});
    const file = await got;
    check(file !== null && /\.pdf$/.test(file?.suggestedFilename() ?? ""), `${name} short: THE PDF DOWNLOADS with 300 credits and a refused tailoring`, file?.suggestedFilename());
    const ev = await events(page);
    check(ev.some((e) => e.event === "cv_export"), `${name} short: and the download is counted as any other`);
    await ctx.close();
  }

  // 3. Signed out, the free one used.
  {
    const { ctx, page } = await open(viewport, { signedIn: false, trial: false });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="signed-out"]').waitFor({ timeout: 8000 }).catch(() => {});
    const t = (await page.locator("[data-tailor-cost]").innerText()).replace(/\s+/g, " ");
    check(/Tailoring costs 1,000 credits \(your free one is used\)\. See credits and sign in\. Building and downloading your CV is always free\./.test(t), `${name} signed out: the price and the way on are said before the button`, t);
    await tailorButton(page).click();
    const alert = page.locator("[data-application-pack] [role=alert] p");
    await alert.waitFor({ timeout: 8000 });
    check(/This costs 1,000 credits\. Nothing was charged\. Your CV and its downloads stay free\./.test(await alert.innerText()), `${name} signed out: the refusal is plain`, await alert.innerText());
    const ev = await events(page);
    check(ev.some((e) => e.event === "credits_refused" && e.action === "tailor" && e.outcome === "top_up"), `${name} signed out: credits_refused is sent`, ev.filter((e) => e.event.startsWith("credits")));
    await ctx.close();
  }

  // 4. Enough credits: a job pack, then its cover letter.
  {
    const { ctx, page, state } = await open(viewport, { balance: 3000 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="choice"]').waitFor({ timeout: 8000 }).catch(() => {});
    check(await page.getByRole("radio", { name: /Tailored CV: 1,000 credits/ }).isChecked(), `${name} paid: the plain tailoring is the choice until the person picks the pack`);
    await page.locator("[data-application-pack]").scrollIntoViewIfNeeded();
    await shot(page, `tailor-choice-${name}`);
    await page.getByRole("radio", { name: /Full job pack: 1,200 credits/ }).check();
    await tailorButton(page).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
    check(state.tailor[0].action === "job_pack" && state.balance === 1800, `${name} paid: the pack is asked for and charged once`, [state.tailor, state.balance]);
    const packRef = await page.evaluate(() => JSON.parse(sessionStorage.getItem("makemycv:credits-pack") ?? "null")?.ref ?? null);
    check(packRef !== null && packRef === state.tailor[0].ref, `${name} paid: the tab remembers the pack by its id only`);
    await page.waitForTimeout(700);
    const ev = await events(page);
    check(ev.some((e) => e.event === "credits_spent" && e.action === "job_pack" && e.context === "1000_to_4999"), `${name} paid: credits_spent carries the action and a balance band`, ev.filter((e) => e.event.startsWith("credits")));
    check(!JSON.stringify(ev).includes("1800") && !JSON.stringify(ev).includes(packRef), `${name} paid: never the balance or the id`);

    await page.goto(`${BASE}/cover-letter`, { waitUntil: "domcontentloaded" });
    await (await fillLetterForm(page)).click();
    await page.getByRole("region", { name: "Your cover letter" }).waitFor({ timeout: 10000 });
    check(state.letters[0].pack === packRef && state.letters[0].action === null && state.balance === 1800, `${name} paid: the pack's cover letter is covered, at no further charge`, state.letters[0]);
    await ctx.close();
  }

  // 5. The cover letter tool: free as before; credits only as an extra.
  {
    const { ctx, page, state } = await open(viewport, { balance: 3000 });
    await page.goto(`${BASE}/cover-letter`, { waitUntil: "domcontentloaded" });
    const write = await fillLetterForm(page);
    check((await page.locator("[data-use-credits]").count()) === 0 && !/credits/i.test(await page.locator("body").innerText()), `${name} letter: the free tool does not mention credits`);
    await write.click();
    await page.getByRole("region", { name: "Your cover letter" }).waitFor({ timeout: 10000 });
    check(state.letters[0].action === null && state.letters[0].pack === null && state.balance === 3000, `${name} letter: A FREE LETTER IS STILL FREE, signed in with credits`, state.letters[0]);
    state.letterFreeUsed = true;
    await write.click();
    const use = page.locator('[data-use-credits="cover_letter"]');
    await use.waitFor({ timeout: 8000 });
    check((await page.getByText("You've used your cover letters for now.").count()) === 1, `${name} letter: the allowance message is the one it always was`);
    const offer = use.getByRole("button", { name: "Write this letter now for 300 credits" });
    await offer.waitFor({ timeout: 8000 }).catch(() => {});
    check((await offer.count()) === 1 && /Your free ones come back by themselves\./.test(await use.innerText()), `${name} letter: under it, the option to use credits, and a line that the free ones return`, await use.innerText());
    check((await offer.evaluate((e) => e.getBoundingClientRect().height)) >= 44, `${name} letter: the option is a full-size button`);
    await use.scrollIntoViewIfNeeded();
    await shot(page, `letter-use-credits-${name}`);
    await offer.click();
    await page.waitForFunction(() => !document.querySelector("[data-use-credits]"), null, { timeout: 10000 }).catch(() => {});
    check(state.letters.at(-1).action === "cover_letter" && /^[a-f0-9]{32}$/.test(state.letters.at(-1).ref ?? "") && state.balance === 2700, `${name} letter: one tap, one charge of the listed price`, [state.letters.at(-1), state.balance]);
    await ctx.close();
  }
}

// ── Switched off ───────────────────────────────────────────────────────
async function off(viewport, name) {
  const { ctx, page, state } = await open(viewport, { balance: 3000, trial: true });
  const res = await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  check(res.status() === 404, `${name} off: /dashboard answers 404`, String(res.status()));
  await ctx.unroute("**/api/account/applications/tracking");
  const codes = await page.evaluate(async () => [
    (await fetch("/api/account/applications/tracking")).status,
    (await fetch("/api/account/applications/tracking", { method: "PUT", headers: { "content-type": "application/json" }, body: "{}" })).status,
  ]);
  check(codes.every((c) => c === 404), `${name} off: the tracking route answers 404`, codes);
  await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
  await analyse(page);
  check((await page.locator("[data-tailor-cost]").count()) === 0, `${name} off: the tailor card has no cost line`);
  check(!/credits/i.test(await page.locator("[data-application-pack]").innerText()), `${name} off: and does not mention credits`);
  await ctx.unroute("**/api/tailor");
  const sent = [];
  await ctx.route("**/api/tailor", (r) => {
    sent.push(Object.keys(r.request().headers()).filter((k) => k.startsWith("x-credits")));
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PLAN_REPLY) });
  });
  await page.locator("[data-application-pack]").getByRole("button", { name: "Tailor my CV" }).click();
  await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
  check(sent.length === 1 && sent[0].length === 0, `${name} off: the tailoring request carries no credits header`, sent);
  await page.goto(`${BASE}/cover-letter`, { waitUntil: "domcontentloaded" });
  state.letterFreeUsed = true;
  await (await fillLetterForm(page)).click();
  await page.getByText("You've used your cover letters for now.").waitFor({ timeout: 8000 });
  check((await page.locator("[data-use-credits]").count()) === 0 && state.letters.at(-1).pack === null && state.letters.at(-1).action === null, `${name} off: the cover letter's limit message has no credits option and the request no header`);
  const ev = await events(page);
  check(!ev.some((e) => /^credits_|^dashboard_|^pricing_|^checkout_/.test(e.event)), `${name} off: no credits event is sent`);
  await ctx.close();
}

for (const [viewport, size] of [[{ width: 1280, height: 900 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const part of OFF ? [off] : [dashboard, pricing, tailorCard]) {
    try {
      await part(viewport, size);
    } catch (err) {
      check(false, `${size} ${part.name} ran to the end`, String(err).split("\n").slice(0, 4).join(" | "));
    }
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll gates checks passed.");
process.exit(failures.length ? 1 : 0);
