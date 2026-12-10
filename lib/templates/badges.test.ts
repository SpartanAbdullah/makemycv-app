import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { STRUCTURAL_TONES, pickerBadges, type TemplateBadge } from "./badges";

const ATS: TemplateBadge = { label: "ATS-Friendly", tone: "ats" };
const DESIGN: TemplateBadge = { label: "Design-led", tone: "neutral" };
const NEW: TemplateBadge = { label: "New", tone: "new" };
const RECOMMENDED: TemplateBadge = { label: "Recommended", tone: "recommended" };

describe("pickerBadges", () => {
  it("keeps the structural badge when the template is also New", () => {
    assert.deepEqual(pickerBadges([NEW, ATS]), { structural: ATS, highlight: NEW });
    assert.deepEqual(pickerBadges([NEW, DESIGN]), { structural: DESIGN, highlight: NEW });
  });

  it("keeps the structural badge when the template is also Recommended", () => {
    assert.deepEqual(pickerBadges([RECOMMENDED, ATS]), {
      structural: ATS,
      highlight: RECOMMENDED,
    });
  });

  it("draws no extra tag on a template that has none", () => {
    assert.deepEqual(pickerBadges([ATS]), { structural: ATS, highlight: undefined });
    assert.deepEqual(pickerBadges([DESIGN]), { structural: DESIGN, highlight: undefined });
  });

  it("puts Recommended ahead of New when a template has both", () => {
    assert.equal(pickerBadges([NEW, RECOMMENDED, ATS]).highlight, RECOMMENDED);
  });

  it("draws nothing for a template without badges", () => {
    assert.deepEqual(pickerBadges(undefined), {});
    assert.deepEqual(pickerBadges([]), {});
  });
});

/* The registry is a .tsx file, which lib tests cannot import, so it is read
   as text (the way capabilities.test.ts reads it). */
const REGISTRY_SRC = fs.readFileSync(
  path.join(process.cwd(), "lib", "templates", "index.tsx"),
  "utf8",
);
const REGISTRY = REGISTRY_SRC.slice(REGISTRY_SRC.indexOf("export const templates"));
const ENTRIES = [...REGISTRY.matchAll(/^ {4}id: "([a-z-]+)",[\s\S]*?^ {2}\},/gm)].map(
  (m) => ({
    id: m[1],
    tones: [...m[0].matchAll(/tone: "([a-z]+)"/g)].map((t) => t[1]),
  }),
);

describe("template registry badges", () => {
  it("reads the registry", () => {
    assert.equal(ENTRIES.length, 14, `entries: ${ENTRIES.map((e) => e.id).join(", ")}`);
  });

  // The picker draws the structural badge on every card. A template with
  // none, or with both, would show a visitor nothing or a contradiction.
  it("gives every template exactly one structural badge", () => {
    for (const { id, tones } of ENTRIES) {
      const structural = tones.filter((t) =>
        (STRUCTURAL_TONES as readonly string[]).includes(t),
      );
      assert.equal(
        structural.length,
        1,
        `${id}: structural badges found: ${structural.join(", ") || "none"}`,
      );
    }
  });

  it("marks exactly one template Recommended", () => {
    const recommended = ENTRIES.filter((e) => e.tones.includes("recommended"));
    assert.deepEqual(
      recommended.map((e) => e.id),
      ["classic"],
    );
  });
});
