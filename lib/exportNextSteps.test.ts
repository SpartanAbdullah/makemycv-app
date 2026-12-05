import { test } from "node:test";
import assert from "node:assert/strict";
import { builderNextLinks } from "./exportNextSteps";

test("pack off: the row is the pair it has been since 2026-11-21", () => {
  assert.deepEqual(builderNextLinks(false), [
    { id: "post_export_jd_match", href: "/jd-match", label: "Match this CV to the job ad" },
    { id: "post_export_cover_letter", href: "/cover-letter", label: "Write the cover letter" },
  ]);
});

test("pack on: one link, to the page the pack lives on, with its own id", () => {
  const links = builderNextLinks(true);
  assert.equal(links.length, 1);
  assert.equal(links[0].href, "/jd-match");
  assert.equal(links[0].id, "post_export_pack");
  // The id is what separates pack clicks from the old link in GA4.
  assert.notEqual(links[0].id, builderNextLinks(false)[0].id);
});

test("the pack link says what the person gets and promises nothing it cannot keep", () => {
  const { label } = builderNextLinks(true)[0];
  assert.match(label, /cover letter/i);
  assert.match(label, /recruiter message/i);
  // No price, no "free", no "Pro": the pack's terms can change without this line going stale.
  assert.doesNotMatch(label, /free|pro\b|aed|credit/i);
  // The row sits in a small card on a phone: keep it to a few words.
  assert.ok(label.length <= 70, `label is ${label.length} characters`);
});
