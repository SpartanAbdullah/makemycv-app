import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NUMBER_CHIPS, bulletNudge, cleanNumber, dutyOpener, hasInventedFigure, starterExamples, withNumber } from "./bulletCoach";
import { suggestionsForRole } from "./data/ideaSuggestions";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("the nudge on a bullet", () => {
  test("a duty opener is named in the person's own capitals", () => {
    const n = bulletNudge("responsible for handling customer orders");
    assert.equal(n?.kind, "duty");
    assert.equal(n?.fix, "action_verbs");
    assert.ok(n?.message.includes("“responsible for”"));
    assert.equal(dutyOpener("Duties included answering the phone"), "Duties included");
    assert.equal(dutyOpener("Responsibly sourced 14 suppliers"), null);
  });
  test("no action at the start", () => {
    assert.equal(bulletNudge("The shop floor and the stock room daily")?.kind, "no_verb");
  });
  test("an action with no figure asks for the person's own number", () => {
    const n = bulletNudge("Prepared the monthly sales report for the manager");
    assert.equal(n?.kind, "no_figure");
    assert.equal(n?.fix, "metrics");
    assert.ok(n?.message.includes("your own number only"));
  });
  test("a good line, a short line and a line with a blank are left alone", () => {
    assert.equal(bulletNudge("Prepared 12 monthly sales reports for the manager"), null);
    assert.equal(bulletNudge("Responsible for"), null);
    assert.equal(bulletNudge(""), null);
    assert.equal(bulletNudge(undefined), null);
    assert.equal(bulletNudge("Closed __ new accounts in the UAE market"), null);
  });
  test("a nudge never repeats the line beyond its opening words, and states no figure of its own", () => {
    const line = "Responsible for the secret project Falcon with Ahmed";
    const m = bulletNudge(line)!.message;
    assert.ok(!m.includes("Falcon") && !m.includes("Ahmed"));
    for (const t of ["Responsible for x y z", "The shop floor and stock daily", "Prepared the monthly sales report today"]) {
      assert.ok(!/\d+\s*%/.test(bulletNudge(t)!.message));
    }
  });
});

describe("number chips insert the person's own number only", () => {
  test("nothing is added without a number", () => {
    for (const c of NUMBER_CHIPS) {
      assert.equal(withNumber("Handled customer orders.", c.id, ""), "Handled customer orders.");
      assert.equal(withNumber("Handled customer orders.", c.id, "many"), "Handled customer orders.");
    }
  });
  test("the phrase goes before the full stop, with the number as typed", () => {
    assert.equal(withNumber("Handled customer orders.", "per_day", "40"), "Handled customer orders, about 40 a day.");
    assert.equal(withNumber("Managed supplier contracts", "aed", "1.2m"), "Managed supplier contracts, worth AED 1.2m");
    assert.equal(withNumber("Cut delivery complaints.", "percent", "15"), "Cut delivery complaints by 15%.");
    assert.equal(withNumber("Trained new cashiers", "team", " 6 "), "Trained new cashiers in a team of 6");
  });
  test("no chip's phrase holds a figure of its own", () => {
    for (const c of NUMBER_CHIPS) assert.ok(!/\d/.test(c.phrase("N")), c.id);
  });
  test("what counts as a number", () => {
    assert.equal(cleanNumber("1,200"), "1,200");
    assert.equal(cleanNumber("40+"), "40+");
    assert.equal(cleanNumber("15."), "15");
    assert.equal(cleanNumber("about 40"), "");
    assert.equal(cleanNumber("<b>4"), "");
  });
});

describe("starter bullets", () => {
  test("every example shown for a first role leaves the figure blank", () => {
    for (const title of ["Sales Executive", "Accountant", "Registered Nurse", "Driver", "Site Engineer", "Teacher", "Something Unusual"]) {
      const shown = starterExamples(suggestionsForRole(title).bullets);
      for (const b of shown) assert.ok(!hasInventedFigure(b), `${title}: ${b}`);
    }
  });
  test("an example with a figure in it is never shown", () => {
    assert.deepEqual(starterExamples(["Grew sales by 30%", "Grew sales by __%"]), ["Grew sales by __%"]);
  });
});

describe("the Experience step's coach keeps its promises", () => {
  const ui = read("components", "builder", "BulletCoach.tsx");
  test("nothing is sent before the consent press, and only through the 3B hook", () => {
    assert.ok(!ui.includes("fetch("));
    assert.ok(ui.includes("useFixRewrite()"));
    const start = ui.slice(ui.indexOf("const start = "), ui.indexOf("const accept = "));
    assert.ok(start.indexOf("hasConsent()") >= 0 && start.indexOf("hasConsent()") < start.indexOf("void run()"));
    assert.ok(ui.includes("FIX_DISCLOSURE.bullet"));
  });
  test("the AI button is behind the switch; the nudge is never an error", () => {
    assert.ok(ui.includes("AI_FIXES_ON &&"));
    assert.ok(!ui.includes("aria-invalid") && !ui.includes("--ff-red"));
  });
  test("Accept is never disabled", () => {
    const accept = ui.slice(ui.indexOf("data-coach-accept"), ui.indexOf("data-coach-edit"));
    assert.ok(!accept.includes("disabled"));
  });
});

describe("JD Match states no uplift (Part A)", () => {
  const files = fs.readdirSync(path.join(process.cwd(), "components", "jdmatch")).filter((f) => f.endsWith(".tsx"));
  test("no '+N%' is drawn anywhere on JD Match or the report's job panel", () => {
    for (const f of [...files.map((x) => ["components", "jdmatch", x]), ["components", "resume-checker", "ReportJobTarget.tsx"]]) {
      const src = read(...f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      assert.ok(!/\+\s*\{[^}]*\}\s*%|\+\s*\d+\s*%|\}\s*%\s*(more|higher|better|boost)/i.test(src), f.join("/"));
      assert.ok(!/\b(boost|guarantee[ds]?|more likely|increase your chances|higher chance)\b/i.test(src), f.join("/"));
    }
  });
  test("the coach's chip names the kind of requirement", () => {
    const coach = read("components", "jdmatch", "JdCoach.tsx");
    assert.ok(coach.includes("{JD_CATEGORY_LABELS[current.category]}"));
    assert.ok(!coach.includes("lift("));
  });
});
