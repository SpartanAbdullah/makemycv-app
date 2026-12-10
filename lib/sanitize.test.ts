import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  sanitizeCompanyName,
  sanitizeJobTitle,
  sanitizeJobTitleLive,
  sanitizeLanguageName,
  sanitizeLocation,
  sanitizeName,
  sanitizeNameLive,
  sanitizeNationality,
  sanitizeSkill,
} from "./sanitize";

/**
 * Detail sweep 2026-12, F04: the name-like fields dropped characters people
 * type on purpose, with no message. Each line here is something a real CV
 * says; it has to come back exactly as typed.
 */
describe("name-like fields keep what people type", () => {
  it("job titles, headlines and degrees keep brackets, #, +, /, : and |", () => {
    for (const typed of [
      "Staff Nurse (ICU) - Level 2",
      "C# / C++ Developer (Backend) - .NET",
      "B.Sc. (Hons) Nursing",
      "Senior Mechanical Engineer (MEP) | HVAC, District Cooling",
      "Master’s in Finance: Islamic Banking",
      "Sales & Marketing Executive – Retail",
      "Grade 12 (CBSE), Commerce",
    ]) {
      assert.equal(sanitizeJobTitle(typed), typed);
    }
  });

  it("a person's name keeps both apostrophes, brackets, a comma and digits", () => {
    for (const typed of ["O'Brien-Al Rashidi", "O’Brien", "Maria (Mary)", "Santos, RN", "Jean-Luc 2nd", "José Ángel", "محمد"]) {
      assert.equal(sanitizeName(typed), typed);
    }
  });

  it("nationality keeps a slash and brackets; a language too", () => {
    assert.equal(sanitizeNationality("Filipino/Canadian (dual)"), "Filipino/Canadian (dual)");
    assert.equal(sanitizeNationality("Trinidad & Tobago"), "Trinidad & Tobago");
    assert.equal(sanitizeLanguageName("Arabic (Gulf)"), "Arabic (Gulf)");
    assert.equal(sanitizeLanguageName("Hindi/Urdu"), "Hindi/Urdu");
  });

  it("employers, schools and places keep theirs", () => {
    assert.equal(sanitizeCompanyName("A/S Care+ Group #2"), "A/S Care+ Group #2");
    assert.equal(sanitizeCompanyName("Emirates District Cooling (Emicool) LLC"), "Emirates District Cooling (Emicool) LLC");
    assert.equal(sanitizeCompanyName("Moody’s"), "Moody’s");
    assert.equal(sanitizeLocation("Ras Al Khaimah (RAK)"), "Ras Al Khaimah (RAK)");
    assert.equal(sanitizeLocation("Dubai / Abu Dhabi"), "Dubai / Abu Dhabi");
  });

  it("still removes what does not belong on a CV line", () => {
    assert.equal(sanitizeJobTitle("Nurse 👩‍⚕️ <b>ICU</b>"), "Nurse bICU/b");
    assert.equal(sanitizeName("Maria* Santos_"), "Maria Santos");
    assert.equal(sanitizeName("राजेश कुमार"), "राजेश कुमार");
    assert.equal(sanitizeName("Aisha ❤️"), "Aisha");
    assert.equal(sanitizeNationality("Indian 2"), "Indian");
    assert.equal(sanitizeLanguageName("English 100%"), "English");
    assert.equal(sanitizeLocation("Dubai @ JLT"), "Dubai JLT");
    assert.equal(sanitizeCompanyName('Toys "R" Us'), "Toys R Us");
  });

  it("the live variant keeps spaces while typing; the blur variant tidies them", () => {
    assert.equal(sanitizeNameLive("Mary  Jane "), "Mary  Jane ");
    assert.equal(sanitizeName("  Mary  Jane "), "Mary Jane");
    assert.equal(sanitizeJobTitleLive("Nurse  (ICU) "), "Nurse  (ICU) ");
  });

  it("skills are unchanged by this pass", () => {
    assert.equal(sanitizeSkill("C# / C++ (11)"), "C# / C++ (11)");
  });
});
