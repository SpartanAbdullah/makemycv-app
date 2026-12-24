/**
 * Step 1 experiment 1B (2026-12-18): nothing on the first screen stops
 * Continue, the email is asked about once before a download, and the
 * download is never held back.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  EMAIL_PROMPT_KEY,
  clearEmailPrompt,
  emailIsEmpty,
  emailPromptSeen,
  exportGatePlan,
  markEmailPromptSeen,
  withoutEmailEmpty,
} from "./emailPrompt";
import { EMAIL_PRESENT, emailPresent, recordCvExport } from "./exportRecord";
import { STEP1_ACTIONS } from "./analyticsEvents";
import { defaultCvData } from "./store/cvStore";
import { EMAIL_EMPTY_LABEL, getMissingItems } from "./validation/cvRequirements";
import type { CvData } from "./types/cv";

const cv = (email: string): CvData => ({
  ...defaultCvData,
  personal: { ...defaultCvData.personal, firstName: "Testa", lastName: "Madeup", email },
});
const read = (...parts: string[]) => fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");

type Win = { localStorage: Storage; sessionStorage: Storage; dataLayer: Record<string, unknown>[] };
const g = globalThis as unknown as { window?: Win };
const memoryStorage = (): Storage => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
};

describe("the email question before a download", () => {
  beforeEach(() => {
    g.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage(), dataLayer: [] };
  });
  afterEach(() => {
    delete g.window;
  });

  it("is asked when the email is empty and this browser was not asked yet", () => {
    const plan = exportGatePlan(cv(""), false);
    assert.equal(plan.askEmail, true);
    assert.ok(!plan.missing.some((m) => m.label === EMAIL_EMPTY_LABEL), "the question replaces the list item");
  });

  it("is asked once: afterwards an empty email neither asks nor is listed", () => {
    const plan = exportGatePlan(cv("   "), true);
    assert.equal(plan.askEmail, false);
    assert.ok(!plan.missing.some((m) => /email/i.test(m.label)));
  });

  it("is not asked when there is an email, and a malformed one stays on the list", () => {
    assert.equal(exportGatePlan(cv("testa@example.com"), false).askEmail, false);
    const bad = exportGatePlan(cv("testa@"), false);
    assert.equal(bad.askEmail, false);
    assert.equal(emailIsEmpty(cv("testa@")), false);
    assert.ok(bad.missing.some((m) => /email/i.test(m.label)), "a malformed email would be printed, so it is named");
  });

  it("removes only the empty-email item from the list", () => {
    const all = getMissingItems(cv(""));
    assert.ok(all.some((m) => m.label === EMAIL_EMPTY_LABEL), "the Review step still names it");
    assert.equal(withoutEmailEmpty(all).length, all.length - 1);
  });

  it("the mark holds no address and can be cleared", () => {
    assert.equal(emailPromptSeen(), false);
    markEmailPromptSeen();
    assert.equal(emailPromptSeen(), true);
    assert.equal(g.window!.localStorage.getItem(EMAIL_PROMPT_KEY), "1");
    clearEmailPrompt();
    assert.equal(emailPromptSeen(), false);
  });

  it("without storage the question comes each time instead of never", () => {
    delete g.window;
    assert.equal(emailPromptSeen(), false);
    assert.doesNotThrow(() => markEmailPromptSeen());
  });
});

describe("email_present on cv_export (the guardrail)", () => {
  beforeEach(() => {
    g.window = { localStorage: memoryStorage(), sessionStorage: memoryStorage(), dataLayer: [] };
  });
  afterEach(() => {
    delete g.window;
  });

  it("is yes or no and nothing else", () => {
    assert.deepEqual([...EMAIL_PRESENT], ["yes", "no"]);
    assert.equal(emailPresent("testa.madeup@example.com"), "yes");
    assert.equal(emailPresent("  "), "no");
    assert.equal(emailPresent(""), "no");
    assert.equal(emailPresent(undefined), "no");
    assert.equal(emailPresent(null), "no");
    assert.equal(emailPresent("testa@"), "no", "an address that cannot work is not present");
  });

  it("goes out on cv_export, and the address never does", () => {
    recordCvExport("pdf", "classic", () => true, "testa.madeup@example.com", true);
    recordCvExport("docx", "classic", () => true, "", true);
    const exports = g.window!.dataLayer.filter((e) => e.event === "cv_export");
    assert.deepEqual(exports.map((e) => e.email_present), ["yes", "no"]);
    assert.doesNotMatch(JSON.stringify(g.window!.dataLayer), /testa|example\.com|@/);
  });

  it("the transport resets the key (PARAM_KEYS)", () => {
    const src = read("lib", "analytics.ts");
    const list = src.slice(src.indexOf("const PARAM_KEYS = ["), src.indexOf("] as const;"));
    assert.match(list, /"email_present"/);
  });
});

describe("source contracts", () => {
  it("the first screen has no validation that can stop Continue", () => {
    const src = read("components", "builder", "steps", "PersonalStep.tsx");
    assert.doesNotMatch(src, /zodResolver|personalSchema/, "no resolver on the Personal step");
    assert.doesNotMatch(src, /error=\{errors\./, "no red submit errors");
    assert.match(src, /noValidate/, "the browser's own email check cannot stop Continue either");
    assert.match(src, /showSkip/, "Skip for now is offered");
    assert.match(src, /leaveStep\("skip_clicked"\)/);
    assert.match(src, /leaveStep\("next_clicked"\)/);
  });

  it("the new actions are on the closed list", () => {
    for (const a of ["skip_clicked", "missing_shown", "email_prompt_shown", "email_prompt_accepted", "email_prompt_skipped"]) {
      assert.ok((STEP1_ACTIONS as readonly string[]).includes(a), a);
    }
  });

  it("the builder asks through the plan, marks the ask, and never holds the download", () => {
    const shell = read("components", "builder", "BuilderShell.tsx");
    assert.match(shell, /exportGatePlan\(cv, emailPromptSeen\(\)\)/);
    assert.match(shell, /markEmailPromptSeen\(\)/);
    const dialog = read("components", "builder", "ExportGateDialog.tsx");
    assert.match(dialog, /Download anyway/);
    assert.match(dialog, /onClick=\{onExportAnyway\}/, "the way past is always drawn");
    assert.doesNotMatch(dialog, /disabled=\{/, "no button in the dialog is ever disabled");
  });

  it('"Start a new CV" clears the mark', () => {
    const store = read("lib", "store", "cvStore.ts");
    const reset = store.slice(store.indexOf("reset: () => {"), store.indexOf("importJson: (data)"));
    assert.match(reset, /clearEmailPrompt\(\)/);
  });

  it("the storage and the events carry no address", () => {
    const src = read("lib", "emailPrompt.ts");
    assert.doesNotMatch(src, /setItem\([^)]*email\b(?!Prompt)/i);
    const shell = read("components", "builder", "BuilderShell.tsx");
    const calls = [...shell.matchAll(/trackStep1Action\("email_prompt_[a-z]+",.*$/gm)].map((m) => m[0]);
    assert.equal(calls.length, 3);
    for (const call of calls) {
      assert.match(call, /^trackStep1Action\("email_prompt_[a-z]+", readEntryPath\(\)\);$/);
    }
  });
});
