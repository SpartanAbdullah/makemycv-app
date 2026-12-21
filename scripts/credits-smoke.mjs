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

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
const OFF = process.env.SMOKE_CREDITS === "off";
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
  await ctx.route("**/api/credits", (r) => json(r, state.signedIn ? { signedIn: true, justPaid: Boolean(state.justPaid), balance: state.balance, nextExpiry: state.nextExpiry ?? null, providers: state.providers } : { signedIn: false, providers: state.providers }));
  await ctx.route("**/api/credits/checkout", (r) => {
    sent.push(r.request().postDataJSON());
    if (state.checkoutStatus && state.checkoutStatus !== 200) return json(r, { error: "provider_error" }, state.checkoutStatus);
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
    return [await hit("/api/credits", "GET"), await hit("/api/credits/checkout", "POST"), await hit("/api/credits/webhook/ziina", "POST"), await hit("/api/credits/webhook/paypal", "POST"), await hit("/api/credits/return?p=x", "GET")];
  });
  check(codes.every((c) => c === 404), `${name}: switched off, every credits route answers 404`, codes);
  await page.goto(`${BASE}/builder?step=review`, { waitUntil: "networkidle" });
  const text = await page.locator("body").innerText();
  check(!/credit/i.test(text.replace(/credit card/gi, "")), `${name}: switched off, the builder mentions no credits`);
  await ctx.close();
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
  check(JSON.stringify(packs.map((p) => [p.id, p.price])) === JSON.stringify([["job_hunter", "AED 59"], ["starter", "AED 29"], ["pro", "AED 99"]]), `${name}: three packs at AED 59 (first), 29 and 99`, packs.map((p) => p.price));
  check(packs.every((p) => !p.struck && !p.offer), `${name}: with no dated offer set, no price is crossed out and no offer is claimed`);
  check(packs.find((p) => p.id === "job_hunter").popular && !packs.find((p) => p.id === "starter").popular, `${name}: Job Hunter alone is marked recommended`);
  check(packs[0].pay[0] === "ziina:Get 12,000 credits" && packs[0].pay[1] === "paypal:Pay with PayPal (USD 16.07)", `${name}: card (Ziina) first, PayPal second with its dollar price`, packs[0].pay);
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
  check(JSON.stringify(sent[0]) === JSON.stringify({ packId: "starter", provider: "ziina" }), `${name}: the page sends the pack and the provider, and no price`, sent[0]);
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
  for (const [word, expect] of [["failed", "did not go through and you were not charged"], ["cancelled", "Nothing was charged"], ["pending", "No credits have been added yet"], ["unknown", "could not match that payment"]]) {
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina", "paypal"] });
    await s.page.goto(`${BASE}/credits?back=${word}`, { waitUntil: "networkidle" });
    const text = await s.page.getByTestId("credits-back").innerText().catch(() => "");
    check(text.includes(expect), `${name}: back=${word} is said in plain words`, text);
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
    check((await s.page.locator("[data-price]").first().innerText()) === "AED 59", `${name}: prices are shown to someone who is not signed in`);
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
    const s = await open(viewport, { signedIn: true, balance: 0, providers: ["ziina"], checkoutStatus: 502 });
    await s.page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
    await s.page.locator('[data-pack="pro"] [data-pay="ziina"]').click();
    await s.page.waitForFunction(() => /You were not charged/.test(document.querySelector('[data-testid="credits-error"]')?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
    check((await s.page.getByTestId("credits-error").innerText()).includes("You were not charged"), `${name}: a provider failure says the person was not charged`);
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
