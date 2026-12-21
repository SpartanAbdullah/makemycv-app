import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import {
  HEADLINE_EXAMPLES,
  LENGTH_GUIDANCE,
  SENIORITIES,
  SUGGESTED_TEMPLATES,
  STAGE_SUMMARY_GUIDANCE,
  inferSeniority,
  readSeniority,
} from "./seniority";
import { BOARD_HEADING, boardAsProjects, boardTitle, meaningfulBoard, titledBlocks } from "./utils/board";
import { PRINT_BIAS_NOTE, printSwitch, printValue, printsOnCv, setPrintSwitch, setPrintValue } from "./utils/printChoice";
import { AVAILABILITY_OPTIONS, normalizeAvailability } from "./data/uaeOptions";
import { ROLE_FAMILY_LABELS, SELECTABLE_ROLE_FAMILIES, inferRoleFamily } from "./data/roleFamily";
import { LAYER_ACTIONS } from "./analyticsEvents";
import { cvSchema } from "./schemas/cvSchemas";
import { defaultCvData } from "./store/cvStore";
import { hasUserEnteredData } from "./utils/cvContent";
import { computeScore } from "./scoreEngine";
import type { CvBoardRole, CvData, CvPersonal } from "./types/cv";

const src = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const TEMPLATE_FILES = [
  "ats-clean", "banner", "chronicle", "classic", "corp-sidebar", "exec-split", "executive",
  "gulf-standard", "harvard", "modern", "onyx", "professional", "sandstone",
];

describe("career stage", () => {
  const cv = (headline: string, seniority?: CvData["settings"]["seniority"]) => ({
    personal: { ...defaultCvData.personal, headline },
    settings: { ...defaultCvData.settings, seniority },
  });

  test("the person's choice wins; a plain headline is read; otherwise mid-level", () => {
    assert.deepEqual(readSeniority(cv("Chief Operating Officer", "entry")), { seniority: "entry", source: "chosen" });
    assert.deepEqual(readSeniority(cv("Chief Operating Officer")), { seniority: "senior", source: "headline" });
    assert.deepEqual(readSeniority(cv("Business Graduate")), { seniority: "entry", source: "headline" });
    assert.deepEqual(readSeniority(cv("Accountant")), { seniority: "mid", source: "default" });
    assert.deepEqual(readSeniority(cv("")), { seniority: "mid", source: "default" });
  });

  test("titles that only sound senior or junior are not read as such", () => {
    assert.equal(inferSeniority("Executive Assistant"), null);
    assert.equal(inferSeniority("Sales Executive"), null);
    assert.equal(inferSeniority("Senior Accountant"), null);
    assert.equal(inferSeniority("Head of Operations"), "senior");
    assert.equal(inferSeniority("Finance Director"), "senior");
    assert.equal(inferSeniority("Junior Accountant"), "entry");
  });

  test("every stage has examples, summary advice, length advice and real template ids", () => {
    const index = src("lib", "templates", "index.tsx");
    for (const s of SENIORITIES) {
      assert.equal(HEADLINE_EXAMPLES[s].length, 3, s);
      assert.ok(STAGE_SUMMARY_GUIDANCE[s].length > 40, s);
      assert.ok(LENGTH_GUIDANCE[s].length > 20, s);
      for (const id of SUGGESTED_TEMPLATES[s]) assert.match(index, new RegExp(`id: "${id}"`), id);
    }
    // What the builder said to everyone before is what "mid" still says.
    assert.deepEqual([...HEADLINE_EXAMPLES.mid], ["Operations Executive", "Sales Executive — Dubai", "Registered Nurse"]);
  });

  test("it stays in the browser: no analytics value and no AI payload carries it", () => {
    for (const a of LAYER_ACTIONS) assert.doesNotMatch(a, /entry|mid|senior/, a);
    for (const f of [
      ["lib", "coverLetter", "payload.ts"], ["lib", "linkedinMessage", "payload.ts"], ["lib", "tailor", "payload.ts"],
      ["lib", "ai", "improvePrompt.ts"], ["lib", "describe", "prompt.ts"], ["lib", "analytics.ts"],
    ]) assert.doesNotMatch(src(...f), /seniority/i, f.join("/"));
    const step = src("components", "builder", "steps", "PersonalStep.tsx");
    assert.match(step, /trackLayerAction\("stage_chosen"\)/);
    assert.doesNotMatch(step, /trackLayerAction\([^)]*next/);
  });

  test("it changes no score and nothing that prints", () => {
    const base = { ...defaultCvData, personal: { ...defaultCvData.personal, firstName: "Sana", lastName: "Ali", headline: "Accountant" } } as CvData;
    const scores = SENIORITIES.map((s) => computeScore({ ...base, settings: { ...base.settings, seniority: s } }, { mode: "builder" }).total);
    assert.equal(new Set(scores).size, 1);
    assert.doesNotMatch(src("lib", "scoreEngine.ts"), /seniority/i);
    for (const t of TEMPLATE_FILES) assert.doesNotMatch(src("lib", "templates", `${t}.tsx`), /seniority/i, t);
  });

  test("a saved choice survives a backup file", () => {
    const parsed = cvSchema.safeParse({
      ...defaultCvData,
      personal: { ...defaultCvData.personal, firstName: "Sana", lastName: "Ali", email: "sana@example.test" },
      experience: [], education: [],
      settings: { ...defaultCvData.settings, seniority: "senior" },
    });
    // The required-section rules may refuse an empty CV; the setting itself must be known to the schema.
    assert.match(src("lib", "schemas", "cvSchemas.ts"), /seniority: z\.enum\(\["entry", "mid", "senior"\]\)\.optional\(\)/);
    assert.ok(parsed.success || !JSON.stringify(parsed.error.issues).includes("seniority"));
  });
});

describe("Board & Advisory", () => {
  const seat = (over: Partial<CvBoardRole>): CvBoardRole => ({
    id: "b1", organisation: "Safa Tree Hotels", role: "Independent Board Member", startDate: "2021", endDate: "", isCurrent: true,
    bullets: ["Chaired the audit committee", " "], ...over,
  });

  test("a seat prints as a titled entry: role, organisation, dates, bullets", () => {
    assert.equal(boardTitle(seat({})), "Independent Board Member, Safa Tree Hotels (2021 – Present)");
    assert.equal(boardTitle(seat({ isCurrent: false, endDate: "2024" })), "Independent Board Member, Safa Tree Hotels (2021 – 2024)");
    assert.equal(boardTitle(seat({ startDate: "", isCurrent: false })), "Independent Board Member, Safa Tree Hotels");
    assert.deepEqual(boardAsProjects([seat({})])[0].bullets, ["Chaired the audit committee"]);
  });

  test("an untouched card prints nothing; no seats, no heading", () => {
    assert.deepEqual(meaningfulBoard([seat({ organisation: "", role: "" })]), []);
    assert.deepEqual(titledBlocks(undefined, []), []);
    assert.deepEqual(titledBlocks([], [{ id: "p", name: "A project", bullets: [] }]).map((b) => b[0]), ["Projects"]);
    assert.deepEqual(titledBlocks([seat({})], [{ id: "p", name: "A project", bullets: [] }]).map((b) => b[0]), [BOARD_HEADING, "Projects"]);
  });

  test("every template, the PDF and the Word export draw the titled blocks", () => {
    for (const t of TEMPLATE_FILES) assert.match(src("lib", "templates", `${t}.tsx`), /titledBlocks\(data\.board, projects\)/, t);
    const pdf = src("components", "pdf", "CVDocument.tsx");
    assert.equal((pdf.match(/titledBlocks\(data\.board, projects\)\.map/g) ?? []).length, 13);
    assert.match(pdf, /projectEntriesOf\(projects\)/); // the fourteenth: Chronicle's timeline
    assert.match(src("lib", "utils", "docxExport.ts"), /titledBlocks\(data\.board, projects\)/);
  });

  test("a CV with only board seats is not an empty CV, and an old CV without the field is fine", () => {
    assert.equal(hasUserEnteredData({ ...defaultCvData, board: [seat({})] } as CvData), true);
    assert.equal(hasUserEnteredData(defaultCvData), false);
    assert.equal(defaultCvData.board, undefined);
  });

  test("its shape matches a job's, so an entry can be moved in", () => {
    const keys = Object.keys(seat({})).sort();
    for (const k of ["id", "role", "startDate", "endDate", "isCurrent", "bullets"]) assert.ok(keys.includes(k), k);
  });
});

describe("print switches for date of birth and nationality", () => {
  const p = (over: Partial<CvPersonal>): CvPersonal => ({ ...defaultCvData.personal, ...over });

  test("a value the CV already prints keeps printing", () => {
    const saved = p({ nationality: "Jordanian", dateOfBirth: "12 March 1995" });
    assert.equal(printSwitch(saved, "nationality"), true);
    assert.equal(printsOnCv(saved, "dateOfBirth"), true);
  });

  test("a value typed with the switch off is held, not printed, and not lost", () => {
    const typed = setPrintValue(p({}), "nationality", "Jordanian", false);
    assert.equal(typed.nationality, "");
    assert.equal(typed.nationalityHeld, "Jordanian");
    assert.equal(printValue(typed, "nationality"), "Jordanian");
    assert.equal(printsOnCv(typed, "nationality"), false);
  });

  test("the switch moves the text both ways and deletes nothing", () => {
    const on = setPrintSwitch(setPrintValue(p({}), "dateOfBirth", "12 March 1995", false), "dateOfBirth", true);
    assert.equal(on.dateOfBirth, "12 March 1995");
    assert.equal(on.dateOfBirthHeld, "");
    const off = setPrintSwitch(on, "dateOfBirth", false);
    assert.equal(off.dateOfBirth, "");
    assert.equal(off.dateOfBirthHeld, "12 March 1995");
  });

  test("no template, PDF or Word export reads the held fields", () => {
    for (const f of [...TEMPLATE_FILES.map((t) => ["lib", "templates", `${t}.tsx`]), ["components", "pdf", "CVDocument.tsx"], ["lib", "utils", "docxExport.ts"], ["lib", "utils", "essentials.ts"]]) {
      assert.doesNotMatch(src(...f), /Held\b/, f.join("/"));
    }
  });

  test("the note is plain and says nothing is deleted", () => {
    assert.match(PRINT_BIAS_NOTE, /unfairly/);
    assert.match(PRINT_BIAS_NOTE, /deletes nothing/);
    assert.doesNotMatch(PRINT_BIAS_NOTE, /!/);
  });

  test("a photo is not switched on by uploading it", () => {
    assert.doesNotMatch(src("components", "builder", "PhotoUpload.tsx"), /if \(!showPhoto\) onToggleChange\(true\)/);
  });
});

describe("notice period and the Executive field", () => {
  test("notice goes past 90 days", () => {
    assert.ok((AVAILABILITY_OPTIONS as readonly string[]).includes("4 months notice"));
    assert.ok((AVAILABILITY_OPTIONS as readonly string[]).includes("6 months notice"));
    assert.equal(normalizeAvailability("120 days"), "4 months notice");
    assert.equal(normalizeAvailability("six months"), "6 months notice");
    assert.equal(normalizeAvailability("90 days"), "90 days notice");
  });

  test("Executive & General Management can be picked, and only top titles are read as it", () => {
    assert.equal(ROLE_FAMILY_LABELS.executive, "Executive & General Management");
    assert.ok(SELECTABLE_ROLE_FAMILIES.includes("executive"));
    assert.equal(inferRoleFamily("Chief Executive Officer").family, "executive");
    assert.equal(inferRoleFamily("Managing Director").family, "executive");
    assert.equal(inferRoleFamily("Finance Director").family, "finance");
    assert.equal(inferRoleFamily("Operations Manager").family, "operations");
  });
});

describe("analytics for the layer", () => {
  test("one event, closed words, fired only through lib/analyticsEvents.ts", () => {
    assert.equal(new Set(LAYER_ACTIONS).size, LAYER_ACTIONS.length);
    for (const f of ["components/builder/BoardRolesEditor.tsx", "components/builder/steps/PersonalStep.tsx", "components/builder/steps/UAEEssentialsStep.tsx", "components/builder/steps/ExperienceStep.tsx"]) {
      assert.doesNotMatch(src(...f.split("/")), /track\([^)]*"builder_layer_action"/, f);
    }
  });
});
