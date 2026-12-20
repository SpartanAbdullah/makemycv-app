import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { BUILDER_PHASES, formatPhaseCounter, phaseIndexOf, phasesCoverSteps, totalPhases } from "./builderPhases";
import { builderSteps } from "./utils/steps";

const src = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("the builder's four parts", () => {
  test("four parts hold the ten steps once each, in order", () => {
    assert.equal(totalPhases, 4);
    assert.equal(phasesCoverSteps(), true);
  });

  test("a step knows its part, and the counter counts parts", () => {
    assert.equal(phaseIndexOf("personal"), 0);
    assert.equal(phaseIndexOf("education"), 1);
    assert.equal(phaseIndexOf("projects"), 2);
    assert.equal(phaseIndexOf("review"), 3);
    assert.equal(formatPhaseCounter(phaseIndexOf("skills")), "Part 3 of 4");
  });

  test("the bar prints parts, not a count of ten, and every step is still a button", () => {
    const bar = src("components", "builder", "StepBeads.tsx");
    assert.match(bar, /formatPhaseCounter\(/);
    assert.doesNotMatch(bar, /formatStepCounter/);
    assert.match(bar, /onClick=\{\(\) => onStepClick\(step\.id\)\}/);
    // The heading read out says the part as well.
    assert.match(src("components", "builder", "StepHeader.tsx"), /formatPhaseCounter\(/);
    assert.equal(builderSteps.length, 10);
  });

  test("a part's name is plain words with no number in it", () => {
    for (const p of BUILDER_PHASES) assert.match(p.label, /^[A-Z][a-z]+( [a-z]+)*$/, p.label);
  });
});
