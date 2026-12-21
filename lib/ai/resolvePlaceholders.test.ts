import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { dropPlaceholders, hasPlaceholder, resolvePlaceholders, splitPlaceholders } from "./placeholders";

describe("accepting a suggestion without a number", () => {
  const cases: Array<[string, string]> = [
    ["Reduced delivery lead time by {{number}}% across {{number}} warehouses", "Reduced delivery lead time across warehouses"],
    ["Managed a team of {{number}} staff across {{number}} sites", "Managed a team of staff across sites"],
    ["Served {{number}} customers daily at the front desk", "Served customers daily at the front desk"],
    ["Closed the monthly books within {{number}} working days", "Closed the monthly books"],
    ["Grew monthly revenue from AED {{number}}K to AED {{number}}K in {{number}} months", "Grew monthly revenue"],
    ["Accountant with {{number}} years of experience in retail finance", "Accountant with experience in retail finance"],
    ["Managed a media budget of AED {{number}}M across six markets", "Managed a media budget across six markets"],
    ["Cut picking errors by {{number}}%, saving AED {{number}} a year.", "Cut picking errors."],
    ["Handled {{number}}+ calls a day with a satisfaction score of {{number}}%", "Handled calls a day with a satisfaction score"],
    ["Trained [X] new joiners on the till system", "Trained new joiners on the till system"],
    ["Delivered projects worth USD {{number}} million on time", "Delivered projects on time"],
  ];

  test("an empty box takes its number phrase out and leaves a clean sentence", () => {
    for (const [given, want] of cases) assert.equal(dropPlaceholders(given), want, given);
  });

  test("the result never holds a placeholder, a double space or a stray mark", () => {
    for (const [given] of cases) {
      const out = dropPlaceholders(given);
      assert.equal(hasPlaceholder(out), false, given);
      assert.doesNotMatch(out, /\s{2,}|\s[,.;:]|\(\s*\)|[{}\[\]]/, out);
      assert.match(out, /^[A-Z]/, out);
    }
  });

  test("a filled box puts the person's own figure in, untouched", () => {
    assert.equal(
      resolvePlaceholders("Reduced delivery lead time by {{number}}% across {{number}} warehouses", ["18", "3"]),
      "Reduced delivery lead time by 18% across 3 warehouses",
    );
  });

  test("one box filled and one left empty: the filled one stays, the other goes", () => {
    assert.equal(
      resolvePlaceholders("Reduced delivery lead time by {{number}}% across {{number}} warehouses", ["18", ""]),
      "Reduced delivery lead time by 18% across warehouses",
    );
    assert.equal(
      resolvePlaceholders("Managed a team of {{number}} staff across {{number}} sites", ["", "3"]),
      "Managed a team of staff across 3 sites",
    );
  });

  test("every placeholder gets its own box, also right after the text was tested for one", () => {
    const text = "Built dashboards tracking {{number}} mall assets, cutting report time by {{number}}%";
    assert.equal(hasPlaceholder(text), true);
    assert.equal(splitPlaceholders(text).filter((p) => p.placeholder).length, 2);
    assert.equal(hasPlaceholder(text), true);
    assert.equal(splitPlaceholders(text).filter((p) => p.placeholder).length, 2);
  });

  test("a sentence with no placeholder is returned as it is", () => {
    assert.equal(resolvePlaceholders("Led the audit file for two external audits."), "Led the audit file for two external audits.");
  });

  test("removing a number never adds a word", () => {
    for (const [given] of cases) {
      const before = new Set(given.toLowerCase().match(/[a-z]+/g));
      for (const w of dropPlaceholders(given).toLowerCase().match(/[a-z]+/g) ?? []) assert.ok(before.has(w), `${w} in ${given}`);
    }
  });
});
