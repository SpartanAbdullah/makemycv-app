/**
 * The end-before-start hint (lib/utils/dateOrder.ts, detail sweep F14).
 * It may only say "earlier than the start" when it is sure.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { endsBeforeStart, readMonthSpan } from "./dateOrder";

describe("readMonthSpan", () => {
  test("reads the formats the fields' placeholders and imports produce", () => {
    const mar2021 = { first: 2021 * 12 + 2, last: 2021 * 12 + 2 };
    for (const typed of [
      "Mar 2021",
      "March 2021",
      "mar 2021",
      "Mar. 2021",
      "March, 2021",
      "Mar-2021",
      "03/2021",
      "3-2021",
      "3.2021",
      "2021-03",
      "2021/3",
      "2021 March",
      "  Mar 2021  ",
    ]) {
      assert.deepEqual(readMonthSpan(typed), mar2021, typed);
    }
  });

  test("a year on its own covers the whole year", () => {
    assert.deepEqual(readMonthSpan("2021"), { first: 2021 * 12, last: 2021 * 12 + 11 });
  });

  test("Sept and the long month names are read", () => {
    assert.equal(readMonthSpan("Sept 2020")?.first, 2020 * 12 + 8);
    assert.equal(readMonthSpan("December 2020")?.first, 2020 * 12 + 11);
  });

  test("what it cannot be sure of is not a date", () => {
    for (const typed of [
      "",
      "   ",
      "Present",
      "present",
      "Current",
      "soon",
      "yesterday",
      "Summer 2019",
      "Q1 2021",
      "2019-2021",
      "01/03/2021",
      "13/2021",
      "0/2021",
      "Ma 2021",
      "Foo 2021",
      "21",
      "Mar 21",
      "3021",
      "1850",
    ]) {
      assert.equal(readMonthSpan(typed), null, typed);
    }
    assert.equal(readMonthSpan(undefined), null);
    assert.equal(readMonthSpan(null), null);
  });
});

describe("endsBeforeStart", () => {
  test("the finding's own case is flagged", () => {
    assert.equal(endsBeforeStart("Mar 2023", "Jan 2021"), true);
  });

  test("an end in an earlier month of the same year is flagged", () => {
    assert.equal(endsBeforeStart("Mar 2023", "Feb 2023"), true);
    assert.equal(endsBeforeStart("03/2023", "2023-02"), true);
  });

  test("the same month, and any later one, is fine", () => {
    assert.equal(endsBeforeStart("Mar 2023", "Mar 2023"), false);
    assert.equal(endsBeforeStart("Mar 2023", "Apr 2023"), false);
    assert.equal(endsBeforeStart("Jan 2021", "Mar 2023"), false);
  });

  test("a bare year is compared as the whole year", () => {
    // 2021 may mean December 2021, which is after March 2021.
    assert.equal(endsBeforeStart("Mar 2021", "2021"), false);
    assert.equal(endsBeforeStart("2021", "Mar 2021"), false);
    assert.equal(endsBeforeStart("2021", "2021"), false);
    assert.equal(endsBeforeStart("2022", "2019"), true);
    assert.equal(endsBeforeStart("Mar 2021", "2020"), true);
    assert.equal(endsBeforeStart("2018", "2022"), false);
  });

  test("an empty or unreadable side never raises the hint", () => {
    assert.equal(endsBeforeStart("Mar 2023", ""), false);
    assert.equal(endsBeforeStart("", "Jan 2021"), false);
    assert.equal(endsBeforeStart("Mar 2023", "Present"), false);
    assert.equal(endsBeforeStart("Mar 2023", "soon"), false);
    assert.equal(endsBeforeStart("1.2021", "soon"), false);
    assert.equal(endsBeforeStart(undefined, undefined), false);
  });
});
