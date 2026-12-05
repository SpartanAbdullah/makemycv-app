import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  openingStage,
  parsePassInterest,
  recordAfter,
  serializePassInterest,
  stageAfter,
} from "./passInterest";

test("a stored answer survives a round trip", () => {
  for (const record of [
    { use: "no" as const },
    { use: "yes" as const },
    { use: "yes" as const, price: "would_buy" as const },
    { use: "yes" as const, price: "would_not_buy" as const },
  ]) {
    assert.deepEqual(parsePassInterest(serializePassInterest(record)), record);
  }
});

test("anything that is not our record reads as never asked", () => {
  assert.equal(parsePassInterest(null), null);
  assert.equal(parsePassInterest(""), null);
  assert.equal(parsePassInterest("not json"), null);
  assert.equal(parsePassInterest("null"), null);
  assert.equal(parsePassInterest(JSON.stringify({ v: 2, use: "yes" })), null);
  assert.equal(parsePassInterest(JSON.stringify({ v: 1, use: "maybe" })), null);
  assert.equal(parsePassInterest(JSON.stringify({ v: 1, use: "yes", price: "free" })), null);
  // A price answer cannot follow "no".
  assert.equal(parsePassInterest(JSON.stringify({ v: 1, use: "no", price: "would_buy" })), null);
});

test("a browser that answered before is not asked again", () => {
  assert.equal(openingStage(null), "ask_use");
  assert.equal(openingStage({ use: "no" }), "hidden");
  assert.equal(openingStage({ use: "yes" }), "hidden");
  assert.equal(openingStage({ use: "yes", price: "would_buy" }), "hidden");
});

test("the price is asked only after a yes", () => {
  assert.equal(stageAfter("ask_use", "yes"), "ask_price");
  assert.equal(stageAfter("ask_use", "no"), "thanks");
  assert.equal(stageAfter("ask_price", "would_buy"), "thanks");
  assert.equal(stageAfter("ask_price", "would_not_buy"), "thanks");
});

test("an answer given to the wrong question is ignored", () => {
  assert.equal(stageAfter("ask_use", "would_buy"), null);
  assert.equal(stageAfter("ask_price", "yes"), null);
  assert.equal(stageAfter("thanks", "yes"), null);
  assert.equal(stageAfter("hidden", "no"), null);
  assert.equal(recordAfter("ask_use", "would_buy"), null);
  assert.equal(recordAfter("ask_price", "no"), null);
  assert.equal(recordAfter("thanks", "would_buy"), null);
});

test("each answer stores what was said so far", () => {
  assert.deepEqual(recordAfter("ask_use", "no"), { use: "no" });
  assert.deepEqual(recordAfter("ask_use", "yes"), { use: "yes" });
  assert.deepEqual(recordAfter("ask_price", "would_buy"), { use: "yes", price: "would_buy" });
  assert.deepEqual(recordAfter("ask_price", "would_not_buy"), { use: "yes", price: "would_not_buy" });
});

// The prompt asks about something that does not exist. These two guards keep
// it honest: the copy must say it is not on sale, and it must not link to a
// checkout or collect anything.
test("the prompt says it is not on sale and takes no payment or contact detail", () => {
  const src = readFileSync(
    join(process.cwd(), "components", "jdmatch", "PassInterestPrompt.tsx"),
    "utf8",
  );
  assert.match(src, /not on sale/i);
  assert.doesNotMatch(src, /<a\s|<Link\s|href=/);
  assert.doesNotMatch(src, /<input|<form|fetch\(/);
});

// The question says a saved CV per job is "not built yet". The application
// pack saves one (lib/applications.ts), so the two must never share a page.
test("the question is not shown beside the application pack", () => {
  const panel = readFileSync(
    join(process.cwd(), "components", "jdmatch", "JdMatchPanel.tsx"),
    "utf8",
  );
  assert.match(panel, /\{!APPLICATION_PACK_ON && <PassInterestPrompt \/>\}/);
  assert.equal(panel.match(/<PassInterestPrompt/g)?.length, 1);
});
