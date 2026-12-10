import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import type { CvData } from "../types/cv";
import {
  TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS,
  TEMPLATES_WITH_HIGHLIGHTS,
  TEMPLATES_WITHOUT_ACCENT,
  TEMPLATES_WITHOUT_DATE_OF_BIRTH,
  TEMPLATES_WITHOUT_PHOTO,
  accentNote,
  accentShows,
  highlightsSummary,
  describeOmittedDetails,
  getOmittedDetails,
  getTemplateCapabilities,
} from "./capabilities";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

/** Registry ids, read from the source because lib tests cannot import .tsx. */
const REGISTRY_SRC = read("lib", "templates", "index.tsx");
const REGISTRY_IDS = [
  ...REGISTRY_SRC.slice(REGISTRY_SRC.indexOf("export const templates")).matchAll(
    /^ {4}id: "([a-z-]+)",/gm,
  ),
].map((m) => m[1]);

/** The live template file behind each id (the two Professionals share one). */
const fileFor = (id: string) => (id === "professional-photo" ? "professional" : id);

/** Comments mention fields a template deliberately leaves out; code is what counts. */
const stripComments = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const templateCode = (id: string) =>
  stripComments(read("lib", "templates", `${fileFor(id)}.tsx`));

describe("template capabilities", () => {
  it("reads the registry", () => {
    assert.equal(REGISTRY_IDS.length, 14, `registry ids: ${REGISTRY_IDS.join(", ")}`);
    assert.ok(REGISTRY_IDS.includes("classic") && REGISTRY_IDS.includes("professional-photo"));
  });

  it("only names templates that exist", () => {
    for (const id of [
      ...TEMPLATES_WITHOUT_PHOTO,
      ...TEMPLATES_WITHOUT_DATE_OF_BIRTH,
      ...TEMPLATES_WITHOUT_ACCENT,
      ...TEMPLATES_WITH_HIGHLIGHTS,
      ...TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS,
    ]) {
      assert.ok(REGISTRY_IDS.includes(id), `"${id}" is not a template id`);
    }
  });

  // The tripwires. If one fails, a template changed what it prints: update
  // the list in capabilities.ts (and the PDF layout — both must agree).
  it("date-of-birth list matches the template sources", () => {
    for (const id of REGISTRY_IDS) {
      const prints = /\bdateOfBirth\b/.test(templateCode(id));
      assert.equal(
        getTemplateCapabilities(id).printsDateOfBirth,
        prints,
        `${id}: the source ${prints ? "prints" : "does not print"} the date of birth`,
      );
    }
  });

  it("photo list matches the template sources", () => {
    const files = new Set(REGISTRY_IDS.map(fileFor));
    for (const file of files) {
      const ids = REGISTRY_IDS.filter((id) => fileFor(id) === file);
      const readsSwitch = /personal\.showPhoto\b/.test(templateCode(ids[0]));
      const anyPrints = ids.some((id) => getTemplateCapabilities(id).printsPhoto);
      assert.equal(
        anyPrints,
        readsSwitch,
        `${file}.tsx ${readsSwitch ? "reads" : "does not read"} the photo switch`,
      );
    }
    // The plain Professional variant passes showPhoto={false}.
    assert.match(read("lib", "templates", "professional.tsx"), /showPhoto=\{false\}/);
    assert.equal(getTemplateCapabilities("professional").printsPhoto, false);
    assert.equal(getTemplateCapabilities("professional-photo").printsPhoto, true);
  });

  it("fixed-shape list matches the template sources", () => {
    // A template that draws a photo either reads the user's shape or is on
    // the fixed-shape list, where the Design panel offers no Round / Square.
    for (const id of REGISTRY_IDS) {
      const caps = getTemplateCapabilities(id);
      if (!caps.printsPhoto) {
        assert.equal(caps.photoShapeApplies, false, `${id} prints no photo`);
        continue;
      }
      const readsShape = /photoRadius|photoShape/.test(templateCode(id));
      assert.equal(
        caps.photoShapeApplies,
        readsShape,
        `${id} ${readsShape ? "reads" : "does not read"} the photo shape`,
      );
    }
    assert.equal(getTemplateCapabilities("professional-photo").photoShapeApplies, false);
    assert.equal(getTemplateCapabilities("classic").photoShapeApplies, true);
  });

  it("every template that draws a photo also obeys the user's switch", () => {
    // Professional Photo printed the photo with the switch off (audit T7).
    for (const id of REGISTRY_IDS) {
      if (!getTemplateCapabilities(id).printsPhoto) continue;
      assert.match(templateCode(id), /personal\.showPhoto\b/, `${id} ignores "Show photo on CV"`);
    }
    const pdf = stripComments(read("components", "pdf", "CVDocument.tsx"));
    assert.doesNotMatch(
      pdf,
      /withPhoto && theme\.photoVisible/,
      "the Professional PDF layout must also check data.personal.showPhoto",
    );
  });

  it("accent list matches the template sources", () => {
    for (const id of REGISTRY_IDS) {
      // theme.accent, theme.accentText, a destructured `accent`, onAccent…
      // … or the Highlights switch, which is drawn in the accent (Classic).
      const code = templateCode(id);
      const uses = /accent/i.test(code) || /highlightsOn[(]/.test(code);
      assert.equal(
        getTemplateCapabilities(id).usesAccent,
        uses,
        `${id}: the source ${uses ? "uses" : "does not use"} the accent colour`,
      );
    }
  });

  // Highlights (2026-12-08). The switch is opt-in and only two templates
  // draw it; these fail when a template starts or stops reading it without
  // the list changing, or when one renderer reads it and the other does not.
  it("highlights list matches the template sources", () => {
    for (const id of REGISTRY_IDS) {
      const reads = /\bhighlightsOn\(/.test(templateCode(id));
      assert.equal(
        getTemplateCapabilities(id).supportsHighlights,
        reads,
        `${id}: the source ${reads ? "reads" : "does not read"} the Highlights switch`,
      );
    }
  });

  it("the PDF reads the Highlights switch once per template that has it", () => {
    const pdf = stripComments(read("components", "pdf", "CVDocument.tsx"));
    const reads = pdf.match(/\bhighlightsOn\(data\.settings\)/g) ?? [];
    // Professional and Professional Photo are one layout.
    assert.equal(reads.length, new Set(TEMPLATES_WITH_HIGHLIGHTS.map(fileFor)).size);
    const smoke = read("scripts", "pdf-smoke.tsx");
    const ids = smoke.match(/const HIGHLIGHT_IDS = \[([^\]]*)\]/)?.[1] ?? "";
    assert.deepEqual(
      [...ids.matchAll(/"([a-z-]+)"/g)].map((m) => m[1]).sort(),
      [...TEMPLATES_WITH_HIGHLIGHTS].sort(),
      "scripts/pdf-smoke.tsx HIGHLIGHT_IDS must list the same templates",
    );
  });

  it("every template with the switch says what it changes, and no other does", () => {
    for (const id of REGISTRY_IDS) {
      const has = TEMPLATES_WITH_HIGHLIGHTS.includes(id);
      assert.equal(highlightsSummary(id).length > 0, has, `${id}: summary under the Highlights switch`);
    }
  });

  it("ATS Clean says how little its colour changes while Highlights is off", () => {
    assert.ok(accentNote("ats-clean", {}).length > 0);
    assert.ok(accentNote("ats-clean", { highlights: false }).length > 0);
    assert.equal(accentNote("ats-clean", { highlights: true }), "");
    for (const id of REGISTRY_IDS) {
      if (id !== "ats-clean") assert.equal(accentNote(id, {}), "", `${id}: no note`);
    }
    // The sentence names one line. If the template draws the colour anywhere
    // else with Highlights off, the sentence has to change with it.
    const src = stripComments(read("lib", "templates", "ats-clean.tsx"));
    assert.equal(src.split("theme.accentText").length - 1, 1, "ATS Clean uses the colour in one place");
  });

  it("Highlights is opt-in: off unless the setting is exactly true", () => {
    const hl = stripComments(read("lib", "templates", "highlights.ts"));
    assert.match(hl, /settings\.highlights === true/);
  });

  it("the colour shows on Classic only with Highlights on", () => {
    assert.equal(accentShows("classic", {}), false);
    assert.equal(accentShows("classic", { highlights: false }), false);
    assert.equal(accentShows("classic", { highlights: true }), true);
    assert.equal(accentShows(undefined, {}), false);
    // ATS Clean always draws its header rule in the colour.
    assert.equal(accentShows("ats-clean", {}), true);
    assert.equal(accentShows("executive", {}), true);
    // Modern is like Classic: its own colours until the switch is on.
    assert.equal(accentShows("modern", {}), false);
    assert.equal(accentShows("modern", { highlights: true }), true);
    // Harvard never does, and has no switch to change that.
    assert.equal(accentShows("harvard", { highlights: true }), false);
    for (const id of TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS) {
      assert.ok(TEMPLATES_WITH_HIGHLIGHTS.includes(id), `${id} has no Highlights switch`);
      // Every accent read in such a template must sit behind the switch.
      assert.doesNotMatch(templateCode(id), /theme\.(accent|onAccent)/, `${id} reads the accent directly`);
    }
  });

  it("defaults to Classic when no template is stored", () => {
    assert.deepEqual(getTemplateCapabilities(undefined), getTemplateCapabilities("classic"));
  });
});

const cv = (
  personal: Partial<CvData["personal"]>,
  settings: Partial<CvData["settings"]> = {},
) =>
  ({ personal, settings } as unknown as Pick<CvData, "personal" | "settings">);

describe("getOmittedDetails", () => {
  const photoOn = { photo: "data:image/png;base64,AAAA", showPhoto: true };

  it("says nothing when the user has neither detail", () => {
    assert.deepEqual(getOmittedDetails("harvard", cv({})), []);
    assert.deepEqual(getOmittedDetails("onyx", cv({ dateOfBirth: "   " })), []);
  });

  it("says nothing on a template that prints both", () => {
    assert.deepEqual(
      getOmittedDetails("gulf-standard", cv({ ...photoOn, dateOfBirth: "12 Mar 1994" })),
      [],
    );
  });

  it("names the photo only when the user has switched it on", () => {
    assert.deepEqual(getOmittedDetails("harvard", cv(photoOn)), ["photo"]);
    assert.deepEqual(getOmittedDetails("professional", cv(photoOn)), ["photo"]);
    assert.deepEqual(getOmittedDetails("harvard", cv({ ...photoOn, showPhoto: false })), []);
    assert.deepEqual(getOmittedDetails("harvard", cv(photoOn, { photoShape: "hidden" })), []);
    assert.deepEqual(getOmittedDetails("professional-photo", cv(photoOn)), []);
  });

  it("names the date of birth on the four templates that leave it out", () => {
    for (const id of TEMPLATES_WITHOUT_DATE_OF_BIRTH) {
      assert.ok(
        getOmittedDetails(id, cv({ dateOfBirth: "12 Mar 1994" })).includes("dateOfBirth"),
        id,
      );
    }
    assert.deepEqual(getOmittedDetails("classic", cv({ dateOfBirth: "12 Mar 1994" })), []);
  });

  it("names both on Harvard", () => {
    assert.deepEqual(
      getOmittedDetails("harvard", cv({ ...photoOn, dateOfBirth: "12 Mar 1994" })),
      ["photo", "dateOfBirth"],
    );
  });
});

describe("describeOmittedDetails", () => {
  it("is silent when nothing is left out", () => {
    assert.equal(describeOmittedDetails("Classic", []), null);
  });

  it("writes one plain sentence per case", () => {
    assert.equal(
      describeOmittedDetails("Onyx", ["dateOfBirth"]),
      "The Onyx template does not print your date of birth. Pick another template if you want it on your CV.",
    );
    assert.equal(
      describeOmittedDetails("Harvard", ["photo", "dateOfBirth"]),
      "The Harvard template does not print your photo or your date of birth. Pick another template if you want them on your CV.",
    );
  });
});
