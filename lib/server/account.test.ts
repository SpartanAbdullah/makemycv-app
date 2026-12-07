/**
 * Pro accounts, server side (lib/server/account.ts), against the in-memory
 * database in ./accountTestDb.ts: the same filter strings the real client
 * sends, no network.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createApplication, type SavedApplication } from "../applications";
import { ACCOUNT_DISCLOSURE_VERSION, ACCOUNT_LIMITS } from "../account/shared";
import type { CvData } from "../types/cv";
import { makeAccounts } from "./account";
import { describeAccountError, sameOrigin, sessionToken } from "./accountHttp";
import { makeTestDb } from "./accountTestDb";
import { hashToken } from "./tokens";

/** A source file with Unix line ends, whatever the checkout used. */
const readSource = (...p: string[]) =>
  fs.readFileSync(path.join(process.cwd(), ...p), "utf8").split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));

const EMAIL = "amina@example.com";
const PHOTO = "data:image/jpeg;base64,AAAA";

const cv = (over: Partial<CvData["personal"]> = {}): CvData => ({
  personal: {
    firstName: "Amina",
    lastName: "Khan",
    headline: "Accountant",
    email: EMAIL,
    phone: "+971 50 000 0000",
    location: "Dubai",
    website: "",
    linkedin: "",
    summary: "Accountant with 6 years in UAE trading companies.",
    ...over,
  },
  experience: [
    {
      id: "r1",
      company: "Example Trading LLC",
      role: "Accountant",
      location: "Dubai",
      startDate: "Mar 2021",
      endDate: "",
      isCurrent: true,
      bullets: ["Prepare monthly management accounts."],
    },
  ],
  education: [],
  skills: [{ id: "s1", name: "VAT Returns" }],
  languages: [],
  certifications: [],
  projects: [],
  settings: { templateId: "modern", accentColor: "#0F766E" },
});

const app = (id: string, minute = 0, over: Partial<Parameters<typeof createApplication>[0]> = {}): SavedApplication =>
  createApplication({
    id,
    now: new Date(Date.UTC(2026, 11, 6, 9, minute)),
    title: `Job ${id}`,
    jobText: "The ad.",
    changes: 3,
    cv: cv(),
    ...over,
  });

/** A clock the test moves by hand. */
function setup(start = "2026-12-07T08:00:00.000Z") {
  const db = makeTestDb();
  let at = new Date(start).getTime();
  const accounts = makeAccounts(db, () => new Date(at));
  return {
    db,
    accounts,
    advance: (minutes: number) => {
      at += minutes * 60_000;
    },
  };
}

describe("a sign-in code", () => {
  test("is six digits, and only its hash is stored", async () => {
    const { db, accounts } = setup();
    const code = await accounts.issueCode(EMAIL);
    assert.match(code, /^\d{6}$/);
    assert.equal(db.tables.pro_login_codes.length, 1);
    const stored = JSON.stringify(db.tables.pro_login_codes[0]);
    assert.ok(!stored.includes(code), "the code itself is in the table");
    assert.equal(db.tables.pro_login_codes[0].code_hash, hashToken(`${EMAIL}:${code}`));
  });

  test("the right code works once, and leaves no code behind", async () => {
    const { db, accounts } = setup();
    const code = await accounts.issueCode(EMAIL);
    assert.equal(await accounts.verifyCode(EMAIL, code), "ok");
    assert.equal(db.tables.pro_login_codes.length, 0);
    assert.equal(await accounts.verifyCode(EMAIL, code), "expired");
  });

  test("a code for one address does not open another", async () => {
    const { accounts } = setup();
    const code = await accounts.issueCode(EMAIL);
    assert.equal(await accounts.verifyCode("someone.else@example.com", code), "expired");
    assert.equal(await accounts.verifyCode(EMAIL, code), "ok");
  });

  test("stops working after ten minutes", async () => {
    const { accounts, advance } = setup();
    const code = await accounts.issueCode(EMAIL);
    advance(ACCOUNT_LIMITS.codeMinutes - 1);
    const other = code === "000000" ? "000001" : "000000";
    assert.equal(await accounts.verifyCode(EMAIL, other), "wrong");
    advance(1);
    assert.equal(await accounts.verifyCode(EMAIL, code), "expired");
  });

  test("stops working after five wrong tries, even for the right code", async () => {
    const { accounts } = setup();
    const code = await accounts.issueCode(EMAIL);
    const wrong = code === "111111" ? "222222" : "111111";
    for (let i = 0; i < ACCOUNT_LIMITS.codeAttempts; i += 1) {
      assert.equal(await accounts.verifyCode(EMAIL, wrong), "wrong");
    }
    assert.equal(await accounts.verifyCode(EMAIL, code), "expired");
  });

  test("asking again kills the code that was sent before", async () => {
    const { db, accounts } = setup();
    const first = await accounts.issueCode(EMAIL);
    const second = await accounts.issueCode(EMAIL);
    assert.equal(db.tables.pro_login_codes.length, 1);
    if (first !== second) assert.equal(await accounts.verifyCode(EMAIL, first), "wrong");
    assert.equal(await accounts.verifyCode(EMAIL, second), "ok");
  });

  // Two tabs, or a double tap on a slow line: each request removes the old
  // code before either has written its own, so two codes are live and two
  // emails arrive, in either order.
  for (const which of [0, 1] as const) {
    test(`two requests at the same instant: the ${which === 0 ? "first" : "second"} code works, and using it ends the other`, async () => {
      const { db, accounts } = setup();
      const codes = await Promise.all([accounts.issueCode(EMAIL), accounts.issueCode(EMAIL)]);
      assert.equal(db.tables.pro_login_codes.length, 2, "the race this test is about did not happen");
      assert.equal(await accounts.verifyCode(EMAIL, codes[which]), "ok");
      assert.equal(db.tables.pro_login_codes.length, 0);
      assert.equal(await accounts.verifyCode(EMAIL, codes[1 - which]), "expired");
    });
  }

  // The two codes typed at the same instant, in two tabs. The second request
  // is run to its end at a chosen point inside the first, which is what a
  // database sees when two requests overlap.
  for (const point of ["before the first has taken its code", "after it has, before it clears up"] as const) {
    test(`two live codes checked at once let one request in, not two (${point})`, async () => {
      const { db, accounts } = setup();
      const codes = await Promise.all([accounts.issueCode(EMAIL), accounts.issueCode(EMAIL)]);
      assert.equal(db.tables.pro_login_codes.length, 2);

      let second: string | null = null;
      const runSecond = async () => {
        if (second === null) {
          second = "running";
          second = await accounts.verifyCode(EMAIL, codes[1]);
        }
      };
      const overlapping = makeAccounts(
        {
          ...db,
          patch: async (table, filter, body, select) => {
            if (point.startsWith("before") && "used_at" in body) await runSecond();
            return db.patch(table, filter, body, select);
          },
          remove: async (table, filter) => {
            if (point.startsWith("after") && table === "pro_login_codes") await runSecond();
            return db.remove(table, filter);
          },
        },
        () => new Date("2026-12-07T08:00:00.000Z"),
      );
      const first = await overlapping.verifyCode(EMAIL, codes[0]);

      assert.notEqual(second, null, "the second request never ran");
      assert.deepEqual([first, second].sort(), ["expired", "ok"]);
      assert.equal(db.tables.pro_login_codes.filter((r) => r.used_at === null).length, 0);
    });
  }

  test("a code issued while another is being checked is left alone", async () => {
    const { db, accounts } = setup();
    const old = await accounts.issueCode(EMAIL);
    let fresh = "";
    const overlapping = makeAccounts(
      {
        ...db,
        patch: async (table, filter, body, select) => {
          // Between the check and the claim, a row for the same address
          // appears that this call never saw.
          if ("used_at" in body && !fresh) {
            fresh = "000000";
            await db.insert("pro_login_codes", {
              email: EMAIL,
              code_hash: "not-a-real-hash",
              created_at: "2026-12-07T08:00:01.000Z",
              expires_at: "2026-12-07T08:10:01.000Z",
            });
          }
          return db.patch(table, filter, body, select);
        },
        // The clean-up after a sign-in is not what this test is about.
        remove: async () => 0,
      },
      () => new Date("2026-12-07T08:00:00.000Z"),
    );
    assert.equal(await overlapping.verifyCode(EMAIL, old), "ok");
    const rows = db.tables.pro_login_codes;
    assert.equal(rows.length, 2);
    assert.equal(rows.filter((r) => r.used_at === null).length, 1, "the code it never saw was taken too");
  });

  test("two live codes share the five tries: they do not make ten", async () => {
    const { db, accounts } = setup();
    const codes = await Promise.all([accounts.issueCode(EMAIL), accounts.issueCode(EMAIL)]);
    assert.equal(db.tables.pro_login_codes.length, 2);
    const wrong = ["000000", "000001", "000002", "000003", "000004", "000005", "000006"].filter((c) => !codes.includes(c));
    for (let i = 0; i < 5; i += 1) assert.equal(await accounts.verifyCode(EMAIL, wrong[i]), "wrong");
    assert.equal(await accounts.verifyCode(EMAIL, codes[0]), "expired");
    assert.equal(await accounts.verifyCode(EMAIL, codes[1]), "expired");
  });

  test("a code nobody used is swept a day after it ran out, by the next request from anyone", async () => {
    const { db, accounts, advance } = setup();
    await accounts.issueCode("never.came.back@example.com");
    advance(ACCOUNT_LIMITS.codeMinutes + 23 * 60);
    await accounts.issueCode(EMAIL);
    assert.equal(db.tables.pro_login_codes.length, 2, "not yet a day past its end");
    advance(61);
    await accounts.issueCode(EMAIL);
    assert.deepEqual(
      db.tables.pro_login_codes.map((r) => r.email),
      [EMAIL],
    );
  });

  test("a try is spent before the code is compared: two requests cannot share one", async () => {
    const { db, accounts } = setup();
    await accounts.issueCode(EMAIL);
    // Someone else spends a try between this request's read and its update.
    const select = db.select.bind(db);
    db.select = (async (table: string, query: string) => {
      const rows = await select(table, query);
      if (table === "pro_login_codes") db.tables.pro_login_codes[0].attempts = 1;
      return rows;
    }) as typeof db.select;
    assert.equal(await accounts.verifyCode(EMAIL, "000000"), "wrong");
    assert.equal(db.tables.pro_login_codes[0].attempts, 1, "the raced request must not have written");
  });
});

describe("signing in", () => {
  test("makes the account the first time and finds it the next", async () => {
    const { db, accounts } = setup();
    const first = await accounts.signIn(EMAIL);
    const second = await accounts.signIn(EMAIL);
    assert.equal(db.tables.pro_users.length, 1);
    assert.equal(first.user.id, second.user.id);
    assert.equal(db.tables.pro_users[0].disclosure_version, ACCOUNT_DISCLOSURE_VERSION);
    assert.equal(db.tables.pro_sessions.length, 2);
  });

  test("the cookie's token is random, long, and stored only as a hash", async () => {
    const { db, accounts } = setup();
    const a = await accounts.signIn(EMAIL);
    const b = await accounts.signIn(EMAIL);
    assert.notEqual(a.token, b.token);
    assert.ok(a.token.length >= 43);
    assert.ok(!JSON.stringify(db.tables.pro_sessions).includes(a.token));
    assert.equal(a.maxAgeSeconds, ACCOUNT_LIMITS.sessionDays * 86_400);
  });

  test("a session opens the account until it is ended or runs out", async () => {
    const { accounts, advance } = setup();
    const { token, user } = await accounts.signIn(EMAIL);
    assert.deepEqual(await accounts.readSession(token), user);
    assert.equal(await accounts.readSession(null), null);
    assert.equal(await accounts.readSession("not-a-token"), null);
    assert.equal(await accounts.readSession(`${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`), null);

    await accounts.endSession(token);
    assert.equal(await accounts.readSession(token), null);

    const again = await accounts.signIn(EMAIL);
    advance(ACCOUNT_LIMITS.sessionDays * 24 * 60 + 1);
    assert.equal(await accounts.readSession(again.token), null);
  });

  test("an account nobody signed in to for 24 months is deleted with everything in it, at the next sign-in by anyone", async () => {
    const { db, accounts, advance } = setup();
    const { user: gone } = await accounts.signIn("left.long.ago@example.com");
    await accounts.saveApplications(gone.id, [app("old-1")]);
    advance((ACCOUNT_LIMITS.unusedDays - 1) * 24 * 60);
    await accounts.signIn(EMAIL);
    assert.equal(db.tables.pro_users.length, 2, "a day short of the period: kept");
    advance(2 * 24 * 60);
    const { user: here } = await accounts.signIn(EMAIL);
    assert.deepEqual(db.tables.pro_users.map((r) => r.email), [EMAIL]);
    assert.equal(db.tables.pro_applications.length, 0);
    assert.ok(db.tables.pro_sessions.every((s) => s.user_id === here.id));
  });

  test("someone who comes back after 24 months is not swept by their own sign-in", async () => {
    const { db, accounts, advance } = setup();
    const { user } = await accounts.signIn(EMAIL);
    await accounts.saveApplications(user.id, [app("kept-1")]);
    advance((ACCOUNT_LIMITS.unusedDays + 30) * 24 * 60);
    const again = await accounts.signIn(EMAIL);
    assert.equal(again.user.id, user.id);
    assert.equal(db.tables.pro_applications.length, 1);
  });

  test("signing in clears this person's sessions that have run out", async () => {
    const { db, accounts, advance } = setup();
    await accounts.signIn(EMAIL);
    advance(ACCOUNT_LIMITS.sessionDays * 24 * 60 + 1);
    await accounts.signIn(EMAIL);
    assert.equal(db.tables.pro_sessions.length, 1);
  });
});

describe("the account's applications", () => {
  test("a saved application comes back as the browser saved it", async () => {
    const { accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    const record = app("a1");
    const { accepted, list } = await accounts.saveApplications(user.id, [record]);
    assert.deepEqual(accepted, ["a1"]);
    assert.equal(list.length, 1);
    assert.equal(list[0].id, "a1");
    assert.equal(list[0].title, record.title);
    assert.equal(list[0].jobText, record.jobText);
    assert.equal(list[0].changes, 3);
    assert.equal(list[0].createdAt, record.createdAt);
    assert.equal(list[0].cv.personal.firstName, "Amina");
    assert.deepEqual(list[0].cv.experience, record.cv.experience);
  });

  test("a photo never reaches the database, whatever the browser sends", async () => {
    const { db, accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    const record = app("a1");
    const withPhoto = { ...record, cv: { ...record.cv, personal: { ...record.cv.personal, photo: PHOTO } } };
    await accounts.saveApplications(user.id, [withPhoto]);
    assert.ok(!JSON.stringify(db.tables.pro_applications).includes("data:image"));
  });

  test("anything that is not exactly our record is skipped, and the rest is kept", async () => {
    const { accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    const good = app("a1");
    const { accepted, list } = await accounts.saveApplications(user.id, [
      null,
      "text",
      { ...good, id: "" },
      { ...good, id: "bad id, with (things)" },
      { ...good, id: "a2", title: "  two   spaces " },
      { ...good, id: "a3", jobText: "x".repeat(12_001) },
      { ...good, id: "a4", cv: { personal: {} } },
      good,
      good,
    ]);
    assert.deepEqual(accepted, ["a1"]);
    assert.deepEqual(list.map((a) => a.id), ["a1"]);
    assert.deepEqual((await accounts.saveApplications(user.id, "not a list")).accepted, []);
  });

  test("a CV too large to be a CV is refused", async () => {
    const { accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    const huge = app("a1", 0, { cv: cv({ summary: "x".repeat(ACCOUNT_LIMITS.cvBytes) }) });
    assert.deepEqual((await accounts.saveApplications(user.id, [huge])).accepted, []);
  });

  test("sending a record twice changes nothing: a rename made elsewhere survives", async () => {
    const { accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    await accounts.saveApplications(user.id, [app("a1")]);
    assert.equal(await accounts.renameApplication(user.id, "a1", "  Finance Manager, ADNOC  "), true);
    const { accepted, list } = await accounts.saveApplications(user.id, [app("a1")]);
    assert.deepEqual(accepted, ["a1"]);
    assert.equal(list.length, 1);
    assert.equal(list[0].title, "Finance Manager, ADNOC");
  });

  test("the list is newest first and keeps the latest 30", async () => {
    const { db, accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    for (let batch = 0; batch < 3; batch += 1) {
      const records = Array.from({ length: 12 }, (_, i) => app(`a${batch * 12 + i}`, batch * 12 + i));
      await accounts.saveApplications(user.id, records);
    }
    const list = await accounts.listApplications(user.id);
    assert.equal(list.length, ACCOUNT_LIMITS.applications);
    assert.equal(db.tables.pro_applications.length, ACCOUNT_LIMITS.applications);
    assert.equal(list[0].id, "a35");
    assert.equal(list[list.length - 1].id, "a6");
  });

  test("no more than 12 records are taken from one request", async () => {
    const { accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    const records = Array.from({ length: 20 }, (_, i) => app(`a${i}`, i));
    assert.equal((await accounts.saveApplications(user.id, records)).accepted.length, ACCOUNT_LIMITS.uploadBatch);
  });

  test("rename and delete reach only this person's records", async () => {
    const { accounts } = setup();
    const amina = (await accounts.signIn(EMAIL)).user;
    const omar = (await accounts.signIn("omar@example.com")).user;
    await accounts.saveApplications(amina.id, [app("a1")]);
    await accounts.saveApplications(omar.id, [app("a1"), app("b1", 1)]);

    assert.equal(await accounts.renameApplication(omar.id, "a1", "Omar's"), true);
    assert.equal((await accounts.listApplications(amina.id))[0].title, "Job a1");
    assert.equal(await accounts.deleteApplication(amina.id, "b1"), false);
    assert.equal(await accounts.deleteApplication(omar.id, "b1"), true);
    assert.equal((await accounts.listApplications(omar.id)).length, 1);
    assert.equal(await accounts.renameApplication(amina.id, "nope", "x"), false);
    assert.equal(await accounts.renameApplication(amina.id, "a1", 7), false);
    assert.equal(await accounts.deleteApplication(amina.id, "a1,b1"), false);
  });

  test("a row the parser cannot read is left out of the list, not passed on", async () => {
    const { db, accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    await accounts.saveApplications(user.id, [app("a1"), app("a2", 1)]);
    db.tables.pro_applications[0].cv = { broken: true };
    assert.deepEqual((await accounts.listApplications(user.id)).map((a) => a.id), ["a2"]);
  });
});

describe("credits", () => {
  test("the balance is the sum of the ledger, and nothing in the app writes to it yet", async () => {
    const { db, accounts } = setup();
    const { user } = await accounts.signIn(EMAIL);
    assert.equal(await accounts.creditBalance(user.id), 0);
    db.tables.pro_credit_ledger.push(
      { user_id: user.id, delta: 3, reason: "purchase" },
      { user_id: user.id, delta: -1, reason: "pack" },
      { user_id: "someone-else", delta: 10, reason: "purchase" },
    );
    assert.equal(await accounts.creditBalance(user.id), 2);

    const read = (...p: string[]) => readSource(...p);
    for (const file of [["lib", "server", "account.ts"], ["lib", "server", "accountHttp.ts"]]) {
      assert.doesNotMatch(read(...file), /(insert|upsert|insertNew|patch)[^\n]*pro_credit_ledger/, file.join("/"));
    }
  });
});

describe("deleting the account", () => {
  test("removes the person, their sessions, applications, credit lines and any waiting code", async () => {
    const { db, accounts } = setup();
    const amina = await accounts.signIn(EMAIL);
    const omar = await accounts.signIn("omar@example.com");
    await accounts.saveApplications(amina.user.id, [app("a1"), app("a2", 1)]);
    await accounts.saveApplications(omar.user.id, [app("o1")]);
    db.tables.pro_credit_ledger.push({ user_id: amina.user.id, delta: 3, reason: "purchase" });
    await accounts.issueCode(EMAIL);

    await accounts.deleteAccount(amina.user);

    assert.equal(await accounts.readSession(amina.token), null);
    assert.ok(!JSON.stringify(db.tables).includes(amina.user.id));
    assert.ok(!JSON.stringify(db.tables.pro_users).includes(EMAIL));
    assert.equal(db.tables.pro_login_codes.length, 0);
    // The other person is untouched.
    assert.deepEqual(await accounts.readSession(omar.token), omar.user);
    assert.equal((await accounts.listApplications(omar.user.id)).length, 1);
  });
});

describe("the routes' shared pieces", () => {
  const request = (headers: Record<string, string>) => new Request("https://app.makemycv.ae/api/account", { headers });

  test("the session token is read from the cookie header by name", () => {
    assert.equal(sessionToken(request({})), null);
    assert.equal(sessionToken(request({ cookie: "mmcv_consent=granted; mmcv_session=abc; other=1" })), "abc");
    assert.equal(sessionToken(request({ cookie: "xmmcv_session=abc" })), null);
    assert.equal(sessionToken(request({ cookie: "mmcv_session=" })), null);
  });

  test("a change is accepted only from this app's own pages", () => {
    assert.equal(sameOrigin(request({ origin: "https://app.makemycv.ae", host: "app.makemycv.ae" })), true);
    assert.equal(sameOrigin(request({ origin: "http://localhost:3220", host: "localhost:3220" })), true);
    // The marketing site is "same site" to a browser, so SameSite alone would let it through.
    assert.equal(sameOrigin(request({ origin: "https://www.makemycv.ae", host: "app.makemycv.ae" })), false);
    assert.equal(sameOrigin(request({ origin: "https://evil.example", host: "app.makemycv.ae" })), false);
    assert.equal(sameOrigin(request({ host: "app.makemycv.ae" })), false);
    assert.equal(sameOrigin(request({ origin: "null", host: "app.makemycv.ae" })), false);
  });

  test("a failed request is logged without the address that was in its path", async () => {
    const { db, accounts } = setup();
    db.failNext();
    let line = "";
    try {
      await accounts.issueCode(EMAIL);
    } catch (err) {
      assert.match((err as Error).message, /someone%40example\.com/, "the stand-in error should carry an address");
      line = describeAccountError(err);
    }
    assert.equal(line, "Supabase DELETE pro_login_codes 503");
    assert.equal(describeAccountError(new Error("Resend → 422 {\"to\":\"a@b.c\"}")), "Resend 422");
    assert.equal(describeAccountError(new TypeError("fetch failed for a@b.c")), "TypeError");
    assert.equal(describeAccountError("a@b.c"), "unknown");
  });

  test("every account route answers 404 first with the switch off, and logs only through the safe line", () => {
    const read = (...p: string[]) => readSource(...p);
    const routes = [
      ["route.ts"],
      ["code", "route.ts"],
      ["verify", "route.ts"],
      ["sign-out", "route.ts"],
      ["applications", "route.ts"],
      ["applications", "[id]", "route.ts"],
    ];
    for (const route of routes) {
      const src = read("app", "api", "account", ...route);
      const handlers = src.match(/export async function (GET|POST|PATCH|DELETE)\([^)]*\) \{\n([^\n]*)/g) ?? [];
      assert.ok(handlers.length > 0, route.join("/"));
      for (const handler of handlers) {
        assert.match(handler, /\{\n {2}if \(!PRO_ACCOUNTS_ON\) return notFound\(\);$/, `${route.join("/")}: ${handler}`);
      }
      assert.doesNotMatch(src, /logRouteError|console\./, route.join("/"));
      // Everything that changes something checks where the request came from.
      if (/export async function (POST|PATCH|DELETE)/.test(src)) assert.match(src, /sameOrigin\(request\)/);
    }
    const http = read("lib", "server", "accountHttp.ts");
    assert.match(http, /httpOnly: true,\s*secure: true,\s*sameSite: "lax"/);
    assert.equal((http.match(/console\./g) ?? []).length, 1);
  });
});
