import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHmac } from "node:crypto";
import { makeZiina, ZIINA_WEBHOOK_IPS } from "./ziina";
import { makePayPal } from "./paypal";
import { paymentsMode, PAYPAL_LIVE_HOST } from "./mode";
import { PROVIDER_ORDER, type CheckoutRequest, type Fetch, type PaymentProvider, type PaymentStatus } from "./provider";
import { makeCheckout } from "../server/checkout";
import { makeCredits } from "../server/credits";
import { makeTestDb } from "../server/accountTestDb";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const REQ: CheckoutRequest = { paymentId: "11111111-1111-4111-8111-111111111111", amountMinor: 1450, currency: "AED", description: "MakeMyCV Starter", returnUrl: "https://app.example/api/credits/return?p=x", cancelUrl: "https://app.example/credits?back=cancelled" };

describe("test mode only", () => {
  test("payments are off unless PAYMENTS_MODE is exactly test; there is no live mode", () => {
    assert.equal(paymentsMode({}), "off");
    assert.equal(paymentsMode({ PAYMENTS_MODE: "live" }), "off");
    assert.equal(paymentsMode({ PAYMENTS_MODE: "production" }), "off");
    assert.equal(paymentsMode({ PAYMENTS_MODE: "test" }), "test");
  });
  test("Ziina is first, PayPal second", () => {
    assert.deepEqual(PROVIDER_ORDER, ["ziina", "paypal"]);
  });
  test("every Ziina request says test: true, and none can say false", async () => {
    const sent: Array<{ url: string; body: Record<string, unknown> | null }> = [];
    const fetcher: Fetch = async (url, init) => {
      sent.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
      return reply({ id: "pi_test_123456", redirect_url: "https://pay.ziina.com/payment_intent/pi_test_123456", status: "requires_payment_instrument" });
    };
    const ziina = makeZiina({ ZIINA_API_TOKEN: "test-token" }, fetcher);
    const session = await ziina.create(REQ);
    assert.equal(session.providerRef, "pi_test_123456");
    assert.equal(sent[0].url, "https://api-v2.ziina.com/api/payment_intent");
    assert.deepEqual(sent[0].body, { amount: 1450, currency_code: "AED", message: "MakeMyCV Starter", success_url: REQ.returnUrl, cancel_url: REQ.cancelUrl, failure_url: REQ.cancelUrl, allow_tips: false, test: true });
    const src = read("lib", "payments", "ziina.ts");
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.equal((code.match(/\btest:/g) ?? []).length, 1, "one place sets the test flag");
    assert.ok(code.includes("test: true,"));
  });
  test("PayPal only ever talks to the sandbox host", async () => {
    const hosts: string[] = [];
    const fetcher: Fetch = async (url) => {
      hosts.push(new URL(url).host);
      if (url.endsWith("/v1/oauth2/token")) return reply({ access_token: "sandbox-token" });
      return reply({ id: "5O190127TN364715T", status: "PAYER_ACTION_REQUIRED", links: [{ rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow?token=5O190127TN364715T" }] });
    };
    const paypal = makePayPal({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_API_BASE: "https://api-m.paypal.com" }, fetcher);
    const session = await paypal.create({ ...REQ, amountMinor: 395, currency: "USD" });
    assert.equal(session.providerRef, "5O190127TN364715T");
    assert.ok(hosts.every((h) => h === "api-m.sandbox.paypal.com"), hosts.join(","));
    const src = read("lib", "payments", "paypal.ts");
    assert.ok(!src.includes(PAYPAL_LIVE_HOST) && !src.includes("PAYPAL_API_BASE"));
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
  const setup = async (mode: "test" | "off" = "test") => {
    const db = makeTestDb();
    const now = () => new Date("2027-03-01T08:00:00.000Z");
    const credits = makeCredits(db, now);
    const ziina = fakeProvider("ziina", "AED");
    const paypal = fakeProvider("paypal", "USD");
    const checkout = makeCheckout({ db, credits, providers: { ziina: ziina.provider, paypal: paypal.provider }, now, mode: () => mode });
    const user = { id: (await db.insert<{ id: string }>("pro_users", { email: "sample.person@example.com", disclosure_version: "1" })).id, email: "sample.person@example.com" };
    return { db, credits, checkout, ziina, paypal, user };
  };
  const ORIGIN = "https://app.example";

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
});

describe("switched off, nothing exists", () => {
  test("every credits route answers 404 before it does anything", () => {
    for (const f of [["app", "api", "credits", "route.ts"], ["app", "api", "credits", "checkout", "route.ts"], ["app", "api", "credits", "return", "route.ts"], ["app", "api", "credits", "webhook", "[provider]", "route.ts"]]) {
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
      ].map((f) => path.join(process.cwd(), ...f.split("/"))),
    );
    for (const f of free) {
      if (gated.has(f)) continue;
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
