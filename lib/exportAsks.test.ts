import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  askForExport,
  markSupportShown,
  nextExportNumber,
  supportMayShow,
  parseExportCount,
  parseSupportShownAt,
  resolveExportAsk,
  sentenceForExport,
  serializeExportCount,
  SUPPORT_EVERY_MS,
  supportDue,
  type AnswerableAsk,
} from "./exportAsks";
import { recordCvExport } from "./exportRecord";

test("the first export points to the next step, then the rating, email, follow", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => askForExport(n)),
    ["next", "stars", "email", "follow", "next", "stars", "email", "follow", "next"],
  );
});

test("an out-of-range count falls back to the first row", () => {
  assert.equal(askForExport(0), "next");
  assert.equal(askForExport(-3), "next");
  assert.equal(askForExport(1.9), "next");
});

test("with everything askable, the shown row is the scheduled one", () => {
  const all = () => true;
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => resolveExportAsk(n, all)),
    ["next", "stars", "email", "follow", "next"],
  );
});

test("a row with nothing to ask gives way to the next one that has", () => {
  const only = (...ok: AnswerableAsk[]) => (ask: AnswerableAsk) => ok.includes(ask);
  // email already given (or switched off): its turn goes to follow
  assert.deepEqual(
    [1, 2, 3, 4].map((n) => resolveExportAsk(n, only("stars"))),
    ["next", "stars", "follow", "follow"],
  );
  // rating already given (or switched off): its turn goes to email
  assert.deepEqual(
    [1, 2, 3, 4].map((n) => resolveExportAsk(n, only("email"))),
    ["next", "email", "email", "follow"],
  );
  // both off (local builds, or both answered): never an empty row
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => resolveExportAsk(n, only())),
    ["next", "follow", "follow", "follow", "next"],
  );
});

// Owner's yes, 2026-12-08: the rating is the first thing we ask for, on the
// second download, pack on or off.
test("the rating is the ask on the second export", () => {
  assert.equal(askForExport(2), "stars");
  assert.equal(askForExport(2, true), "stars");
});

test("the first export is never an ask, whatever is switched on", () => {
  for (const canAsk of [() => true, () => false]) {
    assert.equal(resolveExportAsk(1, canAsk), "next");
    assert.equal(resolveExportAsk(0, canAsk), "next");
  }
});

// With the application pack on (2026-12-07) the next step is the pack, and it
// takes every other export so it is seen more than once in four downloads.
test("pack on: the next step comes round on every odd export, the asks keep their order", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8].map((n) => askForExport(n, true)),
    ["next", "stars", "next", "email", "next", "follow", "next", "stars"],
  );
  assert.equal(askForExport(0, true), "next");
});

test("pack on: an ask with nothing to show gives way to the next ask, never to the pack row", () => {
  const only = (...ok: AnswerableAsk[]) => (ask: AnswerableAsk) => ok.includes(ask);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => resolveExportAsk(n, () => true, true)),
    ["next", "stars", "next", "email", "next", "follow"],
  );
  // rating answered: its turn goes to email
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => resolveExportAsk(n, only("email"), true)),
    ["next", "email", "next", "email", "next", "follow"],
  );
  // email answered: its turn goes to follow, the rating keeps the second export
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => resolveExportAsk(n, only("stars"), true)),
    ["next", "stars", "next", "follow", "next", "follow"],
  );
  // both answered or off: follow, and the pack row still only on odd exports
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => resolveExportAsk(n, only(), true)),
    ["next", "follow", "next", "follow", "next", "follow"],
  );
});

test("pack on or off, the sentence above the row alternates the same way", () => {
  // The review offer's exposure count (21 Dec gate) depends on it.
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((n) => sentenceForExport(n, true, false)),
    ["service", "none", "service", "none", "service", "none"],
  );
});

test("the export record hands the pack switch to the rotation", () => {
  const record = fs.readFileSync(path.join(process.cwd(), "lib", "exportRecord.ts"), "utf8");
  assert.match(record, /resolveExportAsk\(exportNumber, canAsk, APPLICATION_PACK_ON\)/);
});

// Owner, 24 Dec 2026: a quiet link, no nagging. It was on every other card.
test("the tip link: never on the first export, never beside the next step, and only when it is due", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => sentenceForExport(n, false, true)), ["none", "none", "support", "none", "support"]);
  assert.deepEqual([1, 2, 3, 4].map((n) => sentenceForExport(n, false, false)), ["none", "none", "none", "none"]);
  for (const packOn of [true, false])
    for (let n = 1; n <= 24; n += 1)
      if (sentenceForExport(n, true, true) === "support") assert.notEqual(resolveExportAsk(n, () => true, packOn), "next", `export ${n}`);
});

test("the tip link rests for 30 days after it was shown", () => {
  const now = Date.UTC(2026, 11, 24);
  assert.equal(SUPPORT_EVERY_MS, 30 * 86_400_000);
  assert.equal(supportDue(null, now), true);
  assert.equal(supportDue(now, now), false);
  assert.equal(supportDue(now - SUPPORT_EVERY_MS + 1, now), false);
  assert.equal(supportDue(now - SUPPORT_EVERY_MS, now), true);
  assert.equal(supportDue(now + 365 * 86_400_000, now), true, "a clock that was a year ahead does not silence it for a year");
});

test("the record in the browser: shown once, remembered over later exports, and never offered without storage", () => {
  const g = globalThis as unknown as { window?: unknown };
  const store = new Map<string, string>();
  g.window = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } };
  try {
    const now = Date.UTC(2026, 11, 24);
    assert.equal(nextExportNumber(), 1);
    assert.equal(supportMayShow(now), true);
    markSupportShown(now);
    assert.equal(nextExportNumber(), 2, "the count is kept");
    assert.equal(supportMayShow(now + 86_400_000), false, "and so is the day it was shown");
    assert.equal(supportMayShow(now + SUPPORT_EVERY_MS), true);
    g.window = { localStorage: { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } } };
    assert.equal(supportMayShow(now), false);
    markSupportShown(now);
  } finally {
    delete g.window;
  }
});

// The helpers above are only as good as the function that joins them.
test("recordCvExport: the tip once in 30 days in the builder, and never from JD Match", () => {
  const g = globalThis as unknown as { window?: unknown };
  const run = (offerSupport: boolean, exports: number) => {
    const store = new Map<string, string>();
    g.window = { dataLayer: [], localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } };
    const shown = Array.from({ length: exports }, () => recordCvExport("pdf", "classic", () => true, "", offerSupport).sentence === "support");
    return { shown, at: parseSupportShownAt(store.get("mmcv_export_asks") ?? null) };
  };
  try {
    const builder = run(true, 6);
    assert.deepEqual(builder.shown, [false, true, false, false, false, false]);
    assert.ok(builder.at && Math.abs(Date.now() - builder.at) < 60_000, "the day it was shown is kept");
    assert.deepEqual(run(false, 6), { shown: Array(6).fill(false), at: null });
  } finally {
    delete g.window;
  }
});

test("with the service on, odd exports mention it, starting with the first", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => sentenceForExport(n, true, true)),
    ["service", "support", "service", "support", "service"],
  );
  assert.equal(sentenceForExport(0, true, true), "service");
});

test("the count round-trips through storage", () => {
  assert.equal(parseExportCount(serializeExportCount(4)), 4);
  assert.equal(serializeExportCount(4), '{"v":1,"count":4}', "a record from before the tip rule still reads the same");
  assert.equal(parseExportCount(serializeExportCount(4, 1700)), 4);
  assert.equal(parseSupportShownAt(serializeExportCount(4, 1700)), 1700);
  for (const raw of [null, "", "no", "null", '{"v":1,"count":4}', '{"supportAt":"5"}', '{"supportAt":-1}']) assert.equal(parseSupportShownAt(raw), null, String(raw));
});

test("an unreadable record is discarded, not guessed", () => {
  for (const raw of [null, "", "not json", "4", "null", '{"count":4}', '{"v":2,"count":4}', '{"v":1,"count":-1}', '{"v":1,"count":1.5}', '{"v":1,"count":"4"}']) {
    assert.equal(parseExportCount(raw), 0, String(raw));
  }
});

// The north-star event and the card rule live in ONE function, so a second
// download button cannot count differently — or not at all, which is what
// JD Match's "Download for this job" did until 2026-11 (product audit E5).
test("every CV download is recorded through recordCvExport (source contract)", () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
  const record = read("lib", "exportRecord.ts");
  assert.match(record, /track\("cv_export",/);
  assert.match(record, /track\("cv_export_started",/);

  for (const file of [
    ["components", "builder", "BuilderShell.tsx"],
    ["components", "jdmatch", "JdMatchPanel.tsx"],
  ]) {
    const src = read(...file);
    const name = file.join("/");
    assert.match(src, /recordCvExport\(/, `${name} must record its exports`);
    assert.match(src, /recordCvExportStarted\(/, `${name} must record its attempts`);
    assert.doesNotMatch(src, /track\(\s*"cv_export/, `${name} must not fire cv_export itself`);
    // …and both stop a half-finished CV at the same gate.
    assert.match(src, /getMissingItems\(/, `${name} must check for missing content`);
    assert.match(src, /getUnfilledBlanks\(/, `${name} must check for unfilled blanks`);
    assert.match(src, /<ExportGateDialog/, `${name} must show the export dialog`);
  }
});
