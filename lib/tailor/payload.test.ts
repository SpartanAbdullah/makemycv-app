/**
 * Tests for the tailoring payload (lib/tailor/payload.ts).
 *
 * The contract being pinned: only an EXCERPT of the CV would leave the
 * browser (no name, contact details, photo, education or languages), bullets
 * keep their CV position, limits are enforced on both sides, and a request
 * with nothing to tailor or no real advert is rejected before any AI call.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import {
  TAILOR_LIMITS,
  buildTailorExcerpt,
  buildTailorRequest,
  excerptText,
  parseTailorRequest,
} from "./payload";
import { JD_MIN_TEXT } from "../jdMatch/types";
import type { CvData } from "../types/cv";

const JOB = "Senior Accountant wanted for a Dubai trading company. IFRS reporting and VAT returns.";

const role = (id: string, bullets: string[], title = "Accountant") => ({
  id,
  company: `Company ${id}`,
  role: title,
  location: "Dubai",
  startDate: "Jan 2021",
  endDate: "",
  isCurrent: true,
  bullets,
});

const cv: CvData = {
  personal: {
    firstName: "Testfirst",
    lastName: "Testlast",
    headline: "Accountant",
    email: "secret@example.com",
    phone: "+971 50 000 0000",
    location: "Al Barsha, Dubai",
    website: "https://example.com/me",
    linkedin: "linkedin.com/in/testlast",
    summary: "Accountant with experience in month-end close.",
    photo: "data:image/png;base64,AAAA",
    nationality: "Wakandan",
    dateOfBirth: "1990-01-01",
    drivingLicense: "UAE light vehicle",
    visaStatus: "Employment visa",
    availability: "30 days notice",
  },
  experience: [
    { id: "blank", company: "", role: "", location: "", startDate: "", endDate: "", isCurrent: false, bullets: [""] },
    role("a", ["First", "", "  Third   with   spaces ", "x".repeat(900)]),
    role("b", Array.from({ length: 12 }, (_, i) => `Bullet ${i}`)),
    ...Array.from({ length: 9 }, (_, i) => role(`r${i}`, ["One"])),
  ],
  education: [{ id: "e", school: "Hidden University", degree: "BCom", field: "", startDate: "2012", endDate: "2016" }],
  skills: Array.from({ length: 45 }, (_, i) => ({ id: String(i), name: `Skill ${i}` })),
  languages: [{ id: "l", name: "Klingon" }],
  certifications: [{ id: "c", name: "ACCA", issuer: "Hidden Issuer" }],
  projects: [],
  settings: { templateId: "classic" },
};

describe("buildTailorExcerpt", () => {
  const x = buildTailorExcerpt(cv);

  test("skips the blank stub role and caps roles, bullets and skills", () => {
    assert.equal(x.roles.length, TAILOR_LIMITS.roles);
    assert.equal(x.roles[0].id, "a");
    assert.equal(x.roles[0].period, "Jan 2021 – Present");
    assert.equal(x.roles[1].bullets.filter(Boolean).length, TAILOR_LIMITS.bullets);
    assert.equal(x.skills.length, TAILOR_LIMITS.skills);
    assert.deepEqual(x.certifications, ["ACCA"]);
  });

  test("a bullet keeps its CV position, and a blank one stays a blank", () => {
    const b = x.roles[0].bullets;
    assert.equal(b[0], "First");
    assert.equal(b[1], "");
    assert.equal(b[2], "Third with spaces");
    assert.equal(b[3].length, TAILOR_LIMITS.bulletChars);
  });

  test("bullets past the limit are not sent, and no blank tail is left", () => {
    const b = x.roles[1].bullets;
    assert.equal(b.length, TAILOR_LIMITS.bullets);
    assert.equal(b[TAILOR_LIMITS.bullets - 1], `Bullet ${TAILOR_LIMITS.bullets - 1}`);
  });

  test("never includes the name, contact details, photo, education or languages", () => {
    const json = JSON.stringify(buildTailorRequest(cv, JOB));
    for (const secret of [
      "Testfirst",
      "Testlast",
      "secret@example.com",
      "+971",
      "Al Barsha",
      "example.com/me",
      "linkedin.com",
      "base64",
      "Wakandan",
      "1990-01-01",
      "light vehicle",
      "Hidden University",
      "BCom",
      "Klingon",
      "Hidden Issuer",
    ]) {
      assert.equal(json.includes(secret), false, `${secret} must not be sent`);
    }
  });

  test("the excerpt has exactly the fields the file header lists", () => {
    assert.deepEqual(Object.keys(x).sort(), [
      "availability",
      "certifications",
      "headline",
      "roles",
      "skills",
      "summary",
      "visaStatus",
    ]);
    assert.deepEqual(Object.keys(x.roles[0]).sort(), ["bullets", "company", "id", "period", "title"]);
  });

  test("excerptText carries every string a guard may read a fact from", () => {
    const text = excerptText(x);
    for (const part of ["Accountant", "month-end close", "Company a", "Jan 2021", "First", "Skill 0", "ACCA", "Employment visa", "30 days notice"]) {
      assert.ok(text.includes(part), part);
    }
  });
});

describe("buildTailorRequest / parseTailorRequest", () => {
  test("the job text is trimmed and capped at 12,000 characters", () => {
    assert.equal(TAILOR_LIMITS.jobTextChars, 12_000);
    const req = buildTailorRequest(cv, `  ${"j".repeat(20_000)}  `);
    assert.equal(req.jobText.length, 12_000);
  });

  test("round-trips through the server parser unchanged", () => {
    const req = buildTailorRequest(cv, JOB);
    const parsed = parseTailorRequest(JSON.parse(JSON.stringify(req)));
    assert.deepEqual(parsed, req);
  });

  test("the server clips again whatever the client sent", () => {
    const parsed = parseTailorRequest({
      jobText: "j".repeat(30_000),
      cv: {
        headline: "h".repeat(500),
        summary: "s".repeat(5000),
        roles: [
          ...Array.from({ length: 20 }, (_, i) => ({
            id: `id${i}`,
            title: "T",
            company: "C",
            period: "2020",
            bullets: Array.from({ length: 30 }, () => "b".repeat(1000)),
          })),
        ],
        skills: Array.from({ length: 100 }, (_, i) => `k${i} ${"z".repeat(100)}`),
        certifications: Array.from({ length: 50 }, (_, i) => `cert ${i}`),
      },
    });
    assert.ok(parsed);
    assert.equal(parsed.jobText.length, TAILOR_LIMITS.jobTextChars);
    assert.equal(parsed.cv.headline.length, TAILOR_LIMITS.headlineChars);
    assert.equal(parsed.cv.summary.length, TAILOR_LIMITS.summaryChars);
    assert.equal(parsed.cv.roles.length, TAILOR_LIMITS.roles);
    assert.equal(parsed.cv.roles[0].bullets.length, TAILOR_LIMITS.bullets);
    assert.equal(parsed.cv.roles[0].bullets[0].length, TAILOR_LIMITS.bulletChars);
    assert.equal(parsed.cv.skills.length, TAILOR_LIMITS.skills);
    assert.equal(parsed.cv.skills[0].length, TAILOR_LIMITS.skillChars);
    assert.equal(parsed.cv.certifications.length, TAILOR_LIMITS.certifications);
  });

  test("fields the excerpt does not have are not passed on", () => {
    const parsed = parseTailorRequest({
      jobText: JOB,
      cv: { summary: "A summary.", firstName: "Testfirst", email: "secret@example.com", education: ["BCom"] },
    });
    assert.ok(parsed);
    assert.equal(JSON.stringify(parsed).includes("Testfirst"), false);
    assert.equal(JSON.stringify(parsed).includes("secret@example.com"), false);
    assert.equal(JSON.stringify(parsed).includes("BCom"), false);
  });

  test("uses the same minimum job text as JD Match", () => {
    assert.equal(TAILOR_LIMITS.jobTextMinChars, JD_MIN_TEXT);
    const cvPart = { summary: "A summary." };
    assert.equal(parseTailorRequest({ jobText: "x".repeat(JD_MIN_TEXT - 1), cv: cvPart }), null);
    assert.ok(parseTailorRequest({ jobText: "x".repeat(JD_MIN_TEXT), cv: cvPart }));
    assert.equal(parseTailorRequest({ jobText: ` ${" ".repeat(60)} short `, cv: cvPart }), null);
  });

  test("returns null when there is nothing to tailor", () => {
    assert.equal(parseTailorRequest({ jobText: JOB, cv: {} }), null);
    assert.equal(parseTailorRequest({ jobText: JOB }), null);
    assert.equal(parseTailorRequest({ jobText: JOB, cv: { headline: "Accountant", skills: ["Excel"] } }), null);
    // A role with a title and no bullet gives an editor nothing to edit.
    assert.equal(parseTailorRequest({ jobText: JOB, cv: { roles: [{ id: "a", title: "Accountant", bullets: [] }] } }), null);
    assert.equal(parseTailorRequest("nope"), null);
    assert.equal(parseTailorRequest(null), null);
  });

  test("a bullet, a summary or two skills is enough", () => {
    assert.ok(parseTailorRequest({ jobText: JOB, cv: { roles: [{ id: "a", bullets: ["Did a thing."] }] } }));
    assert.ok(parseTailorRequest({ jobText: JOB, cv: { summary: "A summary." } }));
    assert.ok(parseTailorRequest({ jobText: JOB, cv: { skills: ["Excel", "VAT"] } }));
  });

  test("ignores junk: non-strings, roles without an id, repeated ids", () => {
    const parsed = parseTailorRequest({
      jobText: JOB,
      cv: {
        skills: ["ok", 5, null, "also"],
        roles: [
          { title: "No id", bullets: ["x"] },
          { id: "a", title: "Kept", bullets: ["one", 7, "three"] },
          { id: "a", title: "Repeated id", bullets: ["y"] },
          "not a role",
        ],
      },
    });
    assert.deepEqual(parsed?.cv.skills, ["ok", "also"]);
    assert.equal(parsed?.cv.roles.length, 1);
    // The non-string keeps its position as a blank: positions are addresses.
    assert.deepEqual(parsed?.cv.roles[0].bullets, ["one", "", "three"]);
  });
});
