/**
 * The sentence above "Tailor my CV" lists what is sent. These tests fail when
 * that list and the excerpt in payload.ts drift apart, in either direction,
 * and when the component stops printing the sentence above its button.
 *
 * The cover letter has the same check (lib/coverLetter/payload.test.ts): its
 * first name went to the server undisclosed for a month because nothing
 * connected the page's words to the payload.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { TAILOR_DISCLOSED_FIELDS, TAILOR_DISCLOSURE } from "./disclosure";
import { buildTailorRequest, parseTailorRequest } from "./payload";
import type { CvData } from "../types/cv";

const cv: CvData = {
  personal: {
    firstName: "Zzfirstname",
    lastName: "Zzsurname",
    headline: "Accountant",
    email: "zz.person@example.com",
    phone: "+971 50 123 4567",
    location: "Zzlocation",
    website: "zzsite.example.com",
    linkedin: "linkedin.com/in/zzperson",
    summary: "Accountant in UAE trading companies.",
    photo: "data:image/png;base64,ZZPHOTO",
    nationality: "Zznationality",
    dateOfBirth: "01/02/1990",
    drivingLicense: "Light vehicle",
    visaStatus: "Employment visa",
    availability: "Immediate",
  },
  experience: [
    {
      id: "r1",
      company: "Example Trading LLC",
      role: "Accountant",
      location: "Zzrolecity",
      startDate: "Jan 2021",
      endDate: "",
      isCurrent: true,
      bullets: ["Prepared monthly accounts."],
    },
  ],
  education: [{ id: "e", school: "Zzuniversity", degree: "Zzdegree", field: "", startDate: "2014", endDate: "2018" }],
  skills: [
    { id: "s1", name: "VAT" },
    { id: "s2", name: "Tally" },
  ],
  languages: [{ id: "l", name: "Zzlanguage" }],
  certifications: [{ id: "c", name: "Example Certificate", issuer: "Zzissuer" }],
  projects: [{ id: "p", name: "Zzproject", bullets: ["Zzprojectbullet"] }],
  settings: { templateId: "classic" },
};

const jobText = "Senior accountant wanted for a trading company in Dubai. IFRS and VAT experience required.";

describe("the on-page disclosure lists every field that is sent", () => {
  const request = buildTailorRequest(cv, jobText);

  test("the request is the job ad and the excerpt, nothing else", () => {
    assert.deepEqual(Object.keys(request).sort(), ["cv", "jobText"]);
  });

  test("every field of the excerpt is named, and nothing is named that is not sent", () => {
    assert.deepEqual(Object.keys(request.cv).sort(), Object.keys(TAILOR_DISCLOSED_FIELDS).sort());
    // The server reads the same fields and no others.
    const parsed = parseTailorRequest(JSON.parse(JSON.stringify(request)));
    assert.ok(parsed);
    assert.deepEqual(Object.keys(parsed.cv).sort(), Object.keys(TAILOR_DISCLOSED_FIELDS).sort());
  });

  test("the sentence uses each field's words, and names the job ad", () => {
    for (const [key, words] of Object.entries(TAILOR_DISCLOSED_FIELDS)) {
      assert.ok(words.trim().length > 2, `"${key}" needs words a person can read`);
      assert.ok(TAILOR_DISCLOSURE.includes(words), `"${key}" is sent but the sentence does not say "${words}"`);
    }
    assert.match(TAILOR_DISCLOSURE, /plus the job ad/);
    assert.match(TAILOR_DISCLOSURE, /to our AI service/);
  });

  test("what the sentence says is not sent is not in the request", () => {
    assert.match(TAILOR_DISCLOSURE, /Your name, contact details and photo are not sent, and we keep none of it\./);
    const wire = JSON.stringify(request);
    for (const secret of [
      "Zzfirstname",
      "Zzsurname",
      "zz.person@example.com",
      "+971 50 123 4567",
      "Zzlocation",
      "zzsite.example.com",
      "linkedin.com/in/zzperson",
      "ZZPHOTO",
      // Not promised by the sentence, and not sent either (payload.ts).
      "Zznationality",
      "01/02/1990",
      "Light vehicle",
      "Zzrolecity",
      "Zzuniversity",
      "Zzdegree",
      "Zzlanguage",
      "Zzissuer",
      "Zzproject",
    ]) {
      assert.ok(!wire.includes(secret), `"${secret}" must not be in the request`);
    }
  });

  test("a role sends what 'job history' means: title, employer, dates and bullets", () => {
    assert.deepEqual(Object.keys(request.cv.roles[0]).sort(), ["bullets", "company", "id", "period", "title"]);
  });
});

describe("the page prints the disclosure above the button", () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
  const pack = read("components", "jdmatch", "ApplicationPack.tsx");

  test("the component prints TAILOR_DISCLOSURE itself, not a copy of it", () => {
    assert.match(pack, /import \{[^}]*\bTAILOR_DISCLOSURE\b[^}]*\} from "..\/..\/lib\/tailor\/disclosure"/);
    assert.match(pack, /\{TAILOR_DISCLOSURE\}/);
    assert.doesNotMatch(pack, /This sends your/, "the sentence must come from lib/tailor/disclosure.ts");
  });

  test("the sentence comes before the button that sends", () => {
    const sentence = pack.indexOf("{TAILOR_DISCLOSURE}");
    const button = pack.indexOf("Tailor my CV", sentence);
    assert.ok(sentence > 0 && button > sentence, "the disclosure has to sit above the Tailor my CV button");
  });

  test("the request is built by buildTailorRequest and sent only to /api/tailor", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    const hook = read("hooks", "useTailorPlan.ts");
    assert.match(panel, /buildTailorRequest\(/);
    assert.match(hook, /fetch\("\/api\/tailor"/);
    assert.equal((hook.match(/fetch\(/g) ?? []).length, 1);
  });
});
