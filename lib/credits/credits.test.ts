import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { balanceAt, daysToExpiry, type LedgerLine } from "./ledger";
import { JOB_PACK_SEPARATE, LAUNCH_OFFER, PACKS, SPEND, affordable, formatAed, offerFor, quote } from "./pricing";
import { FEE_MODELS, netOf, usdFor } from "../payments/fees";
import { makeCredits, isSpendRef } from "../server/credits";
import { makeTestDb } from "../server/accountTestDb";

// Line endings are normalised: a Windows checkout has CRLF, and the tests below search for "\n".
const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const T0 = new Date("2027-01-10T08:00:00.000Z");
const at = (days: number) => new Date(T0.getTime() + days * 86_400_000);
const line = (l: Partial<LedgerLine> & { delta: number; reason: LedgerLine["reason"]; ref: string }, day = 0, expiresDay?: number): LedgerLine => ({
  created_at: at(day).toISOString(),
  expires_at: expiresDay === undefined ? null : at(expiresDay).toISOString(),
  ...l,
});

describe("the locked prices", () => {
  test("three one-time packs, as locked", () => {
    assert.deepEqual(PACKS.map((p) => [p.id, p.credits, p.aed]), [["starter", 3000, 29], ["job_hunter", 12000, 59], ["pro", 30000, 99]]);
    assert.deepEqual(SPEND, { tailor: 1000, cover_letter: 300, linkedin_message: 200, job_pack: 1200, bullet_fix_session: 100, premium_template: 500 });
    assert.equal(JOB_PACK_SEPARATE, 1500);
    assert.ok(SPEND.job_pack < JOB_PACK_SEPARATE);
  });
  test("no offer exists until someone writes its first day", () => {
    assert.equal(LAUNCH_OFFER.startsOn, null);
    assert.equal(offerFor(new Date("2027-01-15T00:00:00Z")), null);
    const q = quote("starter", new Date("2027-01-15T00:00:00Z"));
    assert.equal(q.amountMinor, 2900);
    assert.equal(q.offer, null);
  });
  test("a dated offer is real: half price inside the dates, full price the day after, in Dubai time", () => {
    const launch = { id: "launch_50", percentOff: 50, startsOn: "2027-01-05", endsOn: "2027-01-31" };
    assert.equal(quote("starter", new Date("2027-01-10T10:00:00Z"), launch).amountMinor, 1450);
    assert.equal(quote("job_hunter", new Date("2027-01-10T10:00:00Z"), launch).amountMinor, 2950);
    assert.equal(quote("pro", new Date("2027-01-10T10:00:00Z"), launch).amountMinor, 4950);
    // 31 Jan 23:30 in Dubai is still the 31st; 1 Feb 00:30 in Dubai is not.
    assert.ok(offerFor(new Date("2027-01-31T19:30:00Z"), launch));
    assert.equal(offerFor(new Date("2027-01-31T20:30:00Z"), launch), null);
    assert.equal(offerFor(new Date("2027-01-04T19:59:00Z"), launch), null);
    assert.equal(quote("starter", new Date("2027-02-01T10:00:00Z"), launch).amountMinor, 2900);
  });
  test("money is printed without rounding surprises", () => {
    assert.equal(formatAed(1450), "AED 14.50");
    assert.equal(formatAed(2900), "AED 29");
    assert.equal(formatAed(2950), "AED 29.50");
    assert.equal(affordable(3000, "tailor"), 3);
    assert.equal(affordable(-5, "tailor"), 0);
  });
});

describe("the ledger's arithmetic", () => {
  test("a purchase is a balance; a spend takes from it", () => {
    const b = balanceAt([line({ delta: 3000, reason: "purchase", ref: "pay:a" }, 0, 365), line({ delta: -1000, reason: "spend", ref: "spend:g1" }, 1)], at(2));
    assert.equal(b.balance, 2000);
    assert.equal(b.shortfall, 0);
  });
  test("credits expire per purchase, 12 months on, and are simply not counted", () => {
    const lines = [line({ delta: 3000, reason: "purchase", ref: "pay:a" }, 0, 365), line({ delta: 12000, reason: "purchase", ref: "pay:b" }, 100, 465)];
    assert.equal(balanceAt(lines, at(200)).balance, 15000);
    assert.equal(balanceAt(lines, at(366)).balance, 12000);
    assert.equal(balanceAt(lines, at(466)).balance, 0);
  });
  test("a spend takes from the lot that expires first", () => {
    const lines = [
      line({ delta: 12000, reason: "purchase", ref: "pay:late" }, 0, 365),
      line({ delta: 3000, reason: "purchase", ref: "pay:soon" }, 1, 30),
      line({ delta: -1000, reason: "spend", ref: "spend:g1" }, 2),
    ];
    const b = balanceAt(lines, at(3));
    assert.deepEqual(b.lots.map((l) => [l.ref, l.remaining]), [["pay:soon", 2000], ["pay:late", 12000]]);
    assert.equal(b.nextExpiry?.credits, 2000);
    assert.equal(daysToExpiry(b, at(3)), 27);
  });
  test("a spend cannot use a lot that had already expired when it was made", () => {
    const lines = [line({ delta: 3000, reason: "purchase", ref: "pay:a" }, 0, 10), line({ delta: -1000, reason: "spend", ref: "spend:g1" }, 11)];
    const b = balanceAt(lines, at(12));
    assert.equal(b.balance, 0);
    assert.equal(b.shortfall, 1000);
  });
  test("a refunded spend cancels out exactly, back into the lot it came from", () => {
    const lines = [
      line({ delta: 3000, reason: "purchase", ref: "pay:a" }, 0, 365),
      line({ delta: -1000, reason: "spend", ref: "spend:g1" }, 1),
      line({ delta: 1000, reason: "refund", ref: "refund:spend:g1" }, 1),
    ];
    const b = balanceAt(lines, at(2));
    assert.equal(b.balance, 3000);
    assert.deepEqual(b.lots.map((l) => l.remaining), [3000]);
  });
  test("a reversal takes back only what is left of that payment's own credits", () => {
    const lines = [
      line({ delta: 3000, reason: "purchase", ref: "pay:a" }, 0, 365),
      line({ delta: 12000, reason: "purchase", ref: "pay:b" }, 0, 365),
      line({ delta: -1000, reason: "spend", ref: "spend:g1" }, 1),
      line({ delta: -3000, reason: "reversal", ref: "rev:pay:a" }, 2),
    ];
    const b = balanceAt(lines, at(3));
    // 1,000 of pay:a or pay:b was spent; whatever is left of pay:a goes; pay:b is untouched by the reversal.
    assert.ok(b.balance === 12000 || b.balance === 11000);
    assert.ok(b.balance >= 0);
    assert.ok(!b.lots.some((l) => l.ref === "pay:a"));
  });
  test("the balance is never negative, whatever the lines say", () => {
    const b = balanceAt([line({ delta: -5000, reason: "spend", ref: "spend:x" }, 0)], at(1));
    assert.equal(b.balance, 0);
    assert.equal(b.shortfall, 5000);
  });
  test("line order in the table does not matter", () => {
    const lines = [line({ delta: -1000, reason: "spend", ref: "spend:g1" }, 1), line({ delta: 3000, reason: "purchase", ref: "pay:a" }, 0, 365)];
    assert.equal(balanceAt(lines, at(2)).balance, 2000);
  });
});

describe("the ledger on the server: idempotent, and never overdrawn", () => {
  test("EVERY LINE COUNTS: a person with more lines than one database page still has the right balance", async () => {
    const db = makeTestDb();
    const user = (await db.insert<{ id: string }>("pro_users", { email: "many.lines@example.com", disclosure_version: "1" })).id;
    const at = "2027-03-01T08:00:00.000Z";
    const line = (delta: number, reason: string, ref: string) => ({ user_id: user, delta, reason, ref, created_at: at, expires_at: reason === "purchase" ? "2028-03-01T08:00:00.000Z" : null });
    for (let i = 0; i < 1201; i += 1) await db.insert("pro_credit_ledger", line(-10, "spend", `spend:${i}`));
    // Bought in the same millisecond and read last: it still comes first in the sum.
    await db.insert("pro_credit_ledger", line(30000, "purchase", "pay:x"));
    const credits = makeCredits(db, () => new Date("2027-03-02T08:00:00.000Z"));
    assert.equal((await credits.lines(user)).length, 1202);
    assert.equal((await credits.balance(user)).balance, 30000 - 12010);
  });
  const setup = async () => {
    const db = makeTestDb();
    let clock = T0;
    const credits = makeCredits(db, () => clock);
    const user = (await db.insert<{ id: string }>("pro_users", { email: "sample.person@example.com", disclosure_version: "1" })).id;
    return { db, credits, user, tick: (ms = 1000) => (clock = new Date(clock.getTime() + ms)) };
  };
  test("a payment grants once, however many times it is delivered", async () => {
    const { db, credits, user } = await setup();
    assert.equal(await credits.grantPurchase(user, "pay-1", 3000), true);
    assert.equal(await credits.grantPurchase(user, "pay-1", 3000), false);
    assert.equal(await credits.grantPurchase(user, "pay-1", 3000), false);
    assert.equal((await credits.balance(user)).balance, 3000);
    assert.equal(db.tables.pro_credit_ledger.length, 1);
    const days = (new Date(String(db.tables.pro_credit_ledger[0].expires_at)).getTime() - T0.getTime()) / 86_400_000;
    assert.equal(days, 365);
  });
  test("the same generation is charged once; a retry is free", async () => {
    const { credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 3000);
    tick();
    const first = await credits.spend(user, "tailor", "gen-00000001");
    tick();
    const again = await credits.spend(user, "tailor", "gen-00000001");
    assert.deepEqual([first.ok && first.charged, again.ok && again.charged, again.ok && again.already], [1000, 0, true]);
    assert.equal((await credits.balance(user)).balance, 2000);
  });
  test("not enough credits: refused, and no line is written", async () => {
    const { db, credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 3000);
    tick();
    for (const ref of ["gen-0000000a", "gen-0000000b", "gen-0000000c"]) {
      assert.equal((await credits.spend(user, "tailor", ref)).ok, true);
      tick();
    }
    const fourth = await credits.spend(user, "tailor", "gen-0000000d");
    assert.deepEqual(fourth, { ok: false, reason: "insufficient", balance: 0, needed: 1000 });
    assert.equal(db.tables.pro_credit_ledger.filter((l) => l.reason === "spend").length, 3);
  });
  test("two spends racing for the last credits cannot both succeed", async () => {
    const { db, credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 1000);
    tick();
    const [a, b] = await Promise.all([credits.spend(user, "tailor", "gen-race000a"), credits.spend(user, "tailor", "gen-race000b")]);
    const wins = [a, b].filter((r) => r.ok).length;
    assert.ok(wins <= 1, `both spends succeeded on a balance that pays for one`);
    const end = await credits.balance(user);
    assert.equal(end.shortfall, 0);
    assert.ok(end.balance >= 0);
    assert.equal(db.tables.pro_credit_ledger.filter((l) => l.reason === "spend").length, wins);
  });
  test("an old hole in the account (credits removed by hand after they were spent) does not refuse a spend that is covered", async () => {
    const { db, credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-test", 3000);
    tick();
    await credits.spend(user, "tailor", "gen-0000000a");
    await db.remove("pro_credit_ledger", `user_id=eq.${user}&ref=eq.pay:pay-test`);
    tick();
    await credits.grantPurchase(user, "pay-real", 3000);
    tick();
    const before = await credits.balance(user);
    assert.deepEqual([before.shortfall, before.balance], [1000, 3000], "and it takes nothing from what was bought later");
    const spent = await credits.spend(user, "tailor", "gen-0000000b");
    assert.equal(spent.ok, true);
    assert.equal((await credits.balance(user)).balance, before.balance - 1000);
  });
  test("a failed generation gives its credits back, once", async () => {
    const { credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 3000);
    tick();
    await credits.spend(user, "cover_letter", "gen-00000002");
    tick();
    assert.equal(await credits.refundSpend(user, "gen-00000002"), true);
    assert.equal(await credits.refundSpend(user, "gen-00000002"), false);
    assert.equal(await credits.refundSpend(user, "gen-never-was"), false);
    assert.equal((await credits.balance(user)).balance, 3000);
  });
  test("a refunded payment takes back what is left, once, and never goes below zero", async () => {
    const { credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 3000);
    tick();
    await credits.spend(user, "tailor", "gen-00000003");
    tick();
    assert.equal(await credits.reversePurchase(user, "pay-1", 3000), true);
    assert.equal(await credits.reversePurchase(user, "pay-1", 3000), false);
    assert.equal((await credits.balance(user)).balance, 0);
  });
  test("the line says what was really taken, and a request that fails after it gets its credits back", async () => {
    const { db, credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 3000);
    tick();
    await credits.spend(user, "tailor", "gen-00000004");
    tick();
    await credits.reversePurchase(user, "pay-1", 3000);
    assert.equal(db.tables.pro_credit_ledger.find((l) => l.reason === "reversal")?.delta, -2000);
    tick();
    await credits.refundSpend(user, "gen-00000004");
    assert.equal((await credits.balance(user)).balance, 1000);
  });
  test("the check after a charge cannot be read: the charge is taken out again, with more than one try; if it cannot be, that is its own error", async () => {
    for (const failures of [2, 9]) {
      const { db, credits, user } = await setup();
      await credits.grantPurchase(user, "pay-1", 3000);
      const { select, remove, insertNew } = db;
      let written = false;
      db.insertNew = (async (...a: Parameters<typeof insertNew>) => { const r = await insertNew(...a); written = true; return r; }) as typeof insertNew;
      db.select = (async (...a: Parameters<typeof select>) => { if (written) throw new Error("down"); return select(...a); }) as typeof select;
      let left = failures;
      db.remove = (async (...a: Parameters<typeof remove>) => { if (left-- > 0) throw new Error("down"); return remove(...a); }) as typeof remove;
      await assert.rejects(credits.spend(user, "tailor", "gen-00000009"), failures === 2 ? /down/ : /credits_not_given_back/);
      assert.equal(db.tables.pro_credit_ledger.filter((l) => l.reason === "spend").length, failures === 2 ? 0 : 1);
    }
  });
  test("nothing left to take: no line, and no refused write", async () => {
    const { db, credits, user, tick } = await setup();
    await credits.grantPurchase(user, "pay-1", 1000);
    tick();
    await credits.spend(user, "tailor", "gen-00000005");
    tick();
    assert.equal(await credits.reversePurchase(user, "pay-1", 1000), false);
    assert.equal(db.tables.pro_credit_ledger.filter((l) => l.reason === "reversal").length, 0);
  });
  test("deleting the account removes its ledger", async () => {
    const { db, credits, user } = await setup();
    await credits.grantPurchase(user, "pay-1", 3000);
    await db.remove("pro_users", `id=eq.${user}`);
    assert.equal(db.tables.pro_credit_ledger.length, 0);
  });
  test("only a plain id may be a spend ref", () => {
    assert.ok(isSpendRef("gen-00000001"));
    for (const bad of ["", "short", "a b c d e f g h", "x&user_id=eq.1", "x".repeat(65), 42, null]) assert.ok(!isSpendRef(bad), String(bad));
  });
});

describe("what a pack nets, per provider (the table in the document is printed from this)", () => {
  const prices = [2900, 5900, 9900, 1450, 2950];
  test("Ziina, UAE card, at the published 2.6% + AED 1", () => {
    const m = FEE_MODELS.find((x) => x.id === "ziina_uae_incl_vat")!;
    assert.deepEqual(prices.map((p) => netOf(p, m).netMinor), [2725, 5647, 9543, 1312, 2773]);
  });
  test("the fixed AED 1 costs the launch Starter most", () => {
    const m = FEE_MODELS.find((x) => x.id === "ziina_uae_incl_vat")!;
    const kept = prices.map((p) => netOf(p, m).keptPercent);
    assert.equal(Math.min(...kept), netOf(1450, m).keptPercent);
    assert.ok(netOf(1450, m).keptPercent < 91 && netOf(9900, m).keptPercent > 96);
  });
  test("PayPal charges in dollars at the peg, and its rate is marked unverified", () => {
    assert.equal(usdFor(2900), "7.90");
    assert.equal(usdFor(1450), "3.95");
    assert.equal(usdFor(5900), "16.07");
    for (const m of FEE_MODELS.filter((x) => x.id.startsWith("paypal"))) {
      assert.equal(m.verified, false);
      assert.ok(m.label.includes("UNVERIFIED"));
    }
  });
});

describe("no fake was-price, anywhere", () => {
  test("a struck-through price is drawn only from quote(), which has it only inside a dated offer", () => {
    const page = read("components", "credits", "CreditsPage.tsx");
    assert.ok(page.includes("q.offer &&"), "the crossed-out price must depend on a live offer");
    assert.ok(!/was\s+AED|AED\s*\d+\s*<\/s>|<s>\s*AED\s*\d/i.test(page), "no hand-typed was-price");
    assert.ok(!/\d+\s*%\s*off/i.test(page.replace(/\{[^}]*\}/g, "")), "no hand-typed percentage");
    // No price is typed into a screen: they all come from pricing.ts.
    for (const f of ["components/credits/CreditsPage.tsx"]) assert.ok(!/AED\s*(29|59|99|14\.50|29\.50|49\.50)\b/.test(read(...f.split("/"))), f);
  });
});
