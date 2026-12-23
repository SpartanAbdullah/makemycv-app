import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import type { PaymentsMode } from "../payments/mode";
import { makeTestDb } from "./accountTestDb";
import { makeCredits } from "./credits";
import { NOT_A_MEMBER, makeMember } from "./member";

const T0 = new Date("2027-01-10T08:00:00.000Z");
const DAY = 86_400_000;
const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

async function setup(mode: PaymentsMode = "live") {
  const db = makeTestDb();
  const credits = makeCredits(db, () => T0);
  let reads = 0;
  const counted = { select: ((t: string, q: string) => (reads++, db.select(t, q))) as typeof db.select };
  const memberOf = makeMember(counted, credits.lines, () => mode, () => T0);
  const person = async (email: string) => (await db.insert<{ id: string }>("pro_users", { email })).id;
  const buy = async (user: string, o: { status?: string; test?: boolean; credits?: number; daysAgo?: number; line?: boolean } = {}) => {
    const at = new Date(T0.getTime() - (o.daysAgo ?? 1) * DAY).toISOString();
    const n = o.credits ?? 3000;
    const row = await db.insert<{ id: string }>("pro_payments", { user_id: user, provider: "ziina", pack_id: "starter", credits: n, amount_minor: 2900, currency: "AED", status: o.status ?? "paid", test: o.test ?? false, created_at: at, paid_at: at });
    if (o.line !== false) await db.insert("pro_credit_ledger", { user_id: user, delta: n, reason: "purchase", ref: `pay:${row.id}`, created_at: at, expires_at: new Date(Date.parse(at) + 365 * DAY).toISOString() });
    return row.id;
  };
  return { db, credits, memberOf, person, buy, reads: () => reads };
}

describe("who is a MakeMyCV Pro member: decided on the server, from the payment and the credits", () => {
  test("bought and has credits: active, with the balance", async () => {
    const { memberOf, person, buy } = await setup();
    const u = await person("a@example.com");
    await buy(u);
    assert.deepEqual(await memberOf(u), { member: "active", credits: 3000 });
  });
  test("used the last credit: empty; a second pack makes it active again", async () => {
    const { memberOf, person, buy, credits } = await setup();
    const u = await person("a@example.com");
    await buy(u, { credits: 1000 });
    await credits.spend(u, "tailor", "gen-00000001");
    assert.deepEqual(await memberOf(u), { member: "empty", credits: 0 });
    await buy(u);
    assert.deepEqual(await memberOf(u), { member: "active", credits: 3000 });
  });
  test("credits that ran out after a year count as used up, not as a stranger", async () => {
    const { memberOf, person, buy } = await setup();
    const u = await person("a@example.com");
    await buy(u, { daysAgo: 400 });
    assert.deepEqual(await memberOf(u), { member: "empty", credits: 0 });
  });
  test("NOT a member: no purchase, only goodwill credits, an open, failed, refunded or disputed payment", async () => {
    const { db, memberOf, person, buy, reads } = await setup();
    const u = await person("a@example.com");
    assert.deepEqual(await memberOf(u), NOT_A_MEMBER);
    assert.equal(reads(), 0, "somebody who never bought costs no second read");
    await db.insert("pro_credit_ledger", { user_id: u, delta: 500, reason: "grant", ref: "grant:goodwill", created_at: T0.toISOString(), expires_at: null });
    assert.deepEqual(await memberOf(u), NOT_A_MEMBER);
    for (const status of ["created", "failed", "cancelled"]) await buy(u, { status, line: false });
    assert.deepEqual(await memberOf(u), NOT_A_MEMBER);
    for (const status of ["refunded", "disputed"]) await buy(u, { status });
    assert.deepEqual(await memberOf(u), NOT_A_MEMBER, "the purchase line is still there and the money is not");
  });
  test("a refunded pack beside one that stands: a member by the one that stands", async () => {
    const { memberOf, person, buy, credits } = await setup();
    const u = await person("a@example.com");
    await buy(u, { status: "refunded", credits: 1000 });
    await credits.spend(u, "tailor", "gen-00000001");
    assert.equal((await memberOf(u)).member, "none");
    await buy(u);
    assert.deepEqual(await memberOf(u), { member: "active", credits: 3000 });
  });
  test("test and real money never mix, in either direction", async () => {
    for (const [mode, test, member] of [["live", true, "none"], ["live-paused", true, "none"], ["off", true, "none"], ["test", false, "none"], ["test", true, "active"], ["live", false, "active"], ["live-paused", false, "active"], ["off", false, "active"]] as const) {
      const { memberOf, person, buy } = await setup(mode);
      const u = await person("a@example.com");
      await buy(u, { test });
      assert.equal((await memberOf(u)).member, member, `${mode}, test=${test}`);
    }
  });
  test("one person's purchase is never another's", async () => {
    const { memberOf, person, buy } = await setup();
    await buy(await person("a@example.com"));
    assert.deepEqual(await memberOf(await person("b@example.com")), NOT_A_MEMBER);
  });
});

describe("GET /api/member", () => {
  const route = read("app", "api", "member", "route.ts");
  const body = route.slice(route.indexOf("export async function GET"));
  test("404 first while the switch is off, and a visitor costs no database read", () => {
    const at = (s: string) => {
      const i = body.indexOf(s);
      assert.ok(i > 0, s);
      return i;
    };
    assert.ok(at("if (!KARAK_CREDITS_ON) return notFound();") < at("if (!sessionToken(request)"));
    assert.ok(at("if (!sessionToken(request)") < at("await currentUser(request)"));
  });
  test("only www, by name, may read it from another origin, and it is a GET that changes nothing", () => {
    assert.match(route, /if \(request\.headers\.get\("origin"\) === SITE_ORIGIN\) \{/);
    assert.doesNotMatch(route, /"\*"|headers\.get\("origin"\)!|Allow-Origin", request/);
    assert.match(route, /res\.headers\.set\("Vary", "Origin"\)/);
    assert.equal((route.match(/export async function/g) ?? []).length, 1);
    assert.doesNotMatch(route, /insert|patch|setSession|clearSession|email/i);
  });
  test("the credits page gets the same word, and a balance is never lost to it", () => {
    const credits = read("app", "api", "credits", "route.ts");
    assert.match(credits, /await memberOf\(user\.id, lines\)\.catch\(\(\) => NOT_A_MEMBER\)/);
  });
});
