import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { START_PATHS, startPaths } from "./startPaths";
import { scoreReadiness, formatBasics, SKILLS_FOR_SCORE } from "./scoreReadiness";
import { defaultCvData } from "./store/cvStore";
import { STEP1_ACTIONS } from "./analyticsEvents";
import type { CvData } from "./types/cv";

const src = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("the three ways to start", () => {
  test("three cards, Import first and the only primary one", () => {
    assert.deepEqual(START_PATHS.map((p) => p.id), ["import", "describe", "hand"]);
    assert.deepEqual(START_PATHS.filter((p) => p.primary).map((p) => p.id), ["import"]);
  });

  test("every card says what you get, a rough time and one fact", () => {
    for (const p of START_PATHS) {
      assert.ok(p.outcome.length > 20, p.id);
      assert.match(p.time, /^About \d+ minutes$/, p.id);
      assert.ok(p.note.length > 10, p.id);
    }
  });

  test("no card is talked down, hurried or dressed up", () => {
    for (const p of START_PATHS) {
      const words = `${p.title} ${p.outcome} ${p.time} ${p.note}`;
      assert.doesNotMatch(words, /\b(best|recommended|fastest|easiest|slow|hard|only|hurry|now|free|instant|most people|popular)\b/i, p.id);
      assert.doesNotMatch(words, /!/, p.id);
    }
  });

  test("the card that sends text to the AI says so; the import says the file stays", () => {
    assert.match(START_PATHS[1].note, /AI/);
    assert.match(START_PATHS[1].note, /sent/);
    assert.match(START_PATHS[0].note, /never uploaded/);
  });

  test("Describe yourself is offered only where it is switched on", () => {
    assert.deepEqual(startPaths(false).map((p) => p.id), ["import", "hand"]);
    assert.equal(startPaths(true).length, 3);
  });

  test("the first screen draws the cards from this list and never hides the form behind them", () => {
    const step = src("components", "builder", "steps", "PersonalStep.tsx");
    assert.match(step, /startPaths\(DESCRIBE_CV_ON\)/);
    // The name fields are not inside a branch that depends on a card.
    assert.doesNotMatch(step, /chosenPath\s*&&|startChoice\s*&&/);
    // No card can be disabled.
    assert.doesNotMatch(src("components", "builder", "StartCards.tsx"), /disabled/);
  });

  test("taps are counted as words from the closed list, nothing typed", () => {
    for (const a of ["start_shown", "hand_clicked", "headline_chip", "headline_later"] as const) {
      assert.ok((STEP1_ACTIONS as readonly string[]).includes(a), a);
    }
    const step = src("components", "builder", "steps", "PersonalStep.tsx");
    assert.match(step, /trackStep1Action\("headline_chip", readEntryPath\(\)\)/);
    // The example's words are never sent.
    assert.doesNotMatch(step, /track\w*\([^)]*example/);
  });
});

describe("the first screen's wording after 1B", () => {
  const step = src("components", "builder", "steps", "PersonalStep.tsx");

  test("nothing there is called required, and nothing is announced as required", () => {
    assert.doesNotMatch(step, /^\s*required\s*$/m);
    assert.doesNotMatch(step, /aria-required/);
    assert.match(step, /needed/);
  });

  test("the rules themselves are not changed here", () => {
    // Still no resolver on the form, still noValidate (1B).
    assert.match(step, /noValidate/);
    assert.doesNotMatch(step, /zodResolver/);
  });
});

describe("when the score is worth showing", () => {
  const cv = (over: Partial<CvData>): CvData => ({ ...defaultCvData, ...over, personal: { ...defaultCvData.personal, ...(over.personal ?? {}) } });
  const skills = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `Skill ${i}` })) as CvData["skills"];

  test("an empty CV has none of the four basics and no number", () => {
    const r = scoreReadiness(cv({}));
    assert.equal(formatBasics(r), "0 of 4");
    assert.equal(r.ready, false);
  });

  test("a first name alone is not a name; an email or a phone is a way to reach you", () => {
    assert.equal(scoreReadiness(cv({ personal: { firstName: "Sana" } as CvData["personal"] })).done, 0);
    assert.equal(scoreReadiness(cv({ personal: { firstName: "Sana", lastName: "Ali", phone: "+971 50 000 0000" } as CvData["personal"] })).done, 2);
  });

  test("a job or a qualification counts, and three skills", () => {
    const base = { personal: { firstName: "Sana", lastName: "Ali", email: "s@example.test" } as CvData["personal"] };
    const withStudy = cv({ ...base, education: [{ ...defaultCvData.education[0], degree: "BBA" }], skills: skills(SKILLS_FOR_SCORE) });
    assert.equal(scoreReadiness(withStudy).ready, true);
    const twoSkills = cv({ ...base, education: withStudy.education, skills: skills(SKILLS_FOR_SCORE - 1) });
    assert.equal(formatBasics(scoreReadiness(twoSkills)), "3 of 4");
    assert.equal(scoreReadiness(twoSkills).ready, false);
  });

  test("someone who arrived with a score keeps seeing one", () => {
    assert.equal(scoreReadiness(cv({}), { hasBaseline: true }).ready, true);
  });

  test("the rubric is not what decides: the readiness file never reads the score", () => {
    const file = src("lib", "scoreReadiness.ts");
    assert.doesNotMatch(file, /from "\.\/scoreEngine"/);
    assert.doesNotMatch(file, /report\.total|score\.total/);
  });

  test("one number when shown: the chip and the Review step draw the report's total only when ready", () => {
    const chip = src("components", "builder", "ScoreChip.tsx");
    assert.match(chip, /\{ready \? report\.total : formatBasicsShort\(readiness\)\}/);
    const review = src("components", "builder", "steps", "ReviewStep.tsx");
    assert.match(review, /scoreReady \?/);
  });
});
