import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { readBirth, unplacedSentences, withLeftovers } from "./leftovers";
import type { ParsedDocument } from "../importers/adapter";
import { mapParsedToCv } from "../importers/fieldMapper";
import { defaultCvData } from "../store/cvStore";
import { getMissingItems, isSectionComplete, sectionHasContent } from "../validation/cvRequirements";
import { educationSchema } from "../schemas/cvSchemas";
import { computeScore } from "../scoreEngine";
import type { CvData } from "../types/cv";

// Every person and employer here is made up.
const draft: ParsedDocument = {
  contact: { name: "Sana Ali" },
  summary: "Sales associate with four years on the shop floor.",
  experience: [
    { role: "Sales Associate", company: "Qantara Malls", bullets: ["Served customers on the shop floor", "Handled the till and daily cash count"] },
  ],
  education: [{ degree: "BBA", school: "Sidra Valley University", endDate: "2019" }],
  skills: ["Customer service", "POS", "Stock counts"],
  viaDescription: { dropped: 0 },
};

describe("a date of birth in a description", () => {
  test("is read where the text says it is one, exactly as typed", () => {
    assert.equal(readBirth("I was born on 12 March 1995 in Lahore.").dateOfBirth, "12 March 1995");
    assert.equal(readBirth("DOB: 03/12/1995").dateOfBirth, "03/12/1995");
    assert.equal(readBirth("My date of birth is March 12, 1995.").dateOfBirth, "March 12, 1995");
  });

  test("a job's date is never a date of birth", () => {
    const r = readBirth("I joined Qantara Malls on 12 March 2021 and left on 1 May 2024.");
    assert.equal(r.dateOfBirth, undefined);
    assert.deepEqual(r.notImported, []);
  });

  test("a birth year alone, or an age, is not imported, and that is said", () => {
    assert.deepEqual(readBirth("I was born in 1995 and grew up in Sharjah."), { notImported: ["date_of_birth"] });
    assert.deepEqual(readBirth("I am 29 years old."), { notImported: ["age"] });
    assert.deepEqual(readBirth("Born and raised in Sharjah."), { notImported: [] });
  });

  test("the draft carries the date to the same field a file import fills", () => {
    const out = withLeftovers(draft, "I am a sales associate at Qantara Malls. I was born on 12 March 1995.");
    assert.equal(out.uae?.dateOfBirth, "12 March 1995");
    assert.equal(mapParsedToCv(out).personal?.dateOfBirth, "12 March 1995");
    assert.equal(out.viaDescription?.notImported, undefined);
    // The review draws its editable field and Remove button from that value.
    const review = fs.readFileSync(path.join(process.cwd(), "components", "import", "MappingReview.tsx"), "utf8");
    assert.match(review, /import-description-dob-note/);
  });
});

describe("sentences that ended up in no field", () => {
  const typed =
    "I work as a sales associate at Qantara Malls. I serve customers on the shop floor and handle the till. " +
    "My brother runs a garage in Ajman and I help him with invoices at weekends. Thanks.";

  test("are listed, and the ones that were used are not", () => {
    assert.deepEqual(unplacedSentences(typed, draft), ["My brother runs a garage in Ajman and I help him with invoices at weekends."]);
  });

  test("reach the review's 'We couldn't place this' list", () => {
    assert.equal(withLeftovers(draft, typed).unplaced?.length, 1);
    assert.equal(withLeftovers(draft, "I work as a sales associate at Qantara Malls.").unplaced, undefined);
  });

  test("a sentence that only gave an age is not listed twice", () => {
    const out = withLeftovers(draft, "I work as a sales associate at Qantara Malls. I am 29 years old.");
    assert.deepEqual(out.viaDescription?.notImported, ["age"]);
    assert.equal(out.unplaced, undefined);
  });

  test("nothing here is sent anywhere: the file has no network call and the hook sends the text alone", () => {
    const file = fs.readFileSync(path.join(process.cwd(), "lib", "describe", "leftovers.ts"), "utf8");
    assert.doesNotMatch(file, /fetch\(|track\w*\(/);
    const hook = fs.readFileSync(path.join(process.cwd(), "hooks", "useDescribeCv.ts"), "utf8");
    assert.match(hook, /body: JSON\.stringify\(\{ text: stripped\.text \}\)/);
  });
});

describe("a draft's sections after it is imported", () => {
  const cvOf = (parsed: ParsedDocument): CvData => {
    const partial = mapParsedToCv(parsed);
    return { ...defaultCvData, ...partial, personal: { ...defaultCvData.personal, ...(partial.personal ?? {}), email: "sana@example.test" } } as CvData;
  };

  test("a degree with only its graduation year is complete", () => {
    const cv = cvOf(draft);
    assert.equal(isSectionComplete("education", cv), true);
    assert.equal(educationSchema.safeParse({ education: cv.education }).success, true);
  });

  test("a degree with no year at all is still asked for one", () => {
    const cv = cvOf({ ...draft, education: [{ degree: "BBA", school: "Sidra Valley University" }] });
    assert.deepEqual(getMissingItems(cv).filter((m) => m.sectionId === "education").map((m) => m.label), ["Year is still empty"]);
    assert.equal(educationSchema.safeParse({ education: cv.education }).success, false);
  });

  test("a role with no dates is missing one detail, and its section is not 'not started'", () => {
    const cv = cvOf(draft);
    assert.deepEqual(getMissingItems(cv).map((m) => m.label), ["Start date is still empty"]);
    assert.equal(sectionHasContent("experience", cv), true);
    assert.equal(sectionHasContent("experience", defaultCvData), false);
    const shell = fs.readFileSync(path.join(process.cwd(), "components", "builder", "BuilderShell.tsx"), "utf8");
    assert.match(shell, /visitedSections\[step\.id\] \|\| sectionHasContent\(step\.id, data\)/);
  });

  test("'1 role has no bullets', '2 roles have no bullets'", () => {
    const role = (bullets: string[]) => ({ ...defaultCvData.experience[0], id: Math.random().toString(36), role: "Sales Associate", company: "Qantara Malls", startDate: "2021", bullets });
    const titles = (roles: ReturnType<typeof role>[]) =>
      computeScore({ ...defaultCvData, experience: roles } as CvData, { mode: "builder" }).categories.flatMap((c) => c.issues.map((i) => i.title));
    assert.ok(titles([role(["Served customers"]), role([])]).includes("1 role has no bullets"));
    assert.ok(titles([role([]), role([])]).includes("2 roles have no bullets"));
  });
});
