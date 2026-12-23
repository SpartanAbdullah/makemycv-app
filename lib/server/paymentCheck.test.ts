import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestDb } from "./accountTestDb";
import { makeAdminPayments } from "./adminPayments";
import { makeAdminRefunds } from "./adminRefunds";
import { makeCheckout, PAYMENT_PROBLEMS, type PaymentProblem } from "./checkout";
import { makeCloseOut } from "./closeOut";
import { makeCredits } from "./credits";
import { alertKey, makePaymentAlerts, PROBLEM_TEXT } from "./paymentAlerts";
import { CHECK_LIMITS, makePaymentCheck, reportMail, reportProblems } from "./paymentCheck";
import type { PaymentsMode } from "../payments/mode";
import type { OpenDispute, PaymentProvider, PaymentStatus } from "../payments/provider";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const T0 = new Date("2027-03-01T04:00:00.000Z");
const DAY = 86_400_000;
const ago = (days: number) => new Date(T0.getTime() - days * DAY).toISOString();
const EMAIL = "sample.person@example.com";

async function setup(mode: PaymentsMode = "live") {
  const db = makeTestDb();
  const told: PaymentProblem[] = [];
  const at = { mode, now: T0, disputes: [] as OpenDispute[], says: new Map<string, PaymentStatus | "down">() };
  const now = () => at.now;
  const credits = makeCredits(db, now);
  const asked: string[] = [];
  const provider = (id: "ziina" | "paypal", currency: "AED" | "USD"): PaymentProvider => ({
    id,
    currency,
    configured: () => true,
    create: async () => ({ providerRef: "unused", redirectUrl: "https://pay.example" }),
    status: async (ref, opts) => {
      asked.push(opts?.capture === false ? `${ref} (look only)` : ref);
      const s = at.says.get(ref);
      if (s === "down") {
        const { ProviderError } = await import("../payments/provider");
        throw new ProviderError(id, "http", 503);
      }
      return s ?? { state: "pending", amountMinor: null, currency: null };
    },
    verifyWebhook: async () => null,
    ...(id === "paypal" ? { openDisputes: async () => at.disputes } : {}),
  });
  const checkout = makeCheckout({ db, credits, providers: { ziina: provider("ziina", "AED"), paypal: provider("paypal", "USD") }, now, mode: () => at.mode, liveOrigin: "https://app.example", onProblem: async (problem) => void told.push(problem) });
  const closing = makeCloseOut(db, credits, now);
  const check = makePaymentCheck({ db, checkout, sweep: closing.sweep, mode: () => at.mode, now, clock: () => 0 });
  const user = (await db.insert<{ id: string }>("pro_users", { email: EMAIL, disclosure_version: "1" })).id;
  const row = async (ref: string, more: Record<string, unknown> = {}) =>
    (await db.insert<{ id: string }>("pro_payments", { user_id: user, provider: "ziina", pack_id: "starter", credits: 3000, amount_minor: 2900, currency: "AED", status: "created", provider_ref: ref, test: at.mode === "test", created_at: ago(1), ...more })).id;
  const bought = async (ref: string, days: number, more: Record<string, unknown> = {}) => {
    const id = await row(ref, { status: "paid", paid_at: ago(days), created_at: ago(days), ...more });
    await db.insert("pro_credit_ledger", { user_id: user, delta: 3000, reason: "purchase", ref: `pay:${id}`, created_at: ago(days), expires_at: ago(days - 365) });
    return id;
  };
  return { db, at, told, credits, checkout, closing, check, user, row, bought, asked, admin: makeAdminPayments({ db, credits, checkout, now }) };
}
const PAID: PaymentStatus = { state: "paid", amountMinor: 2900, currency: "AED" };

describe("the daily payment check", () => {
  test("somebody who paid and closed the tab gets their credits, days later too, once", async () => {
    const s = await setup();
    await s.row("a", { created_at: ago(9) });
    s.at.says.set("a", PAID);
    const r = await s.check();
    assert.deepEqual(r?.open, { asked: 1, credited: 1, closed: 0, stillOpen: 0 });
    assert.equal((await s.credits.balance(s.user)).balance, 3000);
    await s.check();
    assert.equal((await s.credits.balance(s.user)).balance, 3000);
    assert.equal(r?.sales.count, 1);
    assert.deepEqual(reportProblems(r!), []);
  });
  test("it leaves alone: a checkout of the last minutes, one too old, one never opened at the provider, and rows of the other mode", async () => {
    const s = await setup();
    await s.row("new", { created_at: new Date(T0.getTime() - 60_000).toISOString() });
    await s.row("old", { created_at: ago(CHECK_LIMITS.openDays + 1) });
    await s.row("none", { provider_ref: null });
    await s.row("testmoney", { test: true });
    const r = await s.check();
    assert.deepEqual(s.asked, []);
    assert.equal(r?.testRows, 1);
    assert.match(reportProblems(r!).join(" "), /1 test payment is still in the table/);
  });
  test("ZIINA'S PAID PAYMENTS ARE NOT ASKED ABOUT: it would prove nothing, and the email says to look in the app", async () => {
    const s = await setup();
    await s.bought("z", 3);
    const r = await s.check();
    assert.deepEqual(s.asked, []);
    assert.equal(r?.paid.asked, 0);
    assert.match(reportMail("o@example.com", r!, "https://app.example").text, /open the Ziina app and check "On hold"/);
  });
  test("PayPal: a refund and a dispute found later take the credits back, and the report says so", async () => {
    const s = await setup();
    const refunded = await s.bought("p1", 40, { provider: "paypal", currency: "USD", amount_minor: 790 });
    const disputed = await s.bought("p2", 100, { provider: "paypal", currency: "USD", amount_minor: 790 });
    s.at.says.set("p1", { state: "refunded", amountMinor: 790, currency: "USD" });
    s.at.says.set("p2", { state: "paid", amountMinor: 790, currency: "USD" });
    s.at.disputes = [{ paymentId: disputed }, { paymentId: null }];
    const r = await s.check();
    assert.deepEqual([r?.paid, r?.disputes], [{ asked: 2, takenBack: 1 }, { marked: 1, unmatched: 1 }]);
    const status = (id: string) => s.db.tables.pro_payments.find((p) => p.id === id)?.status;
    assert.deepEqual([status(refunded), status(disputed)], ["refunded", "disputed"]);
    assert.equal((await s.credits.balance(s.user)).balance, 0);
    assert.equal(reportProblems(r!).length, 2);
  });
  test("one row that fails does not hide the others, and every kind of trouble is counted", async () => {
    const s = await setup();
    for (const ref of ["down", "wrong", "ok"]) await s.row(ref);
    s.at.says.set("down", "down");
    s.at.says.set("wrong", { ...PAID, amountMinor: 100 });
    s.at.says.set("ok", PAID);
    const r = await s.check();
    assert.deepEqual([r?.attention.providerErrors, r?.attention.mismatch, r?.open.credited], [1, 1, 1]);
  });
  test("what there is no room for is said, never dropped in silence", async () => {
    const s = await setup();
    for (let i = 0; i < CHECK_LIMITS.rows + 1; i += 1) await s.row(`r${i}`);
    const r = await s.check();
    assert.equal(r?.open.asked, CHECK_LIMITS.rows);
    assert.equal(r?.notChecked, 1);
    assert.match(reportProblems(r!).join(" "), /At least 1 payment or dispute was not looked at/);
  });
  test("a refund owed and close to its last day is the thing to look at", async () => {
    const s = await setup();
    await s.bought("due", 56, { refund_due_minor: 1000 });
    const r = await s.check();
    assert.deepEqual(r?.refunds, { owed: 1, soonestDays: 4 });
    const mail = reportMail("o@example.com", r!, "https://app.example");
    assert.match(mail.subject, /1 thing to look at/);
    assert.match(mail.text, /A refund you owe has 4 days left/);
  });
  test("off: nothing is asked and nothing is reported. Paused: everything is still looked after", async () => {
    const s = await setup("off");
    assert.equal(await s.check(), null);
    assert.deepEqual(s.db.calls.filter((c) => c.includes("pro_payments")), []);
    const p = await setup("live-paused");
    await p.row("a");
    p.at.says.set("a", PAID);
    const r = await p.check();
    assert.equal(r?.open.credited, 1);
    assert.match(reportMail("o@example.com", r!, "https://app.example").text, /Sales are paused/);
  });
  test("the email names no person, address, reference or payment", async () => {
    const s = await setup();
    const id = await s.bought("SECRETREF", 2);
    const mail = JSON.stringify(reportMail("o@example.com", (await s.check())!, "https://app.example"));
    for (const secret of [EMAIL, s.user, id, "SECRETREF"]) assert.ok(!mail.includes(secret), secret);
  });
});

describe("alerts to the owner", () => {
  test("every problem has a sentence and something to do", () => {
    assert.deepEqual(Object.keys(PROBLEM_TEXT).sort(), [...PAYMENT_PROBLEMS].sort());
  });
  test("it names our own payment id and nothing else, keeps to the limit, and never throws", async () => {
    const sent: Array<{ to: string; text: string }> = [];
    const logged: string[] = [];
    let allowed = true;
    const alert = makePaymentAlerts({ to: () => ["o@example.com"], send: async (m) => void sent.push(m), allow: async () => allowed, origin: "https://app.example", log: (k) => void logged.push(k) });
    await alert("mismatch", { id: "11111111-1111-4111-8111-111111111111", provider: "ziina" });
    assert.match(sent[0].text, /Our payment id: 11111111-1111-4111-8111-111111111111/);
    assert.match(sent[0].text, /https:\/\/app\.example\/admin\/refunds/);
    allowed = false;
    await alert("mismatch", null);
    assert.equal(sent.length, 1);
    await makePaymentAlerts({ to: () => ["o@example.com"], send: async () => Promise.reject(new Error("x")), allow: async () => true, origin: "", log: (k) => void logged.push(k) })("no_account", null);
    // One limit for each payment and problem, so a second mismatch is heard; one for a whole outage.
    const [a, b] = [{ id: "a" }, { id: "b" }];
    assert.notEqual(alertKey("mismatch", a), alertKey("mismatch", b));
    assert.notEqual(alertKey("mismatch", a), alertKey("refund_or_dispute", a));
    assert.equal(alertKey("checkout_failed", a), alertKey("checkout_failed", b));
    assert.deepEqual(logged, ["mismatch", "mismatch", "no_account", "alert_not_sent"]);
  });
});

describe("the owner refunds one payment, or says it is disputed", () => {
  test("found by the sign-in address, our id or the provider's reference; the address and the user never come back", async () => {
    const s = await setup();
    const id = await s.bought("8f0c1111-1111-4111-8111-111111111111", 10);
    for (const q of [EMAIL, ` ${EMAIL.toUpperCase()} `, id, "8f0c1111-1111-4111-8111-111111111111"]) {
      const found = await s.admin.find(q);
      assert.equal(found?.length, 1, q);
      assert.ok(!JSON.stringify(found).includes(s.user) && !JSON.stringify(found).includes(EMAIL));
      assert.deepEqual(Object.keys(found![0]).sort(), ["accountDeleted", "createdAt", "currency", "dueMinor", "id", "listedMinor", "packId", "paidAt", "paidMinor", "provider", "reference", "refundBy", "refundSent", "status", "test", "unused"]);
    }
    // A customer who says "I paid" and whose payment has no answer has to be findable.
    await s.row("open_one", { created_at: ago(1) });
    assert.deepEqual((await s.admin.find("open_one"))?.map((p) => [p.status, p.dueMinor, p.accountDeleted]), [["created", 0, false]]);
    assert.deepEqual((await s.admin.find(EMAIL))?.map((p) => p.status), ["created", "paid"], "newest first");
    // After the account is deleted the reference still finds it, and says what is on the list.
    await s.closing.closeOut(s.user);
    const gone = (await s.admin.find(id))![0];
    assert.deepEqual([gone.accountDeleted, gone.listedMinor, gone.refundSent, gone.dueMinor], [true, 2900, false, 0]);
    assert.deepEqual(await s.admin.find("nobody@example.com"), []);
    for (const bad of ["", "x", "a b", "id=eq.1&select=*", null, 5, "(1,2)"]) assert.equal(await s.admin.find(bad), null, String(bad));
  });
  test("a refund: the credits go first, the amount follows the refund rules, a second press does nothing", async () => {
    const s = await setup();
    const id = await s.bought("r", 10);
    await s.credits.spend(s.user, "tailor", "generation-1");
    assert.deepEqual(await s.admin.startRefund(id), { dueMinor: 1933 });
    assert.equal((await s.credits.balance(s.user)).balance, 0);
    const row = s.db.tables.pro_payments[0];
    assert.deepEqual([row.status, row.refund_due_minor, row.refund_done_at], ["refunded", 1933, null]);
    assert.equal(await s.admin.startRefund(id), null);
    // Deleting the account afterwards does not lose what is owed.
    await s.closing.closeOut(s.user);
    assert.deepEqual([row.user_id, row.refund_due_minor], [null, 1933]);
  });
  test("full in 30 days unused; nothing after day 60, nothing for used-up credits, nothing for an unknown id", async () => {
    const s = await setup();
    const fresh = await s.bought("fresh", 29);
    assert.deepEqual(await s.admin.startRefund(fresh), { dueMinor: 2900 });
    const late = await s.bought("late", 61);
    assert.equal(await s.admin.startRefund(late), null);
    assert.equal(s.db.tables.pro_payments.find((p) => p.id === late)?.status, "paid");
    for (const bad of [null, "", "x", "99999999-9999-4999-8999-999999999999"]) assert.equal(await s.admin.startRefund(bad), null);
  });
  test("A REFUND CUT OFF HALF WAY is on the list, and pressing again finishes it with the same amount", async () => {
    const s = await setup();
    const id = await s.bought("r", 10);
    const patch = s.db.patch;
    let calls = 0;
    s.db.patch = (async (...args: Parameters<typeof patch>) => {
      calls += 1;
      if (calls === 2) throw new Error("connection lost");
      return patch(...args);
    }) as typeof patch;
    await assert.rejects(s.admin.startRefund(id));
    const row = s.db.tables.pro_payments[0];
    assert.deepEqual([row.status, row.refund_due_minor, (await s.credits.balance(s.user)).balance], ["paid", 2900, 0], "the credits are gone, so what is owed must be on record");
    // Deleting the account now would keep the amount too (closeOut.ts takes the larger figure).
    assert.deepEqual(await s.admin.startRefund(id), { dueMinor: 2900 });
    assert.deepEqual([row.status, row.refund_due_minor], ["refunded", 2900]);
  });
  test("…and an amount left behind by a refund that took nothing back is not owed once the credits are spent", async () => {
    const s = await setup();
    const id = await s.bought("r", 10, { refund_due_minor: 2900 });
    for (let i = 0; i < 3; i += 1) await s.credits.spend(s.user, "tailor", `generation-${i}`);
    assert.equal(await s.admin.startRefund(id), null);
    assert.equal(s.db.tables.pro_payments[0].refund_due_minor, 0);
  });
  test("DISPUTED WHILE A REFUND IS OWED: it leaves the owed list, or the money would go back twice; the amount stays on record", async () => {
    const byHand = await setup();
    const a = await byHand.bought("a", 5);
    await byHand.admin.startRefund(a);
    assert.equal(await byHand.admin.markDisputed(a), true);
    const paypal = await setup();
    const b = await paypal.bought("b", 5, { provider: "paypal", currency: "USD", amount_minor: 790 });
    await paypal.admin.startRefund(b);
    paypal.at.disputes = [{ paymentId: b }];
    await paypal.check();
    assert.ok(paypal.told.includes("refund_or_dispute"), "and the owner hears about it");
    for (const s of [byHand, paypal]) {
      const row = s.db.tables.pro_payments[0];
      assert.equal(row.status, "disputed");
      assert.ok(Number(row.refund_due_minor) > 0);
      const owed = makeAdminRefunds(s.db);
      assert.deepEqual((await owed.list()).open, []);
      assert.equal((await s.check())?.refunds.owed, 0, "and the daily mail does not ask for it");
    }
    // THE REFUND HAD ALREADY BEEN SENT when the dispute appeared: it can be marked, and winning the dispute then gives no credits back on top of it.
    const late = await setup();
    const l = await late.bought("l", 5);
    await late.admin.startRefund(l);
    await late.admin.markDisputed(l);
    assert.equal(await makeAdminRefunds(late.db).setPaid(l, true), "ok");
    assert.equal(await late.admin.disputeClosed(l), false);
    assert.equal((await late.credits.balance(late.user)).balance, 0);
    // PayPal gave the money back at the end of the dispute: nothing is left to send.
    paypal.at.says.set("b", { state: "refunded", amountMinor: 790, currency: "USD" });
    await paypal.checkout.settle(b);
    assert.deepEqual([paypal.db.tables.pro_payments[0].status, paypal.db.tables.pro_payments[0].refund_due_minor], ["refunded", 0]);
    // A refund already sent stays on record.
    const sent = await setup();
    const c = await sent.bought("c", 5, { status: "refunded", refund_due_minor: 2900, refund_done_at: ago(1) });
    assert.equal(await sent.admin.markDisputed(c), true);
    assert.equal(sent.db.tables.pro_payments[0].refund_due_minor, 2900);
    assert.equal(await sent.admin.disputeClosed(c), false, "refunded and kept is not the same as kept");
  });
  test("a dispute that closes in our favour gives the unused credits back with their old expiry; nothing else can", async () => {
    const s = await setup();
    const id = await s.bought("d", 5);
    await s.credits.spend(s.user, "tailor", "generation-1");
    for (const bad of [id, null, "x", "99999999-9999-4999-8999-999999999999"]) assert.equal(await s.admin.disputeClosed(bad), false, String(bad));
    const before = await s.credits.balance(s.user);
    await s.admin.markDisputed(id);
    assert.equal((await s.credits.balance(s.user)).balance, 0);
    assert.equal(await s.admin.disputeClosed(id), true);
    assert.deepEqual(await s.credits.balance(s.user), before);
    assert.equal(s.db.tables.pro_payments[0].status, "paid");
    assert.equal(await s.admin.disputeClosed(id), false);
  });
  test("a dispute on a payment that never got its credits: closing it asks the provider again, and never says paid by itself", async () => {
    const s = await setup();
    const id = await s.row("n", { status: "disputed" });
    s.at.says.set("n", PAID);
    assert.equal(await s.admin.disputeClosed(id), true);
    assert.deepEqual([s.db.tables.pro_payments[0].status, (await s.credits.balance(s.user)).balance], ["paid", 3000]);
    const m = await setup();
    const other = await m.row("m", { status: "disputed" });
    m.at.says.set("m", { ...PAID, amountMinor: 100 });
    assert.equal(await m.admin.disputeClosed(other), false, "said as not finished, and the owner is told why");
    assert.deepEqual([m.db.tables.pro_payments[0].status, (await m.credits.balance(m.user)).balance, m.told], ["disputed", 0, ["mismatch"]]);
  });
  test("…the credits had been given and only the row was left behind: they come back", async () => {
    const s = await setup();
    const id = await s.bought("n", 5, { status: "created", paid_at: null });
    await s.db.patch("pro_payments", `id=eq.${id}`, { status: "paid" }, "id");
    await s.admin.markDisputed(id);
    assert.equal((await s.credits.balance(s.user)).balance, 0);
    s.at.says.set("n", PAID);
    assert.equal(await s.admin.disputeClosed(id), true);
    assert.deepEqual([s.db.tables.pro_payments[0].status, (await s.credits.balance(s.user)).balance], ["paid", 3000]);
  });
  test("…the provider does not answer: the row stays disputed, so the button works again weeks later", async () => {
    const s = await setup();
    const id = await s.row("n", { status: "disputed", created_at: ago(30) });
    s.at.says.set("n", "down");
    assert.equal(await s.admin.disputeClosed(id), false);
    assert.equal(s.db.tables.pro_payments[0].status, "disputed");
    s.at.says.set("n", PAID);
    assert.equal(await s.admin.disputeClosed(id), true);
    assert.equal((await s.credits.balance(s.user)).balance, 3000);
  });
  test("…and the account is gone: all of it is owed, on the owner's list", async () => {
    const s = await setup();
    const id = await s.row("n", { status: "disputed" });
    await s.closing.closeOut(s.user);
    await s.db.remove("pro_users", `id=eq.${s.user}`);
    assert.equal(s.db.tables.pro_payments[0].refund_due_minor, 0);
    s.at.says.set("n", PAID);
    assert.equal(await s.admin.disputeClosed(id), true);
    assert.deepEqual((await makeAdminRefunds(s.db, () => s.at.now).list()).open.map((r) => r.dueMinor), [2900]);
    assert.ok(s.told.includes("no_account"));
  });
  test("a request that was running when the dispute came fails, its credits are spent again, the account goes: a third was used", async () => {
    const s = await setup();
    const id = await s.bought("a", 5);
    const later = () => { s.at.now = new Date(s.at.now.getTime() + 60_000); };
    await s.credits.spend(s.user, "tailor", "generation-1");
    later();
    await s.admin.markDisputed(id);
    later();
    await s.credits.refundSpend(s.user, "generation-1");
    later();
    assert.equal((await s.credits.spend(s.user, "tailor", "generation-2")).ok, true);
    await s.closing.closeOut(s.user);
    assert.equal(s.db.tables.pro_payments[0].refund_due_minor, 1933);
  });
  test("two packs, one disputed, then a spend from the other, then the account goes: each payment is owed its own credits", async () => {
    const s = await setup();
    const a = await s.bought("a", 6);
    const b = await s.bought("b", 5);
    await s.admin.markDisputed(a);
    s.at.now = new Date(s.at.now.getTime() + 60_000);
    await s.credits.spend(s.user, "tailor", "generation-1");
    await s.closing.closeOut(s.user);
    const due = (id: string) => s.db.tables.pro_payments.find((r) => r.id === id)?.refund_due_minor;
    assert.deepEqual([due(a), due(b)], [2900, 1933]);
  });
  test("a won dispute after a refund was started: the credits are back, so nothing is owed until it is asked for again", async () => {
    const s = await setup();
    const id = await s.bought("w", 5);
    await s.admin.startRefund(id);
    await s.admin.markDisputed(id);
    assert.equal(await s.admin.disputeClosed(id), true);
    const row = s.db.tables.pro_payments[0];
    assert.deepEqual([row.status, row.refund_due_minor, (await s.credits.balance(s.user)).balance], ["paid", 0, 3000]);
    assert.deepEqual(await s.admin.startRefund(id), { dueMinor: 2900 });
  });
  test("AN ACCOUNT DELETED WHILE ITS PAYMENT IS UNDER DISPUTE: what is owed is on record, asked for only once the dispute is won", async () => {
    const s = await setup();
    const id = await s.bought("w", 5);
    await s.credits.spend(s.user, "tailor", "generation-1");
    await s.admin.markDisputed(id);
    assert.deepEqual(await s.closing.closeOut(s.user), { kept: 1, refundsOwed: 0 });
    await s.db.remove("pro_users", `id=eq.${s.user}`);
    const refunds = makeAdminRefunds(s.db, () => s.at.now);
    const row = s.db.tables.pro_payments[0];
    assert.deepEqual([row.user_id, row.status, row.refund_due_minor, (await refunds.list()).open.length], [null, "disputed", 1933, 0]);
    assert.equal(await s.admin.disputeClosed(id), true);
    assert.deepEqual([row.status, (await refunds.list()).open.map((r) => r.dueMinor)], ["paid", [1933]]);
    assert.equal(await refunds.setPaid(id, true), "ok");
    // …and the same when the dispute starts after the deletion.
    const late = await setup();
    const b = await late.bought("late", 5);
    await late.closing.closeOut(late.user);
    await late.admin.markDisputed(b);
    assert.deepEqual((await makeAdminRefunds(late.db).list()).open, []);
    await late.admin.disputeClosed(b);
    assert.deepEqual((await makeAdminRefunds(late.db).list()).open.map((r) => r.dueMinor), [2900]);
  });
  test("a refund that was cut off cannot be marked as sent, and one that was sent is never asked for again", async () => {
    const s = await setup();
    const id = await s.bought("r", 5, { refund_due_minor: 2900 });
    const refunds = makeAdminRefunds(s.db, () => s.at.now);
    assert.equal(await refunds.setPaid(id, true), "unfinished");
    const row = s.db.tables.pro_payments[0];
    row.refund_done_at = ago(0);
    assert.equal(await s.admin.startRefund(id), null);
    assert.deepEqual([row.status, row.refund_due_minor, (await s.credits.balance(s.user)).balance], ["refunded", 2900, 0]);
  });
  test("a deletion cut off half-way never leaves credits that are also being refunded; a second try owes the same", async () => {
    const s = await setup();
    const id = await s.bought("r", 5);
    const patch = s.db.patch.bind(s.db);
    let calls = 0;
    s.db.patch = (async (...args: Parameters<typeof patch>) => {
      calls += 1;
      if (calls === 2) throw new Error("connection lost");
      return patch(...args);
    }) as typeof patch;
    await assert.rejects(s.closing.closeOut(s.user));
    const row = s.db.tables.pro_payments[0];
    assert.deepEqual([row.user_id, row.refund_due_minor, (await s.credits.balance(s.user)).balance], [s.user, 2900, 0]);
    assert.deepEqual(await s.closing.closeOut(s.user), { kept: 1, refundsOwed: 1 });
    assert.deepEqual([row.id, row.user_id, row.refund_due_minor], [id, null, 2900]);
  });
  test("an amount left on the row by a refund that took nothing back is worked out again at the deletion; a failed clean-up does not stop it", async () => {
    const s = await setup();
    await s.bought("r", 10, { refund_due_minor: 2900 });
    for (let i = 0; i < 3; i += 1) await s.credits.spend(s.user, "tailor", `generation-${i}`);
    s.db.remove = (async () => {
      throw new Error("connection lost");
    }) as typeof s.db.remove;
    assert.deepEqual(await s.closing.closeOut(s.user), { kept: 1, refundsOwed: 0 });
    assert.equal(s.db.tables.pro_payments[0].refund_due_minor, 0);
  });
  test("a dispute takes the credits back and owes no refund; a later 'paid' from the provider does not give them again", async () => {
    const s = await setup();
    const id = await s.bought("d", 5);
    assert.equal(await s.admin.markDisputed(id), true);
    assert.equal(await s.admin.markDisputed(id), false);
    s.at.says.set("d", PAID);
    assert.equal((await s.checkout.settle(id, s.user)).outcome, "refunded");
    assert.equal((await s.credits.balance(s.user)).balance, 0);
  });
});

describe("an account deleted while a payment is open", () => {
  test("PAID AFTER THE ACCOUNT WENT, days later or in the same second: all of it is owed back, and the owner hears", async () => {
    const s = await setup();
    const id = await s.row("late", { created_at: ago(9) });
    await s.closing.closeOut(s.user);
    s.at.says.set("late", PAID);
    await s.check();
    assert.deepEqual(s.asked, ["late (look only)"], "with nobody to give credits to, the money is not taken if it can still be left");
    const row = s.db.tables.pro_payments.find((p) => p.id === id)!;
    assert.deepEqual([row.status, row.refund_due_minor, s.told], ["paid", 2900, ["no_account"]]);
    // The same second: the account goes between reading the payment and writing "paid" on it.
    const r = await setup();
    const same = await r.row("same");
    r.at.says.set("same", PAID);
    const patch = r.db.patch;
    let first = true;
    r.db.patch = (async (...args: Parameters<typeof patch>) => {
      if (first) {
        first = false;
        Object.assign(r.db.tables.pro_payments[0], { user_id: null });
      }
      return patch(...args);
    }) as typeof patch;
    assert.equal((await r.checkout.settle(same)).outcome, "no_account");
    assert.deepEqual([r.db.tables.pro_payments[0].status, r.db.tables.pro_payments[0].refund_due_minor], ["paid", 2900]);
  });
  test("money for a payment that is not in our table is said, never passed over in silence", async () => {
    const s = await setup();
    const { makeCheckout: make } = await import("./checkout");
    const told: string[] = [];
    const provider = { id: "ziina", currency: "AED", configured: () => true, create: async () => ({ providerRef: "x", redirectUrl: "x" }), status: async () => PAID, verifyWebhook: async () => ({ providerRef: "stranger", hint: "paid" }) } as unknown as PaymentProvider;
    const checkout = make({ db: s.db, credits: s.credits, providers: { ziina: provider }, now: () => T0, mode: () => "live", liveOrigin: "https://app.example", onProblem: async (p) => void told.push(p) });
    assert.deepEqual(await checkout.webhook("ziina", { rawBody: "{}", headers: new Headers(), ip: null }), { accepted: true });
    assert.deepEqual(told, ["unmatched_payment"]);
  });
  test("the row stays a while without the person, and is removed if the money never comes", async () => {
    const s = await setup();
    await s.row("open", { created_at: new Date(T0.getTime() - 60_000).toISOString() });
    await s.row("stale", { created_at: ago(3) });
    await s.closing.closeOut(s.user);
    assert.deepEqual(s.db.tables.pro_payments.map((p) => [p.provider_ref, p.user_id, p.status]), [["open", null, "created"], ["stale", null, "created"]]);
    s.at.now = new Date(T0.getTime() + 31 * DAY);
    assert.equal(await s.closing.sweep(), 2);
    assert.equal(s.db.tables.pro_payments.length, 0);
  });
});

describe("the doors", () => {
  test("the daily job: 404 without its secret, compared without leaking it, before any work", () => {
    const src = read("app", "api", "cron", "payments", "route.ts");
    const body = src.slice(src.indexOf("export async function GET"));
    const order = ["if (!KARAK_CREDITS_ON) return notFound();", "if (secret.length < 16) return notFound();", "timingSafeEqual(", "runPaymentCheck()"].map((x) => body.indexOf(x));
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    assert.ok(order.every((i) => i > 0));
    assert.deepEqual(JSON.parse(read("vercel.json")).crons, [{ path: "/api/cron/payments", schedule: "0 4 * * *" }]);
  });
  test("the owner's actions: the sign-in and the list come first, a search is never in an address, and no code sends money", () => {
    const src = read("app", "api", "admin", "payments", "route.ts");
    const body = src.slice(src.indexOf("export async function POST"));
    const gate = body.indexOf("if (!user || !isAdmin(user.email)) return notFound();");
    assert.ok(gate > 0 && gate < body.indexOf("request.json()") && body.indexOf("sameOrigin(request)") < body.indexOf("request.json()"));
    assert.ok(!/export async function GET/.test(src));
    for (const f of [["lib", "payments", "ziina.ts"], ["lib", "payments", "paypal.ts"], ["lib", "server", "adminPayments.ts"]]) assert.ok(!/\/refund["'`]|\/transfer/.test(read(...f)), f.join("/"));
  });
  test("tailoring asks nobody to buy what is not on sale", () => {
    const src = read("lib", "server", "gateHttp.ts");
    assert.match(src, /if \(route === "tailor" && asksToPay && !canBuy\) return run\(\{ paid: false \}\);/);
  });
  test("no message about money that moved says 'not charged'", () => {
    const back = read("app", "api", "credits", "return", "route.ts");
    for (const [from, to] of [["mismatch", "checking"], ["no_account", "checking"], ["refunded", "refunded"]]) assert.match(back, new RegExp(`${from}: "${to}"`));
  });
});
