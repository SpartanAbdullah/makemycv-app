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

test("the pack link is the row's one button and says what the person gets", () => {
  const [pack] = builderNextLinks(true);
  assert.equal(pack.featured, true);
  // The button itself: a few words that fit one line on a 320px phone.
  assert.ok(pack.label.length <= 28, `label is ${pack.label.length} characters`);
  assert.match(pack.label, /tailor/i);
  // The sentence beside it names all three parts of the pack.
  const detail = pack.detail ?? "";
  assert.match(detail, /job ad|the ad/i);
  assert.match(detail, /cover letter/i);
  assert.match(detail, /recruiter message/i);
  assert.ok(detail.length <= 100, `detail is ${detail.length} characters`);
  // No price, no "free", no "Pro": the pack's terms can change without this line going stale.
  assert.doesNotMatch(`${pack.label} ${detail}`, /free|pro|aed|credit/i);
});

test("the old pair stays plain text links", () => {
  for (const link of builderNextLinks(false)) {
    assert.equal(link.featured, undefined);
    assert.equal(link.detail, undefined);
  }
});
