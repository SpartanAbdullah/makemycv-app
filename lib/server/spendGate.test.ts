import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestDb } from "./accountTestDb";
import { makeCredits } from "./credits";
import { makeSpendGate, skipsFreeAllowance, TRIAL_MARK, type GateInput, type Trial } from "./spendGate";
import { makeTracking } from "./tracking";
import { parseTrackingPatch, scoreMove } from "../dashboard/tracking";
import { FREE_LIST, HERO_PACK, PACKS, SPEND, SPEND_ON_SALE, launchStartFrom } from "../credits/pricing";
import { balanceBand, readCreditsRefusal } from "../credits/client";
import { DELETION_POLICY, REFUND_POLICY, deletionCreditsWarning, refundSentence } from "../credits/policy";

const ROOT = path.resolve(__dirname, "..", "..");
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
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
    const screens = ["components/credits/CreditsPage.tsx", "components/credits/TailorCost.tsx", "components/credits/UseCredits.tsx", "components/dashboard/Dashboard.tsx", "lib/credits/client.ts", "lib/credits/policy.ts"];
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

describe("refund and deletion wording comes from one place", () => {
  test("the sentences follow the policy values", () => {
    assert.ok(refundSentence().includes(`${REFUND_POLICY.windowDays} days`));
    assert.equal(deletionCreditsWarning(0), "");
    assert.equal(deletionCreditsWarning(1300), DELETION_POLICY.unusedCredits === "forfeited" ? " Your 1,300 unused credits are deleted with it and are not refunded." : " Your 1,300 unused credits are refunded to the way you paid.");
  });
  test("deleting an account takes its credits, marks and tracking with it", async () => {
    const { db, gate, ask, user } = await setup(3000);
    await gate.open(ask({}));
    await db.insert("pro_application_tracking", { user_id: user, client_id: "app-1", status: "applied" });
    await db.remove("pro_users", `id=eq.${user}`);
    for (const t of ["pro_credit_ledger", "pro_credit_marks", "pro_application_tracking", "pro_payments"]) assert.equal(db.tables[t].length, 0, t);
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
    for (const f of ["components/jdmatch/ApplicationPack.tsx", "components/coverletter/CoverLetterPanel.tsx", "components/linkedin/LinkedinMessagePanel.tsx"]) {
      const src = read(...f.split("/"));
      for (const m of src.matchAll(/<(TailorCost|UseCredits)\b/g)) {
        const before = src.slice(Math.max(0, m.index! - 160), m.index!);
        assert.ok(before.includes("KARAK_CREDITS_ON &&"), `${f}: <${m[1]}> is drawn without the switch`);
      }
    }
    for (const f of ["hooks/useTailorPlan.ts", "hooks/useCoverLetter.ts", "hooks/useLinkedinMessage.ts"]) {
      const src = read(...f.split("/"));
      assert.ok(/KARAK_CREDITS_ON \? /.test(src) && src.includes("if (KARAK_CREDITS_ON) {"), f);
    }
  });
});
