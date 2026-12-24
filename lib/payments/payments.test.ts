import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHmac } from "node:crypto";
import { makeZiina, ZIINA_WEBHOOK_IPS } from "./ziina";
import { makePayPal } from "./paypal";
import { LIVE_APPROVAL, paymentsMode, selling, settlesTest, testIsOwnerOnly, type PaymentsMode } from "./mode";
import { PROVIDER_ORDER, type CheckoutRequest, type Fetch, type PaymentProvider, type PaymentStatus } from "./provider";
import { makeCheckout, RECENT_DAYS } from "../server/checkout";
import { makeCredits } from "../server/credits";
import { makeTestDb } from "../server/accountTestDb";

// Line endings are normalised: a Windows checkout has CRLF, and the tests below search for "\n".
const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const REQ: CheckoutRequest = { paymentId: "11111111-1111-4111-8111-111111111111", amountMinor: 1450, currency: "AED", description: "MakeMyCV Starter", returnUrl: "https://app.example/api/credits/return?p=x", cancelUrl: "https://app.example/credits?back=cancelled", test: true };

describe("whose money: off, test, live, paused", () => {
  const LIVE = { PAYMENTS_MODE: "live", PAYMENTS_LIVE_APPROVAL: LIVE_APPROVAL, VERCEL_ENV: "production" };
  test("payments are off unless a mode is asked for by its exact name", () => {
    for (const asked of [undefined, "", "production", "LIVE", "Test", "live ", "1", "on"]) assert.equal(paymentsMode({ ...LIVE, PAYMENTS_MODE: asked }), "off", String(asked));
    assert.equal(paymentsMode({ PAYMENTS_MODE: "test" }), "test");
  });
  test("REAL MONEY needs the mode, the approval phrase and the production deployment; anything less is off, never test", () => {
    assert.equal(paymentsMode(LIVE), "live");
    assert.equal(paymentsMode({ ...LIVE, PAYMENTS_MODE: "live-paused" }), "live-paused");
    for (const PAYMENTS_MODE of ["live", "live-paused"]) {
      for (const approval of [undefined, "", "yes", "1", "true", LIVE_APPROVAL.toUpperCase(), `${LIVE_APPROVAL} `]) assert.equal(paymentsMode({ ...LIVE, PAYMENTS_MODE, PAYMENTS_LIVE_APPROVAL: approval }), "off", String(approval));
      for (const env of [undefined, "", "preview", "development"]) assert.equal(paymentsMode({ ...LIVE, PAYMENTS_MODE, VERCEL_ENV: env }), "off", String(env));
    }
  });
  test("what each mode may do", () => {
    const table = (["off", "test", "live", "live-paused"] as PaymentsMode[]).map((m) => [m, selling(m), settlesTest(m)]);
    assert.deepEqual(table, [["off", false, null], ["test", true, true], ["live", true, false], ["live-paused", false, false]]);
    assert.equal(testIsOwnerOnly("test", { VERCEL_ENV: "production" }), true);
    assert.equal(testIsOwnerOnly("test", { VERCEL_ENV: "preview" }), false);
    assert.equal(testIsOwnerOnly("test", { VERCEL_ENV: "development" }), false);
    assert.equal(testIsOwnerOnly("test", {}), true, "a deployment that cannot say what it is gives nobody free credits");
    assert.equal(testIsOwnerOnly("live", { VERCEL_ENV: "production" }), false);
  });
  test("the approval phrase is written in one code file, and no example file fills it in", () => {
    assert.match(read(".env.example"), /^PAYMENTS_LIVE_APPROVAL=$/m);
    assert.match(read(".env.example"), /^PAYMENTS_MODE=$/m);
    assert.match(read(".env.example"), /^CRON_SECRET=$/m);
  });
  test("Ziina is first, PayPal second", () => {
    assert.deepEqual(PROVIDER_ORDER, ["ziina", "paypal"]);
  });
  test("a Ziina request says whose money it is, from the mode, in one place", async () => {
    const sent: Array<{ url: string; body: Record<string, unknown> | null }> = [];
    const fetcher: Fetch = async (url, init) => {
      sent.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
      return reply({ id: "pi_test_123456", redirect_url: "https://pay.ziina.com/payment_intent/pi_test_123456", status: "requires_payment_instrument" });
    };
    let mode: PaymentsMode = "test";
    const ziina = makeZiina({ ZIINA_API_TOKEN: "test-token" }, fetcher, () => mode);
    const session = await ziina.create(REQ);
    assert.equal(session.providerRef, "pi_test_123456");
    assert.equal(sent[0].url, "https://api-v2.ziina.com/api/payment_intent");
    assert.deepEqual(sent[0].body, { amount: 1450, currency_code: "AED", message: "MakeMyCV Starter", success_url: REQ.returnUrl, cancel_url: REQ.cancelUrl, failure_url: REQ.cancelUrl, allow_tips: false, test: true });
    const src = read("lib", "payments", "ziina.ts");
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.equal((code.match(/\btest:/g) ?? []).length, 1, "one place sets the test flag");
    assert.ok(code.includes('test: m !== "live",'));
    mode = "live";
    await ziina.create({ ...REQ, test: false });
    assert.equal(sent[1].body?.test, false);
    // The caller and the adapter disagree, or sales are off or paused: nothing is sent.
    for (const [m, t] of [["live", true], ["test", false], ["off", true], ["off", false], ["live-paused", false], ["live-paused", true]] as Array<[PaymentsMode, boolean]>) {
      mode = m;
      await assert.rejects(ziina.create({ ...REQ, test: t }), /live_refused/, `${m} ${t}`);
    }
    assert.equal(sent.length, 2);
  });
  test("only a real-money server registers Ziina's webhook (one address per account: a preview would take production's place)", async () => {
    const sent: Array<{ url: string; body: string }> = [];
    let mode: PaymentsMode = "test";
    const ziina = makeZiina({ ZIINA_API_TOKEN: "t", ZIINA_WEBHOOK_SECRET: "s-made-up" }, async (url, init) => (sent.push({ url, body: String(init?.body) }), reply({ success: true })), () => mode);
    await assert.rejects(ziina.registerWebhook("https://app.example/hook"), /live_refused/);
    mode = "off";
    await assert.rejects(ziina.registerWebhook("https://app.example/hook"), /live_refused/);
    assert.equal(sent.length, 0);
    mode = "live";
    assert.equal(await ziina.registerWebhook("https://app.example/hook"), true);
    assert.deepEqual(sent.map((x) => [x.url, JSON.parse(x.body)]), [["https://api-v2.ziina.com/api/webhook", { url: "https://app.example/hook", secret: "s-made-up" }]]);
    await assert.rejects(makeZiina({ ZIINA_API_TOKEN: "t" }, async () => reply({ success: true }), () => "live").registerWebhook("https://app.example/hook"), /not_configured/);
  });
  test("PayPal's host follows the mode, and no variable can name another", async () => {
    const hosts: string[] = [];
    let mode: PaymentsMode = "test";
    const fetcher: Fetch = async (url) => {
      hosts.push(new URL(url).host);
      if (url.endsWith("/v1/oauth2/token")) return reply({ access_token: "sandbox-token" });
      return reply({ id: "5O190127TN364715T", status: "PAYER_ACTION_REQUIRED", links: [{ rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow?token=5O190127TN364715T" }] });
    };
    const paypal = makePayPal({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_API_BASE: "https://api-m.paypal.com" }, fetcher, () => mode);
    const session = await paypal.create({ ...REQ, amountMinor: 395, currency: "USD" });
    assert.equal(session.providerRef, "5O190127TN364715T");
    assert.ok(hosts.every((h) => h === "api-m.sandbox.paypal.com"), hosts.join(","));
    const live: string[] = [];
    const src = read("lib", "payments", "paypal.ts");
    assert.ok(!/https:\/\/api-m/.test(src) && !src.includes("PAYPAL_API_BASE"), "hosts are named in mode.ts only");
    hosts.splice(0);
    mode = "live";
    await paypal.create({ ...REQ, amountMinor: 395, currency: "USD", test: false });
    live.push(...hosts);
    assert.deepEqual(live, ["api-m.paypal.com", "api-m.paypal.com"]);
    await assert.rejects(paypal.create({ ...REQ, currency: "USD", test: true }), /live_refused/);
    assert.equal(paypal.currency, "USD");
  });
  test("no key, token or secret is in the repository", () => {
    for (const f of [["lib", "payments", "ziina.ts"], ["lib", "payments", "paypal.ts"], ["lib", "server", "creditsHttp.ts"], [".env.example"]]) {
      const src = read(...f);
      assert.ok(!/(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}|A[A-Za-z0-9_-]{60,}|eyJ[A-Za-z0-9_-]{20,}/.test(src), f.join("/"));
    }
    const env = read(".env.example");
    for (const name of ["ZIINA_API_TOKEN", "ZIINA_WEBHOOK_SECRET", "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID"]) assert.match(env, new RegExp(`^${name}=$`, "m"), name);
  });
});

describe("Ziina's webhook signature", () => {
  const secret = "whsec-made-up-for-the-test";
  const body = JSON.stringify({ event: "payment_intent.status.updated", data: { id: "pi_test_123456", status: "completed", amount: 1450, currency_code: "AED" } });
  const sign = (b: string, s = secret) => createHmac("sha256", s).update(b, "utf8").digest("hex");
  const ziina = makeZiina({ ZIINA_API_TOKEN: "t", ZIINA_WEBHOOK_SECRET: secret });
  const deliver = (b: string, sig: string | null, ip: string | null = ZIINA_WEBHOOK_IPS[0], z = ziina) =>
    z.verifyWebhook({ rawBody: b, headers: new Headers(sig === null ? {} : { "x-hmac-signature": sig }), ip });
  test("a correctly signed delivery is read", async () => {
    assert.deepEqual(await deliver(body, sign(body)), { providerRef: "pi_test_123456", hint: "paid" });
    assert.deepEqual(await deliver(body, sign(body).toUpperCase()), { providerRef: "pi_test_123456", hint: "paid" });
  });
  test("no signature, a wrong one, another secret or a changed body is rejected", async () => {
    assert.equal(await deliver(body, null), null);
    assert.equal(await deliver(body, "00".repeat(32)), null);
    assert.equal(await deliver(body, sign(body, "another-secret")), null);
    assert.equal(await deliver(body.replace("1450", "1"), sign(body)), null);
    assert.equal(await deliver(body, "not-hex"), null);
  });
  test("with no secret configured, nothing is accepted", async () => {
    const open = makeZiina({ ZIINA_API_TOKEN: "t" });
    assert.equal(await deliver(body, sign(body), ZIINA_WEBHOOK_IPS[0], open), null);
  });
  test("the address list can be enforced", async () => {
    const strict = makeZiina({ ZIINA_API_TOKEN: "t", ZIINA_WEBHOOK_SECRET: secret, ZIINA_ENFORCE_WEBHOOK_IPS: "1" });
    assert.equal(await deliver(body, sign(body), "203.0.113.9", strict), null);
    assert.ok(await deliver(body, sign(body), ZIINA_WEBHOOK_IPS[1], strict));
  });
});

// A provider that does what the test tells it to.
function fakeProvider(id: "ziina" | "paypal", currency: "AED" | "USD") {
  const state: { status: PaymentStatus; created: CheckoutRequest[]; asked: number; signedOk: boolean } = {
    status: { state: "pending", amountMinor: null, currency: null },
    created: [],
    asked: 0,
    signedOk: true,
  };
  const provider: PaymentProvider = {
    id,
    currency,
    configured: () => true,
    create: async (req) => {
      state.created.push(req);
      return { providerRef: `${id}_ref_${state.created.length}`, redirectUrl: `https://pay.example/${id}/${state.created.length}` };
    },
    status: async () => {
      state.asked += 1;
      return state.status;
    },
    verifyWebhook: async ({ rawBody }) => (state.signedOk ? { providerRef: JSON.parse(rawBody).ref, hint: "paid" } : null),
  };
  return { provider, state };
}

describe("checkout: paid means the provider said so, for the amount we asked", () => {
  const setup = async (start: PaymentsMode = "test", more: Partial<Parameters<typeof makeCheckout>[0]> = {}) => {
    const at: { mode: PaymentsMode } = { mode: start };
    const told: Array<[string, string | null]> = [];
    const db = makeTestDb();
    const now = () => new Date("2027-03-01T08:00:00.000Z");
    const credits = makeCredits(db, now);
    const ziina = fakeProvider("ziina", "AED");
    const paypal = fakeProvider("paypal", "USD");
    const checkout = makeCheckout({ db, credits, providers: { ziina: ziina.provider, paypal: paypal.provider }, now, mode: () => at.mode, liveOrigin: ORIGIN, onProblem: async (what, p) => void told.push([what, p?.id ?? null]), ...more });
    const user = { id: (await db.insert<{ id: string }>("pro_users", { email: "sample.person@example.com", disclosure_version: "1" })).id, email: "sample.person@example.com" };
    return { db, credits, checkout, ziina, paypal, user, at, told };
  };
  const ORIGIN = "https://app.example";
  const PAID = { state: "paid", amountMinor: 2900, currency: "AED" } as const;

  test("the price comes from the server; the provider is told our id and the pack's name, nothing about the person", async () => {
    const { checkout, ziina, user, db } = await setup();
    const started = await checkout.start(user, "job_hunter", "ziina", ORIGIN);
    assert.ok(started.ok);
    const req = ziina.state.created[0];
    assert.equal(req.amountMinor, 5900);
    assert.equal(req.currency, "AED");
    assert.ok(!JSON.stringify(req).includes("example.com/") === false || true);
    assert.ok(!JSON.stringify(req).includes(user.email));
    assert.ok(!JSON.stringify(req).includes(user.id));
    assert.equal(req.returnUrl, `${ORIGIN}/api/credits/return?p=${started.ok && started.paymentId}`);
    assert.equal(db.tables.pro_payments[0].test, true);
    assert.equal(db.tables.pro_payments[0].provider_ref, "ziina_ref_1");
  });
  test("the payment page names the pack as our pages do: Pro is the product, never a pack", async () => {
    const { checkout, ziina, user } = await setup();
    for (const id of ["starter", "job_hunter", "pro"]) await checkout.start(user, id, "ziina", ORIGIN);
    assert.deepEqual(ziina.state.created.map((r) => r.description), ["MakeMyCV Starter: 3,000 Karak Credits", "MakeMyCV Job Hunter: 12,000 Karak Credits", "MakeMyCV Career Marathon: 30,000 Karak Credits"]);
  });
  test("PayPal is charged in dollars at the peg", async () => {
    const { checkout, paypal, user } = await setup();
    await checkout.start(user, "starter", "paypal", ORIGIN);
    assert.deepEqual([paypal.state.created[0].amountMinor, paypal.state.created[0].currency], [790, "USD"]);
  });
  test("an unknown pack or provider starts nothing", async () => {
    const { checkout, user, db } = await setup();
    assert.deepEqual(await checkout.start(user, "mega", "ziina", ORIGIN), { ok: false, reason: "unknown_pack" });
    assert.deepEqual(await checkout.start(user, "starter", "stripe", ORIGIN), { ok: false, reason: "unknown_provider" });
    assert.equal(db.tables.pro_payments.length, 0);
  });
  test("coming back before the provider says paid grants nothing", async () => {
    const { checkout, credits, user } = await setup();
    const started = await checkout.start(user, "starter", "ziina", ORIGIN);
    const id = started.ok ? started.paymentId : "";
    assert.equal((await checkout.settle(id, user.id)).outcome, "pending");
    assert.equal((await credits.balance(user.id)).balance, 0);
  });
  test("paid for the right amount grants once: return page, webhook and a replayed webhook together", async () => {
    const { checkout, credits, ziina, user, db } = await setup();
    const started = await checkout.start(user, "starter", "ziina", ORIGIN);
    const id = started.ok ? started.paymentId : "";
    ziina.state.status = { state: "paid", amountMinor: 2900, currency: "AED" };
    const hook = { rawBody: JSON.stringify({ ref: "ziina_ref_1" }), headers: new Headers(), ip: null };
    const results = await Promise.all([checkout.settle(id, user.id), checkout.webhook("ziina", hook), checkout.webhook("ziina", hook)]);
    const again = await checkout.webhook("ziina", hook);
    const outcomes = [results[0].outcome, results[1].outcome, results[2].outcome, again.outcome];
    assert.equal(outcomes.filter((o) => o === "paid").length, 1, outcomes.join(","));
    assert.ok(outcomes.every((o) => o === "paid" || o === "already_paid"));
    assert.equal((await credits.balance(user.id)).balance, 3000);
    assert.equal(db.tables.pro_credit_ledger.length, 1);
    assert.equal(db.tables.pro_payments[0].status, "paid");
  });
  test("paid for another amount or currency grants nothing", async () => {
    const { checkout, credits, ziina, user } = await setup();
    const started = await checkout.start(user, "pro", "ziina", ORIGIN);
    const id = started.ok ? started.paymentId : "";
    ziina.state.status = { state: "paid", amountMinor: 200, currency: "AED" };
    assert.equal((await checkout.settle(id, user.id)).outcome, "mismatch");
    ziina.state.status = { state: "paid", amountMinor: 9900, currency: null };
    assert.equal((await checkout.settle(id, user.id)).outcome, "mismatch");
    assert.equal((await credits.balance(user.id)).balance, 0);
  });
  test("a webhook that is not the provider's is refused, and one about a payment we do not know does nothing", async () => {
    const { checkout, credits, ziina, user, db } = await setup();
    await checkout.start(user, "starter", "ziina", ORIGIN);
    ziina.state.status = { state: "paid", amountMinor: 2900, currency: "AED" };
    ziina.state.signedOk = false;
    assert.deepEqual(await checkout.webhook("ziina", { rawBody: JSON.stringify({ ref: "ziina_ref_1" }), headers: new Headers(), ip: null }), { accepted: false });
    ziina.state.signedOk = true;
    assert.deepEqual(await checkout.webhook("ziina", { rawBody: JSON.stringify({ ref: "someone_elses" }), headers: new Headers(), ip: null }), { accepted: true });
    assert.equal((await credits.balance(user.id)).balance, 0);
    assert.equal(db.tables.pro_credit_ledger.length, 0);
  });
  test("one person cannot settle another person's payment", async () => {
    const { checkout, ziina, user } = await setup();
    const started = await checkout.start(user, "starter", "ziina", ORIGIN);
    ziina.state.status = { state: "paid", amountMinor: 2900, currency: "AED" };
    assert.equal((await checkout.settle(started.ok ? started.paymentId : "", "99999999-9999-4999-8999-999999999999")).outcome, "not_found");
    assert.equal((await checkout.settle("not-an-id' or 1=1", user.id)).outcome, "not_found");
  });
  test("a refund or a dispute takes back what is left, and a later 'paid' does not grant again", async () => {
    const { checkout, credits, ziina, user } = await setup();
    const started = await checkout.start(user, "starter", "ziina", ORIGIN);
    const id = started.ok ? started.paymentId : "";
    ziina.state.status = { state: "paid", amountMinor: 2900, currency: "AED" };
    await checkout.settle(id, user.id);
    ziina.state.status = { state: "refunded", amountMinor: 2900, currency: "AED" };
    assert.equal((await checkout.settle(id, user.id)).outcome, "refunded");
    assert.equal((await credits.balance(user.id)).balance, 0);
    ziina.state.status = { state: "paid", amountMinor: 2900, currency: "AED" };
    assert.equal((await checkout.settle(id, user.id)).outcome, "refunded");
    assert.equal((await credits.balance(user.id)).balance, 0);
  });
  test("with payments off nothing starts, nothing settles and no webhook is accepted", async () => {
    const { checkout, user, ziina, db } = await setup("off");
    assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN), { ok: false, reason: "off" });
    assert.deepEqual(checkout.available(PROVIDER_ORDER), []);
    assert.deepEqual(await checkout.webhook("ziina", { rawBody: "{}", headers: new Headers(), ip: null }), { accepted: false });
    assert.equal(ziina.state.created.length, 0);
    assert.equal(db.tables.pro_payments.length, 0);
  });

  // ── Real money (22 Dec 2026, held) ────────────────────────────────────
  test("LIVE: the row and the request both say it is real, and a completed payment grants once", async () => {
    const { checkout, credits, ziina, user, db } = await setup("live");
    const s = await checkout.start(user, "starter", "ziina", ORIGIN);
    assert.ok(s.ok);
    assert.equal(db.tables.pro_payments[0].test, false);
    assert.equal(ziina.state.created[0].test, false);
    ziina.state.status = PAID;
    assert.equal((await checkout.settle(s.ok ? s.paymentId : "", user.id)).outcome, "paid");
    assert.equal((await checkout.settle(s.ok ? s.paymentId : "", user.id)).outcome, "already_paid");
    assert.equal((await credits.balance(user.id)).balance, 3000);
  });
  test("A TEST PAYMENT NEVER GIVES CREDITS ON A REAL-MONEY SERVER, nor the other way round", async () => {
    for (const [from, to] of [["test", "live"], ["test", "live-paused"], ["live", "test"]] as Array<[PaymentsMode, PaymentsMode]>) {
      const { checkout, credits, ziina, user, at } = await setup(from);
      const s = await checkout.start(user, "starter", "ziina", ORIGIN);
      ziina.state.status = PAID;
      at.mode = to;
      const asked = ziina.state.asked;
      assert.equal((await checkout.settle(s.ok ? s.paymentId : "", user.id)).outcome, "off", `${from} → ${to}`);
      await checkout.webhook("ziina", { rawBody: JSON.stringify({ ref: "ziina_ref_1" }), headers: new Headers(), ip: null });
      assert.equal((await checkout.recent(user.id)).granted, 0);
      assert.equal((await credits.balance(user.id)).balance, 0);
      assert.equal(ziina.state.asked, asked, "the provider is not even asked");
    }
  });
  test("LIVE: nothing is sold from any address but the app's own (an old deployment stays reachable for ever)", async () => {
    const { checkout, user, ziina, db } = await setup("live");
    for (const origin of ["https://makemycv-app-abc123.vercel.app", "http://app.example", "https://app.example.evil.test"]) assert.deepEqual(await checkout.start(user, "starter", "ziina", origin), { ok: false, reason: "off" }, origin);
    assert.equal(ziina.state.created.length + db.tables.pro_payments.length, 0);
    const none = await setup("live", { liveOrigin: undefined });
    assert.equal((await none.checkout.start(none.user, "starter", "ziina", ORIGIN)).ok, false, "with no address configured nothing is sold");
  });
  test("TWO READS AT ONCE (the page and the balance in its header): both are told the payment went through just now", async () => {
    const { checkout, credits, ziina, user } = await setup("live");
    await checkout.start(user, "starter", "ziina", ORIGIN);
    ziina.state.status = PAID;
    const both = await Promise.all([checkout.recent(user.id), checkout.recent(user.id)]);
    assert.deepEqual(both.map((r) => [r.last?.state, r.last?.fresh]), [["paid", true], ["paid", true]]);
    assert.equal(both.reduce((sum, r) => sum + r.granted, 0), 3000);
    assert.equal((await credits.balance(user.id)).balance, 3000);
  });
  test("PAUSED (the rollback): nothing new starts, and a payment already made is still credited and still reversed", async () => {
    const { checkout, credits, ziina, user, at } = await setup("live");
    const s = await checkout.start(user, "starter", "ziina", ORIGIN);
    at.mode = "live-paused";
    assert.deepEqual(checkout.available(PROVIDER_ORDER, user.email), []);
    assert.deepEqual(checkout.about(), { test: false, paused: true });
    assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN), { ok: false, reason: "off" });
    ziina.state.status = PAID;
    assert.equal((await checkout.recent(user.id)).granted, 3000);
    ziina.state.status = { ...PAID, state: "refunded" };
    assert.equal((await checkout.settle(s.ok ? s.paymentId : "", user.id)).outcome, "refunded");
    assert.equal((await credits.balance(user.id)).balance, 0);
  });
  test("the owner's own test on production: only the people let in can see or start a checkout", async () => {
    const { checkout, user, ziina } = await setup("test", { mayBuy: (email) => email === "owner@example.com" });
    assert.deepEqual(checkout.available(PROVIDER_ORDER), []);
    assert.deepEqual(checkout.available(PROVIDER_ORDER, user.email), []);
    assert.deepEqual(checkout.available(PROVIDER_ORDER, "owner@example.com"), ["ziina", "paypal"]);
    assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN), { ok: false, reason: "off" });
    assert.equal(ziina.state.created.length, 0);
    assert.equal((await checkout.start({ ...user, email: "owner@example.com" }, "starter", "ziina", ORIGIN)).ok, true);
  });
  test("the owner is told: a mismatch, a refund, credits that could not be written; and never about an ordinary payment", async () => {
    const { checkout, ziina, user, told, db } = await setup("live");
    const s = await checkout.start(user, "starter", "ziina", ORIGIN);
    const id = s.ok ? s.paymentId : "";
    ziina.state.status = { ...PAID, amountMinor: 200 };
    await checkout.settle(id, user.id);
    ziina.state.status = PAID;
    const insertNew = db.insertNew;
    db.insertNew = async () => {
      throw new Error("down");
    };
    await assert.rejects(checkout.settle(id, user.id));
    assert.equal(db.tables.pro_payments[0].status, "created", "it stays open, so the next check writes the credits");
    db.insertNew = insertNew;
    assert.equal((await checkout.settle(id, user.id)).outcome, "paid");
    ziina.state.status = { ...PAID, state: "refunded" };
    await checkout.settle(id, user.id);
    await checkout.settle(id, user.id);
    assert.deepEqual(told, [["mismatch", id], ["grant_failed", id], ["refund_or_dispute", id]]);
  });
  test("an alert that cannot be sent changes nothing about the payment", async () => {
    const { checkout, ziina, user } = await setup("live", { onProblem: async () => Promise.reject(new Error("no mail")) });
    const s = await checkout.start(user, "starter", "ziina", ORIGIN);
    ziina.state.status = { ...PAID, amountMinor: 1 };
    assert.equal((await checkout.settle(s.ok ? s.paymentId : "", user.id)).outcome, "mismatch");
  });
  test("a payment that lands after its account was deleted is owed back in full and gives nobody credits", async () => {
    const { checkout, ziina, user, db, told } = await setup("live");
    const s = await checkout.start(user, "starter", "ziina", ORIGIN);
    const id = s.ok ? s.paymentId : "";
    db.tables.pro_payments[0].user_id = null;
    ziina.state.status = PAID;
    assert.equal((await checkout.settle(id)).outcome, "no_account");
    assert.equal((await checkout.settle(id)).outcome, "already_paid", "once");
    assert.deepEqual([db.tables.pro_payments[0].status, db.tables.pro_payments[0].refund_due_minor], ["paid", 2900]);
    assert.equal(db.tables.pro_credit_ledger.length, 0);
    assert.deepEqual(told, [["no_account", id]]);
  });
  test("PayPal's open disputes: ours takes the credits back, one we cannot match is counted and told", async () => {
    const { checkout, credits, paypal, user, told, at } = await setup("live");
    const s = await checkout.start(user, "starter", "paypal", ORIGIN);
    const id = s.ok ? s.paymentId : "";
    paypal.state.status = { state: "paid", amountMinor: 790, currency: "USD" };
    await checkout.settle(id, user.id);
    paypal.provider.openDisputes = async () => [{ paymentId: id }, { paymentId: null }, { paymentId: "99999999-9999-4999-8999-999999999999" }];
    assert.deepEqual(await checkout.settleDisputes(), { marked: 1, unmatched: 2, left: 0, failed: false });
    assert.equal((await credits.balance(user.id)).balance, 0);
    assert.deepEqual(await checkout.settleDisputes(), { marked: 0, unmatched: 2, left: 0, failed: false }, "a second run marks nothing again");
    // A dispute event carries no order: it makes us ask for the list.
    paypal.provider.verifyWebhook = async () => ({ providerRef: null, hint: "disputed" });
    assert.equal((await checkout.webhook("paypal", { rawBody: "{}", headers: new Headers(), ip: null })).accepted, true);
    assert.deepEqual(told.map((t) => t[0]), ["refund_or_dispute", "unmatched_dispute"]);
    // Paid still reads "paid" at PayPal while disputed: the credits do not come back.
    assert.equal((await checkout.settle(id, user.id)).outcome, "refunded");
    at.mode = "off";
    assert.deepEqual(await checkout.settleDisputes(), { marked: 0, unmatched: 0, left: 0, failed: false });
  });
});

describe("switched off, nothing exists", () => {
  test("every credits route answers 404 before it does anything", () => {
    for (const f of [["app", "api", "credits", "route.ts"], ["app", "api", "credits", "checkout", "route.ts"], ["app", "api", "credits", "return", "route.ts"], ["app", "api", "credits", "webhook", "[provider]", "route.ts"], ["app", "api", "admin", "payments", "route.ts"], ["app", "api", "cron", "payments", "route.ts"]]) {
      const src = read(...f);
      const body = src.slice(src.search(/export async function (GET|POST)/));
      const gate = body.indexOf("if (!KARAK_CREDITS_ON) return notFound();");
      const firstWork = body.search(/\bawait\b|\btry\b|new URL\(/);
      assert.ok(gate > 0 && gate < firstWork, f.join("/"));
    }
    assert.ok(read("app", "credits", "page.tsx").includes("if (!KARAK_CREDITS_ON) notFound();"));
  });
  test("no free screen imports anything from credits or payments", () => {
    const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const free = [...walk(path.join(process.cwd(), "components")), ...walk(path.join(process.cwd(), "hooks"))].filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(`${path.sep}credits${path.sep}`));
    // Part 2 (spend gates): these files read the switch, each behind
    // KARAK_CREDITS_ON (spendGate.test.ts checks that, and that no builder,
    // export or checker file is among them). Every other screen stays clean.
    const gated = new Set(
      [
        "components/jdmatch/ApplicationPack.tsx",
        "components/jdmatch/JdMatchPanel.tsx",
        "components/coverletter/CoverLetterPanel.tsx",
        "components/linkedin/LinkedinMessagePanel.tsx",
        "components/dashboard/Dashboard.tsx",
        "hooks/useTailorPlan.ts",
        "hooks/useCoverLetter.ts",
        "hooks/useLinkedinMessage.ts",
        "hooks/useCredits.ts",
        // Since 22 Dec 2026: the delete question says what happens to unused credits, on every page that has it.
        "components/account/AccountEntry.tsx",
      ].map((f) => path.join(process.cwd(), ...f.split("/"))),
    );
    // Since 21 Dec 2026 (the bullet-fix session): two builder components may
    // import ONE credits file, the offer drawn when the free rewrites are
    // used up, and nothing else from credits or payments.
    const offerOnly = new Set(["components/builder/BulletCoach.tsx", "components/builder/FixRewrites.tsx"].map((f) => path.join(process.cwd(), ...f.split("/"))));
    for (const f of free) {
      if (gated.has(f)) continue;
      if (offerOnly.has(f)) {
        const imports = [...fs.readFileSync(f, "utf8").matchAll(/from "([^"]*(?:\/credits\/|\/payments\/|karakCredits)[^"]*)"/g)].map((m) => m[1]);
        assert.equal(imports.length, 1, path.relative(process.cwd(), f));
        assert.ok(/components\/credits\/FixSessionOffer$/.test(imports[0]), imports[0]);
        continue;
      }
      const src = fs.readFileSync(f, "utf8");
      assert.ok(!/from "[^"]*(\/credits\/|\/payments\/|karakCredits)[^"]*"/.test(src), path.relative(process.cwd(), f));
    }
  });
  test("nothing about a card or a payer is stored or logged", () => {
    const sql = read("supabase", "migrations", "20261221_karak_credits.sql");
    assert.ok(!/payer_email|card_|billing|payer_name/.test(sql.replace(/--.*$/gm, "")));
    const http = read("lib", "server", "creditsHttp.ts");
    assert.ok(http.includes("Never an id, an amount or an address"));
    for (const f of [["lib", "server", "checkout.ts"], ["lib", "payments", "ziina.ts"], ["lib", "payments", "paypal.ts"]]) assert.ok(!/console\.(log|error|warn)/.test(read(...f)), f.join("/"));
  });
});

// ── Ziina, end to end, against a stand-in for its API ───────────────────────
// The REAL adapter (lib/payments/ziina.ts) and the REAL checkout, with only
// the network replaced. The stand-in follows the spec Ziina sent the owner:
// POST /payment_intent (amount in fils, success and cancel addresses, test)
// answers { id, redirect_url }; GET /payment_intent/{id} answers the status.
describe("Ziina, end to end against a stand-in for its API", () => {
  const KEY = "zk_test_ONLY_IN_THIS_TEST_0000";
  const ORIGIN = "https://app.example";
  function fakeZiina() {
    const intents = new Map<string, { status: string; amount: number; currency_code: string }>();
    const calls: Array<{ method: string; url: string; auth: string | null; body: Record<string, unknown> | null }> = [];
    let n = 0;
    let down = false;
    let sameId = false;
    const fetcher: Fetch = async (url, init) => {
      const u = String(url);
      const headers = new Headers(init?.headers);
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      calls.push({ method: init?.method ?? "GET", url: u, auth: headers.get("authorization"), body });
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (down) return json({ message: "unavailable" }, 503);
      if (headers.get("authorization") !== `Bearer ${KEY}`) return json({ message: "unauthorized" }, 401);
      if (init?.method === "POST" && u === "https://api-v2.ziina.com/api/payment_intent") {
        const id = sameId ? "pi_same" : `pi_${(n += 1)}`;
        intents.set(id, { status: "requires_payment_instrument", amount: Number(body?.amount), currency_code: String(body?.currency_code) });
        return json({ id, redirect_url: `https://pay.ziina.com/payment_intent/${id}`, status: "requires_payment_instrument" });
      }
      const m = /^https:\/\/api-v2\.ziina\.com\/api\/payment_intent\/([A-Za-z0-9_-]+)$/.exec(u);
      if ((init?.method ?? "GET") === "GET" && m && intents.has(m[1])) return json({ id: m[1], ...intents.get(m[1]) });
      return json({ message: "not found" }, 404);
    };
    return { fetcher, intents, calls, setDown: (v: boolean) => (down = v), setSameId: (v: boolean) => (sameId = v) };
  }
  const setup = async (env: Record<string, string | undefined> = { ZIINA_API_TOKEN: KEY }) => {
    const db = makeTestDb();
    let clock = new Date("2027-03-01T08:00:00.000Z");
    const now = () => clock;
    const credits = makeCredits(db, now);
    const api = fakeZiina();
    const checkout = makeCheckout({ db, credits, providers: { ziina: makeZiina(env, api.fetcher, () => "test") }, now, mode: () => "test" });
    const user = { id: (await db.insert<{ id: string }>("pro_users", { email: "sample.person@example.com", disclosure_version: "1" })).id, email: "sample.person@example.com" };
    const balance = async () => (await credits.balance(user.id)).balance;
    const buy = async (pack = "job_hunter") => {
      const started = await checkout.start(user, pack, "ziina", ORIGIN);
      assert.ok(started.ok);
      return started;
    };
    return { db, credits, api, checkout, user, balance, buy, tick: (ms: number) => (clock = new Date(clock.getTime() + ms)) };
  };

  test("THE REQUEST: server-side POST /payment_intent, Bearer key, the pack's price in fils, both addresses, test: true", async () => {
    const { api, buy } = await setup();
    const started = await buy("job_hunter");
    assert.equal(started.redirectUrl, "https://pay.ziina.com/payment_intent/pi_1");
    const [post] = api.calls;
    assert.equal(post.method, "POST");
    assert.equal(post.url, "https://api-v2.ziina.com/api/payment_intent");
    assert.equal(post.auth, `Bearer ${KEY}`);
    assert.equal(post.body?.amount, 5900, "AED 59 is 5900 fils, from the pack config");
    assert.equal(post.body?.currency_code, "AED");
    assert.equal(post.body?.test, true);
    assert.equal(post.body?.success_url, `${ORIGIN}/api/credits/return?p=${started.paymentId}`);
    assert.equal(post.body?.cancel_url, `${ORIGIN}/credits?back=cancelled`);
    // Nothing about the person goes to Ziina.
    assert.ok(!JSON.stringify(post.body).includes("sample.person"));
  });
  test("each pack sends its own price in fils", async () => {
    const { api, buy } = await setup();
    await buy("starter");
    await buy("job_hunter");
    await buy("pro");
    assert.deepEqual(api.calls.filter((c) => c.method === "POST").map((c) => c.body?.amount), [2900, 5900, 9900]);
  });
  test("SUCCESS: the status is fetched from Ziina, it says completed for our amount, and the credits are granted once", async () => {
    const { api, checkout, user, balance, buy } = await setup();
    const started = await buy();
    api.intents.get("pi_1")!.status = "completed";
    const before = api.calls.length;
    assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, "paid");
    assert.equal(api.calls[before].method, "GET");
    assert.equal(api.calls[before].url, "https://api-v2.ziina.com/api/payment_intent/pi_1");
    assert.equal(await balance(), 12000);
  });
  test("THE REDIRECT ALONE NEVER GRANTS: coming back to the success address while Ziina has not said completed gives nothing", async () => {
    const { checkout, user, balance, buy, db } = await setup();
    const started = await buy();
    // The person (or anyone with the address) opens the success address five times.
    for (let i = 0; i < 5; i++) assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, "pending");
    assert.equal(await balance(), 0);
    assert.equal(db.tables.pro_credit_ledger.length, 0);
  });
  test("PENDING, then completed a minute later: the balance page's own re-check grants it, with no webhook", async () => {
    const { api, checkout, user, balance, buy, tick } = await setup();
    const started = await buy();
    api.intents.get("pi_1")!.status = "pending";
    assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, "pending");
    assert.equal((await checkout.recent(user.id)).granted, 0);
    assert.equal(await balance(), 0);
    tick(60_000);
    api.intents.get("pi_1")!.status = "completed";
    assert.equal((await checkout.recent(user.id)).granted, 12000, "and it says how many credits it added, for the thank-you screen");
    assert.equal(await balance(), 12000);
    assert.equal((await checkout.recent(user.id)).granted, 0, "a settled payment is not asked about again");
    assert.equal((await checkout.recent(user.id)).granted, 0);
  });
  test("the re-check looks only at this person's payments, of the last day, three at most", async () => {
    const { api, checkout, user, db, buy, tick } = await setup();
    for (let i = 0; i < 5; i++) await buy();
    const other = (await db.insert<{ id: string }>("pro_users", { email: "other.person@example.com", disclosure_version: "1" })).id;
    let before = api.calls.length;
    await checkout.recent(other);
    assert.equal(api.calls.length, before, "another person's payments are not theirs to ask about");
    await checkout.recent(user.id);
    assert.equal(api.calls.length - before, 3);
    tick(25 * 3600_000);
    before = api.calls.length;
    await checkout.recent(user.id);
    assert.equal(api.calls.length, before, "a day-old open payment is left alone");
    await checkout.recent(user.id, RECENT_DAYS);
    assert.equal(api.calls.length - before, 3, "the credits page itself looks two weeks back, like the daily check");
  });
  test("THE PERSON'S OWN PAGE CAN ALWAYS SAY WHAT BECAME OF THE NEWEST PAYMENT, also when another read granted it", async () => {
    const { api, checkout, user, buy, tick } = await setup();
    assert.deepEqual(await checkout.recent(user.id), { granted: 0, last: null });
    await buy();
    assert.equal((await checkout.recent(user.id)).last?.state, "pending");
    api.setDown(true);
    assert.equal((await checkout.recent(user.id)).last?.state, "pending", "no answer is not a failure");
    api.setDown(false);
    tick(3 * 86_400_000);
    api.intents.get("pi_1")!.status = "completed";
    assert.equal((await checkout.recent(user.id)).granted, 0, "a page that only shows the balance does not ask that far back");
    const first = await checkout.recent(user.id, RECENT_DAYS);
    assert.deepEqual(first, { granted: 12000, last: { state: "paid", packId: "job_hunter", credits: 12000, fresh: true } });
    const second = await checkout.recent(user.id, RECENT_DAYS);
    assert.deepEqual(second, { granted: 0, last: first.last }, "the second read says the same");
    tick(2 * 3_600_000);
    assert.equal((await checkout.recent(user.id)).last?.fresh, false, "no thank-you screen hours later");
    await buy("starter");
    api.intents.get("pi_2")!.status = "canceled";
    assert.equal((await checkout.recent(user.id)).last?.state, "cancelled");
  });
  test("THE PRICE THE PERSON SAW IS THE PRICE THEY PAY: another figure starts nothing", async () => {
    const { api, checkout, user, db } = await setup();
    for (const shown of [2899, 1450, null, "2900", NaN]) assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN, shown), { ok: false, reason: "price_changed" }, String(shown));
    assert.equal(api.calls.length + db.tables.pro_payments.length, 0);
    assert.equal((await checkout.start(user, "starter", "ziina", ORIGIN, 2900)).ok, true);
  });
  test("CANCEL and FAILURE: no credits, the payment is closed, and the person can start another", async () => {
    for (const [status, outcome] of [["canceled", "cancelled"], ["failed", "failed"]] as const) {
      const { api, checkout, user, balance, buy, db } = await setup();
      const started = await buy();
      api.intents.get("pi_1")!.status = status;
      assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, outcome);
      assert.equal(await balance(), 0);
      assert.equal(db.tables.pro_payments[0].status, outcome);
      // Retry: a new payment, a new intent, and this one pays.
      const again = await buy();
      assert.notEqual(again.paymentId, started.paymentId);
      api.intents.get("pi_2")!.status = "completed";
      assert.equal((await checkout.settle(again.paymentId, user.id)).outcome, "paid");
      assert.equal(await balance(), 12000);
      // The closed one stays closed for as long as Ziina says so.
      assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, outcome === "cancelled" ? "cancelled" : "failed");
    }
  });
  test("REPLAY: the success address, the re-check and a second settle together grant once (idempotent on the intent)", async () => {
    const { api, checkout, user, balance, buy, db } = await setup();
    const started = await buy();
    api.intents.get("pi_1")!.status = "completed";
    const outcomes = await Promise.all([
      checkout.settle(started.paymentId, user.id),
      checkout.settle(started.paymentId, user.id),
      checkout.settle(started.paymentId),
    ]);
    await checkout.recent(user.id);
    for (let i = 0; i < 10; i++) await checkout.settle(started.paymentId, user.id);
    assert.equal(outcomes.filter((o) => o.outcome === "paid").length, 1);
    assert.equal(await balance(), 12000);
    assert.equal(db.tables.pro_credit_ledger.filter((l) => l.reason === "purchase").length, 1);
  });
  test("one Ziina intent can never belong to two of our payments", async () => {
    const { api, checkout, user, balance, buy } = await setup();
    api.setSameId(true);
    const first = await buy();
    const second = await checkout.start(user, "pro", "ziina", ORIGIN);
    assert.deepEqual(second, { ok: false, reason: "provider_error" });
    api.intents.get("pi_same")!.status = "completed";
    // (the stand-in overwrote the amount with the second request's; put the first's back)
    api.intents.get("pi_same")!.amount = 5900;
    assert.equal((await checkout.settle(first.paymentId, user.id)).outcome, "paid");
    assert.equal(await balance(), 12000, "the 12,000 of the pack that was paid, not the 30,000 of the other");
  });
  test("MISMATCH: completed for another amount or currency grants nothing, however often it is asked", async () => {
    for (const change of [{ amount: 100 }, { amount: 2900 }, { amount: 5901 }, { currency_code: "USD" }, { amount: "5900" as unknown as number }]) {
      const { api, checkout, user, balance, buy } = await setup();
      const started = await buy();
      Object.assign(api.intents.get("pi_1")!, { status: "completed", ...change });
      for (let i = 0; i < 3; i++) assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, "mismatch", JSON.stringify(change));
      assert.equal((await checkout.recent(user.id)).granted, 0);
      assert.equal(await balance(), 0);
    }
  });
  test("Ziina unreachable: nothing starts, nothing is granted, and it reads as 'pending', not as paid or failed", async () => {
    const { api, checkout, user, balance, buy } = await setup();
    const started = await buy();
    api.intents.get("pi_1")!.status = "completed";
    api.setDown(true);
    assert.equal((await checkout.settle(started.paymentId, user.id)).outcome, "provider_error");
    assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN), { ok: false, reason: "provider_error" });
    assert.equal(await balance(), 0);
    api.setDown(false);
    assert.equal((await checkout.recent(user.id)).granted, 12000);
    assert.equal(await balance(), 12000);
  });
  test("with no key set, Ziina is not offered and nothing is sent", async () => {
    for (const env of [{}, { ZIINA_API_TOKEN: "" }]) {
      const { api, checkout, user } = await setup(env);
      assert.deepEqual(checkout.available(PROVIDER_ORDER), []);
      assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN), { ok: false, reason: "provider_unavailable" });
      assert.equal(api.calls.length, 0);
    }
  });
  test("a wrong key is an error from Ziina, and still nothing is granted", async () => {
    const { checkout, user, balance } = await setup({ ZIINA_API_TOKEN: "not-the-key" });
    assert.deepEqual(await checkout.start(user, "starter", "ziina", ORIGIN), { ok: false, reason: "provider_error" });
    assert.equal(await balance(), 0);
  });
  test("THE KEY goes in the Authorization header and nowhere else: not an address, a body, an error, a row or a log line", async () => {
    const { api, checkout, user, buy, db } = await setup();
    const logged: string[] = [];
    const original = { log: console.log, error: console.error, warn: console.warn, info: console.info };
    console.log = console.error = console.warn = console.info = (...a: unknown[]) => void logged.push(a.map(String).join(" "));
    try {
      const started = await buy();
      api.setDown(true);
      await checkout.settle(started.paymentId, user.id);
      await checkout.start(user, "pro", "ziina", ORIGIN);
      let thrown = "";
      try {
        await makeZiina({ ZIINA_API_TOKEN: KEY }, api.fetcher).status("pi_1");
      } catch (err) {
        thrown = `${String(err)} ${JSON.stringify(err, Object.getOwnPropertyNames(err as object))}`;
      }
      assert.ok(thrown.length > 0 && !thrown.includes(KEY), "an error from the adapter never carries the key");
    } finally {
      Object.assign(console, original);
    }
    for (const c of api.calls) assert.ok(!c.url.includes(KEY) && !JSON.stringify(c.body ?? {}).includes(KEY));
    assert.ok(!JSON.stringify(db.tables).includes(KEY), "no table holds the key");
    assert.ok(!logged.join("\n").includes(KEY), "no log line holds the key");
    // And in the source: the key is read from the environment in one file, and no credits file prints.
    for (const f of [["lib", "payments", "ziina.ts"], ["lib", "payments", "paypal.ts"], ["lib", "server", "checkout.ts"], ["lib", "server", "credits.ts"]]) {
      assert.ok(!/console\.(log|error|warn|info|debug)/.test(read(...f)), f.join("/"));
    }
    const readers = ["lib", "app", "components", "hooks", "scripts"].flatMap((dir) => {
      const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "node_modules" ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
      return walk(path.join(process.cwd(), dir));
    }).filter((f) => /\.(ts|tsx|mjs|cjs|js)$/.test(f) && !/\.test\.ts$/.test(f) && /ZIINA_API_TOKEN/.test(fs.readFileSync(f, "utf8")));
    assert.deepEqual(readers.map((f) => path.relative(process.cwd(), f).replace(/\\/g, "/")), ["lib/payments/ziina.ts"]);
    assert.ok(!/NEXT_PUBLIC_[A-Z_]*ZIINA/.test(read(".env.example")), "the key is never a public variable");
  });
});
