/**
 * Pro accounts, browser side (lib/account/store.ts).
 *
 * `fetch` is replaced by a function that answers from the real server rules
 * (lib/server/account.ts over the in-memory database), so what is tested is
 * the browser store against the server it will meet, minus HTTP. A map stands
 * in for localStorage, as in applications.test.ts.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { APPLICATIONS_KEY, createApplication, loadApplications, saveApplication, type SavedApplication } from "../applications";
import { makeAccounts, type AccountUser } from "../server/account";
import { makeTestDb } from "../server/accountTestDb";
import type { CvData } from "../types/cv";
import {
  deleteAccount,
  forgetSession,
  getAccountView,
  removeFromAccount,
  renameInAccount,
  recheckAccount,
  requestCode,
  resetAccountStoreForTests,
  sendToAccount,
  setDeviceListener,
  signOut,
  startAccount,
  subscribeAccount,
  syncDeviceApplications,
  verifyCode,
} from "./store";
import { SIGN_OUT_PENDING_KEY } from "./pendingSignOut";

const EMAIL = "amina@example.com";

const cv: CvData = {
  personal: { firstName: "Amina", lastName: "Khan", headline: "Accountant", email: EMAIL, phone: "", location: "Dubai", website: "", linkedin: "", summary: "" },
  experience: [],
  education: [],
  skills: [{ id: "s1", name: "VAT Returns" }],
  languages: [],
  certifications: [],
  projects: [],
  settings: { templateId: "modern", accentColor: "#0F766E" },
};

const app = (id: string, minute = 0): SavedApplication =>
  createApplication({ id, now: new Date(Date.UTC(2026, 11, 6, 9, minute)), title: `Job ${id}`, jobText: "The ad.", changes: 2, cv });

/* ─── The stand-ins ───────────────────────────────────────────────────────── */

type Server = {
  db: ReturnType<typeof makeTestDb>;
  accounts: ReturnType<typeof makeAccounts>;
  /** The session cookie this "browser" holds. */
  cookie: string | null;
  /** The last code that was "emailed". */
  code: string | null;
  requests: string[];
  /** What the next request does instead of being answered. */
  next: "offline" | "off" | "broken" | null;
  /** Refuse these ids, as the server would a record it cannot read. */
  refuse: Set<string>;
};

function installServer(): Server {
  const db = makeTestDb();
  const server: Server = { db, accounts: makeAccounts(db), cookie: null, code: null, requests: [], next: null, refuse: new Set() };
  const reply = (status: number, body: unknown) =>
    ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

  (globalThis as { fetch: unknown }).fetch = async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    server.requests.push(`${method} ${input}`);
    const mode = server.next;
    server.next = null;
    if (mode === "offline") throw new TypeError("fetch failed");
    if (mode === "off") return reply(404, { error: "not_found" });
    if (mode === "broken") return reply(500, { error: "server_error" });

    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    const user: AccountUser | null = await server.accounts.readSession(server.cookie);
    const { accounts } = server;

    if (input === "/api/account/code" && method === "POST") {
      server.code = await accounts.issueCode(String(body.email));
      return reply(200, { ok: true });
    }
    if (input === "/api/account/verify" && method === "POST") {
      const verdict = await accounts.verifyCode(String(body.email), String(body.code));
      if (verdict !== "ok") return reply(400, { error: verdict === "wrong" ? "wrong_code" : "expired_code" });
      const session = await accounts.signIn(String(body.email));
      server.cookie = session.token;
      return reply(200, { signedIn: true, email: session.user.email, credits: 0 });
    }
    if (input === "/api/account" && method === "GET") {
      return reply(200, user ? { signedIn: true, email: user.email, credits: 0 } : { signedIn: false });
    }
    if (input === "/api/account/sign-out" && method === "POST") {
      await accounts.endSession(server.cookie);
      server.cookie = null;
      return reply(200, { ok: true });
    }
    if (!user) return reply(401, { error: "signed_out" });
    if (input === "/api/account" && method === "DELETE") {
      await accounts.deleteAccount(user);
      server.cookie = null;
      return reply(200, { ok: true });
    }
    if (input === "/api/account/applications" && method === "GET") {
      return reply(200, { applications: await accounts.listApplications(user.id) });
    }
    if (input === "/api/account/applications" && method === "POST") {
      const records = (body.records as SavedApplication[]).filter((r) => !server.refuse.has(r.id));
      const { accepted, list } = await accounts.saveApplications(user.id, records);
      return reply(200, { accepted, applications: list });
    }
    const one = /^\/api\/account\/applications\/([^/]+)$/.exec(input);
    if (one && method === "PATCH") return reply(200, { found: await accounts.renameApplication(user.id, one[1], body.title) });
    if (one && method === "DELETE") return reply(200, { found: await accounts.deleteApplication(user.id, one[1]) });
    return reply(404, { error: "not_found" });
  };
  return server;
}

function installStorage(refuseWrites = false): Map<string, string> {
  const map = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (refuseWrites) throw new Error("QuotaExceededError");
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
  return map;
}

/** Lets every promise the store started run to its end. */
const settle = async () => {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
};

/** A signed-in store, by the same two steps a person takes. */
async function signIn(server: Server): Promise<void> {
  assert.equal(await requestCode(EMAIL), null);
  assert.equal(await verifyCode(EMAIL, server.code ?? ""), null);
}

const realFetch = globalThis.fetch;
let server: Server;
let stored: Map<string, string>;

beforeEach(() => {
  resetAccountStoreForTests();
  stored = installStorage();
  server = installServer();
  // The store's "am I in a browser" check.
  (globalThis as { window?: unknown }).window = globalThis;
});

afterEach(() => {
  (globalThis as { fetch: unknown }).fetch = realFetch;
  delete (globalThis as { localStorage?: unknown }).localStorage;
  delete (globalThis as { window?: unknown }).window;
});

describe("finding out who is signed in", () => {
  test("asks once, however many screens mount", async () => {
    startAccount();
    startAccount();
    await settle();
    assert.deepEqual(server.requests, ["GET /api/account"]);
    assert.equal(getAccountView().status, "out");
  });

  test("with the feature off on the server, or no connection, accounts are simply not there", async () => {
    server.next = "off";
    startAccount();
    await settle();
    assert.equal(getAccountView().status, "unavailable");

    resetAccountStoreForTests();
    server.next = "offline";
    startAccount();
    await settle();
    assert.equal(getAccountView().status, "unavailable");
  });

  test("a browser that is already signed in loads the account's list", async () => {
    await signIn(server);
    await server.accounts.saveApplications((await server.accounts.readSession(server.cookie))!.id, [app("a1")]);
    resetAccountStoreForTests();

    startAccount();
    await settle();
    const view = getAccountView();
    assert.equal(view.status, "in");
    assert.equal(view.email, EMAIL);
    assert.deepEqual(view.applications.map((a) => a.id), ["a1"]);
  });
});

describe("signed in or out in another tab", () => {
  test("the page that thought nobody was signed in finds out, with the applications of the account", async () => {
    await signIn(server);
    await server.accounts.saveApplications((await server.accounts.readSession(server.cookie))!.id, [app("a1")]);
    const cookie = server.cookie;
    server.cookie = null;
    resetAccountStoreForTests();
    startAccount();
    await settle();
    assert.equal(getAccountView().status, "out");
    server.cookie = cookie;
    await recheckAccount();
    assert.deepEqual([getAccountView().status, getAccountView().email, getAccountView().applications.map((a) => a.id)], ["in", EMAIL, ["a1"]]);
    server.cookie = null;
    await recheckAccount();
    assert.deepEqual([getAccountView().status, getAccountView().email, getAccountView().applications], ["out", null, []]);
  });

  test("SOMEBODY ELSE signed in in the other tab: this page shows them, never the first person's name or list", async () => {
    await signIn(server);
    await server.accounts.saveApplications((await server.accounts.readSession(server.cookie))!.id, [app("a1")]);
    resetAccountStoreForTests();
    startAccount();
    await settle();
    assert.equal(getAccountView().applications.length, 1);
    const seen: string[] = [];
    const stop = subscribeAccount(() => seen.push(`${getAccountView().email} ${getAccountView().applications.length}`));
    const other = "bilal@example.com";
    server.cookie = (await server.accounts.signIn(other)).token;
    seen.length = 0;
    await recheckAccount();
    stop();
    assert.deepEqual([getAccountView().status, getAccountView().email, getAccountView().applications], ["in", other, []]);
    assert.ok(!seen.includes(`${other} 1`), "the first person's list was never shown under the second name");
  });

  test("a page whose first question got no answer finds out later", async () => {
    await signIn(server);
    resetAccountStoreForTests();
    server.next = "offline";
    startAccount();
    await settle();
    assert.equal(getAccountView().status, "unavailable");
    await recheckAccount();
    assert.deepEqual([getAccountView().status, getAccountView().email], ["in", EMAIL]);
  });

  test("no answer changes nothing, and nothing is asked before the first answer or while a sign-out waits", async () => {
    await recheckAccount();
    assert.deepEqual(server.requests, []);
    await signIn(server);
    server.next = "offline";
    await recheckAccount();
    assert.equal(getAccountView().status, "in");
    server.next = "offline";
    await signOut();
    const asked = server.requests.length;
    await recheckAccount();
    assert.equal(server.requests.length, asked);
    assert.equal(getAccountView().status, "out");
  });
});

describe("signing in", () => {
  test("a wrong code is named, and the person stays signed out", async () => {
    assert.equal(await requestCode(EMAIL), null);
    const wrong = server.code === "000000" ? "000001" : "000000";
    assert.equal(await verifyCode(EMAIL, wrong), "wrong_code");
    assert.notEqual(getAccountView().status, "in");
    assert.equal(getAccountView().busy, null);
  });

  test("a failed request names why, in the store's own words", async () => {
    server.next = "offline";
    assert.equal(await requestCode(EMAIL), "offline");
    server.next = "broken";
    assert.equal(await requestCode(EMAIL), "server_error");
    server.next = "off";
    assert.equal(await requestCode(EMAIL), "unavailable");
  });

  test("every subscriber hears each change", async () => {
    let heard = 0;
    const stop = subscribeAccount(() => {
      heard += 1;
    });
    await signIn(server);
    assert.ok(heard >= 3);
    stop();
    const before = heard;
    await signOut();
    assert.equal(heard, before);
  });
});

describe("what was saved in this browser moves to the account", () => {
  test("at sign-in: every record goes up, leaves the browser, and the person is told how many", async () => {
    saveApplication(app("a1", 1));
    saveApplication(app("a2", 2));
    let deviceChanged = 0;
    setDeviceListener(() => {
      deviceChanged += 1;
    });

    await signIn(server);

    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a2", "a1"]);
    assert.deepEqual(loadApplications(), []);
    assert.equal(localStorage.getItem(APPLICATIONS_KEY), null);
    assert.deepEqual(getAccountView().notice, { kind: "moved", count: 2 });
    assert.ok(deviceChanged >= 1, "the screen showing the browser's list was not told");
  });

  test("a record the account does not take stays in the browser", async () => {
    saveApplication(app("a1", 1));
    saveApplication(app("a2", 2));
    server.refuse.add("a2");

    await signIn(server);

    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a1"]);
    assert.deepEqual(loadApplications().map((a) => a.id), ["a2"]);
    assert.deepEqual(getAccountView().notice, { kind: "moved", count: 1 });
    // It does not keep sending the one that was refused.
    assert.equal(server.requests.filter((r) => r === "POST /api/account/applications").length, 2);
  });

  test("when the account cannot be reached nothing leaves the browser, and the person is told", async () => {
    await signIn(server);
    saveApplication(app("a1"));
    server.next = "offline";

    await syncDeviceApplications();

    assert.deepEqual(loadApplications().map((a) => a.id), ["a1"]);
    assert.deepEqual(getAccountView().applications, []);
    assert.deepEqual(getAccountView().notice, { kind: "not_saved" });

    // The next run picks it up.
    await syncDeviceApplications();
    assert.deepEqual(loadApplications(), []);
    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a1"]);
  });

  test("signed out, nothing is sent anywhere", async () => {
    saveApplication(app("a1"));
    await syncDeviceApplications();
    await sendToAccount(app("a2"));
    assert.deepEqual(server.requests, []);
    assert.equal(loadApplications().length, 1);
  });

  test("a save that arrives during a run is sent by a second run straight after", async () => {
    await signIn(server);
    saveApplication(app("a1", 1));
    const first = syncDeviceApplications();
    saveApplication(app("a2", 2));
    const second = syncDeviceApplications();
    await Promise.all([first, second]);
    assert.deepEqual(loadApplications(), []);
    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a2", "a1"]);
  });

  test("a browser that cannot store anything sends the record straight to the account", async () => {
    await signIn(server);
    installStorage(true);
    assert.equal(saveApplication(app("a1")).saved, false);

    const sending = sendToAccount(app("a1"));
    // Shown at once, before the server has answered.
    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a1"]);
    await sending;
    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a1"]);
    assert.equal(server.db.tables.pro_applications.length, 1);
  });

  test("and takes it back out of the list if the account could not be reached", async () => {
    await signIn(server);
    server.next = "broken";
    await sendToAccount(app("a1"));
    assert.deepEqual(getAccountView().applications, []);
    assert.deepEqual(getAccountView().notice, { kind: "not_saved" });
  });
});

describe("rename and delete in the account", () => {
  test("change the list at once and the account after", async () => {
    saveApplication(app("a1", 1));
    saveApplication(app("a2", 2));
    await signIn(server);

    renameInAccount("a1", "  Finance   Manager ");
    assert.equal(getAccountView().applications.find((a) => a.id === "a1")?.title, "Finance Manager");
    assert.equal(removeFromAccount("a2"), true);
    assert.deepEqual(getAccountView().applications.map((a) => a.id), ["a1"]);
    await settle();

    const rows = server.db.tables.pro_applications;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, "Finance Manager");
  });

  test("a record the account does not hold is left alone, with no request made", async () => {
    await signIn(server);
    const before = server.requests.length;
    renameInAccount("nope", "x");
    assert.equal(removeFromAccount("nope"), false);
    await settle();
    assert.equal(server.requests.length, before);
  });

  test("a session that ended somewhere else signs this browser out quietly", async () => {
    saveApplication(app("a1"));
    await signIn(server);
    await server.accounts.endSession(server.cookie);

    assert.equal(removeFromAccount("a1"), true);
    await settle();
    const view = getAccountView();
    assert.equal(view.status, "out");
    assert.deepEqual(view.applications, []);
    assert.equal(view.email, null);
  });
});

describe("leaving", () => {
  test("sign out ends the session and empties the list in memory; the account keeps its records", async () => {
    saveApplication(app("a1"));
    await signIn(server);
    await signOut();

    const view = getAccountView();
    assert.equal(view.status, "out");
    assert.equal(view.email, null);
    assert.deepEqual(view.applications, []);
    assert.equal(server.db.tables.pro_sessions.length, 0);
    assert.equal(server.db.tables.pro_applications.length, 1);
    assert.deepEqual(loadApplications(), []);
  });

  test("this browser ends up signed out even when the server cannot be reached, and the person is told", async () => {
    await signIn(server);
    server.next = "offline";
    await signOut();
    assert.equal(getAccountView().status, "out");
    assert.deepEqual(getAccountView().notice, { kind: "sign_out_pending" });
    // The cookie is still in the browser, so the intention is written down.
    assert.notEqual(server.cookie, null);
    assert.equal(stored.get(SIGN_OUT_PENDING_KEY), "1");
  });

  test("a sign-out that reached the server leaves nothing written down", async () => {
    await signIn(server);
    await signOut();
    assert.equal(getAccountView().notice, null);
    assert.equal(stored.has(SIGN_OUT_PENDING_KEY), false);
  });

  test("the next page that opens finishes a sign-out the server never heard, before it asks who is signed in", async () => {
    saveApplication(app("a1"));
    await signIn(server);
    server.next = "offline";
    await signOut();

    // A reload, online again. The old cookie would still sign the last person in.
    resetAccountStoreForTests();
    server.requests.length = 0;
    startAccount();
    await settle();

    assert.deepEqual(server.requests, ["POST /api/account/sign-out", "GET /api/account"]);
    assert.equal(getAccountView().status, "out");
    assert.equal(getAccountView().email, null);
    assert.deepEqual(getAccountView().applications, []);
    assert.equal(server.db.tables.pro_sessions.length, 0);
    assert.equal(stored.has(SIGN_OUT_PENDING_KEY), false);
  });

  test("and while the server still cannot be reached, that page shows no account at all", async () => {
    await signIn(server);
    server.next = "offline";
    await signOut();

    resetAccountStoreForTests();
    server.requests.length = 0;
    server.next = "offline";
    startAccount();
    await settle();

    // It never asked who is signed in: the answer would have been the last person.
    assert.deepEqual(server.requests, ["POST /api/account/sign-out"]);
    assert.equal(getAccountView().status, "unavailable");
    assert.equal(getAccountView().email, null);
    assert.equal(stored.get(SIGN_OUT_PENDING_KEY), "1");
  });

  test("signing in again crosses the old sign-out out, so the new session is not ended by it", async () => {
    await signIn(server);
    server.next = "offline";
    await signOut();
    await signIn(server);
    assert.equal(stored.has(SIGN_OUT_PENDING_KEY), false);

    resetAccountStoreForTests();
    server.requests.length = 0;
    startAccount();
    await settle();
    assert.deepEqual(server.requests.slice(0, 1), ["GET /api/account"]);
    assert.equal(getAccountView().status, "in");
  });

  test("delete removes everything on the server; a failure leaves the person signed in and says so", async () => {
    saveApplication(app("a1"));
    await signIn(server);

    server.next = "broken";
    assert.equal(await deleteAccount(), "server_error");
    assert.equal(getAccountView().status, "in");
    assert.equal(getAccountView().busy, null);

    assert.equal(await deleteAccount(), null);
    assert.equal(getAccountView().status, "out");
    assert.equal(server.db.tables.pro_users.length, 0);
    assert.equal(server.db.tables.pro_applications.length, 0);
  });

  test("Start a new CV ends the session even on a page that never asked who was signed in", async () => {
    await signIn(server);
    resetAccountStoreForTests();
    assert.equal(getAccountView().status, "unknown");

    forgetSession();
    await settle();
    assert.deepEqual(server.requests.slice(-1), ["POST /api/account/sign-out"]);
    assert.equal(server.db.tables.pro_sessions.length, 0);
    assert.equal(stored.has(SIGN_OUT_PENDING_KEY), false);
  });

  test("Start a new CV with no connection: the next person online does not find the last one signed in", async () => {
    await signIn(server);
    server.next = "offline";
    forgetSession();
    await settle();
    assert.equal(getAccountView().status, "out");
    assert.equal(server.db.tables.pro_sessions.length, 1);
    assert.equal(stored.get(SIGN_OUT_PENDING_KEY), "1");

    resetAccountStoreForTests();
    startAccount();
    await settle();
    assert.equal(getAccountView().status, "out");
    assert.equal(server.db.tables.pro_sessions.length, 0);
  });

  test("a browser that will not store anything still signs out", async () => {
    await signIn(server);
    installStorage(true);
    await signOut();
    assert.equal(getAccountView().status, "out");
    assert.equal(server.db.tables.pro_sessions.length, 0);
  });

  test("and does nothing at all outside a browser", async () => {
    delete (globalThis as { window?: unknown }).window;
    forgetSession();
    await settle();
    assert.deepEqual(server.requests, []);
  });
});
