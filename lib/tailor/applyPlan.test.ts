/**
 * Tests for applyTailorPlan (lib/tailor/applyPlan.ts): a new CV comes back,
 * the input is untouched, and nothing is ever added.
 */
import { test } from "node:test";
import { strict as assert } from "node:assert";

import { applyTailorPlan } from "./applyPlan";
import { buildTailorRequest } from "./payload";
import { readTailorReply, type TailorPlan } from "./reply";
import type { CvData } from "../types/cv";

const makeCv = (): CvData => ({
  personal: {
    firstName: "Test",
    lastName: "Candidate",
    headline: "Accountant",
    email: "t@example.com",
    phone: "",
    location: "Dubai",
    website: "",
    linkedin: "",
    summary: "Accountant in UAE trading companies.",
  },
  experience: [
    {
      id: "r1",
      company: "Example Trading LLC",
      role: "Accountant",
      location: "Dubai",
      startDate: "Jan 2021",
      endDate: "",
      isCurrent: true,
      bullets: ["Prepared monthly accounts.", "", "Filed  VAT returns. "],
    },
    {
      id: "r2",
      company: "Sample Foods LLC",
      role: "Junior Accountant",
      location: "Sharjah",
      startDate: "2018",
      endDate: "2020",
      isCurrent: false,
      bullets: ["Reconciled bank accounts."],
    },
  ],
  education: [{ id: "e", school: "Uni", degree: "BCom", field: "", startDate: "2014", endDate: "2018" }],
  skills: [
    { id: "s1", name: "Bank Reconciliation" },
    { id: "s2", name: "VAT", category: "technical", level: "advanced" },
    { id: "s3", name: "Tally" },
  ],
  languages: [{ id: "l", name: "English" }],
  certifications: [],
  projects: [],
  settings: { templateId: "classic" },
});

const plan = (over: Partial<TailorPlan>): TailorPlan => ({
  summary: null,
  bullets: [],
  skillOrder: [],
  missing: [],
  ...over,
});

test("applies the summary, the bullet rewrites and the skill order to a new CV", () => {
  const cv = makeCv();
  const out = applyTailorPlan(
    cv,
    plan({
      summary: "Accountant in UAE trading companies, covering VAT.",
      bullets: [
        { roleId: "r1", index: 2, original: "Filed VAT returns.", text: "Prepared and filed VAT returns." },
        { roleId: "r2", index: 0, original: "Reconciled bank accounts.", text: "Reconciled bank accounts each month." },
      ],
      skillOrder: ["VAT", "Tally", "Bank Reconciliation"],
    }),
  );
  assert.equal(out.personal.summary, "Accountant in UAE trading companies, covering VAT.");
  assert.deepEqual(out.experience[0].bullets, ["Prepared monthly accounts.", "", "Prepared and filed VAT returns."]);
  assert.deepEqual(out.experience[1].bullets, ["Reconciled bank accounts each month."]);
  assert.deepEqual(out.skills.map((s) => s.name), ["VAT", "Tally", "Bank Reconciliation"]);
  // The skill objects are the CV's own: id, level and category travel with the name.
  assert.deepEqual(out.skills[0], { id: "s2", name: "VAT", category: "technical", level: "advanced" });
});

test("leaves its input untouched and returns a different object", () => {
  const cv = makeCv();
  const before = JSON.stringify(cv);
  const frozen = makeCv();
  Object.freeze(frozen.personal);
  Object.freeze(frozen.experience);
  frozen.experience.forEach((e) => Object.freeze(e.bullets));
  Object.freeze(frozen.skills);
  const change = plan({
    summary: "New summary.",
    bullets: [{ roleId: "r1", index: 0, original: "Prepared monthly accounts.", text: "Prepared monthly management accounts." }],
    skillOrder: ["Tally", "VAT", "Bank Reconciliation"],
  });
  const out = applyTailorPlan(cv, change);
  assert.equal(JSON.stringify(cv), before);
  assert.notEqual(out, cv);
  assert.notEqual(out.experience, cv.experience);
  assert.notEqual(out.skills, cv.skills);
  // A frozen input would throw on any write.
  assert.doesNotThrow(() => applyTailorPlan(frozen, change));
});

test("an empty plan still returns a new object with the same content", () => {
  const cv = makeCv();
  const out = applyTailorPlan(cv, plan({}));
  assert.notEqual(out, cv);
  assert.deepEqual(out, cv);
});

test("nothing is added: counts of bullets, skills and certifications never grow", () => {
  const cv = makeCv();
  const out = applyTailorPlan(
    cv,
    plan({
      bullets: [
        { roleId: "r1", index: 1, original: "", text: "Filled a blank bullet." },
        { roleId: "r1", index: 9, original: "", text: "Appended a bullet." },
        { roleId: "nope", index: 0, original: "x", text: "Unknown role." },
      ],
      skillOrder: ["SAP", "VAT", "IFRS"],
      missing: ["SAP", "IFRS", "ACCA"],
    }),
  );
  assert.deepEqual(out.experience, cv.experience);
  assert.deepEqual(out.skills.map((s) => s.name), ["VAT", "Bank Reconciliation", "Tally"]);
  assert.deepEqual(out.certifications, []);
  assert.equal(JSON.stringify(out).includes("SAP"), false);
  assert.equal(JSON.stringify(out).includes("ACCA"), false);
});

test("a CV with no summary is not given one", () => {
  const cv = makeCv();
  cv.personal.summary = "";
  assert.equal(applyTailorPlan(cv, plan({ summary: "A new summary." })).personal.summary, "");
});

test("a rewrite written from text the CV no longer has is skipped", () => {
  const cv = makeCv();
  const change = plan({
    bullets: [{ roleId: "r2", index: 0, original: "Reconciled bank accounts.", text: "Reconciled bank accounts each month." }],
  });
  cv.experience[1].bullets[0] = "Reconciled 12 bank accounts and 3 credit cards.";
  assert.deepEqual(applyTailorPlan(cv, change).experience[1].bullets, ["Reconciled 12 bank accounts and 3 credit cards."]);
});

test("skills the plan does not name keep their order after the ones it does", () => {
  const cv = makeCv();
  const out = applyTailorPlan(cv, plan({ skillOrder: ["tally"] }));
  assert.deepEqual(out.skills.map((s) => s.name), ["Tally", "Bank Reconciliation", "VAT"]);
});

test("end to end: request, reply and apply agree on which bullet is which", () => {
  const cv = makeCv();
  const request = buildTailorRequest(cv, "Senior Accountant for a Dubai trading group. VAT returns and reporting.");
  const reply = readTailorReply(
    {
      stop_reason: "end_turn",
      content: [
        {
          type: "text",
          text: JSON.stringify({
            summary: null,
            // Index 2 is the CV's third bullet; the blank second one must not shift it.
            bullets: [{ roleId: "r1", index: 2, text: "Prepared and filed VAT returns." }],
            skillOrder: ["VAT"],
            missing: ["IFRS"],
          }),
        },
      ],
    },
    request,
  );
  assert.equal(reply.kind, "plan");
  if (reply.kind !== "plan") return;
  const out = applyTailorPlan(cv, reply.plan);
  assert.deepEqual(out.experience[0].bullets, ["Prepared monthly accounts.", "", "Prepared and filed VAT returns."]);
  assert.deepEqual(out.skills.map((s) => s.name), ["VAT", "Bank Reconciliation", "Tally"]);
});
