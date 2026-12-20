/**
 * The end-before-start hint (lib/utils/dateOrder.ts, detail sweep F14).
 * It may only say "earlier than the start" when it is sure.
 */
import fs from "node:fs";
import path from "node:path";
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { endsBeforeStart, isPresentWord, readMonthSpan, readMonthYear, writeMonthYear } from "./dateOrder";
import { formatDateRange } from "./format";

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

describe("month and year, for the Experience step's date control (4A)", () => {
  test("what is stored is read back as the same month and year", () => {
    assert.deepEqual(readMonthYear("Mar 2021"), { month: 2, year: 2021 });
    assert.deepEqual(readMonthYear("03/2021"), { month: 2, year: 2021 });
    assert.deepEqual(readMonthYear("2021-03"), { month: 2, year: 2021 });
    assert.deepEqual(readMonthYear("2021"), { month: null, year: 2021 });
  });

  test("words the control cannot hold are left as text, never guessed", () => {
    for (const typed of ["Summer 2019", "Expected 2027", "Present", "soon", "12/03/2021", ""]) {
      assert.equal(readMonthYear(typed), null, typed);
    }
  });

  test("the control writes 'Mar 2021', or the year alone with no month", () => {
    assert.equal(writeMonthYear(2, "2021"), "Mar 2021");
    assert.equal(writeMonthYear(null, "2021"), "2021");
    assert.equal(writeMonthYear(11, " 2024 "), "Dec 2024");
  });

  test("half a date is never stored, so it can never be printed", () => {
    for (const year of ["", "2", "20", "202", "20211", "abcd", "1850", "2150"]) {
      assert.equal(writeMonthYear(2, year), "", year);
    }
  });

  test("every month it writes, it reads back", () => {
    for (let month = 0; month < 12; month++) {
      assert.deepEqual(readMonthYear(writeMonthYear(month, "2023")), { month, year: 2023 });
    }
  });

  test("an end that means 'still there'", () => {
    for (const typed of ["Present", "present", "Current", "now", "Ongoing", "till date", " to date "]) {
      assert.equal(isPresentWord(typed), true, typed);
    }
    for (const typed of ["", "2021", "Presently at Emaar", "Mar 2021"]) {
      assert.equal(isPresentWord(typed), false, typed);
    }
  });
});

describe("a range is never printed backwards (4A)", () => {
  test("dates in order print as before", () => {
    assert.equal(formatDateRange("Jan 2021", "Mar 2023"), "Jan 2021 – Mar 2023");
    assert.equal(formatDateRange("2019", "2021"), "2019 – 2021");
    assert.equal(formatDateRange("Mar 2021", "", true), "Mar 2021 – Present");
    assert.equal(formatDateRange("Mar 2021", ""), "Mar 2021");
    assert.equal(formatDateRange("", ""), "");
  });

  test("an end certainly before its start prints the earlier date first", () => {
    assert.equal(formatDateRange("Mar 2023", "Jan 2021"), "Jan 2021 – Mar 2023");
    assert.equal(formatDateRange("2022", "2018"), "2018 – 2022");
    assert.equal(formatDateRange("03/2023", "01/2021"), "Jan 2021 – Mar 2023");
  });

  test("a current role is never reordered: its end is 'Present'", () => {
    assert.equal(formatDateRange("Mar 2023", "Jan 2021", true), "Mar 2023 – Present");
  });

  test("dates it cannot read, or that might be in order, print as typed", () => {
    assert.equal(formatDateRange("Summer 2023", "Jan 2021"), "Summer 2023 – Jan 2021");
    assert.equal(formatDateRange("Mar 2021", "2021"), "Mar 2021 – 2021");
  });

  test("no template, PDF layout or Word export joins two dates itself", () => {
    const files = [
      ...fs.readdirSync(path.join(process.cwd(), "lib", "templates")).filter((f) => f.endsWith(".tsx")).map((f) => path.join("lib", "templates", f)),
      path.join("components", "pdf", "CVDocument.tsx"),
      path.join("lib", "utils", "docxExport.ts"),
    ];
    for (const file of files) {
      const src = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      assert.doesNotMatch(src, /startDate\}?\s*[–-]\s*\{?[a-z.]*endDate/, `${file} prints a range without formatDateRange`);
    }
  });
});
