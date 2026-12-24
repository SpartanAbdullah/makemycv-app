import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestDb } from "./accountTestDb";
import { makeCredits } from "./credits";
import { makeSpendGate, skipsFreeAllowance, TRIAL_MARK, type GateInput, type Trial } from "./spendGate";
import { makeTracking } from "./tracking";
import { parseTrackingPatch, scoreMove } from "../dashboard/tracking";
import { BULLET_FIX_SESSION, FREE_LIST, HERO_PACK, PACKS, SPEND, SPEND_ON_SALE, launchStartFrom } from "../credits/pricing";
import { balanceBand, readCreditsRefusal } from "../credits/client";
import { REFUND_POLICY, RETENTION, deletionCreditsWarning, refundDue, refundSentence, refundable } from "../credits/policy";
import { adminEmails, isAdmin, makeAdminRefunds } from "./adminRefunds";
import { activityLine } from "../dashboard/client";
import { makeCloseOut } from "./closeOut";
import { trialKey } from "./trialKey";
import { LAUNCH_DAYS, launchEndFrom, offerFor } from "../credits/pricing";

const ROOT = path.resolve(__dirname, "..", "..");
// Line endings are normalised: a Windows checkout has CRLF, and the tests below search for "\n".
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), "utf8").replace(/\r\n/g, "\n");
const T0 = new Date("2026-12-21T08:00:00Z");

/** The trial as the real one behaves: one per key, and it can be handed back. */
function memoryTrial(): Trial & { used: Set<string> } {
  const used = new Set<string>();
  return {
    used,
    available: async (k) => !used.has(k),
    take: async (k) => (used.has(k) ? false : (used.add(k), true)),
    giveBack: async (k) => void used.delete(k),
  };
}

async function setup(startCredits = 0) {
  const db = makeTestDb();
  let clock = T0;
  const tick = () => (clock = new Date(clock.getTime() + 1000));
  const credits = makeCredits(db, () => clock);
  const trial = memoryTrial();
  const gate = makeSpendGate({ db, credits, trial, now: () => clock });
  const user = (await db.insert<{ id: string }>("pro_users", { email: "sample.person@example.com", disclosure_version: "1" })).id;
  if (startCredits > 0) await credits.grantPurchase(user, "pay-1", startCredits);
  tick();
  const ask = (over: Partial<GateInput>): GateInput => ({ route: "tailor", userId: user, ip: "203.0.113.7", ref: null, action: null, pack: null, ...over });
  const balance = async () => (await credits.balance(user)).balance;
  return { db, credits, trial, gate, user, ask, balance, tick };
}
const REF = (n: number) => `gen-0000000${n}`;

describe("the free tailoring trial", () => {
  test("the first tailoring is free, with no account and no credits", async () => {
    const { gate, ask } = await setup();
    const r = await gate.open(ask({ userId: null }));
    assert.ok(r.ok && r.ticket.kind === "trial");
  });
  test("the second is refused with the price, and says nothing was taken", async () => {
    const { gate, ask } = await setup();
    await gate.open(ask({ userId: null }));
    const r = await gate.open(ask({ userId: null }));
    assert.ok(!r.ok);
    assert.deepEqual(r.refusal, { status: 402, error: "credits_needed", needed: 1000, balance: null, trialUsed: true });
  });
  test("a signed-in person's trial is remembered by account, so a new address does not bring it back", async () => {
    const { gate, ask, db } = await setup();
    assert.ok((await gate.open(ask({}))).ok);
    assert.equal(db.tables.pro_credit_marks.filter((m) => m.mark === TRIAL_MARK).length, 1);
    const r = await gate.open(ask({ ip: "198.51.100.9" }));
    assert.ok(!r.ok && r.refusal.status === 402);
  });
  test("a trial whose tailoring failed is given back, and can be used again", async () => {
    const { gate, ask, trial, db } = await setup();
    const first = await gate.open(ask({}));
    assert.ok(first.ok);
    await gate.close(first.ticket, false);
    assert.equal(trial.used.size, 0);
    assert.equal(db.tables.pro_credit_marks.length, 0);
    const again = await gate.open(ask({}));
    assert.ok(again.ok && again.ticket.kind === "trial");
  });
  test("a trial that worked stays used", async () => {
    const { gate, ask, trial } = await setup();
    const first = await gate.open(ask({}));
    assert.ok(first.ok);
    await gate.close(first.ticket, true);
    assert.equal(trial.used.size, 1);
  });
  test("with credits in the account, the trial is still used first and nothing is charged", async () => {
    const { gate, ask, balance } = await setup(3000);
    const r = await gate.open(ask({}));
    assert.ok(r.ok && r.ticket.kind === "trial");
    assert.equal(await balance(), 3000);
  });
});

describe("paying with credits", () => {
  test("each action is charged its locked price", async () => {
    const cases = [
      ["tailor", "tailor", 1000],
      ["tailor", "job_pack", 1200],
      ["cover_letter", "cover_letter", 300],
      ["linkedin_message", "linkedin_message", 200],
    ] as const;
    let n = 0;
    for (const [route, action, cost] of cases) {
      const { gate, ask, balance } = await setup(3000);
      const r = await gate.open(ask({ route, action, ref: REF(++n) }));
      assert.ok(r.ok && r.ticket.kind === "paid" && r.ticket.charged === cost, action);
      assert.equal(await balance(), 3000 - cost, action);
      assert.equal(SPEND[action], cost);
    }
  });
  test("AUTO-REFUND: a paid action that fails gives every credit back, once", async () => {
    const { gate, ask, balance, db } = await setup(3000);
    const r = await gate.open(ask({ action: "tailor", ref: REF(1) }));
    assert.ok(r.ok);
    assert.equal(await balance(), 2000);
    await gate.close(r.ticket, false);
    assert.equal(await balance(), 3000);
    await gate.close(r.ticket, false); // the refund is written twice…
    assert.equal(await balance(), 3000); // …and counts once
    assert.equal(db.tables.pro_credit_ledger.filter((l) => l.reason === "refund").length, 1);
  });
  test("a paid action that worked is not refunded", async () => {
    const { gate, ask, balance } = await setup(3000);
    const r = await gate.open(ask({ action: "tailor", ref: REF(1) }));
    assert.ok(r.ok);
    await gate.close(r.ticket, true);
    assert.equal(await balance(), 2000);
  });
  test("not enough credits: refused, nothing written, the balance is said", async () => {
    const { gate, ask, balance, db } = await setup(3000);
    await gate.open(ask({ action: "tailor", ref: REF(1) }));
    await gate.open(ask({ action: "tailor", ref: REF(2) }));
    const lines = db.tables.pro_credit_ledger.length;
    const r = await gate.open(ask({ action: "job_pack", ref: REF(3) }));
    assert.ok(!r.ok);
    assert.deepEqual(r.refusal, { status: 402, error: "credits_needed", needed: 1200, balance: 1000, trialUsed: true });
    assert.equal(db.tables.pro_credit_ledger.length, lines);
    assert.equal(await balance(), 1000);
  });
  test("credits need a signed-in person", async () => {
    const { gate, ask } = await setup(3000);
    const r = await gate.open(ask({ userId: null, action: "tailor", ref: REF(1) }));
    assert.ok(!r.ok && r.refusal.status === 401 && r.refusal.error === "sign_in_needed");
  });
  test("a ref that was already charged is refused: a paid result cannot be replayed into a refund", async () => {
    const { gate, ask, balance } = await setup(3000);
    const first = await gate.open(ask({ action: "tailor", ref: REF(1) }));
    assert.ok(first.ok);
    await gate.close(first.ticket, true);
    const replay = await gate.open(ask({ action: "tailor", ref: REF(1) }));
    assert.ok(!replay.ok && replay.refusal.status === 400);
    assert.equal(await balance(), 2000);
  });
  test("a route cannot be asked to charge another route's price, and a bad ref is refused", async () => {
    const { gate, ask, balance } = await setup(3000);
    for (const input of [
      ask({ route: "tailor", action: "linkedin_message", ref: REF(1) }), // the cheap price on the dear route
      ask({ route: "cover_letter", action: "tailor", ref: REF(2) }),
      ask({ action: "premium_template", ref: REF(3) }),
      ask({ action: "tailor", ref: "x" }),
      ask({ action: "tailor", ref: "has spaces and ' quotes" }),
      ask({ action: "tailor" }),
      ask({ ref: REF(4) }),
    ]) {
      const r = await gate.open(input);
      assert.ok(!r.ok && r.refusal.status === 400, JSON.stringify(input));
    }
    assert.equal(await balance(), 3000);
  });
  test("a paid or covered request is outside the free daily allowance; a free or trial one is inside it", () => {
    assert.equal(skipsFreeAllowance({ kind: "paid", userId: "u", ref: "r", action: "tailor", charged: 1000, balance: 0 }), true);
    assert.equal(skipsFreeAllowance({ kind: "included", userId: "u", mark: "m" }), true);
    assert.equal(skipsFreeAllowance({ kind: "free" }), false);
    assert.equal(skipsFreeAllowance({ kind: "trial", key: "k", userId: null }), false);
  });
});

describe("the free tools stay free", () => {
  test("a cover letter or message that offers no credits is free, for anyone, whatever the balance", async () => {
    for (const startCredits of [0, 3000]) {
      const { gate, ask, balance, db } = await setup(startCredits);
      for (const route of ["cover_letter", "linkedin_message"] as const) {
        for (const userId of [null, undefined]) {
          const r = await gate.open(ask(userId === null ? { route, userId: null } : { route }));
          assert.ok(r.ok && r.ticket.kind === "free");
        }
      }
      assert.equal(await balance(), startCredits);
      assert.equal(db.tables.pro_credit_marks.length, 0);
    }
  });
  test("the HTTP wrapper does not even ask the database for a free letter or message", () => {
    const src = read("lib", "server", "gateHttp.ts");
    const early = src.indexOf('if (!wantsCredits && route !== "tailor") return run({ paid: false });');
    assert.ok(early > 0 && early < src.indexOf("currentUser(request)"));
  });
  test("NO DOWNLOAD PATH KNOWS CREDITS EXIST: nothing that exports, builds or checks a CV imports them", () => {
    const banned = /lib\/credits\/|lib\/payments\/|spendGate|gateHttp|creditsHttp|\/credits\/(TailorCost|UseCredits|CreditsPage)|useCredits/;
    const walk = (dir: string): string[] =>
      fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [`${dir}/${e.name}`] : [],
      );
    const free = [
      ...walk("components/builder"),
      ...walk("components/pdf"),
      ...walk("components/resume-checker"),
      ...walk("lib/templates"),
      ...walk("lib/pdf"),
      ...walk("lib/store"),
      ...walk("lib/resumeChecker"),
      ...walk("app/builder"),
      ...walk("app/resume-checker"),
      "lib/exportRecord.ts",
      "lib/utils/fileName.ts",
      "components/jdmatch/SavedApplications.tsx",
    ];
    assert.ok(free.length > 60, `expected the free code, found ${free.length} files`);
    for (const f of free) {
      const imports = (read(...f.split("/")).match(/from\s+["'][^"']+["']/g) ?? []).join("\n");
      assert.ok(!banned.test(imports), `${f} imports credits code`);
    }
    // JD Match's one download function is not behind anything of ours either.
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    const download = panel.slice(panel.indexOf("const downloadTailored"), panel.indexOf("const downloadTailored") + 4000);
    assert.ok(download.length > 500 && !/KARAK|credits/i.test(download));
  });
  test("the three AI routes are what they were when the switch is off: the gate is the only new line on the way in", () => {
    for (const [file, route] of [["tailor", "tailor"], ["cover-letter", "cover_letter"], ["linkedin-message", "linkedin_message"]]) {
      const src = read("app", "api", file, "route.ts");
      assert.ok(src.includes(`if (KARAK_CREDITS_ON) return gated(request, "${route}", (opts) => handle(request, opts));`), file);
      assert.ok(src.includes("return handle(request, { paid: false });"), file);
      assert.ok(src.includes("checkRateLimit(ip, opts.paid ? paidLimits : limits)"), file);
    }
  });
});

describe("the job pack", () => {
  const pack = async () => {
    const s = await setup(3000);
    const bought = await s.gate.open(s.ask({ action: "job_pack", ref: "pack-00000001" }));
    assert.ok(bought.ok);
    await s.gate.close(bought.ticket, true);
    s.tick();
    return s;
  };
  test("it covers one cover letter and one message, at no further charge", async () => {
    const { gate, ask, balance } = await pack();
    for (const route of ["cover_letter", "linkedin_message"] as const) {
      const r = await gate.open(ask({ route, pack: "pack-00000001" }));
      assert.ok(r.ok && r.ticket.kind === "included", route);
      await gate.close(r.ticket, true);
    }
    assert.equal(await balance(), 1800);
  });
  test("the second letter of the same pack is not covered: it falls back to the free allowance", async () => {
    const { gate, ask, balance } = await pack();
    const first = await gate.open(ask({ route: "cover_letter", pack: "pack-00000001" }));
    assert.ok(first.ok);
    await gate.close(first.ticket, true);
    const second = await gate.open(ask({ route: "cover_letter", pack: "pack-00000001" }));
    assert.ok(second.ok && second.ticket.kind === "free");
    assert.equal(await balance(), 1800);
  });
  test("an included letter that failed can be asked for again", async () => {
    const { gate, ask } = await pack();
    const first = await gate.open(ask({ route: "cover_letter", pack: "pack-00000001" }));
    assert.ok(first.ok);
    await gate.close(first.ticket, false);
    const again = await gate.open(ask({ route: "cover_letter", pack: "pack-00000001" }));
    assert.ok(again.ok && again.ticket.kind === "included");
  });
  test("someone else's pack, a tailoring that was not a pack, and a refunded pack cover nothing", async () => {
    const { gate, ask, db, credits, user } = await pack();
    const other = (await db.insert<{ id: string }>("pro_users", { email: "other.person@example.com", disclosure_version: "1" })).id;
    const theirs = await gate.open(ask({ route: "cover_letter", userId: other, pack: "pack-00000001" }));
    assert.ok(theirs.ok && theirs.ticket.kind === "free");
    const plain = await gate.open(ask({ action: "tailor", ref: "tailor-0000001" }));
    assert.ok(plain.ok);
    const notPack = await gate.open(ask({ route: "cover_letter", pack: "tailor-0000001" }));
    assert.ok(notPack.ok && notPack.ticket.kind === "free");
    await credits.refundSpend(user, "pack-00000001");
    const refunded = await gate.open(ask({ route: "linkedin_message", pack: "pack-00000001" }));
    assert.ok(refunded.ok && refunded.ticket.kind === "free");
    const signedOut = await gate.open(ask({ route: "linkedin_message", userId: null, pack: "pack-00000001" }));
    assert.ok(signedOut.ok && signedOut.ticket.kind === "free");
  });
  test("a pack whose tailoring failed is refunded in full", async () => {
    const { gate, ask, balance } = await setup(3000);
    const r = await gate.open(ask({ action: "job_pack", ref: "pack-00000002" }));
    assert.ok(r.ok);
    await gate.close(r.ticket, false);
    assert.equal(await balance(), 3000);
  });
});

describe("the refusal, as the person reads it", () => {
  test("every refusal says nothing was charged or that the CV stays free; none says 'locked' or 'upgrade'", () => {
    const all = [
      readCreditsRefusal(401, { error: "sign_in_needed", needed: 1000 }),
      readCreditsRefusal(402, { error: "credits_needed", needed: 1200, balance: 300 }),
      readCreditsRefusal(402, { error: "credits_needed", needed: 1000, balance: null }),
      readCreditsRefusal(503, { error: "credits_unavailable" }),
      readCreditsRefusal(400, { error: "bad_credits_request" }),
    ];
    for (const r of all) {
      assert.ok(r, "read");
      assert.ok(/stay free|Nothing was charged|nothing was charged/.test(r.message), r.message);
      assert.ok(!/locked|upgrade|premium|unlock/i.test(r.message), r.message);
    }
    assert.equal(all[1]?.message, "This costs 1,200 credits. You have 300. Nothing was charged. Your CV and its downloads stay free.");
  });
  test("an answer that is not a refusal is left to the route's own words", () => {
    assert.equal(readCreditsRefusal(429, { error: "rate_limited" }), null);
    assert.equal(readCreditsRefusal(402, { error: "something_else" }), null);
    assert.equal(readCreditsRefusal(200, { plan: {} }), null);
  });
  test("the balance goes to analytics as a band, never a number", () => {
    assert.deepEqual([null, 0, 1, 999, 1000, 4999, 5000, 30000].map((b) => balanceBand(b)), ["none", "none", "under_1000", "under_1000", "1000_to_4999", "1000_to_4999", "5000_plus", "5000_plus"]);
  });
});

describe("the pricing page's config", () => {
  test("Job Hunter leads, and the free list says only what is free today", () => {
    assert.equal(HERO_PACK, "job_hunter");
    assert.ok(PACKS.some((p) => p.id === HERO_PACK && "popular" in p));
    assert.equal(FREE_LIST.length, 6);
    assert.ok(FREE_LIST.every((l) => !/AED|\d+\s*credits|%/.test(l)));
    const page = read("components", "credits", "CreditsPage.tsx");
    assert.ok(page.indexOf("FREE_LIST.map") < page.indexOf("PACKS]"), "the free list is above the packs");
  });
  test("a price is listed only for something that can be bought today", () => {
    assert.deepEqual([...SPEND_ON_SALE], ["tailor", "job_pack", "cover_letter", "linkedin_message"]);
    assert.ok(read("components", "credits", "CreditsPage.tsx").includes("SPEND_ON_SALE.map"));
  });
  test("the launch offer starts only on a real date written in the deployment", () => {
    assert.equal(launchStartFrom(undefined), null);
    assert.equal(launchStartFrom(""), null);
    assert.equal(launchStartFrom("soon"), null);
    assert.equal(launchStartFrom("2027-13-45"), null);
    assert.equal(launchStartFrom("5 Jan 2027"), null);
    assert.equal(launchStartFrom("2027-01-05"), "2027-01-05");
  });
  test("NO FAKE WAS-PRICE on any credits screen: no typed price, no typed percentage, no 'was'", () => {
    const screens = ["components/credits/CreditsPage.tsx", "components/credits/CreditsPill.tsx", "components/credits/TailorPriceLine.tsx", "components/credits/TailorCost.tsx", "components/credits/UseCredits.tsx", "components/dashboard/Dashboard.tsx", "lib/dashboard/client.ts", "lib/credits/client.ts", "lib/credits/policy.ts"];
    for (const f of screens) {
      const src = read(...f.split("/"));
      const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      assert.ok(!/AED\s*\d/.test(code.replace(/AED 3\.6725/g, "")), `${f}: a typed price`);
      assert.ok(!/\d+\s*%\s*off/i.test(code.replace(/\{[^}]*\}/g, "")), `${f}: a typed percentage`);
      assert.ok(!/\bwas\s+(AED|\{)|\bsave\s+\d|\bworth\s+AED|usually\s+AED/i.test(code), `${f}: was-price wording`);
      assert.ok(!/\b\d{1,2},\d{3}\s+credits\b/.test(code), `${f}: a typed credit amount`);
    }
    const page = read("components", "credits", "CreditsPage.tsx");
    assert.equal((page.match(/<s\b/g) ?? []).length, 1, "one crossed-out price in the page…");
    assert.ok(/q && q\.offer && \(\s*<s\b/.test(page), "…and only inside a live, dated offer");
  });
});

describe("refunds: 30 days in full, 60 days at all (owner, 21 and 22 Dec 2026)", () => {
  const DAY = 86_400_000;
  const at = (ms: number) => new Date(T0.getTime() - ms).toISOString();
  const paid = (daysAgo: number) => at(daysAgo * DAY);
  const pack = (paidAt: string, remaining: number) => ({ amountMinor: 5900, credits: 12000, paidAt, remaining });
  test("the two numbers", () => {
    assert.equal(REFUND_POLICY.fullWindowDays, 30);
    assert.equal(REFUND_POLICY.lastDay, 60);
  });
  test("BOUNDARY, day 30: untouched is in full up to the 30th day to the millisecond", () => {
    assert.equal(refundDue(pack(paid(0), 12000), T0), 5900);
    assert.equal(refundDue(pack(paid(30), 12000), T0), 5900);
    // One millisecond later the rule is pro rata. Untouched, pro rata is still everything: the figure does not jump.
    assert.equal(refundDue(pack(at(30 * DAY + 1), 12000), T0), 5900);
  });
  test("pro rata for the unused credits once any is spent, rounded down to a fil", () => {
    assert.equal(refundDue(pack(paid(3), 11000), T0), 5408);
    assert.equal(refundDue(pack(paid(45), 11000), T0), 5408);
    assert.equal(refundDue({ amountMinor: 2900, credits: 3000, paidAt: paid(59), remaining: 1800 }, T0), 1740);
    assert.equal(refundDue({ amountMinor: 1450, credits: 3000, paidAt: paid(10), remaining: 100 }, T0), 48, "a launch-price pack refunds from what was paid");
  });
  test("BOUNDARY, day 60: a refund on the 60th day to the millisecond, nothing one millisecond after", () => {
    assert.equal(refundable(paid(60), T0), true);
    assert.equal(refundable(at(60 * DAY + 1), T0), false);
    assert.equal(refundDue(pack(at(60 * DAY - 1), 12000), T0), 5900);
    assert.equal(refundDue(pack(paid(60), 12000), T0), 5900);
    assert.equal(refundDue(pack(paid(60), 6000), T0), 2950);
    assert.equal(refundDue(pack(at(60 * DAY + 1), 12000), T0), 0);
    assert.equal(refundDue(pack(at(60 * DAY + 1), 6000), T0), 0);
    assert.equal(refundDue(pack(paid(61), 12000), T0), 0);
    assert.equal(refundDue(pack(paid(200), 12000), T0), 0);
  });
  test("never for credits that were used, never more than was paid, never from a date that cannot be read", () => {
    assert.equal(refundDue(pack(paid(5), 0), T0), 0);
    assert.equal(refundDue(pack(paid(5), -50), T0), 0);
    assert.equal(refundDue(pack(paid(5), 99999), T0), 5900);
    assert.equal(refundDue({ amountMinor: 0, credits: 12000, paidAt: paid(5), remaining: 12000 }, T0), 0);
    assert.equal(refundDue(pack("not a date", 12000), T0), 0);
    assert.equal(refundable("not a date", T0), false);
  });
  test("the sentence on the pricing page says 60 days, 30 days, and that there is nothing after", () => {
    const t = refundSentence();
    assert.ok(t.includes("for 60 days after you buy a pack") && t.includes("in full in the first 30 days") && t.includes("in proportion to what you paid"));
    assert.ok(t.includes("After 60 days there is no refund") && t.includes("until they expire"));
  });
  test("THE DELETE QUESTION says which credits are refunded and which are simply lost", () => {
    assert.equal(deletionCreditsWarning(0, 0), "");
    const all = deletionCreditsWarning(1300, 1300);
    assert.ok(all.includes("Your 1,300 unused credits are refunded in proportion to what you paid") && !/cannot be refunded/.test(all));
    const none = deletionCreditsWarning(1300, 0);
    assert.equal(none, " Your 1,300 unused credits were bought more than 60 days ago, so they cannot be refunded: they are deleted with the account. Use them first if you want to.");
    assert.ok(!/are refunded/.test(none));
    const mixed = deletionCreditsWarning(13000, 12000);
    assert.ok(mixed.startsWith(" Of your 13,000 unused credits, 12,000 are refunded in proportion to what you paid"));
    assert.ok(mixed.includes("The other 1,000 were bought more than 60 days ago, so they cannot be refunded: they are deleted with the account."));
    // A figure the server could never send still reads sensibly.
    assert.equal(deletionCreditsWarning(500, 9999), deletionCreditsWarning(500, 500));
    assert.equal(deletionCreditsWarning(500, -3), deletionCreditsWarning(500, 0));
  });
  test("the balance route counts refundable credits from the ledger's own purchase dates", async () => {
    const { credits, db, user } = await setup();
    const lot = async (id: string, daysAgo: number, n: number) =>
      db.insert("pro_credit_ledger", { user_id: user, delta: n, reason: "purchase", ref: `pay:${id}`, created_at: paid(daysAgo), expires_at: new Date(T0.getTime() + (365 - daysAgo) * DAY).toISOString() });
    await lot("old", 61, 3000);
    await lot("edge", 60, 12000);
    await lot("new", 2, 30000);
    await db.insert("pro_credit_ledger", { user_id: user, delta: 500, reason: "grant", ref: "grant:goodwill", created_at: paid(1), expires_at: null });
    const b = await credits.balance(user);
    const count = b.lots.filter((l) => l.ref.startsWith("pay:") && refundable(l.grantedAt, T0)).reduce((sum, l) => sum + l.remaining, 0);
    assert.equal(b.balance, 45500);
    assert.equal(count, 42000, "the 60-day lot counts, the 61-day lot and the free grant do not");
    const route = read("app", "api", "credits", "route.ts");
    assert.ok(route.includes("lot.ref.startsWith(PAY_PREFIX) && refundable(lot.grantedAt, new Date())"));
  });
});

describe("deleting an account (owner's decisions 2 and 3)", () => {
  const withPayments = async () => {
    const s = await setup();
    const pay = async (status: string, amount: number, credits: number, daysAgo: number, grant = true) => {
      const at = new Date(T0.getTime() - daysAgo * 86_400_000).toISOString();
      const row = await s.db.insert<{ id: string }>("pro_payments", { user_id: s.user, provider: "ziina", pack_id: "job_hunter", credits, amount_minor: amount, currency: "AED", status, provider_ref: `pi_${status}_${daysAgo}`, created_at: at, paid_at: status === "created" ? null : at });
      if (grant) await s.db.insert("pro_credit_ledger", { user_id: s.user, delta: credits, reason: "purchase", ref: `pay:${row.id}`, created_at: at, expires_at: new Date(Date.parse(at) + 365 * 86_400_000).toISOString() });
      return row.id;
    };
    return { ...s, pay, close: makeCloseOut(s.db, s.credits, () => T0) };
  };
  test("a paid payment is KEPT without the person, with the refund owed written on it", async () => {
    const { db, pay, close, user, credits } = await withPayments();
    const fresh = await pay("paid", 5900, 12000, 3);
    const older = await pay("paid", 2900, 3000, 45);
    await credits.spend(user, "tailor", "gen-00000001"); // takes from the lot that expires first: the older one
    const out = await close.closeOut(user);
    await db.remove("pro_users", `id=eq.${user}`);
    assert.deepEqual(out, { kept: 2, refundsOwed: 2 });
    const rows = db.tables.pro_payments;
    assert.equal(rows.length, 2);
    assert.ok(rows.every((r) => r.user_id === null && r.account_deleted_at === T0.toISOString()));
    assert.equal(rows.find((r) => r.id === fresh)?.refund_due_minor, 5900, "untouched and inside 30 days: in full");
    assert.equal(rows.find((r) => r.id === older)?.refund_due_minor, 1933, "2,000 of 3,000 unused, day 45: two thirds of AED 29");
    // What is left names no one.
    assert.ok(!JSON.stringify(rows).includes("sample.person") && !JSON.stringify(rows).includes(user));
    assert.deepEqual(Object.keys(rows[0]).sort(), ["account_deleted_at", "amount_minor", "created_at", "credits", "currency", "id", "offer_id", "pack_id", "paid_at", "provider", "provider_ref", "refund_done_at", "refund_due_minor", "status", "test", "user_id"]);
  });
  test("THE ACCOUNT, ITS CREDITS, MARKS AND NOTES ARE DELETED AT ONCE; only the payment record stays", async () => {
    const { db, pay, close, user, gate, ask } = await withPayments();
    await pay("paid", 5900, 12000, 3);
    await gate.open(ask({}));
    await db.insert("pro_applications", { user_id: user, client_id: "app-1", title: "Accountant", job_text: "ad", changes: 1, cv: {} });
    await db.insert("pro_application_tracking", { user_id: user, client_id: "app-1", status: "applied" });
    await close.closeOut(user);
    await db.remove("pro_users", `id=eq.${user}`);
    for (const t of ["pro_users", "pro_credit_ledger", "pro_credit_marks", "pro_application_tracking", "pro_applications", "pro_sessions"]) assert.equal(db.tables[t].length, 0, t);
    assert.equal(db.tables.pro_payments.length, 1);
  });
  test("a checkout that never became a payment is not a record: it goes with the account", async () => {
    const { db, pay, close, user } = await withPayments();
    for (const status of ["failed", "cancelled"]) await pay(status, 5900, 12000, 1, false);
    // Never reached the provider, so nobody can have paid it. One that did reach it is kept a while (paymentCheck.test.ts).
    await db.insert("pro_payments", { user_id: user, provider: "ziina", pack_id: "job_hunter", credits: 12000, amount_minor: 5900, currency: "AED", status: "created", provider_ref: null, test: true });
    const kept = await pay("refunded", 5900, 12000, 40, false);
    assert.deepEqual(await close.closeOut(user), { kept: 1, refundsOwed: 0 });
    assert.deepEqual(db.tables.pro_payments.map((r) => [r.id, r.refund_due_minor]), [[kept, 0]]);
  });
  test("BOUNDARY at deletion: a pack bought 60 days ago is refunded pro rata, one bought 61 days ago is not", async () => {
    const { db, pay, close, user } = await withPayments();
    const inside = await pay("paid", 5900, 12000, 60);
    const outside = await pay("paid", 5900, 12000, 61);
    assert.deepEqual(await close.closeOut(user), { kept: 2, refundsOwed: 1 });
    assert.equal(db.tables.pro_payments.find((r) => r.id === inside)?.refund_due_minor, 5900);
    assert.equal(db.tables.pro_payments.find((r) => r.id === outside)?.refund_due_minor, 0);
    // The older record is still kept for the 5 years: it is an accounting record either way.
    assert.ok(db.tables.pro_payments.every((r) => r.user_id === null));
  });
  test("nothing is owed for credits that were spent or have expired", async () => {
    const { db, pay, close, user, credits } = await withPayments();
    await pay("paid", 2900, 3000, 400); // expired 35 days ago
    const spent = await pay("paid", 2900, 3000, 5);
    for (const n of [1, 2, 3]) await credits.spend(user, "tailor", `gen-0000000${n}`);
    assert.deepEqual(await close.closeOut(user), { kept: 2, refundsOwed: 0 });
    assert.equal(db.tables.pro_payments.find((r) => r.id === spent)?.refund_due_minor, 0);
  });
  test("a kept record is removed five years after the deletion, and not a day before", async () => {
    assert.equal(RETENTION.paymentRecordYears, 5);
    const { db, pay, user } = await withPayments();
    await pay("paid", 5900, 12000, 3);
    await makeCloseOut(db, makeCredits(db, () => T0), () => T0).closeOut(user);
    await db.remove("pro_users", `id=eq.${user}`);
    const at = (years: number, days = 0) => () => new Date(T0.getTime() + years * 365.25 * 86_400_000 + days * 86_400_000);
    assert.equal(await makeCloseOut(db, makeCredits(db), at(5, -1)).sweep(), 0);
    assert.equal(db.tables.pro_payments.length, 1);
    assert.equal(await makeCloseOut(db, makeCredits(db), at(5, 1)).sweep(), 1);
    assert.equal(db.tables.pro_payments.length, 0);
  });
  test("the delete route closes out before it deletes, also with the switch off: somebody may have paid before a rollback", () => {
    const route = read("app", "api", "account", "route.ts");
    const del = route.slice(route.indexOf("export async function DELETE"));
    assert.ok(/^    await closeOut\(user\.id\);$/m.test(del) && !route.includes("KARAK_CREDITS_ON"), "never behind the switch");
    assert.ok(del.indexOf("await closeOut(user.id)") < del.indexOf("await accounts.deleteAccount(user)"));
    const sql = read("supabase", "migrations", "20261222_karak_gates.sql");
    assert.ok(/on delete set null/.test(sql) && /refund_due_minor/.test(sql) && /account_deleted_at/.test(sql));
    assert.ok(!/payer_email|card_|billing|payer_name|email/.test(sql.replace(/--.*$/gm, "")), "the kept record has no column for a person");
  });
});

describe("the owner's refunds list: who gets in", () => {
  const LIST = { ADMIN_EMAILS: "owner@example.com, Second.Admin@Example.com ,not-an-address,,@x" };
  test("only an address on the list, whatever its capitals", () => {
    assert.deepEqual([...adminEmails(LIST)].sort(), ["owner@example.com", "second.admin@example.com"]);
    assert.equal(isAdmin("owner@example.com", LIST), true);
    assert.equal(isAdmin("OWNER@Example.com", LIST), true);
    assert.equal(isAdmin("second.admin@example.com", LIST), true);
  });
  test("DENIED: everyone else, however close the address looks", () => {
    for (const email of ["sample.person@example.com", "owner@example.com.evil.test", "xowner@example.com", "owner@example.co", "owner", "not-an-address", "", " ", "owner@example.com,sample.person@example.com", null, undefined]) {
      assert.equal(isAdmin(email as string, LIST), false, String(email));
    }
  });
  test("DENIED: with no list, an empty list or a list of junk, nobody gets in", () => {
    for (const env of [{}, { ADMIN_EMAILS: "" }, { ADMIN_EMAILS: " , ,, " }, { ADMIN_EMAILS: "*" }, { ADMIN_EMAILS: "not-an-address" }]) {
      assert.equal(adminEmails(env).size, 0);
      assert.equal(isAdmin("owner@example.com", env), false);
      assert.equal(isAdmin("", env), false);
    }
  });
  test("the route answers 404 before anything else: switch off, no session, or not on the list; and logs nobody", () => {
    const route = read("app", "api", "admin", "refunds", "route.ts");
    for (const verb of ["GET", "POST"]) {
      const body = route.slice(route.indexOf(`export async function ${verb}`));
      const off = body.indexOf("if (!KARAK_CREDITS_ON) return notFound();");
      const denied = body.search(/if \(!(who|\(await admin\(request\)\))\) return notFound\(\);/);
      const work = body.search(/refunds\.(list|setPaid)\(|request\.json\(\)/);
      assert.ok(off > 0 && off < denied && denied < work, verb);
    }
    assert.ok(route.includes("return user && isAdmin(user.email) ? user.id : null;"));
    assert.ok(route.includes("if (!sameOrigin(request))"), "a change must come from our own page");
    assert.ok(!/console\./.test(route) && !/logAccountError|user\.email\)\s*;|\$\{[^}]*email/.test(route.replace("isAdmin(user.email)", "")), "nothing about who asked is logged");
    assert.ok(read("app", "admin", "refunds", "page.tsx").includes("if (!KARAK_CREDITS_ON) notFound();"));
    // The list is read in one place and is never a public variable.
    assert.ok(!/NEXT_PUBLIC_[A-Z_]*ADMIN/.test(read(".env.example")));
    assert.ok(/^ADMIN_EMAILS=$/m.test(read(".env.example").replace(/\r/g, "")));
  });
});

describe("the owner's refunds list: what it shows and does", () => {
  const seeded = async () => {
    const s = await setup();
    const row = (over: Record<string, unknown>) =>
      s.db.insert<{ id: string }>("pro_payments", { user_id: null, provider: "ziina", pack_id: "job_hunter", credits: 12000, amount_minor: 5900, currency: "AED", status: "paid", test: false, ...over });
    const soon = await row({ provider_ref: "pi_soon", paid_at: "2026-10-25T08:00:00.000Z", account_deleted_at: "2026-12-20T08:00:00.000Z", refund_due_minor: 2950 });
    const later = await row({ provider_ref: "pi_later", paid_at: "2026-12-10T08:00:00.000Z", account_deleted_at: "2026-12-21T08:00:00.000Z", refund_due_minor: 5900, test: true });
    await row({ provider_ref: "pi_nothing_owed", paid_at: "2026-09-01T08:00:00.000Z", account_deleted_at: "2026-12-21T08:00:00.000Z", refund_due_minor: 0 });
    await row({ user_id: s.user, provider_ref: "pi_live_account", paid_at: "2026-12-15T08:00:00.000Z", refund_due_minor: 0 });
    return { ...s, admin: makeAdminRefunds(s.db, () => T0), soon: soon.id, later: later.id };
  };
  test("only refunds that are owed, the nearest deadline first, with the provider's reference and the last day to refund", async () => {
    const { admin, soon, later } = await seeded();
    const { open, done } = await admin.list();
    assert.deepEqual(open.map((r) => r.id), [soon, later]);
    assert.deepEqual(done, []);
    assert.deepEqual(open[0], { id: soon, provider: "ziina", reference: "pi_soon", packId: "job_hunter", paidMinor: 5900, dueMinor: 2950, currency: "AED", paidAt: "2026-10-25T08:00:00.000Z", accountDeletedAt: "2026-12-20T08:00:00.000Z", refundBy: "2026-12-24T08:00:00.000Z", doneAt: null, test: false });
    assert.equal(open[1].test, true);
  });
  test("NO EMAIL, NAME, USER ID OR CV: not in what it returns, not in what it asks the database for", async () => {
    const { admin, db, user } = await seeded();
    await db.insert("pro_applications", { user_id: user, client_id: "app-1", title: "Accountant at Sample Trading", job_text: "ad", changes: 1, cv: { personal: { firstName: "Sample" } } });
    const out = JSON.stringify(await admin.list());
    assert.ok(!out.includes("sample.person") && !out.includes(user) && !out.includes("Sample") && !out.includes("user_id"));
    const src = read("lib", "server", "adminRefunds.ts");
    const columns = /const COLUMNS = "([^"]+)"/.exec(src)?.[1].split(",") ?? [];
    assert.deepEqual(columns, ["id", "provider", "provider_ref", "pack_id", "amount_minor", "refund_due_minor", "currency", "paid_at", "account_deleted_at", "refund_done_at", "test", "status"]);
    assert.ok(!/select=\*/.test(src));
    assert.deepEqual([...src.matchAll(/"pro_[a-z_]+"/g)].map((m) => m[0]), ['"pro_payments"'], "it reads one table");
    const page = read("components", "admin", "AdminRefunds.tsx");
    assert.ok(!/track\(|analytics|email|localStorage|sessionStorage/.test(page.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), "the page sends no event and stores nothing");
  });
  test("mark as paid moves it to the paid list and changes nothing else; undo brings it back", async () => {
    const { admin, db, soon } = await seeded();
    const before = { ...db.tables.pro_payments.find((r) => r.id === soon) };
    assert.equal(await admin.setPaid(soon, true), "ok");
    const after = db.tables.pro_payments.find((r) => r.id === soon)!;
    assert.deepEqual({ ...after, refund_done_at: null }, before);
    assert.equal(after.refund_done_at, T0.toISOString());
    let lists = await admin.list();
    assert.ok(!lists.open.some((r) => r.id === soon) && lists.done[0].id === soon);
    assert.equal(await admin.setPaid(soon, true), "not_found", "marking it twice does nothing");
    assert.equal(await admin.setPaid(soon, false), "ok");
    lists = await admin.list();
    assert.ok(lists.open.some((r) => r.id === soon) && lists.done.length === 0);
    assert.equal(await admin.setPaid(soon, false), "not_found");
  });
  test("it cannot mark a payment with nothing owed, one that does not exist, or anything that is not an id", async () => {
    const { admin, db } = await seeded();
    const nothingOwed = db.tables.pro_payments.find((r) => r.provider_ref === "pi_nothing_owed")!.id as string;
    const live = db.tables.pro_payments.find((r) => r.provider_ref === "pi_live_account")!.id as string;
    for (const id of [nothingOwed, live, "00000000-0000-4000-8000-000000000000", "", "x", "pi_soon", `${nothingOwed}&refund_due_minor=gte.0`, null, 5, {}]) {
      assert.equal(await admin.setPaid(id, true), "not_found", String(id));
    }
    assert.ok(db.tables.pro_payments.every((r) => r.refund_done_at === null));
  });
});

describe("the free trial is remembered by a hash, for 90 days (owner's decision 8)", () => {
  const ENV = { TRIAL_HASH_SECRET: "a-secret-that-exists-only-in-this-test" };
  test("the key is not the address and does not contain it", () => {
    const key = trialKey("203.0.113.7", ENV);
    assert.ok(key && /^h1_[0-9a-f]{40}$/.test(key));
    assert.ok(!key.includes("203.0.113.7") && key.length === 43);
  });
  test("the same address gives the same key; another address, or another secret, gives another", () => {
    assert.equal(trialKey("203.0.113.7", ENV), trialKey("203.0.113.7", ENV));
    assert.notEqual(trialKey("203.0.113.7", ENV), trialKey("203.0.113.8", ENV));
    assert.notEqual(trialKey("203.0.113.7", ENV), trialKey("203.0.113.7", { TRIAL_HASH_SECRET: "another-secret-of-enough-length" }));
  });
  test("with no secret there is no key, so no trial rather than a guessable hash", () => {
    assert.equal(trialKey("203.0.113.7", {}), null);
    assert.equal(trialKey("203.0.113.7", { TRIAL_HASH_SECRET: "short" }), null);
    assert.equal(trialKey("", ENV), null);
    assert.ok(trialKey("203.0.113.7", { SUPABASE_SERVICE_ROLE_KEY: "the-database-key-stands-in-when-unset" }));
  });
  test("the gate and the balance route hand the hash to the trial, never the address; the window is 90 days", () => {
    assert.equal(RETENTION.trialDays, 90);
    const http = read("lib", "server", "gateHttp.ts");
    assert.ok(http.includes('ip: trialKey(getClientIp(request)) ?? ""'));
    assert.ok(http.includes("Ratelimit.fixedWindow(1, `${RETENTION.trialDays} d`)"));
    assert.equal((http.match(/getClientIp\(request\)/g) ?? []).length, 1, "the raw address is read once, straight into the hash");
    const route = read("app", "api", "credits", "route.ts");
    assert.ok(route.includes('const ip = trialKey(getClientIp(request)) ?? "";'));
    assert.equal((route.match(/getClientIp\(request\)/g) ?? []).length, 1);
  });
  test("with no key the gate gives no trial and asks for credits", async () => {
    const { gate, ask } = await setup();
    const strict = { available: async (k: string) => Boolean(k), take: async (k: string) => Boolean(k), giveBack: async () => {} };
    const db = makeTestDb();
    const g = makeSpendGate({ db, credits: makeCredits(db), trial: strict });
    const r = await g.open(ask({ userId: null, ip: "" }));
    assert.ok(!r.ok && r.refusal.status === 402);
    void gate;
  });
});

describe("the launch offer runs four weeks from the day it is switched on (owner's decision 5)", () => {
  test("28 days: the first day and the 27 after it", () => {
    assert.equal(LAUNCH_DAYS, 28);
    assert.equal(launchEndFrom("2027-01-04"), "2027-01-31");
    assert.equal(launchEndFrom("2027-02-15"), "2027-03-14");
    assert.equal(launchEndFrom(null), null);
  });
  test("on from the first morning to the last night in Dubai, and not a day either side", () => {
    const launch = { id: "launch_50", percentOff: 50, startsOn: "2027-01-04", endsOn: launchEndFrom("2027-01-04") };
    const on = (iso: string) => offerFor(new Date(iso), launch) !== null;
    assert.equal(on("2027-01-03T19:59:00Z"), false); // 23:59 on the 3rd in Dubai
    assert.equal(on("2027-01-03T20:00:00Z"), true); // 00:00 on the 4th in Dubai
    assert.equal(on("2027-01-31T19:59:00Z"), true);
    assert.equal(on("2027-01-31T20:00:00Z"), false);
    assert.equal(offerFor(new Date("2027-01-10T08:00:00Z"), { ...launch, endsOn: null }), null);
    assert.equal(offerFor(new Date("2027-01-10T08:00:00Z"), { ...launch, startsOn: null }), null);
  });
});

describe("the dashboard's notes", () => {
  const withApp = async () => {
    const s = await setup();
    await s.db.insert("pro_applications", { user_id: s.user, client_id: "app-1", title: "Accountant", job_text: "ad", changes: 3, cv: {} });
    return { ...s, tracking: makeTracking(s.db, () => T0) };
  };
  test("a status is set, changed and cleared, and nothing else moves", async () => {
    const { tracking, user, db } = await withApp();
    const before = JSON.stringify(db.tables.pro_applications);
    assert.equal((await tracking.set(user, "app-1", { status: "applied" }))?.status, "applied");
    assert.equal((await tracking.set(user, "app-1", { company: "Sample Trading LLC" }))?.status, "applied");
    assert.equal((await tracking.set(user, "app-1", { status: "interview" }))?.company, "Sample Trading LLC");
    assert.equal((await tracking.set(user, "app-1", { status: null }))?.status, null);
    assert.deepEqual(await tracking.list(user), [{ id: "app-1", status: null, company: "Sample Trading LLC", scoreBefore: null, scoreAfter: null }]);
    assert.equal(JSON.stringify(db.tables.pro_applications), before, "THE SAVED APPLICATION IS NEVER REWRITTEN");
  });
  test("only the owner's own application can be noted", async () => {
    const { tracking, user, db } = await withApp();
    const other = (await db.insert<{ id: string }>("pro_users", { email: "other.person@example.com", disclosure_version: "1" })).id;
    assert.equal(await tracking.set(other, "app-1", { status: "offer" }), null);
    assert.equal(await tracking.set(user, "no-such-app", { status: "offer" }), null);
    assert.equal(await tracking.set(user, "app-1&user_id=neq.x", { status: "offer" }), null);
  });
  test("a change is read strictly: a known status, a clean company, a 0 to 100 score, and no other key", () => {
    assert.deepEqual(parseTrackingPatch({ status: "offer" }), { status: "offer" });
    assert.deepEqual(parseTrackingPatch({ company: "  Sample   Trading\nLLC " }), { company: "Sample Trading LLC" });
    assert.deepEqual(parseTrackingPatch({ scoreBefore: 41.6, scoreAfter: 73 }), { scoreBefore: 42, scoreAfter: 73 });
    assert.equal(parseTrackingPatch({ company: "x".repeat(200) })?.company?.length, 80);
    for (const bad of [{}, null, [], { status: "hired" }, { status: 1 }, { scoreAfter: 101 }, { scoreBefore: -1 }, { company: 5 }, { status: "offer", user_id: "x" }, { cv: {} }]) {
      assert.equal(parseTrackingPatch(bad), null, JSON.stringify(bad));
    }
    assert.deepEqual([scoreMove({ scoreBefore: 40, scoreAfter: 70 }), scoreMove({ scoreBefore: 70, scoreAfter: 70 }), scoreMove({ scoreBefore: null, scoreAfter: 70 })], ["up", "same", "none"]);
  });
  test("THE MAIN CV IS NEVER WRITTEN FROM THE DASHBOARD: it imports no store, no export and no builder code", () => {
    for (const f of ["components/dashboard/Dashboard.tsx", "lib/dashboard/client.ts", "lib/dashboard/tracking.ts", "hooks/useCredits.ts"]) {
      const src = read(...f.split("/"));
      const imports = (src.match(/from\s+["'][^"']+["']/g) ?? []).join("\n");
      assert.ok(!/store\/cvStore|cvStore|exportToDocx|downloadCV|components\/builder|lib\/store/.test(imports), f);
      assert.ok(!/localStorage|makemycv:data/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), `${f} touches browser storage`);
    }
  });
  test("the dashboard, its route and the credits page do not exist while the switch is off", () => {
    assert.ok(read("app", "dashboard", "page.tsx").includes("if (!KARAK_CREDITS_ON) notFound();"));
    const route = read("app", "api", "account", "applications", "tracking", "route.ts");
    for (const verb of ["GET", "PUT"]) {
      const body = route.slice(route.indexOf(`export async function ${verb}`));
      assert.ok(body.indexOf("if (!KARAK_CREDITS_ON) return notFound();") < body.indexOf("try {"), verb);
    }
    for (const f of ["components/jdmatch/ApplicationPack.tsx", "components/jdmatch/JdMatchPanel.tsx", "components/coverletter/CoverLetterPanel.tsx", "components/linkedin/LinkedinMessagePanel.tsx"]) {
      const src = read(...f.split("/"));
      for (const m of src.matchAll(/<(TailorCost|UseCredits|CreditsPill|TailorPriceLine)\b/g)) {
        const before = src.slice(Math.max(0, m.index! - 320), m.index!);
        assert.ok(before.includes("KARAK_CREDITS_ON &&"), `${f}: <${m[1]}> is drawn without the switch`);
      }
    }
    for (const f of ["hooks/useTailorPlan.ts", "hooks/useCoverLetter.ts", "hooks/useLinkedinMessage.ts"]) {
      const src = read(...f.split("/"));
      assert.ok(/KARAK_CREDITS_ON \? /.test(src) && src.includes("if (KARAK_CREDITS_ON) {"), f);
    }
  });
});

describe("the redesign (22 Dec 2026): pricing compare, the thank-you screen, the header balance, the dashboard", () => {
  const page = () => read("components", "credits", "CreditsPage.tsx");
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

  test("the packs are compared on numbers worked out from the config, and the shared rows are the same on all three", () => {
    const src = page();
    // One list of rows, built once per pack from that pack's own credits: no pack can be drawn without a row.
    assert.equal((src.match(/const rows: Array</g) ?? []).length, 1);
    for (const key of ["credits", "packs", "extras", "dashboard", "expiry", "refund"]) assert.ok(src.includes(`["${key}",`), key);
    assert.ok(src.includes('affordable(pack.credits, "tailor")') && src.includes('affordable(pack.credits, "job_pack")'));
    assert.ok(src.includes("formatAed(Math.round(q.amountMinor / tailors))"), "the price per tailored CV comes from the price being charged");
    assert.ok(src.includes("REFUND_POLICY.lastDay") && src.includes("REFUND_POLICY.fullWindowDays"));
    // What cannot be bought is not a row.
    assert.ok(!/bullet|template/i.test(strip(src).replace(/bullet_fix_session: "[^"]*",|premium_template: "[^"]*",|every template|grid-?template-?columns/gi, "")));
    // Job Hunter: first in the page (so first on a phone), recommended, and the only one in the premium colours.
    assert.ok(src.includes("{hero && <Badge>Recommended</Badge>}"));
    assert.ok(!/Most popular|Best value|Best seller/i.test(src), "no claim about what other people buy");
    assert.ok(/\.kc-pack\[data-pack="pro"\] \{ order: 1; \}[\s\S]*job_hunter"\] \{ order: 2; \}[\s\S]*starter"\] \{ order: 3; \}/.test(src), "side by side on a wide screen, the largest first, as on /pro (owner, 24 Dec 2026)");
    assert.ok(/data-tailors>\s*<span[^>]*>\{n\(tailors\)\}/.test(src), "the fitted CVs are the large number, credits a row under it");
  });

  test("HONEST COPY: no promise of a job, no urgency, no scarcity, on any credits screen", () => {
    for (const f of ["components/credits/CreditsPage.tsx", "components/credits/CreditsPill.tsx", "components/credits/TailorCost.tsx", "components/credits/UseCredits.tsx", "components/dashboard/Dashboard.tsx", "lib/dashboard/client.ts", "lib/credits/policy.ts"]) {
      const code = strip(read(...f.split("/")));
      assert.ok(!/get hired|land (the|your|a) job|guarantee|you(?:'|&apos;)ll get|dream job|\d+x more|twice as likely|recruiters love/i.test(code), `${f}: a promise`);
      assert.ok(!/hurry|limited time|only \d+ left|last chance|ends soon|don(?:'|&apos;)t miss|selling fast|act now/i.test(code), `${f}: urgency`);
    }
    assert.ok(page().includes("We can&apos;t promise the job."), "the thank-you screen says what we cannot promise");
  });

  test("the screen after a payment is a whole state, with what was added, the balance and three next steps", () => {
    const src = page();
    const success = src.slice(src.indexOf('if (back === "paid") {'), src.indexOf("return (\n    <div style={shell} data-testid=\"credits-page\" data-view=\"pricing\">"));
    assert.ok(success.length > 1500);
    assert.ok(success.includes('data-view="success"') && success.includes('markKnown && isMember ? "You\'re Pro." : "Payment received."'), "Pro is said only when the server says so, like the crown");
    assert.ok(success.includes("Your credits are ready \\u2014 fit your CV to the next job.") && success.includes("No subscription, nothing renews."));
    assert.ok(success.includes('data-testid="credits-added"') && success.includes("+{n(added)}") && success.includes("data-balance"));
    for (const [next, href] of [["tailor", "/jd-match"], ["dashboard", "/dashboard"], ["build", "/builder"]]) {
      assert.ok(new RegExp(`href="${href}"[^>]*data-next="${next}"`).test(success), next);
    }
    assert.equal((success.match(/className="kc-gold"/g) ?? []).length, 1, "one primary action");
    // The packs are not drawn under it: it is a state, not a banner.
    assert.ok(!success.includes("kc-packs"));
    // The figure is only shown when it is known, from the pack named on the way back or from the re-check.
    assert.ok(src.includes('if (word === "paid" && isPackId(pack)) setAdded(packById(pack).credits);'));
    assert.ok(src.includes("if (d.justPaidCredits && d.justPaidCredits > 0) setAdded(d.justPaidCredits);"));
    assert.ok(success.includes("{added !== null && ("));
  });

  test("the way back names the pack with one closed-list word, and still no id or amount", () => {
    const route = read("app", "api", "credits", "return", "route.ts");
    assert.ok(route.includes('return to(word === "paid" && isPackId(packId) ? `paid&pack=${packId}` : word);'));
    assert.ok(!/amount|provider_ref|paymentId|\$\{user/.test(strip(route.slice(route.indexOf("export async function GET")))));
  });

  test("the page sends the price it showed, and shows the one the server names when they differ", () => {
    const src = read("components", "credits", "CreditsPage.tsx");
    assert.match(src, /JSON\.stringify\(\{ packId, provider, amountMinor: quote\(packId, now\)\.amountMinor \}\)/);
    assert.match(src, /if \(d\.serverTime\) setNow\(new Date\(d\.serverTime\)\)/);
    assert.match(read("app", "api", "credits", "checkout", "route.ts"), /price_changed/);
  });
  test("every place that deletes an account says first what happens to paid credits", () => {
    const entry = read("components", "account", "AccountEntry.tsx");
    assert.match(entry, /setConfirming\(true\);\s+void readCreditsNote\(\);/);
    assert.match(entry, /disabled=\{busy \|\| creditsNote === null\}/);
    assert.match(entry, /if \(!KARAK_CREDITS_ON\) return;/);
  });
  test("a link to the credits page from a screen that holds unsaved work opens a new tab", () => {
    assert.match(read("components", "credits", "CreditsLink.tsx"), /href="\/credits" target="_blank"/);
    for (const f of ["TailorCost", "TailorPriceLine", "UseCredits", "FixSessionOffer"]) assert.doesNotMatch(read("components", "credits", `${f}.tsx`), /href="\/credits"/, f);
    assert.doesNotMatch(read("components", "jdmatch", "ApplicationPack.tsx"), /href="\/credits"/);
  });
  test("pending and failed are states of their own, and say what did NOT happen", () => {
    const src = page();
    assert.ok(src.includes("No credits have been added yet.") && src.includes('data-testid="credits-check-again"') && src.includes("You do not need to pay again."));
    assert.ok(src.includes("The payment did not go through and you were not charged.") && src.includes("If you did pay, your credits appear here by themselves; do not pay again."));
    assert.ok(src.includes('data-testid="credits-try-again"'));
  });

  test("REDUCED MOTION: the confetti is not drawn at all, and nothing else on the page moves", () => {
    const src = page();
    assert.ok(/@media \(prefers-reduced-motion: reduce\) \{\s*\.kc-confetti \{ display: none; \}/.test(src));
    // Every animation is declared inside the no-preference query, runs once, and none is declared outside it.
    const css = src.slice(src.indexOf("const CSS = `"), src.indexOf("`;", src.indexOf("const CSS = `")));
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/, "").replace(/@keyframes [\s\S]*?\}\s*\}/g, "");
    assert.ok(!/animation\s*:/.test(outside), "an animation outside the motion query");
    assert.ok(!/infinite/.test(css), "nothing loops");
    assert.ok(src.includes('className="kc-confetti" aria-hidden="true"'), "the confetti is decoration and is hidden from screen readers");
  });

  test("the header balance is drawn for a signed-in person only, behind the switch, and on no free screen", () => {
    const pill = read("components", "credits", "CreditsPill.tsx");
    assert.ok(pill.includes("if (balance === null) return null;"));
    assert.ok(pill.includes("setBalance(info?.signedIn && !signOutPending() ? (info.balance ?? 0) : null)"));
    assert.ok(pill.includes("window.addEventListener(CREDITS_CHANGED, read)") && pill.includes('document.addEventListener("visibilitychange", onShow)'), "it updates without a reload");
    assert.ok(!/localStorage|sessionStorage|startAccount|track\(/.test(strip(pill)));
    const walk = (dir: string): string[] =>
      fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
    const users = [...walk("components"), ...walk("app")].filter((f) => /<CreditsPill\b/.test(read(...f.split("/"))));
    assert.deepEqual(users.sort(), ["components/coverletter/CoverLetterPanel.tsx", "components/credits/CreditsPage.tsx", "components/jdmatch/JdMatchPanel.tsx", "components/linkedin/LinkedinMessagePanel.tsx"]);
  });

  test("recent credit activity: plain words, newest first, and never a payment or generation id", async () => {
    const { credits, user, tick } = await setup(12000);
    await credits.spend(user, "job_pack", "gen-00000001");
    tick();
    await credits.spend(user, "tailor", "gen-00000002");
    tick();
    await credits.refundSpend(user, "gen-00000002");
    tick();
    await credits.spend(user, "cover_letter", "gen-00000003");
    const list = await credits.activity(user);
    assert.deepEqual(list.map((a) => [a.kind, a.credits, a.action]), [["spend", -300, "cover_letter"], ["refund", 1000, null], ["spend", -1000, "tailor"], ["spend", -1200, "job_pack"], ["purchase", 12000, null]]);
    assert.deepEqual(list.map(activityLine), ["Extra cover letter", "Returned to you: that one did not finish", "Tailored CV", "Full job pack", "Credits bought"]);
    const out = JSON.stringify(list);
    assert.ok(!/gen-0000|pay-1|pay:|spend:|"ref"/.test(out), out);
    assert.deepEqual(Object.keys(list[0]).sort(), ["action", "at", "credits", "kind"]);
    assert.equal((await credits.activity(user, 2)).length, 2);
    const other = await setup();
    assert.deepEqual(await other.credits.activity(other.user), []);
    const route = read("app", "api", "credits", "activity", "route.ts");
    assert.ok(route.indexOf("if (!KARAK_CREDITS_ON) return notFound();") < route.indexOf("try {", route.indexOf("export async function GET")));
  });

  test("the dashboard's encouragement counts real things and is not drawn when there is nothing to count", () => {
    const src = read("components", "dashboard", "Dashboard.tsx");
    assert.ok(src.includes("if (thisWeek > 0) cheer.push(") && src.includes("if (interviews > 0) cheer.push(") && src.includes("if (offers > 0) cheer.push("));
    assert.ok(src.includes("{cheer.length > 0 && ("));
    assert.ok(src.includes("applications.filter((a) => now - Date.parse(a.createdAt) <= WEEK"), "this week is counted from this account's own applications");
    assert.ok(src.includes("applications[0]?.cv?.personal?.firstName"), "the name comes from the account's saved application, not the builder");
    assert.equal((src.match(/className="cv-btn-primary"/g) ?? []).length, 1, "one primary action on the dashboard");
  });
});

describe("navigation between the builder, dashboard, checker, JD Match and credits (22 Dec 2026)", () => {
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const importsOf = (src: string) => [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
  const CREDITS_CODE = /\/credits\/|lib\/credits|lib\/payments|\/payments\/|spendGate|gateHttp|creditsHttp|useCredits|karakCredits|CreditsPill|TailorCost|UseCredits/;

  test("THE BUILDER AND THE CHECKER STILL IMPORT NO CREDITS CODE, through the new link or any other way", () => {
    // The link itself: three imports, none of them credits code.
    const link = read("components", "nav", "DashboardLink.tsx");
    assert.deepEqual(importsOf(link).sort(), ["../../hooks/useAccount", "../../lib/config/dashboardNav", "next/link"]);
    // What those import, one level down and two: still none.
    const chain = [
      ["lib", "config", "dashboardNav.ts"],
      ["lib", "config", "proAccounts.ts"],
      ["hooks", "useAccount.ts"],
      ["lib", "account", "store.ts"],
      ["lib", "account", "shared.ts"],
      ["lib", "account", "pendingSignOut.ts"],
    ];
    for (const f of chain) for (const imp of importsOf(read(...f))) assert.ok(!CREDITS_CODE.test(imp), `${f.join("/")} imports ${imp}`);
    assert.deepEqual(importsOf(read("lib", "config", "dashboardNav.ts")), ["./proAccounts"]);
    // And the files that draw it.
    for (const f of [["components", "builder", "BuilderShell.tsx"], ["app", "resume-checker", "page.tsx"], ["app", "resume-checker", "report", "[reportId]", "page.tsx"]]) {
      const src = read(...f);
      // The builder's bar draws it through BuilderMemberLink since 23 Dec 2026 (a member's crown takes its place).
      assert.ok((f[2] === "BuilderShell.tsx" ? /<BuilderMemberLink \/>/ : /<DashboardLink\b/).test(src), `${f.join("/")} draws the link`);
      for (const imp of importsOf(src)) assert.ok(!CREDITS_CODE.test(imp), `${f.join("/")} imports ${imp}`);
      assert.ok(!/CreditsPill|KARAK_CREDITS_ON/.test(src), `${f.join("/")}: no pill and no credits switch`);
    }
  });

  test("A MEMBER'S CROWN brings no credits code into the builder or the checker, and says nothing about credits there", () => {
    const files = [["components", "nav", "BuilderMemberLink.tsx"], ["components", "nav", "UnlessMember.tsx"], ["components", "pro", "ProNavLink.tsx"], ["components", "pro", "ProPill.tsx"], ["components", "pro", "ProLink.tsx"], ["components", "pro", "ProCrown.tsx"], ["components", "pro", "useProMember.ts"], ["hooks", "useMember.ts"], ["lib", "pro", "member.ts"], ["lib", "config", "proState.ts"]];
    for (const f of files) for (const imp of importsOf(read(...f))) assert.ok(!CREDITS_CODE.test(imp), `${f.join("/")} imports ${imp}`);
    // The builder: the crown alone, for a member only. A signed-in person who has bought nothing keeps the plain button.
    const bar = strip(read("components", "nav", "BuilderMemberLink.tsx"));
    assert.match(bar, /if \(!member\.known\) return null;/);
    assert.match(bar, /member\.state === "none" \? <DashboardLink variant="topbar" \/> : <ProPill surface="nav" member=\{member\} crownOnly crownAlone="always" \/>/);
    assert.equal((read("components", "builder", "BuilderShell.tsx").match(/ProPill|ProNavLink/g) ?? []).length, 0, "no Pro pill for anybody else in the builder's bar");
    // The checker: every header that is not one of the three tools' is crownOnly, and crownOnly drops the number, the tooltip and "Top up".
    assert.ok(strip(read("components", "pro", "ProNavLink.tsx")).includes("crownOnly: !compact"));
    for (const f of [["app", "resume-checker", "page.tsx"], ["app", "resume-checker", "report", "[reportId]", "page.tsx"]]) assert.doesNotMatch(read(...f), /<ProNavLink[^>]*compact/, f.join("/"));
    const pill = strip(read("components", "pro", "ProPill.tsx"));
    assert.ok(pill.includes('crownOnly ? "" : `, ${credits}`') && pill.includes('const tip = crownOnly ? said :') && pill.includes("{active || crownOnly ? ("));
    assert.ok(pill.includes('"MakeMyCV Pro member: open the packs"'));
  });

  test("the link is plain: no balance, no word about credits, no credits request, and nothing at all for a visitor or with the switch off", () => {
    const link = read("components", "nav", "DashboardLink.tsx");
    const code = strip(link);
    assert.ok(!/credit|karak|balance|top up|\bAED\b/i.test(code), "no credits wording in what it draws or does");
    assert.ok(!/fetch\(|\/api\//.test(code), "it makes no request of its own");
    assert.ok(!/localStorage|sessionStorage|track\(/.test(code));
    assert.ok(code.includes('if (account.status !== "in") return null;'), "a visitor sees nothing");
    // With the switch off the inner component (the one that asks who is signed in) is never mounted.
    const outer = code.slice(code.indexOf("export function DashboardLink"));
    assert.ok(outer.indexOf("if (!DASHBOARD_ON) return null;") < outer.indexOf("<Inner"));
    assert.ok(!/useAccount\(/.test(outer), "the outer component asks nothing");
    assert.equal((code.match(/href="\/dashboard"/g) ?? []).length, 3, "the top-bar button, the text link, and the row after a download");
    assert.equal((code.match(/My dashboard/g) ?? []).length, 4, "the same words everywhere it is drawn (a name for screen readers, a tooltip, and the two texts)");
    assert.equal((code.match(/Go to my dashboard/g) ?? []).length, 1, "and one row after a download");
  });

  test("the dashboard switch is the credits switch under its own name, and nothing more", () => {
    const nav = strip(read("lib", "config", "dashboardNav.ts"));
    const karak = strip(read("lib", "config", "karakCredits.ts"));
    const rhs = (src: string) => /=\s*(PRO_ACCOUNTS_ON && process\.env\.NEXT_PUBLIC_KARAK_CREDITS === "1");/.exec(src)?.[1];
    assert.ok(rhs(nav) && rhs(nav) === rhs(karak), "the two can never disagree");
    assert.equal((nav.match(/export /g) ?? []).length, 1);
  });

  test("the main nav: five places, the current one marked and not a link to itself", () => {
    const nav = read("components", "nav", "AppNav.tsx");
    const places = [...nav.matchAll(/\{ id: "(\w+)", href: "([^"]+)", label: "([^"]+)" \}/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`);
    assert.deepEqual(places, ["dashboard /dashboard Dashboard", "builder /builder My main CV", "checker /resume-checker Check my CV", "tailor /jd-match Tailor for a job", "credits /credits Credits"]);
    assert.ok(nav.includes('<span aria-current="page"') && nav.includes("p.id === current ?"));
    for (const imp of importsOf(nav)) assert.ok(!CREDITS_CODE.test(imp));
    assert.ok(read("components", "dashboard", "Dashboard.tsx").includes('current="dashboard"'));
    assert.ok(read("components", "credits", "CreditsPage.tsx").includes('<AppNav current="credits" />'));
    // The nav is for the two pages that exist with the switch; the free screens get the single link instead.
    for (const f of [["components", "builder", "BuilderShell.tsx"], ["app", "resume-checker", "page.tsx"]]) assert.ok(!/AppNav/.test(read(...f)));
  });

  test("on JD Match, the cover letter and the message, the dashboard link sits beside the balance, behind the switch", () => {
    for (const f of ["components/jdmatch/JdMatchPanel.tsx", "components/coverletter/CoverLetterPanel.tsx", "components/linkedin/LinkedinMessagePanel.tsx"]) {
      const src = read(...f.split("/"));
      const at = src.indexOf("<DashboardLink />");
      assert.ok(at > 0 && src.indexOf("<CreditsPill />", at) - at < 80, `${f}: link then pill`);
      assert.ok(src.slice(Math.max(0, at - 260), at).includes("{KARAK_CREDITS_ON && ("), `${f}: behind the switch`);
      assert.equal((src.match(/<CreditsPill\b/g) ?? []).length, 1, `${f}: the pill is drawn once`);
    }
  });

  test("the thank-you screen and the pricing page keep a way to the dashboard", () => {
    const page = read("components", "credits", "CreditsPage.tsx");
    assert.ok(/href="\/dashboard"[^>]*data-next="dashboard"/.test(page));
    assert.ok(page.includes("{nav}"));
  });
});

describe("the card after a download, and the price said where tailoring is described (22 Dec 2026)", () => {
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const importsOf = (src: string) => [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);

  test("THE ORDER OF THE POST-DOWNLOAD CARD: the share actions, the dashboard row directly under them, the sentence, then the one row for this export", () => {
    const card = read("components", "builder", "DownloadSupportCard.tsx");
    const body = card.slice(card.indexOf("export const DownloadSupportCard"));
    const at = (needle: string) => {
      const i = body.indexOf(needle);
      assert.ok(i > 0, `the card must contain ${needle}`);
      return i;
    };
    // Since share-first (#95): the share actions lead, the dashboard row is
    // directly under them, then the support sentence, then the one ask.
    const order = [
      at("data-download-support-card"),
      at("<ShareRow showTailor={shareTailor} />"),
      at('<DashboardLink variant="row" />'),
      at('aria-label="Dismiss"'),
      at('{sentence !== "none" && ('), // the line, when this export has one (the paid review or the tip link)
      at('{ask === "next" ? ('), // the ONE row of the rotation: next step, follow, or the rating / email strip
    ];
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.equal((card.match(/<DashboardLink\b/g) ?? []).length, 1);
    assert.ok(/<ShareRow showTailor=\{shareTailor\} \/>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<DashboardLink variant="row" \/>/.test(body), "the dashboard row is directly under the share actions");
    // The MakeMyCV Pro row (22 Dec 2026): after the dashboard row, outside the rotation, never before a share action.
    assert.ok(at('<ProCard id="post_download" variant="row" />') > at('<DashboardLink variant="row" />') && at('<ProCard id="post_download" variant="row" />') < at('aria-label="Dismiss"'), "the Pro row is under the dashboard row");
  });

  test("the rotation is untouched: still exactly one ask per export, decided where it always was", () => {
    const card = read("components", "builder", "DownloadSupportCard.tsx");
    // The dashboard row is outside the ask switch, so it cannot take a turn in it or push one out.
    const from = card.indexOf('{ask === "next" ? (');
    const rotation = card.slice(from, card.indexOf("</div>\n  );\n};", from));
    assert.ok(rotation.includes("<NextStepRow") && rotation.includes("<FollowRow") && rotation.includes("<RatingStrip"));
    assert.ok(!/Dashboard|dashboard/.test(strip(rotation)));
    assert.ok(!/dashboard/i.test(strip(read("lib", "exportAsks.ts"))), "lib/exportAsks.ts, which decides the row, knows nothing of the dashboard");
  });

  test("the card still imports no credits code, and the row cannot stand between a person and a file", () => {
    const card = read("components", "builder", "DownloadSupportCard.tsx");
    for (const imp of importsOf(card)) assert.ok(!/\/credits\/|lib\/credits|lib\/payments|karakCredits|useCredits|CreditsPill/.test(imp), imp);
    assert.ok(!/KARAK_CREDITS_ON|credits/i.test(strip(card).replace(/tip|karak/gi, "")), "no credits wording in the card");
    const link = strip(read("components", "nav", "DashboardLink.tsx"));
    const row = link.slice(link.indexOf('if (variant === "row") {'), link.indexOf('const dark = variant === "onDark";'));
    assert.ok(row.includes('href="/dashboard"') && row.includes("Go to my dashboard"));
    assert.ok(!/onClick|disabled|button|preventDefault|fetch/.test(row), "it is a link and nothing else");
    // The card is only ever shown AFTER a download: recordCvExport runs before it opens.
    assert.ok(read("components", "builder", "BuilderShell.tsx").includes("recordCvExport("));
  });

  test("JD Match's introduction says the price of tailoring, from the price list, and what stays free", () => {
    const line = read("components", "credits", "TailorPriceLine.tsx");
    const code = strip(line);
    assert.ok(code.includes("{SPEND.tailor.toLocaleString(\"en-US\")} Karak Credits a time"));
    assert.ok(code.includes("Your first AI-tailored CV is free") && code.includes("Matching your CV to the ad is free."));
    assert.ok(code.includes("Building your CV and downloading it stay free, with or without credits."));
    assert.ok(!/AED|\d{1,2},\d{3}|%|\bwas\b|offer|get hired|guarantee|hurry|limited/i.test(code), "no typed number, no offer, no promise, no urgency");
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.equal((panel.match(/<TailorPriceLine\b/g) ?? []).length, 1);
    assert.ok(panel.includes("{KARAK_CREDITS_ON && <TailorPriceLine />}"));
    // It sits in the introduction, straight after the sentence about what tailoring sends.
    assert.ok(panel.indexOf("which tells you what it sends before you press it.") < panel.indexOf("<TailorPriceLine />"));
    assert.ok(panel.indexOf("<TailorPriceLine />") - panel.indexOf("which tells you what it sends before you press it.") < 420);
  });
});

describe("the bullet-fix session and the remaining gates (21 Dec 2026)", () => {
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const importsOf = (src: string) => [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
  const S = "fix-00000001";
  const fix = (over: Partial<GateInput> = {}): Partial<GateInput> => ({ route: "fix_rewrite", ...over });

  test("inside the free allowance nothing is asked for and nothing is read: a rewrite with no credits headers is free", async () => {
    const { gate, ask, balance } = await setup(500);
    const r = await gate.open(ask(fix()));
    assert.ok(r.ok && r.ticket.kind === "free");
    assert.equal(await balance(), 500);
    const visitor = await gate.open(ask(fix({ userId: null })));
    assert.ok(visitor.ok && visitor.ticket.kind === "free", "a visitor's free rewrites need no account");
    const src = read("lib", "server", "gateHttp.ts");
    assert.ok(src.includes('if (!wantsCredits && route !== "tailor") return run({ paid: false });'), "the HTTP wrapper does not even open the gate for it");
  });

  test("a session is ONE charge of 100 and covers the stated number of rewrites: the paying one, then the rest by name", async () => {
    const { gate, ask, balance } = await setup(500);
    const first = await gate.open(ask(fix({ ref: S, action: "bullet_fix_session" })));
    assert.ok(first.ok && first.ticket.kind === "paid" && first.ticket.charged === SPEND.bullet_fix_session);
    assert.equal(await balance(), 400);
    const kinds: string[] = [];
    for (let i = 2; i <= BULLET_FIX_SESSION.rewrites; i++) {
      const r = await gate.open(ask(fix({ pack: S })));
      assert.ok(r.ok);
      kinds.push(r.ticket.kind);
    }
    assert.deepEqual(kinds, Array(BULLET_FIX_SESSION.rewrites - 1).fill("included"));
    assert.equal(await balance(), 400, "nothing more was charged");
    // Every place is used: the next one is not paid for. It is the free allowance again.
    const over = await gate.open(ask(fix({ pack: S })));
    assert.ok(over.ok && over.ticket.kind === "free");
    assert.equal(skipsFreeAllowance(over.ticket), false);
    assert.equal(await balance(), 400);
  });

  test("FAILURE REFUNDS: the paying rewrite that fails gives the whole charge back; a later one gives its place back", async () => {
    const { gate, ask, balance } = await setup(500);
    const first = await gate.open(ask(fix({ ref: S, action: "bullet_fix_session" })));
    assert.ok(first.ok);
    await gate.close(first.ticket, false);
    assert.equal(await balance(), 500, "nothing was kept for a rewrite the person did not get");
    // A refunded session covers nothing afterwards.
    const after = await gate.open(ask(fix({ pack: S })));
    assert.ok(after.ok && after.ticket.kind === "free");

    const S2 = "fix-00000002";
    const paid = await gate.open(ask(fix({ ref: S2, action: "bullet_fix_session" })));
    assert.ok(paid.ok);
    await gate.close(paid.ticket, true);
    const second = await gate.open(ask(fix({ pack: S2 })));
    assert.ok(second.ok && second.ticket.kind === "included");
    await gate.close(second.ticket, false);
    // The place came back: the session still has all of its remaining rewrites.
    let included = 0;
    for (let i = 0; i < BULLET_FIX_SESSION.rewrites + 3; i++) {
      const r = await gate.open(ask(fix({ pack: S2 })));
      if (r.ok && r.ticket.kind === "included") included++;
    }
    assert.equal(included, BULLET_FIX_SESSION.rewrites - 1);
    assert.equal(await balance(), 400);
  });

  test("INSUFFICIENT: refused plainly with the price and the balance, nothing charged, and no account means sign in", async () => {
    const { gate, ask, balance } = await setup(60);
    const r = await gate.open(ask(fix({ ref: S, action: "bullet_fix_session" })));
    assert.ok(!r.ok);
    assert.deepEqual(r.refusal, { status: 402, error: "credits_needed", needed: 100, balance: 60, trialUsed: true });
    assert.equal(await balance(), 60);
    const visitor = await gate.open(ask(fix({ userId: null, ref: S, action: "bullet_fix_session" })));
    assert.ok(!visitor.ok);
    assert.deepEqual(visitor.refusal, { status: 401, error: "sign_in_needed", needed: 100 });
  });

  test("the route charges only its own action, a used id is refused, and nobody rides on someone else's session", async () => {
    const { gate, ask, db, balance } = await setup(2000);
    for (const action of ["tailor", "job_pack", "cover_letter", "linkedin_message", "premium_template"]) {
      const r = await gate.open(ask(fix({ ref: `x-${action}-0001`.replace(/_/g, "-"), action })));
      assert.ok(!r.ok && r.refusal.status === 400, action);
    }
    const otherRoute = await gate.open(ask({ route: "cover_letter", ref: "fix-00000009", action: "bullet_fix_session" }));
    assert.ok(!otherRoute.ok && otherRoute.refusal.status === 400, "no other route can sell a session");
    assert.equal(await balance(), 2000);
    const first = await gate.open(ask(fix({ ref: S, action: "bullet_fix_session" })));
    assert.ok(first.ok);
    const replay = await gate.open(ask(fix({ ref: S, action: "bullet_fix_session" })));
    assert.ok(!replay.ok && replay.refusal.status === 400);
    assert.equal(await balance(), 1900);
    const other = (await db.insert<{ id: string }>("pro_users", { email: "other.person@example.com", disclosure_version: "1" })).id;
    const theirs = await gate.open(ask(fix({ userId: other, pack: S })));
    assert.ok(theirs.ok && theirs.ticket.kind === "free");
    // A job pack is not a session, and a session is not a job pack.
    const packAsSession = await gate.open(ask({ route: "cover_letter", pack: S }));
    assert.ok(packAsSession.ok && packAsSession.ticket.kind === "free");
    const bad = await gate.open(ask(fix({ pack: "no" })));
    assert.ok(!bad.ok && bad.refusal.status === 400);
  });

  test("the route: behind BOTH switches, free when no credits are offered, and its own limits when paid", () => {
    const route = read("app", "api", "fix-rewrite", "route.ts");
    const off = route.indexOf('if (!AI_FIXES_ON) return NextResponse.json({ error: "Not found" }, { status: 404 });');
    const gatedAt = route.indexOf('if (KARAK_CREDITS_ON) return gated(request, "fix_rewrite", (opts) => handle(request, opts));');
    assert.ok(off > 0 && gatedAt > off, "the AI fixes switch is asked first: off, the route is a 404 whatever credits say");
    assert.ok(route.includes("return handle(request, { paid: false });"), "with Karak off it runs exactly as before");
    assert.ok(route.includes("checkRateLimit(getClientIp(request), opts.paid ? paidLimits : limits)"));
    assert.ok(/const limits = \{\s*daily: makeLimiter\(\{ limiter: Ratelimit\.slidingWindow\(20, "24 h"\)/.test(route), "the free allowance is what it was");
  });

  test("the price is listed only where the session can be bought, and the number of rewrites lives in one place", () => {
    const pricing = read("lib", "credits", "pricing.ts");
    assert.ok(pricing.includes('AI_FIXES_ON ? [...ALWAYS_ON_SALE, "bullet_fix_session"] : ALWAYS_ON_SALE'));
    assert.deepEqual([...SPEND_ON_SALE], ["tailor", "job_pack", "cover_letter", "linkedin_message"], "AI fixes are off here, so it is not listed");
    assert.equal(SPEND.bullet_fix_session, 100);
    const offer = read("components", "credits", "FixSessionOffer.tsx");
    assert.ok(offer.includes("BULLET_FIX_SESSION.rewrites") && offer.includes("SPEND.bullet_fix_session"));
    assert.ok(!/\b(10|100)\b/.test(strip(offer).replace(/minHeight: \d+|gap: \d+|marginTop: \d+|fontSize: [\d.]+|lineHeight: [\d.]+|fontWeight: \d+/g, "")), "no figure typed into the offer");
  });

  test("THE BUILDER IMPORTS ONE THING NEAR CREDITS, in two files, and only shows it when the free rewrites are used up", () => {
    const NEAR = /\/credits\/|lib\/credits|lib\/payments|\/payments\/|spendGate|gateHttp|creditsHttp|useCredits|karakCredits|CreditsPill|TailorCost|UseCredits|FixSessionOffer/;
    const walk = (dir: string): string[] =>
      fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [`${dir}/${e.name}`] : [],
      );
    const ALLOWED = ["components/builder/BulletCoach.tsx", "components/builder/FixRewrites.tsx"];
    const free = [...walk("components/builder"), ...walk("components/pdf"), ...walk("components/resume-checker"), ...walk("lib/templates"), ...walk("lib/pdf"), ...walk("lib/store"), ...walk("lib/resumeChecker"), ...walk("lib/fixRewrite"), ...walk("app/builder"), ...walk("app/resume-checker"), "hooks/useFixRewrite.ts", "hooks/useDownloadCV.ts", "lib/exportRecord.ts", "lib/utils/fileName.ts", "lib/config/fixCredits.ts"].filter((f) => fs.existsSync(path.join(ROOT, f)));
    const found: string[] = [];
    for (const f of free) {
      for (const imp of importsOf(read(...f.split("/")))) {
        if (!NEAR.test(imp)) continue;
        assert.ok(ALLOWED.includes(f) && /components\/credits\/FixSessionOffer$/.test(imp), `${f} imports ${imp}`);
        found.push(f);
      }
    }
    assert.deepEqual(found.sort(), ALLOWED, "exactly those two files, exactly that one import each");
    // Drawn only in the "free rewrites used up" state, and only with both switches on.
    assert.ok(read("components", "builder", "FixRewrites.tsx").includes("{FIX_CREDITS_ON && p.limit && item && <FixSessionOffer"));
    assert.ok(read("components", "builder", "BulletCoach.tsx").includes('{FIX_CREDITS_ON && stage.at === "said" && stage.limit && <FixSessionOffer'));
    const cfg = read("lib", "config", "fixCredits.ts");
    assert.deepEqual(importsOf(cfg).sort(), ["./aiFixes", "./proAccounts"]);
    assert.ok(cfg.includes('AI_FIXES_ON && PRO_ACCOUNTS_ON && process.env.NEXT_PUBLIC_KARAK_CREDITS === "1"'));
    // The offer shows no balance, and the session file knows no price.
    const offer = strip(read("components", "credits", "FixSessionOffer.tsx"));
    assert.ok(!/CreditsPill|data-balance|\{balance\}|balance\.toLocaleString/.test(offer));
    const session = read("lib", "fixRewrite", "session.ts");
    assert.deepEqual(importsOf(session), []);
    assert.ok(!/SPEND|pricing|ledger/.test(strip(session)));
  });

  test("NO DOWNLOAD NEEDS A SESSION: the export files do not know one exists", () => {
    for (const f of [["components", "builder", "steps", "ReviewStep.tsx"], ["components", "builder", "DownloadSupportCard.tsx"], ["components", "builder", "BuilderShell.tsx"], ["hooks", "useDownloadCV.ts"], ["lib", "exportRecord.ts"]]) {
      if (!fs.existsSync(path.join(ROOT, ...f))) continue;
      const src = read(...f);
      assert.ok(!/FixSessionOffer|fixCredits|FIX_CREDITS_ON|fixRewrite\/session|bullet_fix_session/.test(src), f.join("/"));
    }
  });

  test("the browser's session file: one charge, then by name, and it ends when the server stops covering it", async () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { window: unknown }).window = { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } };
    try {
      const s = await import("../fixRewrite/session");
      assert.deepEqual(s.fixSessionHeaders(), {});
      s.beginFixSession("fix-00000001");
      assert.deepEqual(s.fixSessionHeaders(), { "x-credits-ref": "fix-00000001", "x-credits-action": "bullet_fix_session" });
      const paying = s.currentFixSession();
      assert.equal(s.noteFixSessionAnswer(paying, { status: 200, used: "paid" }), false);
      assert.deepEqual(s.fixSessionHeaders(), { "x-credits-pack": "fix-00000001" });
      const named = s.currentFixSession();
      // A PAID SESSION SURVIVES a wait of a minute, a busy model, an honest "nothing to rewrite" and a server that does not answer.
      for (const [status, used] of [[200, "included"], [429, "included"], [422, "included"], [502, "included"], [504, null], [503, null], [500, null]] as Array<[number, string | null]>) {
        assert.equal(s.noteFixSessionAnswer(named, { status, used }), false);
        assert.deepEqual(s.fixSessionHeaders(), { "x-credits-pack": "fix-00000001" }, `${status} ${used}`);
      }
      s.noteFixSessionAnswer(named, { status: 429, used: "free" }); // every place used: the server answered as it does for anyone
      assert.deepEqual(s.fixSessionHeaders(), {});
      s.beginFixSession("fix-00000002");
      s.noteFixSessionAnswer(s.currentFixSession(), { status: 402, used: null, error: "credits_needed" }); // refused: nothing was charged
      assert.equal(s.hasFixSession(), false);
      // The answer to the paying request was lost, then credits were out of reach: the same id is sent again, which cannot charge twice.
      s.beginFixSession("fix-00000005");
      s.noteFixSessionAnswer(s.currentFixSession(), { status: 503, used: null, error: "credits_unavailable" });
      assert.deepEqual(s.fixSessionHeaders(), { "x-credits-ref": "fix-00000005", "x-credits-action": "bullet_fix_session" });
      // TWO REWRITES PRESSED AT THE START: one charge, and neither press loses the session the other one paid for.
      s.beginFixSession("fix-00000003");
      const [a, b] = [s.currentFixSession(), s.currentFixSession()];
      assert.equal(s.noteFixSessionAnswer(b, { status: 400, used: null, error: "bad_credits_request" }), true, "send it again, by name");
      assert.deepEqual(s.fixSessionHeaders(), { "x-credits-pack": "fix-00000003" });
      assert.equal(s.noteFixSessionAnswer(a, { status: 200, used: "paid" }), false);
      assert.deepEqual(s.fixSessionHeaders(), { "x-credits-pack": "fix-00000003" });
      // An answer to a request sent with no session, or under an older one, changes nothing.
      s.noteFixSessionAnswer(null, { status: 429, used: "free" });
      s.noteFixSessionAnswer(named, { status: 429, used: "free" });
      assert.deepEqual(s.fixSessionHeaders(), { "x-credits-pack": "fix-00000003" });
      // The paying request did not end in a rewrite, so the charge was given back: there is no session, and none is said to be kept.
      for (const status of [429, 502, 422]) {
        s.beginFixSession("fix-00000004");
        s.noteFixSessionAnswer(s.currentFixSession(), { status, used: "paid" });
        assert.equal(s.hasFixSession(), false, String(status));
      }
      store.set("makemycv:fixSession", '{"ref":"<script>","paid":true}');
      assert.deepEqual(s.fixSessionHeaders(), {}, "a stored value that is not an id is not sent");
      assert.ok(s.fixSessionRefusal(402)?.includes("Nothing was charged") && s.fixSessionRefusal(401)?.includes("Sign in"));
      assert.equal(s.fixSessionRefusal(429), null);
    } finally {
      delete (globalThis as unknown as { window?: unknown }).window;
    }
  });

  test("the typed-summary letter: the credits option sends the letter the page would write, never one from an empty CV", () => {
    const panel = read("components", "coverletter", "CoverLetterPanel.tsx");
    assert.ok(panel.includes("return cvUsable ? buildCoverLetterRequest(cv, job) : buildStandaloneRequest(who, job);"));
    assert.equal((panel.match(/buildStandaloneRequest\(/g) ?? []).length, 1, "one place builds it");
    assert.equal((panel.match(/buildCoverLetterRequest\(/g) ?? []).length, 1);
    assert.ok(panel.includes("if (canGenerate) void generate(currentRequest(), { useCredits: true });"));
    assert.ok(panel.includes("busy={!canGenerate}"), "the paid button waits for the same boxes as the free one");
    assert.equal(SPEND.cover_letter, 300);
    // Refused or failed, it is the same gate as every paid letter: refund on anything but a 200.
    const route = read("app", "api", "cover-letter", "route.ts");
    assert.ok(route.includes('if (KARAK_CREDITS_ON) return gated(request, "cover_letter", (opts) => handle(request, opts));'));
  });
});
