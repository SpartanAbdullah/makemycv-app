import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { STANDALONE_DISCLOSURE, STANDALONE_MIN_CHARS, aboutIsUsable, applyStandaloneStart, buildStandaloneRequest, cleanAbout } from "./standalone";
import { parseCoverLetterRequest } from "./payload";
import { defaultCvData } from "../store/cvStore";
import type { CvData } from "../types/cv";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const ABOUT =
  "I am an accountant with six years in trading companies in Sharjah. I do month-end close, VAT returns and bank reconciliation. Reach me on sana.k@example.com or 050 123 4567, linkedin.com/in/sana-example.";
const who = { firstName: "Sana", currentTitle: "Accountant", about: ABOUT };
const job = { company: "Example Trading LLC", jobTitle: "Senior Accountant" };

describe("a letter from a typed summary", () => {
  test("the request is the three boxes and the job, and nothing made up", () => {
    const req = buildStandaloneRequest(who, job);
    assert.equal(req.cv.firstName, "Sana");
    assert.equal(req.cv.headline, "Accountant");
    assert.equal(req.cv.latestRole, null);
    assert.deepEqual(req.cv.skills, []);
    assert.equal(req.cv.visaStatus, "");
    assert.equal(req.cv.availability, "");
    assert.ok(req.cv.summary.startsWith("I am an accountant with six years"));
  });
  test("contact details are removed before it is sent", () => {
    const sent = JSON.stringify(buildStandaloneRequest(who, job));
    for (const secret of ["sana.k@example.com", "050 123 4567", "linkedin.com/in/sana-example"]) assert.ok(!sent.includes(secret), secret);
  });
  test("the server takes it as it takes the CV path", () => {
    const parsed = parseCoverLetterRequest(JSON.parse(JSON.stringify(buildStandaloneRequest(who, job))));
    assert.ok(parsed && parsed.cv.summary.length > 0 && parsed.cv.latestRole === null);
  });
  test("too short a summary is not usable", () => {
    assert.ok(!aboutIsUsable("I am an accountant."));
    assert.ok(aboutIsUsable(ABOUT));
    assert.ok(cleanAbout("x".repeat(5000)).length <= 800);
    assert.ok(STANDALONE_MIN_CHARS >= 60);
  });
  test("the sentence names everything that is sent", () => {
    for (const word of ["first name", "job title", "summary", "job details", "removed"]) assert.ok(STANDALONE_DISCLOSURE.includes(word), word);
    const sentKeys = Object.entries(buildStandaloneRequest(who, job).cv).filter(([, v]) => (Array.isArray(v) ? v.length : v)).map(([k]) => k).sort();
    assert.deepEqual(sentKeys, ["firstName", "headline", "summary"]);
  });
});

describe("Build my CV with this", () => {
  const empty = (): CvData => JSON.parse(JSON.stringify(defaultCvData));
  test("fills only empty fields and says which", () => {
    const out = applyStandaloneStart(empty(), who);
    assert.deepEqual(out.added, ["first name", "headline", "summary"]);
    assert.equal(out.personal.firstName, "Sana");
    assert.ok(!out.personal.summary.includes("example.com"));
  });
  test("never replaces what is there", () => {
    const cv = empty();
    cv.personal.firstName = "Noor";
    cv.personal.summary = "Mine.";
    const out = applyStandaloneStart(cv, who);
    assert.deepEqual(out.added, ["headline"]);
    assert.equal(out.personal.firstName, "Noor");
    assert.equal(out.personal.summary, "Mine.");
  });
});

describe("the page keeps the promise", () => {
  const ui = read("components", "coverletter", "CoverLetterPanel.tsx");
  test("the typed-summary path shows its own sentence, and sends through the one hook", () => {
    assert.ok(ui.includes("STANDALONE_DISCLOSURE"));
    assert.ok(ui.includes("buildStandaloneRequest("));
    assert.ok(!ui.includes("fetch("));
  });
  test("the letter can be copied and downloaded, and the page ends with build and check", () => {
    assert.ok(ui.includes("Copy text") && ui.includes("Download as Word"));
    assert.ok(ui.search(/<BuildCheckPair\s+tool="cover_letter"/) >= 0);
  });
});
