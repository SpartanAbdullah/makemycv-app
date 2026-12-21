import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { keepStatedPrecision, statedPrecision, statesJanuary } from "./datePrecision";
import { EXAMPLE_OUTPUT, PARSE_SYSTEM_PROMPT, buildParseUserPrompt } from "./parseReply";
import { parseTextToDocument } from "../importers/textParser";
import { mapParsedToCv } from "../importers/fieldMapper";
import type { ParsedDocument } from "../importers/adapter";

// A made-up CV that gives years only, as many UAE CVs do.
const YEARS_ONLY = `Noor Testwell
Accountant
noor.testwell@example.com | +971 50 000 0101 | Dubai, UAE

EXPERIENCE
Accountant | Harbourline Trading LLC | 2019 - 2021
- Prepared monthly bank reconciliations for four accounts.
Junior Accountant | Dunefield Logistics | 2017 - 2019
- Processed supplier invoices and payments.

EDUCATION
Bachelor of Accounting | Example University of Amman | 2013 - 2017

CERTIFICATIONS
Example Bookkeeping Certificate, 2018`;

const reply = (dates: { s1: string; e1: string; s2: string; e2: string; es: string; ee: string; c: string }): ParsedDocument => ({
  contact: { fullName: "Noor Testwell" },
  summary: "",
  experience: [
    { role: "Accountant", company: "Harbourline Trading LLC", startDate: dates.s1, endDate: dates.e1, bullets: [] },
    { role: "Junior Accountant", company: "Dunefield Logistics", startDate: dates.s2, endDate: dates.e2, bullets: [] },
  ],
  education: [{ degree: "Bachelor of Accounting", school: "Example University of Amman", startDate: dates.es, endDate: dates.ee }],
  skills: [],
  languages: [],
  certifications: [{ name: "Example Bookkeeping Certificate", date: dates.c }],
} as unknown as ParsedDocument);

describe("the prompt no longer asks for an invented month (regression, 2026-12-20)", () => {
  test("the rule that made every year a January is gone", () => {
    assert.ok(!PARSE_SYSTEM_PROMPT.includes("YYYY-01"));
    assert.ok(!/use\s+YYYY-01/i.test(buildParseUserPrompt("x")));
  });
  test("the prompt says a year alone stays a year, and nothing is added", () => {
    assert.ok(PARSE_SYSTEM_PROMPT.includes("If the CV gives only a year, write the year alone as YYYY."));
    assert.ok(PARSE_SYSTEM_PROMPT.includes("Never add a month, a day or a year the CV does not state"));
  });
  test("the example shows a year-only pair of dates", () => {
    const edu = EXAMPLE_OUTPUT.education[0];
    assert.match(edu.startDate, /^\d{4}$/);
    assert.match(edu.endDate, /^\d{4}$/);
    assert.ok(buildParseUserPrompt("x").includes('"startDate": "2013"'));
  });
});

describe("a year the CV wrote alone stays a year, whatever the model returns", () => {
  test("the old reply (every year a January) is taken back to years", () => {
    const old = reply({ s1: "2019-01", e1: "2021-01", s2: "2017-01", e2: "2019-01", es: "2013-01", ee: "2017-01", c: "2018-01" });
    const { parsed, changed } = keepStatedPrecision(old, YEARS_ONLY);
    assert.equal(changed, 7);
    assert.deepEqual((parsed.experience ?? []).map((e) => [e.startDate, e.endDate]), [["2019", "2021"], ["2017", "2019"]]);
    assert.deepEqual((parsed.education ?? []).map((e) => [e.startDate, e.endDate]), [["2013", "2017"]]);
    assert.equal(parsed.certifications?.[0].date, "2018");
  });
  test("the report's CV then carries no month at all", () => {
    const old = reply({ s1: "2019-01", e1: "2021-01", s2: "2017-01", e2: "2019-01", es: "2013-01", ee: "2017-01", c: "2018-01" });
    const cv = mapParsedToCv(keepStatedPrecision(old, YEARS_ONLY).parsed);
    const dates = [...(cv.experience ?? []).flatMap((e) => [e.startDate, e.endDate]), ...(cv.education ?? []).flatMap((e) => [e.startDate, e.endDate]), ...(cv.certifications ?? []).map((c) => c.date)];
    assert.ok(dates.length === 7 && dates.every((d) => /^\d{4}$/.test(d ?? "")), JSON.stringify(dates));
    assert.ok(!JSON.stringify(cv).match(/-01"|January|\bJan\b/));
  });
  test("a correct reply (years) is not touched", () => {
    const good = reply({ s1: "2019", e1: "2021", s2: "2017", e2: "2019", es: "2013", ee: "2017", c: "2018" });
    const out = keepStatedPrecision(good, YEARS_ONLY);
    assert.equal(out.changed, 0);
    assert.equal(out.parsed, good);
  });
  test("a January the CV states is kept, in every way it may be written", () => {
    for (const text of ["Accountant, Jan 2019 - Mar 2021", "January 2019 to present", "Jan. 2019", "Jan, 2019", "01/2019 - 03/2021", "1-2019", "2019-01 to 2021-03", "2019/01", "January of 2019", "2019 January"]) {
      assert.equal(statedPrecision("2019-01", text), "2019-01", text);
    }
  });
  test("a January the CV does not state is not kept", () => {
    for (const text of ["2019 - 2021", "Mar 2019 - 2021", "since 2019", "01/03/2019 date of issue", "2019-2021", "Jan 2020 - Dec 2020, and earlier 2019", "10/2019", "11-2019"]) {
      assert.equal(statedPrecision("2019-01", text), "2019", text);
    }
  });
  test("other months, other shapes and a year the text never writes in full are left alone", () => {
    assert.equal(statedPrecision("2019-03", "2019 - 2021"), "2019-03");
    assert.equal(statedPrecision("Present", "2019 - Present"), "Present");
    assert.equal(statedPrecision("2019", "2019"), "2019");
    assert.equal(statedPrecision("", "2019"), "");
    assert.equal(statedPrecision(undefined, "2019"), undefined);
    assert.equal(statedPrecision("2019-01", "Jan '19 to Mar '21"), "2019-01");
  });
  test("statesJanuary does not take a day for a month", () => {
    assert.ok(!statesJanuary("Issued 01/03/2019", "2019"));
    assert.ok(statesJanuary("Issued 01/2019", "2019"));
  });
});

describe("the browser's own import never adds a month either", () => {
  test("a years-only CV is read as years", () => {
    const doc = parseTextToDocument(YEARS_ONLY);
    const dates = [...(doc.experience ?? []).flatMap((e) => [e.startDate, e.endDate]), ...(doc.education ?? []).flatMap((e) => [e.startDate, e.endDate])].filter(Boolean);
    assert.ok(dates.length >= 4, JSON.stringify(dates));
    for (const d of dates) assert.match(d as string, /^\d{4}$/, String(d));
  });
});
