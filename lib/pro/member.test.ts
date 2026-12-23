import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { CREDITS_CHANGED } from "../credits/client";
import { ASK_AGAIN_MS, GIVE_UP_MS, MEMBER_CHANGED, askMemberAgain, getMember, getServerMember, memberFor, readMember, resetMemberForTests, subscribeMember } from "./member";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const code = (...p: string[]) => read(...p).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
const settle = () => new Promise((r) => setTimeout(r, 0));
/** The same while a test holds the clock. */
const settleNow = () => new Promise((r) => setImmediate(r));

type Answer = { ok: boolean; body: unknown } | "offline";
let answers: Answer[] = [];
let asked: { url: string; init: RequestInit }[] = [];
const real = globalThis.fetch;
beforeEach(() => {
  resetMemberForTests();
  answers = [];
  asked = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    asked.push({ url, init });
    const a = answers.shift() ?? "offline";
    if (a === "offline") throw new Error("offline");
    return { ok: a.ok, json: async () => a.body } as Response;
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = real;
  resetMemberForTests();
});
const ACTIVE = { ok: true, body: { member: "active", credits: 11000 } };
const EMPTY = { ok: true, body: { member: "empty", credits: 0 } };
const NONE = { ok: true, body: { member: "none", credits: 0 } };

describe("the member state in the menu: the server's word or nothing", () => {
  test("only a whole, consistent answer is believed", () => {
    assert.deepEqual(readMember(ACTIVE.body), { state: "active", credits: 11000, known: true });
    assert.deepEqual(readMember(EMPTY.body), { state: "empty", credits: 0, known: true });
    assert.deepEqual(readMember(NONE.body), { state: "none", credits: 0, known: true });
    for (const bad of [null, undefined, "active", {}, { member: "gold" }, { member: true, credits: 5 }, { member: "active" }, { member: "active", credits: 0 }, { member: "active", credits: "500" }, { member: "active", credits: 1.5 }, { member: "empty", credits: 20 }]) {
      assert.equal(readMember(bad), null, JSON.stringify(bad));
    }
  });

  test("nobody to ask about: no request, no crown", async () => {
    memberFor(null, "/api/member");
    askMemberAgain("/api/member", "now");
    await settle();
    assert.equal(asked.length, 0);
    assert.equal(getMember().state, "none");
    assert.equal(getServerMember().state, "none");
  });

  test("while it loads there is no crown, then one change and no more", async () => {
    const seen: string[] = [];
    subscribeMember(() => seen.push(getMember().state));
    answers = [ACTIVE];
    memberFor("a", "/api/member");
    assert.deepEqual([getMember().state, getMember().known], ["none", false]);
    memberFor("a", "/api/member"); // the second pill on the page
    await settle();
    assert.equal(asked.length, 1, "two pills, one question");
    assert.deepEqual(seen, ["active"]);
    assert.equal(asked[0].init.credentials, "include");
    assert.equal(asked[0].init.cache, "no-store");
    assert.equal(asked[0].init.method, undefined, "a plain GET: no preflight from www");
  });

  test("a failed first request is 'none' and known; a failed later one keeps what the server said last", async () => {
    answers = ["offline"];
    memberFor("a", "/x");
    await settle();
    assert.deepEqual([getMember().state, getMember().known], ["none", true]);
    answers = [ACTIVE, { ok: false, body: {} }, "offline", { ok: true, body: { member: "gold" } }];
    for (let i = 0; i < 4; i++) {
      askMemberAgain("/x", "now");
      await settle();
      assert.equal(getMember().state, "active", `after request ${i + 2}`);
    }
  });

  test("used up, then topped up: it follows the server", async () => {
    answers = [EMPTY, ACTIVE, NONE];
    memberFor("a", "/x");
    await settle();
    assert.equal(getMember().state, "empty");
    askMemberAgain("/x", "now");
    await settle();
    assert.equal(getMember().state, "active");
    askMemberAgain("/x", "now"); // refunded
    await settle();
    assert.equal(getMember().state, "none");
  });

  test("somebody else, or a sign-out: the crown is gone at once, and a late answer does not bring it back", async () => {
    let release: (v: unknown) => void = () => {};
    answers = [ACTIVE];
    memberFor("a", "/x");
    await settle();
    globalThis.fetch = (() => new Promise((r) => (release = r))) as unknown as typeof fetch;
    askMemberAgain("/x", "now");
    memberFor(null, "/x");
    assert.equal(getMember().state, "none");
    release({ ok: true, json: async () => ACTIVE.body });
    await settle();
    assert.equal(getMember().state, "none", "the answer was about the person who left");
    globalThis.fetch = (async () => ({ ok: true, json: async () => NONE.body })) as unknown as typeof fetch;
    memberFor("b", "/x");
    await settle();
    assert.equal(getMember().state, "none");
  });

  test("coming back to the tab asks at most once a minute while there is no crown", async () => {
    answers = [NONE, NONE, NONE];
    memberFor("a", "/x", 1000);
    await settle();
    askMemberAgain("/x", "return", 1000 + ASK_AGAIN_MS - 1);
    assert.equal(asked.length, 1);
    askMemberAgain("/x", "return", 1000 + ASK_AGAIN_MS);
    assert.equal(asked.length, 2);
    await settle();
  });

  test("a question that came too soon is asked when the minute is up, once", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
    answers = [NONE, ACTIVE];
    memberFor("a", "/x");
    await settleNow();
    t.mock.timers.tick(20_000);
    askMemberAgain("/x", "return"); // looked back during the checkout
    askMemberAgain("/x", "return");
    t.mock.timers.tick(ASK_AGAIN_MS - 20_001);
    assert.equal(asked.length, 1);
    t.mock.timers.tick(1);
    await settleNow();
    assert.equal(asked.length, 2);
    assert.equal(getMember().state, "active");
    t.mock.timers.tick(ASK_AGAIN_MS * 3);
    assert.equal(asked.length, 2, "nothing goes on asking by itself");
  });

  test("bought on a page with no pill: the next pill asks again, and says nothing until it knows", async () => {
    answers = [NONE, ACTIVE, ACTIVE];
    memberFor("a", "/x");
    const leave = subscribeMember(() => {});
    await settle();
    memberFor("a", "/x"); // another pill, while one is listening
    assert.equal(asked.length, 1);
    leave(); // to the credits page
    assert.equal(getMember("a").known, false, "an old 'none' is not drawn as an answer");
    memberFor("a", "/x");
    assert.equal(getMember("a").known, false);
    await settle();
    assert.equal(asked.length, 2);
    assert.equal(getMember("a").state, "active");
    const again = subscribeMember(() => {});
    again();
    memberFor("a", "/x");
    assert.equal(getMember("a").state, "active", "a crown stays while it is asked about");
    await settle();
    assert.equal(asked.length, 3);
  });

  test("from one page with a pill straight to another: nothing is asked again", async () => {
    answers = [ACTIVE];
    memberFor("a", "/x");
    const old = subscribeMember(() => {});
    await settle();
    memberFor("a", "/x"); // the new page's effect runs first
    old();
    subscribeMember(() => {});
    memberFor("a", "/x");
    assert.equal(asked.length, 1);
  });

  test("what is known about one person is never given out for another", async () => {
    answers = [ACTIVE];
    memberFor("a", "/x");
    await settle();
    assert.equal(getMember("a").state, "active");
    assert.deepEqual([getMember("b").state, getMember("b").known, getMember(null).state], ["none", false, "none"]);
  });

  test("a crown is checked every time the person comes back: they may have signed out in another tab", async () => {
    answers = [ACTIVE, NONE];
    memberFor("www", "/x", 1000);
    await settle();
    askMemberAgain("/x", "return", 2000);
    await settle();
    assert.equal(getMember().state, "none");
  });

  test("back on the tab and the server cannot be asked: the crown goes, and one more question brings it back", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
    answers = [ACTIVE, "offline", ACTIVE];
    memberFor("www", "/x");
    await settleNow();
    askMemberAgain("/x", "return");
    assert.equal(getMember().state, "active", "no blink while it asks");
    await settleNow();
    assert.deepEqual([getMember().state, getMember().credits, getMember().known], ["none", 0, true]);
    t.mock.timers.tick(ASK_AGAIN_MS);
    await settleNow();
    assert.equal(getMember().state, "active");
    assert.equal(asked.length, 3);
  });

  test("still no connection a minute later: it stays 'none' and stops asking", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
    answers = [ACTIVE];
    memberFor("www", "/x");
    await settleNow();
    askMemberAgain("/x", "return");
    await settleNow();
    for (let i = 0; i < 4; i++) {
      t.mock.timers.tick(ASK_AGAIN_MS);
      await settleNow();
    }
    assert.equal(asked.length, 3);
    assert.equal(getMember().state, "none");
  });

  test("a page the Back button brought back does not keep an old crown when the server cannot be asked", async () => {
    answers = [ACTIVE, "offline"];
    memberFor("www", "/x");
    await settle();
    askMemberAgain("/x", "restored");
    assert.equal(getMember().state, "active", "no blink while it asks");
    await settle();
    assert.deepEqual([getMember().state, getMember().known], ["none", true]);
  });

  test("a question that is never answered fails, so the dashboard link still comes", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    globalThis.fetch = ((_: string, init: { signal: AbortSignal }) => new Promise((_ok, no) => init.signal.addEventListener("abort", () => no(new Error("aborted"))))) as unknown as typeof fetch;
    memberFor("a", "/x");
    t.mock.timers.tick(GIVE_UP_MS - 1);
    await Promise.resolve();
    assert.equal(getMember().known, false);
    t.mock.timers.tick(1);
    t.mock.timers.reset();
    await settle();
    assert.deepEqual([getMember().state, getMember().known], ["none", true]);
  });

  test("it listens for the app's own 'balance changed' word", () => assert.equal(MEMBER_CHANGED, CREDITS_CHANGED));
});

describe("the member's pill", () => {
  const pill = code("components", "pro", "ProPill.tsx");
  test("nothing about it is kept in the browser or counted, and it imports nothing", () => {
    const store = code("lib", "pro", "member.ts");
    assert.doesNotMatch(store, /^import /m);
    for (const f of [store, code("components", "pro", "useProMember.ts"), code("hooks", "useMember.ts"), pill, code("components", "nav", "BuilderMemberLink.tsx")]) {
      assert.doesNotMatch(f, /localStorage|sessionStorage|document\.cookie|dataLayer|\btrack\w*\(/);
    }
  });
  test("each state leads where the owner said: /pro, the dashboard, the top-up", () => {
    assert.match(pill, /member\.state === "none"\) \{\s*return \(\s*<ProLink href=\{PRO_LINKS\.pro\}/);
    assert.match(pill, /href=\{active \? PRO_LINKS\.dashboard : PRO_LINKS\.topUp\}/);
    assert.match(pill, /counted=\{false\}/);
    const links = code("lib", "config", "proState.ts");
    for (const l of ['dashboard: "/dashboard"', 'member: "/api/member"', 'topUp: "/credits#balance"']) assert.ok(links.includes(l), l);
  });
  test("GOLD MEANS A MEMBER: a visitor's pill is never gold and never has a crown", () => {
    const visitor = pill.slice(pill.indexOf('member.state === "none"'), pill.indexOf("const active"));
    assert.doesNotMatch(visitor, /pillGold|ProCrown|pillMember/);
    assert.match(pill, /\$\{active \? s\.pillGold : ""\}/);
    assert.equal((pill.match(/s\.pillGold/g) ?? []).length, 1);
  });
  test("the crown takes the dashboard link's place, never beside it and never after it", () => {
    assert.match(code("components", "pro", "ProNavLink.tsx"), /member\.known && member\.state === "none" && props\.children/);
    for (const f of [["app", "resume-checker", "page.tsx"], ["app", "resume-checker", "report", "[reportId]", "page.tsx"]]) assert.match(code(...f), /<ProNavLink( onDark)?>\s*<DashboardLink( variant="onDark")? short \/>\s*<\/ProNavLink>/, f.join("/"));
  });
  test("closed, nobody is asked about: the part that asks is not mounted", () => {
    assert.match(code("components", "pro", "ProNavLink.tsx"), /return PRO_OPEN \? <WithMember/);
    assert.match(code("components", "nav", "BuilderMemberLink.tsx"), /return PRO_OPEN \? <Inner \/> : null;/);
    assert.match(code("hooks", "useMember.ts"), /useProMember\(status === "in" \? email : null\)/);
  });
});
