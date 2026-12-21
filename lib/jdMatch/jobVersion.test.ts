import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ACCEPT_COPY, acceptTarget, afterAccept, afterUndo, baseFor } from "./jobVersion";
import type { CvData } from "../types/cv";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const cv = (headline: string) => ({ personal: { firstName: "Sana", headline }, skills: [{ id: "s1", name: "Excel" }] }) as unknown as CvData;

describe("where Accept all writes", () => {
  test("the switch decides: off writes the main CV as before, on writes a version for the job", () => {
    assert.equal(acceptTarget(false), "main");
    assert.equal(acceptTarget(true), "job");
  });

  test('"main": the working CV becomes the main CV, and Undo puts the old one back, the same object', () => {
    const main = cv("Accountant");
    const working = cv("Accountant, VAT");
    const next = afterAccept("main", { main, job: null }, working);
    assert.equal(next.main, working);
    assert.equal(next.writesMain, true);
    const undone = afterUndo("main", { main, job: null });
    assert.equal(undone.main, main);
    assert.equal(undone.writesMain, true);
  });

  test('"job": THE MAIN CV IS NEVER WRITTEN. The same object comes back, byte for byte', () => {
    const main = cv("Accountant");
    const before = JSON.stringify(main);
    const working = cv("Accountant, VAT");
    const next = afterAccept("job", { main, job: null }, working);
    assert.equal(next.writesMain, false);
    assert.equal(next.main, main, "the very same object, not a copy");
    assert.equal(JSON.stringify(next.main), before);
    assert.equal(next.job, working);
    // A second accept, on top of the first version.
    const again = afterAccept("job", { main: next.main, job: next.job }, cv("Senior Accountant, VAT"));
    assert.equal(again.writesMain, false);
    assert.equal(again.main, main);
    assert.equal(JSON.stringify(again.main), before);
  });

  test('"job": Undo is exact. The version before that Accept comes back, and the main CV is not written', () => {
    const main = cv("Accountant");
    const first = cv("Accountant, VAT");
    assert.deepEqual(afterUndo("job", { main, job: null }), { main, job: null, writesMain: false });
    const undoneSecond = afterUndo("job", { main, job: first });
    assert.equal(undoneSecond.job, first);
    assert.equal(undoneSecond.main, main);
    assert.equal(undoneSecond.writesMain, false);
  });

  test("staged changes are replayed on the job's version once there is one", () => {
    const main = cv("Accountant");
    const job = cv("Accountant, VAT");
    assert.equal(baseFor("job", main, job), job);
    assert.equal(baseFor("job", main, null), main);
    assert.equal(baseFor("main", main, job), main, "with the switch off a version is never read");
  });
});

describe("the page does what this file says", () => {
  const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
  const pack = read("components", "jdmatch", "ApplicationPack.tsx");

  test("every write of the builder's CV from JD Match goes through one guarded function", () => {
    const calls = panel.match(/\bsetData\(/g) ?? [];
    assert.equal(calls.length, 1, "one setData( call in the panel: inside writeMain()");
    const fn = panel.slice(panel.indexOf("const writeMain = "), panel.indexOf("const writeMain = ") + 400);
    assert.ok(/if \(!next\.writesMain\) return;\s*setData\(next\.main\);/.test(fn), "writeMain() writes only when the target says so");
    assert.ok(panel.includes("const ACCEPT_TARGET = acceptTarget(KARAK_CREDITS_ON);"));
  });

  test("Accept all, the leave dialog and Undo all ask the same file", () => {
    assert.equal((panel.match(/afterAccept\(ACCEPT_TARGET,/g) ?? []).length, 1, "one accept path, used by the button and the leave dialog");
    assert.equal((panel.match(/afterUndo\(ACCEPT_TARGET,/g) ?? []).length, 1);
    assert.ok(panel.includes("applyPendingChanges(baseFor(ACCEPT_TARGET, cv, jobCv), pendingChanges)"));
  });

  test("the words on screen come from ACCEPT_COPY, for both targets", () => {
    for (const key of ["intro", "download", "chip", "saved", "undo", "tooltip", "leave"] as const) {
      assert.ok(panel.includes(`COPY.${key}`), `the panel reads COPY.${key}`);
    }
    assert.ok(pack.includes("COPY.packAccepting") && pack.includes("COPY.packDone"));
    // No screen still states the old promise in its own words.
    for (const src of [panel, pack]) {
      assert.ok(!/updates the CV in your builder|saved to the CV in your builder|these changes are now in your builder/.test(src));
    }
  });

  test("the job wording never says the main CV changes, and the main wording still says it does", () => {
    for (const s of Object.values(ACCEPT_COPY.job)) assert.ok(!/updates the CV in your builder|now in your builder/.test(s), s);
    assert.ok(/not changed|unchanged|not touched/.test(ACCEPT_COPY.job.intro + ACCEPT_COPY.job.saved + ACCEPT_COPY.job.undo));
    assert.ok(ACCEPT_COPY.main.intro.includes("updates the CV in your builder"));
    // "Download for this job" is described as what it is in both.
    assert.ok(ACCEPT_COPY.job.download.includes("the version on the right"));
    assert.ok(ACCEPT_COPY.main.download.includes("leaves your main CV untouched"));
  });
});
