import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isLocationTerm, withoutLocations } from "./locations";
import { roleWords } from "./roleWords";
import { defaultCvData } from "../store/cvStore";
import type { CvData as _Cv } from "../types/cv";
const createEmptyCv = (): _Cv => JSON.parse(JSON.stringify(defaultCvData));

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("a place is never a skill", () => {
  test("place names are places", () => {
    for (const t of ["Dubai", "UAE", "Dubai, UAE", "Abu Dhabi", "based in Dubai", "United Arab Emirates", "GCC", "Dubai / Abu Dhabi", "Sharjah - UAE", "Dubai UAE"]) {
      assert.ok(isLocationTerm(t), t);
    }
  });
  test("knowledge that names a place stays", () => {
    for (const t of ["UAE Labour Law", "Dubai Municipality approvals", "GCC experience", "UAE driving licence", "DHA licence", "Excel", "Arabic", "India market sales"]) {
      assert.ok(!isLocationTerm(t), t);
    }
  });
  test("they are taken out of every list", () => {
    const r = withoutLocations({ jobTitle: "Accountant", hardSkills: ["VAT", "Dubai"], tools: ["Tally", "UAE"], certifications: [], softSkills: [], keywords: ["Abu Dhabi", "UAE Labour Law"] });
    assert.deepEqual(r.hardSkills, ["VAT"]);
    assert.deepEqual(r.tools, ["Tally"]);
    assert.deepEqual(r.keywords, ["UAE Labour Law"]);
    assert.equal(r.jobTitle, "Accountant");
  });
  test("JD Match and the report both read the ad through the one hook that removes them", () => {
    assert.ok(read("hooks", "useJdMatch.ts").includes("setRequirements(withoutLocations(data.requirements))"));
    assert.ok(read("components", "resume-checker", "ReportJobTarget.tsx").includes("useJdMatch()"));
  });
});

describe("the job title in the CV", () => {
  test("says where each word is, from the document only", () => {
    const cv = createEmptyCv();
    cv.personal.headline = "Site Engineer";
    cv.experience = [{ ...cv.experience[0], id: "r1", role: "Junior Engineer", bullets: ["Checked civil drawings on site"] }];
    const w = roleWords("Senior Civil Site Engineer", cv);
    assert.deepEqual(w, [
      { word: "senior", where: "nowhere" },
      { word: "civil", where: "elsewhere" },
      { word: "site", where: "title" },
      { word: "engineer", where: "title" },
    ]);
  });
});

describe("the report's job panel keeps its promises", () => {
  const ui = read("components", "resume-checker", "ReportJobTarget.tsx");
  test("no promised score, and nothing tells the person to add a word", () => {
    assert.ok(!/\+\s*\d+\s*%|\d+\s*% (more|higher|better)|boost|guarantee/i.test(ui));
    assert.ok(ui.includes("add only what is"));
  });
  test("the ad travels in sessionStorage, never in the address", () => {
    assert.ok(ui.includes("stashJdCarry("));
    assert.ok(ui.includes("router.push(`/builder?importedFrom=${reportId}`)"));
    assert.ok(!/router\.push\([^)]*jobText/.test(ui));
  });
  test("the CV is fetched from the report's own import route and sent nowhere", () => {
    assert.equal((ui.match(/fetch\(/g) ?? []).length, 1);
    assert.ok(ui.includes("fetch(`/api/resume-checker/import/${reportId}`"));
  });
});

describe("JD Match: not mine, and an exact undo", () => {
  const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
  test("a declined term is kept out of the coach, the pack list and the tailoring gaps", () => {
    assert.ok(panel.includes("offerable((result?.terms ?? []).filter((t) => !t.matched), declined)"));
    assert.ok(panel.includes("offerable(pack.missing, declined)"));
    assert.ok(read("components", "jdmatch", "JdCoach.tsx").includes("!skipped.has(t.term) && !isDeclined(t.term, declined)"));
    assert.ok(panel.includes("const showAdd = !notMine &&"));
    assert.ok(panel.includes("const showWeave = !notMine &&"));
  });
  test("Undo after Accept all puts back the very CV that was there", () => {
    assert.ok(panel.includes("before: cv,"));
    // Since 21 Dec 2026 the write goes through lib/jdMatch/jobVersion.ts: with
    // Karak Credits off (production) Undo still writes the very CV that was
    // there; with them on the builder's CV was never written, and Undo
    // restores this job's version instead (jobVersion.test.ts).
    assert.ok(panel.includes("afterUndo(ACCEPT_TARGET, { main: accepted.before, job: accepted.jobBefore })"));
    assert.ok(panel.includes("writeMain(back);"));
    assert.ok(read("lib", "jdMatch", "jobVersion.ts").includes('undo: "Undo puts your CV back exactly as it was."'));
    assert.ok(panel.includes("{COPY.undo}"));
  });
  test("Start a new CV forgets what was declined", () => {
    assert.ok(read("lib", "store", "cvStore.ts").includes("clearDeclined();"));
  });
});
