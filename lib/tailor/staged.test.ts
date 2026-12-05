/**
 * Tests for the plan → staged changes mapping (lib/tailor/staged.ts) and for
 * the three staged shapes it adds to the JD Match replay
 * (lib/jdMatch/applyFix.ts): a change is reviewable on its own, skipping one
 * leaves the rest, and nothing is ever added to the CV.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { isCompoundTerm, keptCount, missingTermCategory, packChanges, planToPackItems } from "./staged";
import { applyTailorPlan } from "./applyPlan";
import { applyPendingChanges, type PendingChange } from "../jdMatch/applyFix";
import type { TailorPlan } from "./reply";
import type { CvData } from "../types/cv";
import type { JdTerm } from "../jdMatch/types";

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
    summary: "Accountant in  UAE trading companies. ",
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
  skillOrder: ["Bank Reconciliation", "VAT", "Tally"],
  missing: [],
  ...over,
});

const ids = () => {
  let n = 0;
  return () => `c${++n}`;
};

const fullPlan = plan({
  summary: "Accountant handling month-end close in UAE trading companies.",
  bullets: [
    { roleId: "r2", index: 0, original: "Reconciled bank accounts.", text: "Reconciled bank accounts every month." },
    { roleId: "r1", index: 2, original: "Filed VAT returns.", text: "Filed VAT returns on the FTA portal." },
    { roleId: "r1", index: 0, original: "Prepared monthly accounts.", text: "Prepared monthly management accounts." },
  ],
  skillOrder: ["VAT", "Tally", "Bank Reconciliation"],
  missing: ["IFRS", "SAP"],
});

describe("planToPackItems", () => {
  test("one item per change, in the CV's order: summary, bullets by role and position, skill order", () => {
    const items = planToPackItems(fullPlan, makeCv(), ids());
    assert.deepEqual(
      items.map((i) => [i.kind, i.where]),
      [
        ["summary", "Summary"],
        ["bullet", "Accountant · Example Trading LLC"],
        ["bullet", "Accountant · Example Trading LLC"],
        ["bullet", "Junior Accountant · Sample Foods LLC"],
        ["skillOrder", "Skills order"],
      ],
    );
    // Every item says what the CV has and what it would have.
    assert.equal(items[0].before, "Accountant in UAE trading companies.");
    assert.equal(items[0].after, "Accountant handling month-end close in UAE trading companies.");
    assert.equal(items[1].before, "Prepared monthly accounts.");
    assert.equal(items[2].before, "Filed VAT returns.");
    assert.equal(items[2].after, "Filed VAT returns on the FTA portal.");
    assert.equal(items[4].before, "Bank Reconciliation · VAT · Tally");
    assert.equal(items[4].after, "VAT · Tally · Bank Reconciliation");
    // An item's id is its change's id: keep / skip works on the pending list.
    for (const item of items) assert.equal(item.id, item.change.id);
    assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  });

  test("staging every item gives the CV applyTailorPlan gives", () => {
    const cv = makeCv();
    const staged = applyPendingChanges(cv, packChanges(planToPackItems(fullPlan, cv, ids())));
    assert.deepEqual(staged, applyTailorPlan(cv, fullPlan));
  });

  test("the missing list is never turned into a change", () => {
    const cv = makeCv();
    const items = planToPackItems(plan({ missing: ["IFRS", "SAP", "ACCA"] }), cv, ids());
    assert.deepEqual(items, []);
    const staged = applyPendingChanges(cv, packChanges(planToPackItems(fullPlan, cv, ids())));
    const text = JSON.stringify(staged);
    assert.ok(!text.includes("IFRS") && !text.includes("SAP"));
    assert.equal(staged.skills.length, cv.skills.length);
    assert.equal(staged.certifications.length, 0);
  });

  test("a bullet the CV no longer has word for word is not offered", () => {
    const items = planToPackItems(
      plan({
        bullets: [
          { roleId: "r1", index: 0, original: "Prepared the monthly accounts.", text: "Prepared management accounts." },
          { roleId: "r1", index: 1, original: "", text: "Led the audit." }, // a blank bullet is never filled in
          { roleId: "r1", index: 9, original: "Nothing here.", text: "Appended." }, // no such bullet
          { roleId: "gone", index: 0, original: "Prepared monthly accounts.", text: "Other role." },
          { roleId: "r2", index: 0, original: "Reconciled bank accounts.", text: "Reconciled bank accounts." }, // unchanged
        ],
      }),
      makeCv(),
      ids(),
    );
    assert.deepEqual(items, []);
  });

  test("two rewrites of one bullet: the first is offered once", () => {
    const items = planToPackItems(
      plan({
        bullets: [
          { roleId: "r2", index: 0, original: "Reconciled bank accounts.", text: "First rewrite." },
          { roleId: "r2", index: 0, original: "Reconciled bank accounts.", text: "Second rewrite." },
        ],
      }),
      makeCv(),
      ids(),
    );
    assert.equal(items.length, 1);
    assert.equal(items[0].after, "First rewrite.");
  });

  test("no summary is written for a CV that has none, or over one that was sent cut", () => {
    const none = makeCv();
    none.personal.summary = "  ";
    assert.deepEqual(planToPackItems(plan({ summary: "A new summary." }), none, ids()), []);

    const long = makeCv();
    long.personal.summary = "word ".repeat(400); // 2,000 characters: the excerpt carried 1,200
    assert.deepEqual(planToPackItems(plan({ summary: "A shorter summary." }), long, ids()), []);
  });

  test("an unchanged skill order is not a change; names the CV does not have are never added", () => {
    const cv = makeCv();
    assert.deepEqual(planToPackItems(plan({}), cv, ids()), []);
    const items = planToPackItems(plan({ skillOrder: ["SAP", "Tally", "IFRS"] }), cv, ids());
    assert.equal(items.length, 1);
    assert.equal(items[0].after, "Tally · Bank Reconciliation · VAT");
    const staged = applyPendingChanges(cv, packChanges(items));
    assert.deepEqual(staged.skills.map((s) => s.id), ["s3", "s1", "s2"]);
    // The skill objects are the CV's own: level and category travel with them.
    assert.deepEqual(staged.skills[2], { id: "s2", name: "VAT", category: "technical", level: "advanced" });
  });

  test("the CV passed in is not touched", () => {
    const cv = makeCv();
    const snapshot = JSON.stringify(cv);
    applyPendingChanges(cv, packChanges(planToPackItems(fullPlan, cv, ids())));
    assert.equal(JSON.stringify(cv), snapshot);
  });
});

describe("keep and skip on the staged list", () => {
  test("skipping one change leaves the others, and the skipped text stays as the CV had it", () => {
    const cv = makeCv();
    const items = planToPackItems(fullPlan, cv, ids());
    const skipped = items[2]; // "Filed VAT returns."
    const pending = packChanges(items).filter((c) => c.id !== skipped.id);
    assert.equal(keptCount(items, pending), items.length - 1);
    const staged = applyPendingChanges(cv, pending);
    assert.equal(staged.experience[0].bullets[2], cv.experience[0].bullets[2]);
    assert.equal(staged.experience[0].bullets[0], "Prepared monthly management accounts.");
    assert.equal(staged.experience[1].bullets[0], "Reconciled bank accounts every month.");
    assert.equal(staged.personal.summary, "Accountant handling month-end close in UAE trading companies.");
  });

  test("skipping the skill order keeps the CV's order", () => {
    const cv = makeCv();
    const items = planToPackItems(fullPlan, cv, ids());
    const order = items.find((i) => i.kind === "skillOrder")!;
    const staged = applyPendingChanges(cv, packChanges(items).filter((c) => c.id !== order.id));
    assert.deepEqual(staged.skills, cv.skills);
  });

  test("a staged rewrite does not land on a bullet or a summary edited since", () => {
    const cv = makeCv();
    const changes = packChanges(planToPackItems(fullPlan, cv, ids()));
    const edited = makeCv();
    edited.experience[0].bullets[0] = "Prepared the group's monthly accounts.";
    edited.personal.summary = "A summary the user rewrote.";
    const staged = applyPendingChanges(edited, changes);
    assert.equal(staged.experience[0].bullets[0], "Prepared the group's monthly accounts.");
    assert.equal(staged.personal.summary, "A summary the user rewrote.");
    // The untouched bullet still takes its rewrite.
    assert.equal(staged.experience[1].bullets[0], "Reconciled bank accounts every month.");
  });

  test("the older staged shapes replay as before", () => {
    const cv = makeCv();
    const changes: PendingChange[] = [
      { id: "a", kind: "skill", term: "Power BI" },
      { id: "b", kind: "cert", term: "ACCA" },
      { id: "c", kind: "bullet", experienceId: "r2", bulletIndex: 0, text: "Woven bullet." },
    ];
    const staged = applyPendingChanges(cv, changes);
    assert.equal(staged.skills.at(-1)?.name, "Power BI");
    assert.equal(staged.certifications[0].name, "ACCA");
    assert.equal(staged.experience[1].bullets[0], "Woven bullet.");
    // A skill staged before the reorder is kept by it, at the end.
    const order: PendingChange = { id: "d", kind: "skillOrder", order: ["Tally", "VAT", "Bank Reconciliation"] };
    assert.deepEqual(
      applyPendingChanges(cv, [...changes, order]).skills.map((s) => s.name),
      ["Tally", "VAT", "Bank Reconciliation", "Power BI"],
    );
    // No change at all returns the same object, so the store can skip the write.
    assert.equal(applyPendingChanges(cv, [{ id: "e", kind: "skillOrder", order: [] }]), cv);
    assert.equal(applyPendingChanges(cv, [{ id: "f", kind: "summary", original: "Not this.", text: "X" }]), cv);
  });
});

describe("missingTermCategory", () => {
  const jdTerms: JdTerm[] = [
    { term: "IFRS", category: "hardSkills", matched: false },
    { term: "SAP", category: "tools", matched: false },
    { term: "ACCA", category: "certifications", matched: false },
  ];

  test("the advert's own bucket wins when JD Match extracted the term", () => {
    assert.equal(missingTermCategory("sap", jdTerms), "tools");
    assert.equal(missingTermCategory(" ACCA ", jdTerms), "certifications");
  });

  test("a term that reads like a licence or a qualification goes through the guarded bucket", () => {
    for (const term of ["DHA licence", "valid nursing license", "CPA certification", "RERA registration", "Chartered accountant", "CMA qualified"]) {
      assert.equal(missingTermCategory(term, []), "certifications", term);
    }
  });

  test("an ordinary skill is added as a skill", () => {
    for (const term of ["Budgeting", "Team leadership", "Power BI"]) {
      assert.equal(missingTermCategory(term, []), "hardSkills", term);
    }
  });
});

describe("isCompoundTerm", () => {
  test("alternatives and lists are not one claim, so they get no tick", () => {
    for (const term of ["ACCA, CPA or CA", "SAP or Oracle ERP", "ACCA/CPA/CA", "PMP and/or PRINCE2"]) {
      assert.equal(isCompoundTerm(term), true, term);
    }
  });

  test("a single term is tickable, including one that merely contains the letters 'or'", () => {
    for (const term of ["IFRS", "Corporate tax", "Cash flow forecasting", "Oracle ERP", "Vendor management"]) {
      assert.equal(isCompoundTerm(term), false, term);
    }
  });
});
