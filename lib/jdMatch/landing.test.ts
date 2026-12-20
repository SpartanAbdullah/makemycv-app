import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SAMPLE_AD, SAMPLE_COMPANY, SAMPLE_REQUIREMENTS, sampleCv } from "./sample";
import { matchRequirementsToCv } from "./match";
import { buildHeatmap } from "./heatmap";
import { resultAsText } from "./resultText";
import { defaultCvData } from "../store/cvStore";
import { IMPORT_FILE_TYPES } from "../importers/importErrors";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("the example on the JD Match landing", () => {
  const cv = sampleCv(defaultCvData);
  const result = matchRequirementsToCv(SAMPLE_REQUIREMENTS, cv);
  test("says it is made up, in the ad and in the CV", () => {
    assert.ok(SAMPLE_COMPANY.includes("made-up company"));
    assert.ok(SAMPLE_AD.includes("made-up company"));
    assert.ok(cv.experience[0].company.includes("made-up company"));
    assert.equal(cv.personal.firstName + " " + cv.personal.lastName, "Sample Person");
    assert.equal(cv.personal.email ?? "", "");
    assert.equal(cv.personal.phone ?? "", "");
  });
  test("every requirement is a word of the ad, so each can be marked in it", () => {
    const heat = buildHeatmap(SAMPLE_AD, result.terms);
    for (const t of result.terms) assert.ok(heat.located.has(t.term), t.term);
  });
  test("shows both a found and a not-found word, so the example explains the tool", () => {
    assert.ok(result.matchedCount >= 3 && result.matchedCount < result.totalRequirements, `${result.matchedCount}/${result.totalRequirements}`);
    const missing = result.terms.filter((t) => !t.matched).map((t) => t.term);
    assert.ok(missing.includes("SAP") && missing.includes("ACCA"));
  });
  test("does not change the empty CV it is built on", () => {
    assert.equal(defaultCvData.personal.firstName, "");
  });
});

describe("the landing sends nothing and dead-ends nowhere", () => {
  const ui = read("components", "jdmatch", "JdLanding.tsx");
  test("no network call of its own; the CV text is read in the browser", () => {
    assert.ok(!ui.includes("fetch("));
    assert.ok(ui.includes("parseTextToDocument(cvText)"));
    assert.ok(ui.includes("<MappingReview"));
  });
  test("the ad travels in sessionStorage, never in an address", () => {
    assert.ok(ui.includes("stashJdCarry(jobText.trim())"));
    assert.ok(!/router\.push\([^)]*jobText/.test(ui));
    assert.ok(!/router\.push\(`[^`]*\$\{/.test(ui));
  });
  test("three ways to bring a CV, an example, and the build / check pair", () => {
    for (const id of ["jd-landing-upload", "jd-landing-paste", "jd-landing-build", "jd-sample-toggle"]) assert.ok(ui.includes(id), id);
    assert.ok(ui.includes('<BuildCheckPair tool="jd_match"'));
  });
  test("no percentage is promised", () => {
    assert.ok(!/\+\s*\d+\s*%|\d+\s*% (more|higher|better)|boost|guarantee/i.test(ui.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
  });
  test("a pasted CV is counted under its own closed-list word", () => {
    assert.ok((IMPORT_FILE_TYPES as readonly string[]).includes("pasted_text"));
    assert.ok(ui.includes('track("cv_import", { file_type: "pasted_text", merge_mode: mode })'));
  });
  test("the builder brings the person back after the import", () => {
    assert.ok(read("components", "builder", "BuilderShell.tsx").includes('if (takeJdReturn()) router.push("/jd-match");'));
  });
});

describe("every tool ends with the pair", () => {
  test("cover letter, LinkedIn message and JD Match draw it", () => {
    assert.ok(read("components", "coverletter", "CoverLetterPanel.tsx").search(/<BuildCheckPair\s+tool="cover_letter"/) >= 0);
    assert.ok(read("components", "linkedin", "LinkedinMessagePanel.tsx").search(/<BuildCheckPair\s+tool="linkedin_message"/) >= 0);
    assert.ok(read("components", "jdmatch", "JdMatchPanel.tsx").search(/<BuildCheckPair\s+tool="jd_match"\s+hasCv/) >= 0);
  });
  test("the pair's analytics are an id from a closed list and a place, nothing else", () => {
    const pair = read("components", "ui", "BuildCheckPair.tsx");
    const calls = pair.split("\n").filter((l) => l.includes('track("cta_click"')).map((l) => l.trim());
    assert.equal(calls.length, 2);
    assert.ok(calls[0].endsWith('track("cta_click", { cta_id: `${tool}_end_build_cv`, cta_location: "tool_end" })}'), calls[0]);
    assert.ok(calls[1].endsWith('track("cta_click", { cta_id: `${tool}_end_check_cv`, cta_location: "tool_end" })}'), calls[1]);
  });
});

describe("Copy result", () => {
  test("is what the page shows, with no promise", () => {
    const text = resultAsText(matchRequirementsToCv(SAMPLE_REQUIREMENTS, sampleCv(defaultCvData)));
    assert.ok(text.startsWith("JD Match: Accountant\nMy CV shows "));
    assert.ok(text.includes("Not found in my CV: ") && text.includes("SAP"));
    assert.ok(!/%/.test(text));
  });
});
