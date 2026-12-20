/**
 * What Continue does with the roles on the Experience step (4A).
 * See experienceRoles.ts.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import type { CvExperience } from "../types/cv";
import {
  ROLE_FIELD_LABELS,
  ROLE_FIELD_MESSAGES,
  ROLE_REQUIRED_FIELDS,
  isUntouchedRole,
  pruneUntouchedRoles,
  restoreRoles,
  roleProblems,
} from "./experienceRoles";

const role = (id: string, over: Partial<CvExperience> = {}): CvExperience => ({
  id,
  company: "",
  role: "",
  location: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  bullets: [""],
  ...over,
});

const full = (id: string, over: Partial<CvExperience> = {}) =>
  role(id, {
    role: "Cashier",
    company: "Example Market",
    startDate: "Mar 2021",
    bullets: ["Handled cash for a 12-till store."],
    ...over,
  });

describe("an untouched card", () => {
  it("is one with nothing typed and nothing ticked", () => {
    assert.equal(isUntouchedRole(role("a")), true);
    assert.equal(isUntouchedRole(role("a", { bullets: ["", "   "] })), true);
    assert.equal(isUntouchedRole(role("a", { bullets: [] })), true);
  });

  it("anything typed or ticked makes it a role: it is never removed for the person", () => {
    for (const over of [
      { role: "Cashier" },
      { company: "Example Market" },
      { startDate: "2021" },
      { endDate: "2022" },
      { location: "Dubai" },
      { isCurrent: true },
      { bullets: ["", "Stocked shelves"] },
    ] as Partial<CvExperience>[]) {
      assert.equal(isUntouchedRole(role("a", over)), false, JSON.stringify(over));
    }
  });
});

describe("Continue takes untouched cards off the list", () => {
  it("an empty Role 2 after a filled Role 1 goes, Role 1 stays", () => {
    const { kept, removed } = pruneUntouchedRoles([full("a"), role("b")]);
    assert.deepEqual(kept.map((r) => r.id), ["a"]);
    assert.deepEqual(removed.map((r) => [r.index, r.role.id]), [[1, "b"]]);
  });

  it("an empty card between two roles goes, and the order of the rest holds", () => {
    const { kept, removed } = pruneUntouchedRoles([full("a"), role("b"), full("c"), role("d")]);
    assert.deepEqual(kept.map((r) => r.id), ["a", "c"]);
    assert.deepEqual(removed.map((r) => r.index), [1, 3]);
  });

  it("a fresher's single empty card is left exactly as it is", () => {
    const only = [role("a")];
    const { kept, removed } = pruneUntouchedRoles(only);
    assert.deepEqual(kept, only);
    assert.equal(removed.length, 0);
  });

  it("when every card is empty the first one stays, so there is a card to type in", () => {
    const { kept, removed } = pruneUntouchedRoles([role("a"), role("b"), role("c")]);
    assert.deepEqual(kept.map((r) => r.id), ["a"]);
    assert.deepEqual(removed.map((r) => r.role.id), ["b", "c"]);
  });

  it("a half-filled card is never removed", () => {
    const { kept, removed } = pruneUntouchedRoles([full("a"), role("b", { location: "Dubai" })]);
    assert.equal(kept.length, 2);
    assert.equal(removed.length, 0);
  });

  it("no card at all is no card at all", () => {
    assert.deepEqual(pruneUntouchedRoles([]), { kept: [], removed: [] });
  });
});

describe("Undo puts them back", () => {
  it("each card returns to where it stood", () => {
    const before = [full("a"), role("b"), full("c"), role("d")];
    const { kept, removed } = pruneUntouchedRoles(before);
    assert.deepEqual(restoreRoles(kept, removed), before);
  });

  it("a list that changed since still gets its cards back, once", () => {
    const { removed } = pruneUntouchedRoles([full("a"), role("b"), role("c")]);
    const now = [full("a"), full("z")];
    const back = restoreRoles(now, removed);
    assert.deepEqual(back.map((r) => r.id), ["a", "b", "c", "z"]);
    assert.deepEqual(restoreRoles(back, removed).map((r) => r.id), ["a", "b", "c", "z"], "pressing twice adds nothing");
  });

  it("a place past the end is the end", () => {
    const back = restoreRoles([], [{ index: 5, role: role("b") }]);
    assert.deepEqual(back.map((r) => r.id), ["b"]);
  });
});

describe("what Continue asks of a role", () => {
  it("nothing of an untouched card", () => {
    assert.deepEqual(roleProblems(role("a")), []);
  });

  it("a job title, a company, a start date and one achievement of a role with something in it", () => {
    assert.deepEqual(roleProblems(role("a", { location: "Dubai" })), ["role", "company", "startDate", "bullets"]);
    assert.deepEqual(roleProblems(full("a")), []);
    assert.deepEqual(roleProblems(full("a", { company: " " })), ["company"]);
    assert.deepEqual(roleProblems(full("a", { startDate: "" })), ["startDate"]);
  });

  it("an empty achievement row beside a written one stops nothing", () => {
    assert.deepEqual(roleProblems(full("a", { bullets: ["Handled cash for a 12-till store.", "", "  "] })), []);
  });

  it("no achievement, or only a scrap of one, is asked for", () => {
    assert.deepEqual(roleProblems(full("a", { bullets: [""] })), ["bullets"]);
    assert.deepEqual(roleProblems(full("a", { bullets: ["ok"] })), ["bullets"]);
  });

  it("an end date and a city are never asked for", () => {
    assert.deepEqual(roleProblems(full("a", { endDate: "", location: "" })), []);
  });
});

describe("a message names its field by the label on the screen", () => {
  it("each message starts with its field's label, word for word", () => {
    for (const field of ROLE_REQUIRED_FIELDS) {
      assert.ok(
        ROLE_FIELD_MESSAGES[field].startsWith(ROLE_FIELD_LABELS[field]),
        `${field}: "${ROLE_FIELD_MESSAGES[field]}" does not start with "${ROLE_FIELD_LABELS[field]}"`,
      );
    }
  });

  it("the step draws its labels from the same list, and no label is typed there by hand", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "components", "builder", "steps", "ExperienceStep.tsx"),
      "utf8",
    );
    for (const key of ["role", "company", "startDate", "endDate", "location", "bullets"]) {
      assert.match(src, new RegExp(`ROLE_FIELD_LABELS\\.${key}\\b`), `the ${key} label is not drawn from the list`);
    }
    assert.doesNotMatch(src, /label="(Job title|Company|Start|End|Start date|End date|City)"/);
    assert.doesNotMatch(src, /Role is required/);
  });

  it("the step no longer runs the old schema, whose words were 'Role is required'", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "components", "builder", "steps", "ExperienceStep.tsx"),
      "utf8",
    );
    assert.doesNotMatch(src, /zodResolver|experienceSchema/);
  });
});

describe("one AI button, and its choices in words", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "components", "builder", "steps", "ExperienceStep.tsx"),
    "utf8",
  );

  it("'Suggest bullets with AI' is written once", () => {
    assert.equal(src.match(/"Suggest bullets with AI"/g)?.length, 1);
  });

  it("the sentence saying what is sent is still on the step", () => {
    assert.match(src, /<AiDisclosure\b/);
  });

  it("Accept, Edit and Reject are words on the buttons", () => {
    for (const word of ["Accept", "Edit", "Reject"]) {
      assert.match(src, new RegExp(`>\\s*${word}\\s*</button>`), `${word} is not written on its button`);
    }
  });
});
