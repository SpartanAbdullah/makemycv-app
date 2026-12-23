/**
 * Pro accounts: what the browser and the server agree on
 * (lib/account/shared.ts), and the promises the feature makes in its source.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { RETENTION } from "../credits/policy";
import fs from "node:fs";
import path from "node:path";
import { createApplication, type SavedApplication } from "../applications";
import type { CvData } from "../types/cv";
import {
  ACCOUNT_DISCLOSURE,
  ACCOUNT_DISCLOSURE_CREDITS,
  ACCOUNT_DISCLOSURE_VERSION,
  accountDisclosure,
  ACCOUNT_LIMITS,
  SESSION_COOKIE,
  accountErrorMessage,
  deleteAccountQuestion,
  mergeApplications,
  parseCode,
  parseEmail,
  type AccountError,
} from "./shared";

/** A source file with Unix line ends, whatever the checkout used. */
const read = (...p: string[]) =>
  fs.readFileSync(path.join(process.cwd(), ...p), "utf8").split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));

const cv: CvData = {
  personal: { firstName: "Amina", lastName: "Khan", headline: "Accountant", email: "", phone: "", location: "", website: "", linkedin: "", summary: "" },
  experience: [],
  education: [],
  skills: [],
  languages: [],
  certifications: [],
  projects: [],
  settings: { templateId: "modern", accentColor: "#0F766E" },
};

const app = (id: string, minute: number, title = `Job ${id}`): SavedApplication =>
  createApplication({ id, now: new Date(Date.UTC(2026, 11, 6, 9, minute)), title, jobText: "The ad.", changes: 1, cv });

describe("an email address", () => {
  test("is trimmed and lower-cased", () => {
    assert.equal(parseEmail("  Amina.Khan@Example.COM "), "amina.khan@example.com");
  });

  test("anything that is not one address is refused", () => {
    for (const bad of ["", "amina", "amina@", "@example.com", "a b@example.com", "amina@example", `${"a".repeat(250)}@example.com`, null, 7, {}]) {
      assert.equal(parseEmail(bad), null, String(bad));
    }
  });
});

describe("a typed code", () => {
  test("is six digits; spaces and dashes are forgiven", () => {
    assert.equal(parseCode("123456"), "123456");
    assert.equal(parseCode(" 123 456 "), "123456");
    assert.equal(parseCode("123-456"), "123456");
    assert.equal(parseCode("012345"), "012345");
  });

  test("anything else is refused", () => {
    for (const bad of ["", "12345", "1234567", "12345a", "١٢٣٤٥٦", null, 123456]) {
      assert.equal(parseCode(bad), null, String(bad));
    }
  });
});

describe("the list a signed-in person sees", () => {
  test("is the account's, plus what is still only in this browser, newest first", () => {
    const merged = mergeApplications([app("a", 1), app("c", 5)], [app("b", 3)]);
    assert.deepEqual(merged.map((a) => a.id), ["c", "b", "a"]);
  });

  test("one row per id, and the account's copy wins", () => {
    const merged = mergeApplications([app("a", 1, "Renamed in the account")], [app("a", 1, "Old name here")]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].title, "Renamed in the account");
  });

  test("does not change the lists it was given", () => {
    const account = [app("a", 1), app("c", 5)];
    const device = [app("b", 3)];
    mergeApplications(account, device);
    assert.deepEqual(account.map((a) => a.id), ["a", "c"]);
    assert.deepEqual(device.map((a) => a.id), ["b"]);
  });
});

describe("what the person is told", () => {
  test("every failure has one plain sentence, and none of them is the server's own text", () => {
    const errors: AccountError[] = ["bad_request", "wrong_code", "expired_code", "rate_limited", "signed_out", "unavailable", "server_error", "offline"];
    const seen = new Set<string>();
    for (const error of errors) {
      const text = accountErrorMessage(error);
      assert.match(text, /^[A-Z].*\.$/, error);
      assert.doesNotMatch(text, /_|error|\b\d{3}\b/i, error);
      seen.add(text);
    }
    assert.equal(seen.size, errors.length);
  });

  test("the delete question counts what goes, and an empty account is not told about 0 applications", () => {
    const tail = "? This cannot be undone. The CV in your builder is not touched.";
    assert.equal(deleteAccountQuestion(0), `Delete your account${tail}`);
    assert.equal(deleteAccountQuestion(1), `Delete your account and the application saved in it${tail}`);
    assert.equal(deleteAccountQuestion(3), `Delete your account and the 3 applications saved in it${tail}`);
  });

  test("the notice above the button names what is stored, where, and how to undo it", () => {
    assert.match(ACCOUNT_DISCLOSURE, /email address/);
    assert.match(ACCOUNT_DISCLOSURE, /saved applications/);
    assert.match(ACCOUNT_DISCLOSURE, /on our server in the EU/);
    assert.match(ACCOUNT_DISCLOSURE, /without your photo/);
    assert.match(ACCOUNT_DISCLOSURE, /job ad/);
    assert.match(ACCOUNT_DISCLOSURE, /stays in this browser/);
    assert.match(ACCOUNT_DISCLOSURE, /delete your account and everything in it/);
    assert.match(ACCOUNT_DISCLOSURE_VERSION, /^\d{4}-\d{2}-\d{2}$/);
    // It is shown before anything is sent, and stored with the account.
    const entry = read("components", "account", "AccountEntry.tsx");
    const shown = "{accountDisclosure(KARAK_CREDITS_ON).text}";
    assert.ok(entry.includes(shown) && entry.indexOf(shown) < entry.indexOf("Email me a code"));
    assert.match(read("lib", "server", "account.ts"), /disclosure_version: accountDisclosure\(KARAK_CREDITS_ON\)\.version/);
    // Once credits can be bought the account holds more, and the notice says so under a version of its own.
    assert.deepEqual(accountDisclosure(false), { text: ACCOUNT_DISCLOSURE, version: ACCOUNT_DISCLOSURE_VERSION });
    assert.notEqual(accountDisclosure(true).version, ACCOUNT_DISCLOSURE_VERSION);
    assert.match(ACCOUNT_DISCLOSURE_CREDITS, /your credits, your purchases and the notes you make on each application\. You can delete your account and everything in it at any time\. We then keep a record of each payment for 5 years, without your email address\.$/);
    assert.ok(ACCOUNT_DISCLOSURE_CREDITS.includes(`${RETENTION.paymentRecordYears} years`));
  });

  test("the limits the screens quote are the ones the server enforces", () => {
    assert.equal(ACCOUNT_LIMITS.codeLength, 6);
    assert.equal(ACCOUNT_LIMITS.codeMinutes, 10);
    assert.ok(ACCOUNT_LIMITS.uploadBatch >= 12, "a browser can hold 12; all of them must fit in one request");
    const entry = read("components", "account", "AccountEntry.tsx");
    assert.match(entry, /\{ACCOUNT_LIMITS\.codeLength\}-digit code/);
    assert.match(entry, /\{ACCOUNT_LIMITS\.codeMinutes\}/);
    assert.doesNotMatch(entry, /\b(6|six)-digit|\b10 minutes/);
  });
});

describe("source contracts", () => {
  test("accounts are behind their own switch, which needs the application pack", () => {
    assert.match(
      read("lib", "config", "proAccounts.ts"),
      /export const PRO_ACCOUNTS_ON = APPLICATION_PACK_ON && process\.env\.NEXT_PUBLIC_PRO_ACCOUNTS === "1";/,
    );
    const hook = read("hooks", "useAccount.ts");
    assert.match(hook, /if \(!PRO_ACCOUNTS_ON\) return;\s*(\/\/[^\n]*\n\s*)*setDeviceListener\(notifyClientValues\);\s*startAccount\(\);/);
    // Nothing else starts the store.
    for (const file of [["components", "account", "AccountEntry.tsx"], ["components", "jdmatch", "JdMatchPanel.tsx"], ["lib", "store", "cvStore.ts"]]) {
      assert.doesNotMatch(read(...file), /startAccount\(/, file.join("/"));
    }
    assert.match(read("components", "account", "AccountEntry.tsx"), /if \(!PRO_ACCOUNTS_ON\) return null;/);
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /const signedIn = PRO_ACCOUNTS_ON && account\.status === "in";/);
    assert.match(panel, /PRO_ACCOUNTS_ON && \(account\.status === "in" \|\| account\.status === "out"\) \? \(\s*<AccountEntry/);
  });

  test("the browser-side store talks only to this app's own account routes", () => {
    const store = read("lib", "account", "store.ts");
    const paths = store.match(/"\/api\/[^"]*"|`\/api\/[^`]*`/g) ?? [];
    assert.ok(paths.length >= 5);
    for (const p of paths) assert.match(p, /^["`]\/api\/account(\/|["`])/, p);
    assert.doesNotMatch(store, /https?:\/\//);
    assert.match(store, /credentials: "same-origin"/);
  });

  test("the session cookie is never read or written by a script", () => {
    assert.equal(SESSION_COOKIE, "mmcv_session");
    for (const file of [
      ["lib", "account", "store.ts"],
      ["hooks", "useAccount.ts"],
      ["components", "account", "AccountEntry.tsx"],
    ]) {
      assert.doesNotMatch(read(...file), /document\.cookie|SESSION_COOKIE|mmcv_session|localStorage|sessionStorage/, file.join("/"));
    }
  });

  test("what the browser writes down about a sign-out is a mark, never anything about the person", () => {
    const source = read("lib", "account", "pendingSignOut.ts");
    assert.doesNotMatch(source, /document\.cookie|SESSION_COOKIE|mmcv_session|sessionStorage|email|token/i);
    // One write, and it writes the constant.
    assert.deepEqual(source.match(/setItem\([^)]*\)/g), ["setItem(SIGN_OUT_PENDING_KEY, MARK)"]);
    assert.match(source, /const MARK = "1";/);
  });

  test("analytics carry no address and no code", () => {
    const entry = read("components", "account", "AccountEntry.tsx");
    const calls = (entry.match(/track\([^)]*\)/g) ?? []).map((c) => c.replace(/\s+/g, " ")).sort();
    assert.deepEqual(calls, [
      'track("account_code_sent")',
      'track("account_deleted")',
      'track("account_signed_in")',
      'track("account_signed_out")',
      'track("cta_click", { cta_id: "account_sign_in", cta_location: "applications" })',
    ]);
    assert.doesNotMatch(read("lib", "account", "store.ts"), /track\(/);
  });

  test("a signed-in save goes to the account, and the pack card says where it is", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /if \(savedHere\) void syncDeviceApplications\(\);\s*else void sendToAccount\(application\);/);
    assert.match(panel, /savedIn=\{signedIn \? "account" : "device"\}/);
    assert.match(panel, /where=\{signedIn \? "account" : "device"\}/);
    const card = read("components", "jdmatch", "ApplicationPack.tsx");
    assert.match(card, /Saved to your applications in your account\./);
    assert.match(card, /Saved to your applications on this device\./);
  });

  test("Start a new CV signs the browser out, and its dialog says so", () => {
    const store = read("lib", "store", "cvStore.ts");
    const resetBody = store.slice(store.indexOf("  reset: () => {"));
    assert.match(resetBody.slice(0, resetBody.indexOf("importJson:")), /if \(PRO_ACCOUNTS_ON\) forgetSession\(\);/);
    const dialog = read("components", "builder", "StartOverDialog.tsx");
    assert.match(dialog, /PRO_ACCOUNTS_ON && \(\s*<span data-start-over-account>/);
    assert.match(dialog, /signs you out in this browser/);
  });

  test("no screen says there is no account without asking the switch first", () => {
    const screens = [
      ["components", "builder", "BuilderShell.tsx"],
      ["components", "builder", "steps", "ReviewStep.tsx"],
      ["components", "builder", "StartOverDialog.tsx"],
    ];
    for (const parts of screens) {
      const source = read(...parts);
      const lines = source.split(String.fromCharCode(10));
      const said = lines.filter((l) => /here is no account/.test(l) && !/^\s*(\*|\/\/|\{\/\*)/.test(l));
      assert.ok(said.length > 0, parts.join("/"));
      for (const line of said) assert.match(line, /PRO_ACCOUNTS_ON \?|^\s*: "/, `${parts.join("/")}: ${line.trim()}`);
    }
  });

  test("the tables are closed to everything but the server key", () => {
    const sql = read("supabase", "migrations", "20261207_pro_accounts.sql");
    const tables = ["pro_users", "pro_login_codes", "pro_sessions", "pro_applications", "pro_credit_ledger"];
    for (const t of tables) {
      assert.match(sql, new RegExp(`create table if not exists public\\.${t} \\(`), t);
      assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security;`), t);
      assert.match(sql, new RegExp(`revoke all on public\\.${t} from anon, authenticated;`), t);
    }
    assert.doesNotMatch(sql, /create policy/i);
    // Everything a person owns goes when the person goes.
    assert.equal((sql.match(/references public\.pro_users \(id\) on delete cascade/g) ?? []).length, 3);
    // The limits in the table are the limits in the code.
    assert.match(sql, /char_length\(title\) between 1 and 80/);
    assert.match(sql, /char_length\(job_text\) <= 12000/);
  });
});
