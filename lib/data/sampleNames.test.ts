import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { ARABIC_PERSONA_IDS, getPersonaProfile, previewProfiles } from "./preview-profiles";
import { SAMPLE_ORGANISATIONS, SAMPLE_ORGANISATIONS_ARABIC_SCRIPT, realOrganisationsIn } from "./sampleNames";
import type { CvData } from "../types/cv";

const made: readonly string[] = [...Object.values(SAMPLE_ORGANISATIONS).flat(), ...SAMPLE_ORGANISATIONS_ARABIC_SCRIPT];

/** Everything a template can print from a CV, as one string. */
const textOf = (cv: CvData) => JSON.stringify({ ...cv, personal: { ...cv.personal, photo: "" } });

describe("sample CVs name no real organisation", () => {
  test("the checker finds a real name, in Latin and in Arabic script, and not a made-up one", () => {
    assert.deepEqual(realOrganisationsIn("Finance Manager at Emirates NBD, Dubai"), ["Emirates NBD"]);
    assert.deepEqual(realOrganisationsIn("intern at e& in 2025"), ["e&"]);
    assert.ok(realOrganisationsIn("محلل مالي، بنك المشرق").includes("بنك المشرق"));
    assert.deepEqual(realOrganisationsIn("Tareef Bank · NasimRide · Qantara Malls · alecto"), []);
    // "noon" the time of day is not Noon the retailer... but the word is on
    // the list on purpose: sample bullets have no need of it.
    assert.deepEqual(realOrganisationsIn("Led R&D and P&L reviews"), []);
  });

  test("the fourteen template previews", () => {
    const ids = Object.keys(previewProfiles);
    assert.equal(ids.length, 14);
    for (const id of ids) assert.deepEqual(realOrganisationsIn(textOf(previewProfiles[id])), [], id);
  });

  test("the Arabic, Urdu and bilingual personas, on every template", () => {
    for (const id of Object.keys(previewProfiles)) {
      for (const persona of ["bilingual", ...ARABIC_PERSONA_IDS]) {
        const cv = getPersonaProfile(id, persona);
        if (cv) assert.deepEqual(realOrganisationsIn(textOf(cv)), [], `${id} / ${persona}`);
      }
    }
  });

  test("every employer and school in a preview is on the made-up list", () => {
    for (const [id, cv] of Object.entries(previewProfiles)) {
      for (const e of cv.experience) assert.ok(made.includes(e.company), `${id}: ${e.company}`);
      for (const e of cv.education) assert.ok(made.includes(e.school), `${id}: ${e.school}`);
    }
    const arabic = getPersonaProfile("classic", "arabic-only");
    assert.ok(arabic);
    for (const e of arabic.experience) assert.ok(made.includes(e.company), e.company);
    for (const e of arabic.education) assert.ok(made.includes(e.school), e.school);
  });

  test("no made-up name is also on the real list", () => {
    for (const name of made) assert.deepEqual(realOrganisationsIn(name), [], name);
  });
});
