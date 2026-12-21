import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ACHIEVEMENT_PROMPT,
  EDUCATION_CITY_SUGGESTIONS,
  EDUCATION_FIELD_LABELS,
  EDUCATION_FIELD_MESSAGES,
  educationProblems,
  isUntouchedEducation,
  pruneUntouchedEducation,
  restoreEducation,
} from "./educationEntries";
import { schoolLine } from "./education";
import type { CvEducation } from "../types/cv";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const blank = (id: string): CvEducation => ({ id, school: "", degree: "", field: "", startDate: "", endDate: "" });
const full = (id: string): CvEducation => ({ ...blank(id), school: "Example University", degree: "BSc Finance", startDate: "2018" });

describe("an education card nobody typed in", () => {
  test("is untouched; anything typed or switched makes it touched", () => {
    assert.ok(isUntouchedEducation(blank("a")));
    assert.ok(isUntouchedEducation({ ...blank("a"), notes: "  ", location: "" }));
    for (const patch of [{ school: "X" }, { field: "X" }, { endDate: "2020" }, { notes: "GPA 3.8" }, { location: "Sharjah" }, { attested: true }]) {
      assert.ok(!isUntouchedEducation({ ...blank("a"), ...patch }), JSON.stringify(patch));
    }
  });
  test("is taken off by Continue, and a touched one never is", () => {
    const list = [full("a"), blank("b"), { ...blank("c"), location: "Dubai" }, blank("d")];
    const { kept, removed } = pruneUntouchedEducation(list);
    assert.deepEqual(kept.map((e) => e.id), ["a", "c"]);
    assert.deepEqual(removed.map((r) => [r.index, r.entry.id]), [[1, "b"], [3, "d"]]);
  });
  test("when every card is untouched the first one stays", () => {
    const { kept, removed } = pruneUntouchedEducation([blank("a"), blank("b")]);
    assert.deepEqual(kept.map((e) => e.id), ["a"]);
    assert.equal(removed.length, 1);
  });
  test("Undo puts each card back where it stood, and never twice", () => {
    const list = [full("a"), blank("b"), full("c"), blank("d")];
    const { kept, removed } = pruneUntouchedEducation(list);
    assert.deepEqual(restoreEducation(kept, removed).map((e) => e.id), ["a", "b", "c", "d"]);
    assert.deepEqual(restoreEducation(restoreEducation(kept, removed), removed).map((e) => e.id), ["a", "b", "c", "d"]);
    assert.deepEqual(restoreEducation([], removed).map((e) => e.id), ["b", "d"]);
  });
});

describe("what Continue asks of an entry", () => {
  test("nothing of an untouched card", () => {
    assert.deepEqual(educationProblems(blank("a")), []);
  });
  test("a qualification, a school and a start date of a touched one; nothing else", () => {
    assert.deepEqual(educationProblems({ ...blank("a"), field: "Finance" }), ["degree", "school", "startDate"]);
    assert.deepEqual(educationProblems(full("a")), []);
    assert.deepEqual(educationProblems({ ...full("a"), notes: "", location: "", endDate: "" }), []);
  });
  test("one year is enough, in either box (owner's decision, 21 Dec 2026)", () => {
    assert.deepEqual(educationProblems({ ...full("a"), startDate: "", endDate: "2019" }), []);
    assert.deepEqual(educationProblems({ ...full("a"), startDate: "2015", endDate: "" }), []);
    assert.deepEqual(educationProblems({ ...full("a"), startDate: "", endDate: "" }), ["startDate"]);
    assert.equal(EDUCATION_FIELD_MESSAGES.startDate, "Start date or end date is required: the year is enough");
  });
  test("each message starts with the label on the screen", () => {
    for (const f of ["degree", "school", "startDate"] as const) {
      assert.ok(EDUCATION_FIELD_MESSAGES[f].startsWith(EDUCATION_FIELD_LABELS[f]), f);
    }
  });
});

describe("the step draws what the rules say", () => {
  const step = read("components", "builder", "steps", "EducationStep.tsx");
  test("labels come from the one list, and the old words are gone", () => {
    for (const key of ["degree", "school", "field", "startDate", "endDate", "location", "notes"]) assert.ok(step.includes(`LABELS.${key}`), key);
    for (const old of ['"Start year"', '"End year"', '"Degree / Qualification"', '"School / University"', '"Notes"']) assert.ok(!step.includes(old), old);
  });
  test("the shared schema no longer judges this form, and the form does not use browser validation", () => {
    assert.ok(!step.includes("zodResolver"));
    assert.ok(step.includes("noValidate"));
    assert.ok(step.includes("handleSubmit(continueStep, onInvalid)"));
  });
  test("the achievement is optional with one line that is always there, and is never an error", () => {
    assert.ok(step.includes("<Field label={LABELS.notes} optional hint={ACHIEVEMENT_PROMPT}>"));
    assert.ok(/^Optional\./.test(ACHIEVEMENT_PROMPT));
    assert.ok(!step.includes("errors.education?.[index]?.notes"));
  });
  test("the city is a free-text box with suggestions, not a closed list", () => {
    assert.ok(step.includes('list="education-city-suggestions"'));
    assert.ok(!/<select[^>]*location/.test(step));
    assert.ok(EDUCATION_CITY_SUGGESTIONS.includes("Sharjah") && EDUCATION_CITY_SUGGESTIONS.includes("Al Ain"));
    assert.equal(new Set(EDUCATION_CITY_SUGGESTIONS).size, EDUCATION_CITY_SUGGESTIONS.length);
  });
  test("a reversed pair of dates offers a swap and blocks nothing", () => {
    assert.ok(step.includes("endsBeforeStart(startDate, endDate) && ("));
    assert.ok(step.includes("Swap the dates"));
  });
});

describe("the city on the printed CV", () => {
  test("with no city the school prints exactly as before", () => {
    assert.equal(schoolLine({ school: " Example University " }), "Example University");
    assert.equal(schoolLine({ school: "", location: "" }), "");
  });
  test("the city follows the school, and is not said twice", () => {
    assert.equal(schoolLine({ school: "Example University", location: "Sharjah" }), "Example University, Sharjah");
    assert.equal(schoolLine({ school: "Example University of Sharjah", location: "sharjah" }), "Example University of Sharjah");
    assert.equal(schoolLine({ school: "", location: "Dubai" }), "Dubai");
  });
  test("every template, the PDF and the Word file print the school through the one function", () => {
    const dir = path.join(process.cwd(), "lib", "templates");
    const templates = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !["breakable.tsx"].includes(f));
    const printers = templates.map((f) => ["lib", "templates", f]).concat([["components", "pdf", "CVDocument.tsx"], ["lib", "utils", "docxExport.ts"]]);
    let seen = 0;
    for (const p of printers) {
      const src = read(...p);
      assert.ok(!/edu\.school/.test(src), `${p.join("/")} reads edu.school directly`);
      if (src.includes("schoolLine(")) seen++;
    }
    assert.ok(seen >= 15, `only ${seen} printers use schoolLine`);
  });
});
