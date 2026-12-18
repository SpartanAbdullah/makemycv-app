import { test, describe, beforeEach } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import {
  FIX_QUEUE_KEY,
  FIX_START_KEY,
  closeFixQueue,
  getFixQueue,
  recordFixOutcome,
  reopenFix,
  resetFixQueueForTests,
  setFixStart,
  startFixQueue,
  takeFixStart,
} from "./fixQueueState";
import { SCORING_RUBRIC_VERSION } from "./scoreEngine";

const store = new Map<string, string>();
const g = globalThis as unknown as { window?: unknown };

beforeEach(() => {
  store.clear();
  g.window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
    dispatchEvent: () => true,
  };
  resetFixQueueForTests();
});

describe("fix queue state", () => {
  test("starts with the open checks, the pressed one first", () => {
    startFixQueue(["visa", "summary", "skills"], 61, "skills");
    assert.deepEqual(getFixQueue()!.ids, ["skills", "visa", "summary"]);
    assert.equal(getFixQueue()!.startTotal, 61);
  });

  test("nothing open means no queue", () => {
    startFixQueue([], 98);
    assert.equal(getFixQueue(), null);
    assert.equal(store.has(FIX_QUEUE_KEY), false);
  });

  test("outcomes keep before and after, one per check; a skip can be reopened", () => {
    startFixQueue(["visa", "summary"], 61);
    recordFixOutcome({ id: "visa", state: "done", before: 61, after: 63 });
    recordFixOutcome({ id: "summary", state: "skipped", before: 63, after: 63 });
    recordFixOutcome({ id: "summary", state: "done", before: 63, after: 69 });
    assert.deepEqual(getFixQueue()!.outcomes.map((o) => [o.id, o.state, o.before, o.after]), [
      ["visa", "done", 61, 63],
      ["summary", "done", 63, 69],
    ]);
    reopenFix("summary");
    assert.equal(getFixQueue()!.outcomes.length, 1);
  });

  test("survives a reload, and what is stored holds only ids and scores", () => {
    startFixQueue(["visa", "summary"], 61);
    recordFixOutcome({ id: "visa", state: "done", before: 61, after: 63 });
    closeFixQueue();
    const raw = store.get(FIX_QUEUE_KEY)!;
    assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ["closed", "ids", "outcomes", "rubric", "shape", "startTotal"]);
    resetFixQueueForTests();
    assert.equal(getFixQueue()!.closed, true);
    assert.equal(getFixQueue()!.outcomes[0].after, 63);
  });

  test("a record from another rubric or shape is dropped, not guessed at", () => {
    store.set(FIX_QUEUE_KEY, JSON.stringify({ shape: 1, rubric: SCORING_RUBRIC_VERSION + 1, ids: ["visa"], startTotal: 5, outcomes: [] }));
    assert.equal(getFixQueue(), null);
    assert.equal(store.has(FIX_QUEUE_KEY), false);
    resetFixQueueForTests();
    store.set(FIX_QUEUE_KEY, "{not json");
    assert.equal(getFixQueue(), null);
    resetFixQueueForTests();
    store.set(FIX_QUEUE_KEY, JSON.stringify({ shape: 1, rubric: SCORING_RUBRIC_VERSION, ids: ["made_up"], startTotal: 5 }));
    assert.equal(getFixQueue(), null);
  });

  test("the fix pressed on the report is read once and must be a known id", () => {
    setFixStart("metrics");
    assert.equal(takeFixStart(), "metrics");
    assert.equal(takeFixStart(), null);
    store.set(FIX_START_KEY, "<script>");
    assert.equal(takeFixStart(), null);
  });

  test("a key removed from outside (Start a new CV) ends the queue", () => {
    startFixQueue(["visa"], 61);
    store.delete(FIX_QUEUE_KEY);
    assert.equal(getFixQueue(), null);
  });

  test("“Start a new CV” clears both keys", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "lib", "store", "cvStore.ts"), "utf8");
    const list = src.slice(src.indexOf("export const CV_SESSION_KEYS"), src.indexOf("] as const;", src.indexOf("export const CV_SESSION_KEYS")));
    assert.ok(list.includes(`"${FIX_QUEUE_KEY}"`));
    assert.ok(list.includes(`"${FIX_START_KEY}"`));
  });
});
