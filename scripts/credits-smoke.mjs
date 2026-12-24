// Karak Credits smoke (2026-12-21). The /credits page at 1280 and 390 px.
//
// No payment provider is called and no account exists: the browser's calls
// to /api/account, /api/credits and /api/credits/checkout are answered by
// this script, so it checks the SCREEN (prices, states, what the page sends).
// The checkout itself is covered by lib/payments/payments.test.ts.
//
//   NEXT_PUBLIC_APPLICATION_PACK=1 NEXT_PUBLIC_PRO_ACCOUNTS=1 NEXT_PUBLIC_KARAK_CREDITS=1 npm run build
//   next start, then SMOKE_BASE=http://localhost:3273 npm run smoke:credits
// With a build made WITHOUT the switch: SMOKE_CREDITS=off (the page and every
// route answer 404).
// With a build whose NEXT_PUBLIC_KARAK_LAUNCH_START is inside the last four
// weeks: SMOKE_OFFER=on (half prices, with the full price crossed out).

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
const OFF = process.env.SMOKE_CREDITS === "off";
const OFFER = process.env.SMOKE_OFFER === "on";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const failures = [];
const check = (cond, label, detail) => {
  if (cond) console.log(`PASS  ${label}`);
  else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  }
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
const EMAIL = "sample.person@example.com";

async function open(viewport, state) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/, (r) => r.abort());
  const sent = [];
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await ctx.route("**/api/account", (r) => json(r, state.signedIn ? { signedIn: true, email: EMAIL, credits: 0 } : { signedIn: false }));
  await ctx.route("**/api/account/applications**", (r) => json(r, { applications: [] }));
  await ctx.route(/\/api\/credits(\?full=1)?$/, (r) => state.down ? json(r, { error: "server_error" }, 500) : json(r, state.signedIn ? { signedIn: true, test: state.test !== false, paused: Boolean(state.paused), justPaid: Boolean(state.justPaid), justPaidCredits: state.justPaidCredits ?? 0, lastPayment: state.lastPayment ?? null, balance: state.balance, nextExpiry: state.nextExpiry ?? null, providers: state.providers } : { signedIn: false, test: state.test !== false, paused: Boolean(state.paused), providers: state.providers }));
  await ctx.route("**/api/credits/checkout", (r) => {
    sent.push(r.request().postDataJSON());
    if (state.checkoutStatus && state.checkoutStatus !== 200) return json(r, state.checkoutBody ?? { error: "provider_error" }, state.checkoutStatus);
    state.balance += 3000;
    return json(r, { redirectUrl: `${BASE}/credits?back=paid` });
  });
  await ctx.addInitScript(() => {
    const KEY = "__smoke_events";
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...items) => {
      for (const e of items) {
        try {
          if (e && typeof e === "object" && !Array.isArray(e) && typeof e.event === "string") {
            const all = JSON.parse(sessionStorage.getItem(KEY) || "[]");
            all.push(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
            sessionStorage.setItem(KEY, JSON.stringify(all));
          }
        } catch {}
      }
      return push(...items);
    };
  });
  const page = await ctx.newPage();
  return { ctx, page, sent };
}
const events = (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
};

async function off(viewport, name) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const res = await page.goto(`${BASE}/credits`, { waitUntil: "domcontentloaded" });
  check(res.status() === 404, `${name}: switched off, /credits answers 404`, String(res.status()));
  const codes = await page.evaluate(async () => {
    const hit = async (url, method) => (await fetch(url, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined })).status;
    return [await hit("/api/cron/payments", "GET"), await hit("/api/admin/payments", "POST"), await hit("/api/admin/refunds", "GET"), await hit("/api/credits", "GET"), await hit("/api/credits/checkout", "POST"), await hit("/api/credits/webhook/ziina", "POST"), await hit("/api/credits/webhook/paypal", "POST"), await hit("/api/credits/return?p=x", "GET")];
  });
  check(codes.every((c) => c === 404), `${name}: switched off, every credits route answers 404`, codes);
  await page.goto(`${BASE}/builder?step=review`, { waitUntil: "networkidle" });
  const text = await page.locator("body").innerText();
  check(!/credit/i.test(text.replace(/credit card/gi, "")), `${name}: switched off, the builder mentions no credits`);
  await ctx.close();
}

// The owner's page: find a payment, refund it, say it is disputed, run the check.
async function admin(viewport, name) {
  const s = await open(viewport, { signedIn: true, balance: 0, providers: [] });
  const { page } = s;
  const asked = [];
  const payment = { id: "11111111-1111-4111-8111-111111111111", provider: "ziina", reference: "9f1c-made-up", packId: "job_hunter", paidMinor: 5900, currency: "AED", status: "paid", test: false, paidAt: "2026-12-20T08:00:00.000Z", unused: 9000, dueMinor: 4425, refundBy: "2027-02-18T08:00:00.000Z" };
  await s.ctx.route("**/api/admin/refunds", (r) => r.fulfill({ json: { open: [], done: [] } }));
  await s.ctx.route("**/api/admin/payments", (r) => {
    const body = r.request().postDataJSON();
    asked.push(body);
    if (body.action === "find") return r.fulfill({ json: { payments: body.query === EMAIL ? [payment] : [] } });
    if (body.action === "refund") {
      payment.status = "refunded";
      return r.fulfill({ json: { dueMinor: 4425 } });
    }
    if (body.action === "dispute_closed") {
      payment.status = "paid";
      return r.fulfill({ json: { ok: true } });
    }
    if (body.action === "check") return r.fulfill({ json: { ran: true, mailed: true, problems: ["A refund you owe has 4 days left."] } });
    return r.fulfill({ status: 409, json: { error: "live_refused" } });
  });
  await page.goto(`${BASE}/admin/refunds`, { waitUntil: "networkidle" });
  await page.getByTestId("admin-payments").waitFor({ timeout: 15000 });
  await page.fill("#payment-query", "nobody@example.com");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByTestId("admin-payments-none").waitFor({ timeout: 8000 });
  await page.fill("#payment-query", EMAIL);
  await page.keyboard.press("Enter");
  await page.locator("[data-payment]").waitFor({ timeout: 8000 });
  const text = await page.locator("[data-payment]").innerText();
  check(/AED 59\.00/.test(text) && /9,000 credits unused/.test(text) && /refund due today: AED 44\.25, possible until 18 Feb 2027/.test(text), `${name} admin: a payment shows what is unused, what is due and until when`, text);
  check(!text.includes(EMAIL) && !page.url().includes("example.com"), `${name} admin: the address searched for is not in the result or the address bar`);
  await page.locator("[data-start-refund]").click();
  check(asked.every((a) => a.action === "find") && /You then send the money yourself in Ziina/.test(await page.locator("[data-payment]").innerText()), `${name} admin: Refund asks first, and says who sends the money`);
  await shot(page, `admin-${name}-refund`);
  await page.locator("[data-confirm-action]").click();
  await page.waitForFunction(() => /Now send AED 44\.25 in Ziina/.test(document.querySelector("[data-admin-say]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check(/Now send AED 44\.25 in Ziina/.test(await page.locator("[data-admin-say]").innerText()) && (await page.locator("[data-start-refund]").count()) === 0, `${name} admin: after it, the amount to send is said and the button is gone`);
  // A dispute that closed with the money kept: the credits go back by one button.
  payment.status = "disputed";
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.locator("[data-dispute-closed]").waitFor({ timeout: 8000 });
  await page.locator("[data-dispute-closed]").click();
  check(!asked.some((a) => a.action === "dispute_closed"), `${name} admin: "Dispute closed" asks first`);
  await page.locator("[data-confirm-action]").click();
  await page.waitForFunction(() => /counts as paid again/.test(document.querySelector("[data-admin-say]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check(asked.some((a) => a.action === "dispute_closed" && a.id === payment.id) && /counts as paid again/.test(await page.locator("[data-admin-say]").innerText()), `${name} admin: and says the credits are back`, await page.locator("[data-admin-say]").innerText());
  await page.locator("[data-run-check]").click();
  await page.waitForFunction(() => /4 days left/.test(document.querySelector("[data-check-result]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check(/4 days left/.test(await page.locator("[data-check-result]").innerText()), `${name} admin: "Check payments now" shows what needs a look`);
  await page.locator("[data-connect-webhook]").click();
  await page.waitForFunction(() => /Only the real-money server/.test(document.querySelector("[data-check-result]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check(/Only the real-money server/.test(await page.locator("[data-check-result]").innerText()), `${name} admin: a test server cannot take over Ziina's events`);
  check(!(await events(page)).some((e) => /refund|payment|admin/.test(JSON.stringify(e))), `${name} admin: no analytics event is sent`);
  await page.addScriptTag({ path: axePath });
  const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target}`));
  check(bad.length === 0, `${name} admin: axe finds nothing serious`, bad);
  check((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, `${name} admin: no sideways scroll`);
  await s.ctx.close();
}

async function on(viewport, name) {
  // 1. Signed in, both providers, no credits yet.
  const state = { signedIn: true, balance: 0, providers: ["ziina", "paypal"], nextExpiry: null };
  const { ctx, page, sent } = await open(viewport, state);
  await page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
  await page.getByTestId("credits-page").waitFor({ timeout: 30000 });
  await page.locator('[data-pack="starter"] [data-pay="ziina"]').waitFor({ timeout: 15000 });
  check((await page.getByTestId("credits-test-banner").innerText()).includes("no real money is taken"), `${name}: the page says it is test mode and no real money is taken`);
  const free = `${await page.getByTestId("credits-free-line").innerText()} ${await page.getByTestId("credits-free-list").innerText()}`;
  check(/no watermark/.test(free) && /No sign-up/.test(free) && /no subscription and nothing renews/.test(free), `${name}: it says what stays free and that nothing renews`);
  const packs = await page.locator("[data-pack]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-pack"), price: e.querySelector("[data-price]")?.textContent?.trim(), struck: Boolean(e.querySelector("s")), offer: Boolean(e.querySelector("[data-offer]")), popular: /Recommended/.test(e.textContent), pay: [...e.querySelectorAll("[data-pay]")].map((b) => `${b.getAttribute("data-pay")}:${b.textContent.trim()}`) })));
  if (OFFER) {
    check(packs.every((p) => p.struck && p.offer), `${name}: inside the dated offer every pack shows the full price crossed out and the offer's last day`, packs);
    check(/29\.50/.test(packs[0].price) && /14\.50/.test(packs[2].price) && /49\.50/.test(packs[1].price), `${name}: the offer price is half of 59, 29 and 99`, packs.map((p) => p.price));
  } else {
    check(JSON.stringify(packs.map((p) => [p.id, p.price])) === JSON.stringify([["job_hunter", "AED 59"], ["pro", "AED 99"], ["starter", "AED 29"]]), `${name}: three packs at AED 59 (first), 99 and 29`, packs.map((p) => p.price));
    check(packs.every((p) => !p.struck && !p.offer), `${name}: with no dated offer set, no price is crossed out and no offer is claimed`);
  }
  const terms = await page.getByTestId("credits-terms").locator("a").evaluateAll((els) => els.map((e) => [e.getAttribute("href"), Math.round(e.getBoundingClientRect().height)]));
  check(terms.map((t) => t[0]).join() === "https://www.makemycv.ae/terms,https://www.makemycv.ae/refunds,https://www.makemycv.ae/privacy" && terms.every((t) => t[1] >= 44), `${name}: terms, refunds and privacy are linked, each big enough to tap`, terms);
  check((await page.getByTestId("credits-terms").innerText()).includes("cannot be exchanged for cash"), `${name}: it says credits are not cash`);
  check(packs.find((p) => p.id === "job_hunter").popular && !packs.find((p) => p.id === "starter").popular, `${name}: Job Hunter alone is marked recommended`);
  check(packs[0].pay[0] === "ziina:Get 12,000 credits" && packs[0].pay[1] === `paypal:Pay with PayPal (USD ${OFFER ? "8.03" : "16.07"})`, `${name}: card (Ziina) first, PayPal second with its dollar price`, packs[0].pay);
  check((await page.getByTestId("credits-paypal-note").innerText()).includes("cannot charge in dirhams"), `${name}: it says why PayPal charges in dollars`);
  const spend = await page.getByTestId("credits-spend-list").innerText();
  check(/1,000/.test(spend) && /300/.test(spend) && /200/.test(spend) && /1,200/.test(spend), `${name}: the four spends on sale are listed with their credits`);
  check((await page.locator("[data-balance]").innerText()) === "0", `${name}: the balance is on the page`);
  const fold = await page.locator('[data-pack="starter"] [data-pay="ziina"]').evaluate((el) => el.getBoundingClientRect().width);
  check(fold >= 44, `${name}: pay buttons are full size`, String(fold));
  await shot(page, `credits-${name}-1-pricing`);
  await page.addScriptTag({ path: axePath });
  const serious = await page.evaluate(async () => (await window.axe.run({ include: [['[data-testid="credits-page"]']] }, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target}`));
  check(serious.length === 0, `${name}: axe finds nothing serious or critical`, serious.join("; "));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll`, `${overflow}px`);

  // 2. Pay: what the page sends, and the way back.
  await page.locator('[data-pack="starter"] [data-pay="ziina"]').click();
  await page.getByTestId("credits-back").waitFor({ timeout: 15000 });
  check(JSON.stringify(sent[0]) === JSON.stringify({ packId: "starter", provider: "ziina", amountMinor: OFFER ? 1450 : 2900 }), `${name}: the page sends the pack, the provider and the price it showed (the server charges its own, and refuses when they differ)`, sent[0]);
  check((await page.getByTestId("credits-back").getAttribute("data-back")) === "paid" && (await page.getByTestId("credits-back").innerText()).includes("Payment received"), `${name}: back from a paid checkout it says so`);
  check(!page.url().includes("back="), `${name}: the word is taken out of the address`, page.url());
  await page.waitForFunction(() => document.querySelector("[data-balance]")?.textContent === "3,000", null, { timeout: 8000 }).catch(() => {});
  check((await page.locator("[data-balance]").innerText()) === "3,000", `${name}: the new balance is shown`);
  await shot(page, `credits-${name}-2-paid`);
  const ev = await events(page);
  const names = ev.map((e) => e.event);
  check(names.includes("pricing_view") && names.includes("checkout_started") && names.includes("checkout_completed"), `${name}: pricing_view, checkout_started and checkout_completed are sent`, names);
  const started = ev.find((e) => e.event === "checkout_started");
  check(started && started.variant === "starter" && started.rail === "ziina" && Object.keys(started).length === 3, `${name}: checkout_started carries the pack and the provider only`, started);
  check(!JSON.stringify(ev).includes(EMAIL) && !/"(amount|price|payment|id)"/.test(JSON.stringify(ev)), `${name}: no email, amount or payment id in any event`);
  await ctx.close();

  // 3. Other states.
  for (const [word, expect] of [["failed", "did not go through and you were not charged"], ["cancelled", "do not pay again"], ["pending", "No credits have been added yet"], ["unknown", "could not match that payment"], ["refunded", "refunded or is under dispute"], ["checking", "Please do not pay again"]]) {
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina", "paypal"] });
    await s.page.goto(`${BASE}/credits?back=${word}`, { waitUntil: "networkidle" });
    const text = await s.page.getByTestId("credits-back").innerText().catch(() => "");
    check(text.includes(expect), `${name}: back=${word} is said in plain words`, text);
    if (word === "refunded" || word === "checking" || word === "cancelled") check(!/not charged|nothing was charged/i.test(text), `${name}: back=${word} never says the person was not charged`, text);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina", "paypal"] });
    await s.page.goto(`${BASE}/credits?back=free_credits_10000`, { waitUntil: "networkidle" });
    check((await s.page.getByTestId("credits-back").count()) === 0, `${name}: a word that is not on the list shows nothing`);
    await s.ctx.close();
  }
  {
    // Pending, then the provider finishes: "Check again" finds it. No credits before, the pack's credits after.
    const st = { signedIn: true, balance: 0, providers: ["ziina"] };
    const s = await open(viewport, st);
    await s.page.goto(`${BASE}/credits?back=pending`, { waitUntil: "networkidle" });
    const again = s.page.getByTestId("credits-check-again");
    await again.waitFor({ timeout: 10000 });
    check((await s.page.locator("[data-balance]").innerText()) === "0", `${name}: pending adds no credits`);
    check((await again.evaluate((e) => e.getBoundingClientRect().height)) >= 44, `${name}: pending has a full-size "Check again" button`);
    await again.click();
    await s.page.waitForTimeout(800);
    check((await s.page.getByTestId("credits-back").getAttribute("data-back")) === "pending" && (await s.page.locator("[data-balance]").innerText()) === "0", `${name}: checking again while it is still pending changes nothing`);
    st.balance = 12000;
    st.justPaid = true;
    await again.click();
    await s.page.waitForFunction(() => document.querySelector('[data-testid="credits-back"]')?.getAttribute("data-back") === "paid", null, { timeout: 8000 }).catch(() => {});
    check((await s.page.getByTestId("credits-back").getAttribute("data-back")) === "paid" && (await s.page.locator("[data-balance]").innerText()) === "12,000", `${name}: once the provider says paid, "Check again" shows the credits`);
    await shot(s.page, `credits-${name}-5-pending-then-paid`);
    await s.ctx.close();
  }
  for (const [state, expect] of [["failed", /did not go through and you were not charged/], ["refunded", /refunded or is under dispute/], ["checking", /do not pay again/]]) {
    // A declined card comes back by the same address as "I changed my mind": the server's list says which it was.
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina"], lastPayment: { state, packId: "starter", credits: 3000, fresh: false } });
    await s.page.goto(`${BASE}/credits?back=cancelled`, { waitUntil: "networkidle" });
    await s.page.waitForFunction((w) => document.querySelector('[data-testid="credits-back"]')?.getAttribute("data-back") === w, state, { timeout: 8000 }).catch(() => {});
    check(expect.test(await s.page.getByTestId("credits-back").innerText()), `${name}: back=cancelled, but the payment was ${state}: it says so`, await s.page.getByTestId("credits-back").innerText());
    await s.ctx.close();
  }
  {
    // Pending on the way back, confirmed hours ago by somebody else's read: still the thank-you screen, with the credits.
    const st = { signedIn: true, balance: 3000, providers: ["ziina"], lastPayment: { state: "paid", packId: "starter", credits: 3000, fresh: false } };
    const s = await open(viewport, st);
    await s.page.goto(`${BASE}/credits?back=pending`, { waitUntil: "networkidle" });
    await s.page.waitForFunction(() => document.querySelector('[data-testid="credits-back"]')?.getAttribute("data-back") === "paid", null, { timeout: 8000 }).catch(() => {});
    check((await s.page.getByTestId("credits-back").getAttribute("data-back")) === "paid" && /\+3,000/.test(await s.page.getByTestId("credits-back").innerText()), `${name}: pending, but already confirmed: the thank-you screen with the credits`);
    await s.ctx.close();
  }
  {
    // Paid in the bank's app or another tab: coming back to this tab is enough.
    const st = { signedIn: true, balance: 0, providers: ["ziina"], lastPayment: { state: "pending", packId: "starter", credits: 3000, fresh: true } };
    const s = await open(viewport, st);
    await s.page.goto(`${BASE}/credits?back=pending`, { waitUntil: "networkidle" });
    st.balance = 3000;
    st.lastPayment = { ...st.lastPayment, state: "paid" };
    await s.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await s.page.waitForFunction(() => document.querySelector('[data-testid="credits-back"]')?.getAttribute("data-back") === "paid", null, { timeout: 8000 }).catch(() => {});
    check((await s.page.getByTestId("credits-back").getAttribute("data-back")) === "paid", `${name}: coming back to the tab checks again by itself`);
    await s.ctx.close();
  }
  {
    // The balance could not be read: a signed-in person is told that, never "sign in".
    const st = { signedIn: true, balance: 3000, providers: ["ziina"], down: true };
    const s = await open(viewport, st);
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    const box = s.page.getByTestId("credits-balance");
    await s.page.getByTestId("credits-balance-failed").waitFor({ timeout: 8000 }).catch(() => {});
    const text = await box.innerText();
    check(/could not read your balance/.test(text) && !/Sign in/.test(text), `${name}: a balance that cannot be read is said, and a signed-in person is not told to sign in`, text);
    st.down = false;
    await box.getByTestId("credits-check-again").click();
    await s.page.locator("[data-balance]").waitFor({ timeout: 8000 }).catch(() => {});
    check((await s.page.locator("[data-balance]").innerText().catch(() => "")) === "3,000", `${name}: and "Check again" reads it`);
    await s.ctx.close();
  }
  {
    // Came back with Back, but the money had gone through: the server's list wins over the word in the address.
    const s = await open(viewport, { signedIn: true, balance: 12000, providers: ["ziina"], lastPayment: { state: "paid", packId: "job_hunter", credits: 12000, fresh: true } });
    await s.page.goto(`${BASE}/credits?back=cancelled`, { waitUntil: "networkidle" });
    await s.page.waitForFunction(() => document.querySelector('[data-testid="credits-back"]')?.getAttribute("data-back") === "paid", null, { timeout: 8000 }).catch(() => {});
    check((await s.page.getByTestId("credits-back").getAttribute("data-back")) === "paid" && /\+12,000/.test(await s.page.getByTestId("credits-back").innerText()), `${name}: paid although the person pressed Back: it says so, with the credits`);
    // The same payment on a later, plain visit is one quiet line, not the thank-you screen again.
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    check((await s.page.getByTestId("credits-back").count()) === 0 && /Job Hunter, 12,000 credits added\./.test(await s.page.getByTestId("credits-last-paid").innerText()), `${name}: on a plain visit a payment just made is one line`);
    await s.ctx.close();
  }
  {
    // The tab was closed on the payment page: the next visit knows, and a check that cannot reach us says so.
    const st = { signedIn: true, balance: 0, providers: ["ziina"], lastPayment: { state: "pending", packId: "starter", credits: 3000, fresh: true } };
    const s = await open(viewport, st);
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    const card = s.page.getByTestId("credits-open-payment");
    await card.waitFor({ timeout: 10000 });
    check(/3,000 credits/.test(await card.innerText()) && /do not pay\s+again/.test(await card.innerText()) && /nothing is owed/.test(await card.innerText()), `${name}: an unfinished payment is still named after a reload`, await card.innerText());
    await shot(s.page, `credits-${name}-9-open-payment`);
    st.down = true;
    await card.getByTestId("credits-check-again").click();
    await s.page.waitForFunction(() => /could not check/.test(document.querySelector('[data-testid="credits-check-failed"]')?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
    check(/We could not check\. Try again\./.test(await card.innerText()) && (await card.getByTestId("credits-check-again").isEnabled()), `${name}: a check that fails says so and can be pressed again`, await card.innerText());
    await s.ctx.close();
  }
  {
    // The offer ended while the page was open.
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina"], checkoutStatus: 409, checkoutBody: { error: "price_changed", amountMinor: 9900 } });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.locator('[data-pack="pro"] [data-pay="ziina"]').click();
    const said = s.page.locator('[data-pack="pro"] [role="alert"]');
    await said.waitFor({ timeout: 8000 });
    check(/The price has changed\. It is now AED 99(\.00)?\. You were not charged\./.test(await said.innerText()), `${name}: another price than the one shown is never charged without a word`, await said.innerText());
    const begun = (await events(s.page)).find((e) => e.event === "checkout_started");
    check(begun?.variant === "career_marathon", `${name}: a report reads career_marathon for the largest pack`, begun);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { signedIn: true, balance: 1300, providers: ["ziina"], nextExpiry: { credits: 300, days: 14 } });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.getByTestId("credits-expiry").waitFor({ timeout: 10000 }).catch(() => {});
    check((await s.page.getByTestId("credits-expiry").innerText().catch(() => "")).includes("300 of them expire in 14 days"), `${name}: credits about to expire are named, with the days`);
    check((await s.page.locator('[data-pay="paypal"]').count()) === 0 && (await s.page.getByTestId("credits-paypal-note").count()) === 0, `${name}: a provider that is not available is not offered`);
    await shot(s.page, `credits-${name}-3-expiry`);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { signedIn: false, balance: 0, providers: ["ziina", "paypal"] });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.locator('[data-pack="starter"] [data-pay="ziina"]').waitFor({ timeout: 15000 });
    check(await s.page.locator('[data-pack="starter"] [data-pay="ziina"]').isDisabled(), `${name}: signed out, the pay buttons cannot be pressed`);
    check((await s.page.getByTestId("credits-error").innerText()).includes("Sign in above"), `${name}: and the page says to sign in`);
    check(/AED (59|29\.50)$/.test(await s.page.locator("[data-price]").first().innerText()), `${name}: prices are shown to someone who is not signed in`);
    await shot(s.page, `credits-${name}-4-signed-out`);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { signedIn: true, balance: 0, providers: [] });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.waitForFunction(() => /not switched on yet/.test(document.querySelector('[data-testid="credits-error"]')?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
    check((await s.page.getByTestId("credits-error").innerText()).includes("Payments are not switched on yet") && (await s.page.locator("[data-pay]").count()) === 0, `${name}: with no provider configured nothing can be bought, and the page says so`);
    await s.ctx.close();
  }
  {
    // Real money: the same page without one word about a test.
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina", "paypal"], test: false });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.locator('[data-pack="starter"] [data-pay="ziina"]').waitFor({ timeout: 15000 });
    check((await s.page.getByTestId("credits-test-banner").count()) === 0 && !/test mode|no real money/i.test(await s.page.locator("body").innerText()), `${name}: with real payments the page says nothing about a test`);
    await shot(s.page, `credits-${name}-6-live`);
    await s.page.goto(`${BASE}/credits?back=checking`, { waitUntil: "networkidle" });
    await shot(s.page, `credits-${name}-7-checking`);
    await s.ctx.close();
  }
  {
    // The rollback: sales paused, credits kept.
    const s = await open(viewport, { signedIn: true, balance: 3000, providers: [], test: false, paused: true });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.waitForFunction(() => /paused/.test(document.querySelector('[data-testid="credits-error"]')?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
    check((await s.page.getByTestId("credits-error").innerText()).includes("Credits you already have still work") && (await s.page.locator("[data-pay]").count()) === 0 && (await s.page.locator("[data-balance]").innerText()) === "3,000", `${name}: paused: nothing to buy, the balance is still there and the page says so`);
    await shot(s.page, `credits-${name}-8-paused`);
    await s.ctx.close();
  }
  await admin(viewport, name);
  {
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina"], checkoutStatus: 502 });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.locator('[data-pack="pro"] [data-pay="ziina"]').click();
    const said = s.page.locator('[data-pack="pro"] [role="alert"]');
    await said.waitFor({ timeout: 10000 }).catch(() => {});
    check((await said.innerText()).includes("You were not charged") && !(await said.innerText()).includes("the other way to pay"), `${name}: a provider failure says, under that pack, that the person was not charged`, await said.innerText());
    check(await s.page.locator('[data-pack="pro"] [data-pay="ziina"]').isEnabled(), `${name}: and the button can be pressed again`);
    await s.ctx.close();
  }
}

for (const [viewport, size] of [[{ width: 1280, height: 900 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  try {
    await (OFF ? off : on)(viewport, size);
  } catch (err) {
    check(false, `${size} ran to the end`, String(err).split("\n").slice(0, 3).join(" | "));
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll credits checks passed.");
process.exit(failures.length ? 1 : 0);
