import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { parseTextToDocument, looksInterleaved } from "./textParser";
import { mapParsedToCv } from "./fieldMapper";
import { FIELD_FLAG_REASONS, FILE_FLAG_REASONS, reviewFlags, uaeDetailsFound } from "./reviewFlags";
import { MOVE_SECTIONS, moveEntry, moveTargets } from "./moveEntry";
import { IMPORT_REVIEW_ACTIONS } from "../analyticsEvents";

const corpus = path.join(process.cwd(), "__fixtures__", "import-accuracy");
const read = (dir: string, name: string) => fs.readFileSync(path.join(dir, name), "utf8");
const run = (name: string, viaOcr = false) => {
  const parsed = parseTextToDocument(read(corpus, `${name}.txt`));
  if (viaOcr) parsed.viaOcr = true;
  const cv = mapParsedToCv(parsed);
  return { parsed, cv, flags: reviewFlags(parsed, cv) };
};
const reasons = (f: { fields: { path: string; reason: string }[] }, at: string) =>
  f.fields.filter((x) => x.path === at).map((x) => x.reason);

describe("check this: a tidy CV is left alone", () => {
  for (const name of ["clean", "arabic-name"]) {
    it(`${name}: no file warning, at most one field flag`, () => {
      const { flags } = run(name);
      assert.deepEqual(flags.file, []);
      assert.ok(flags.fields.length <= 1, JSON.stringify(flags.fields));
    });
  }
  it("the same words with one added are not a rewording", () => {
    const { flags } = run("clean");
    assert.deepEqual(reasons(flags, "personal.availability"), []);
    assert.deepEqual(reasons(flags, "personal.drivingLicense"), []);
  });
});

describe("check this: what the corpus gets wrong is pointed at", () => {
  it("two columns: a warning first, and every entry marked", () => {
    const { flags, cv } = run("two-column");
    assert.equal(flags.file[0]?.reason, "two_columns");
    for (let i = 0; i < (cv.experience?.length ?? 0); i++) {
      assert.ok(reasons(flags, `experience.${i}`).includes("from_two_columns"));
    }
  });
  it("messy: the page title as a name, the label as an employer, the long title", () => {
    const { flags } = run("messy");
    assert.deepEqual(reasons(flags, "personal.firstName"), ["name_is_page_title"]);
    assert.ok(reasons(flags, "experience.0.company").includes("employer_is_a_label"));
    assert.ok(reasons(flags, "experience.0.role").includes("title_reads_like_sentence"));
    assert.ok(reasons(flags, "personal.visaStatus").includes("reworded_to_list"));
    assert.ok(flags.file.some((f) => f.reason === "sections_not_found"));
  });
  it("scan: years in the phone field, and both contact fields marked", () => {
    const { flags } = run("scanned", true);
    assert.ok(flags.file.some((f) => f.reason === "scan"));
    assert.ok(reasons(flags, "personal.phone").includes("phone_not_a_number"));
    assert.ok(reasons(flags, "personal.email").includes("read_from_scan"));
  });
  it("year-only: the swapped school and qualification", () => {
    const { flags } = run("year-only");
    assert.ok(reasons(flags, "education.0").includes("school_and_degree_swapped"));
  });
  it("only a qualification read: the mark is on the entry, not on the empty box", () => {
    const { flags } = run("docx");
    assert.ok(reasons(flags, "education.0").includes("one_of_two_missing"));
  });
  it("a flag goes when its field is corrected", () => {
    const { parsed, cv } = run("messy");
    const fixed = { ...cv, personal: { ...cv.personal!, firstName: "Grace", lastName: "Otieno" } };
    assert.deepEqual(reasons(reviewFlags(parsed, fixed), "personal.firstName"), []);
  });
  it("a headline the file did not have is said to be a guess", () => {
    const parsed = parseTextToDocument("Sara Khan\nsara@example.test\n\nExperience\nAccountant | Gulf Foods LLC    Jan 2020 - Present\n- Closed the books monthly\n");
    const cv = mapParsedToCv(parsed);
    if (cv.personal?.headline) assert.deepEqual(reasons(reviewFlags(parsed, cv), "personal.headline"), ["headline_from_job"]);
  });
  it("every reason is on its closed list, and every message is a sentence", () => {
    for (const name of ["clean", "two-column", "messy", "scanned", "docx", "year-only", "arabic-name"]) {
      const { flags } = run(name, name === "scanned");
      for (const f of flags.fields) {
        assert.ok((FIELD_FLAG_REASONS as readonly string[]).includes(f.reason), f.reason);
        assert.match(f.message, /[.”]$/);
      }
      for (const f of flags.file) assert.ok((FILE_FLAG_REASONS as readonly string[]).includes(f.reason), f.reason);
    }
  });
  it("a file warning has its analytics word", () => {
    for (const r of FILE_FLAG_REASONS) assert.ok((IMPORT_REVIEW_ACTIONS as readonly string[]).includes(`warning_${r}`), r);
  });
});

describe("no month is invented for a year", () => {
  it("year-only dates come through as the year alone", () => {
    const { cv } = run("year-only");
    const dates = [...(cv.experience ?? []), ...(cv.education ?? [])].flatMap((e) => [e.startDate, e.endDate]).filter(Boolean);
    assert.ok(dates.length >= 4);
    for (const d of dates) assert.match(d, /^(\d{4}|Present)$/i, `"${d}" is not a bare year`);
  });
  it("a date with a filled-in January (the checker's reading) is marked", () => {
    const { parsed, cv } = run("clean");
    const withJan = { ...cv, experience: cv.experience!.map((e, i) => (i === 0 ? { ...e, startDate: "2019-01" } : e)) };
    assert.ok(reasons(reviewFlags(parsed, withJan), "experience.0.startDate").includes("month_may_be_filled_in"));
  });
});

describe("two columns woven together", () => {
  const fx = path.join(process.cwd(), "__fixtures__");
  it("is seen in the two-column files", () => {
    for (const f of ["two-column-interleaved.txt", "two-column-merged-headers.txt"]) {
      assert.equal(looksInterleaved(read(fx, f).split(/\r?\n/)), true, f);
    }
    assert.equal(looksInterleaved(read(corpus, "two-column.txt").split(/\r?\n/)), true);
  });
  it("is not seen in any one-column file", () => {
    const dirs = [fx, corpus, path.join(fx, "phantom-roles")];
    for (const dir of dirs) {
      for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".txt") && !n.startsWith("two-column") && !n.includes("two-column"))) {
        assert.equal(looksInterleaved(read(dir, f).split(/\r?\n/)), false, f);
      }
    }
  });
});

describe("the banner lists exactly what was mapped", () => {
  it("names each detail that holds a value and no other", () => {
    assert.deepEqual(uaeDetailsFound({ visaStatus: "Employment visa", nationality: " ", availability: "" } as never), ["Visa status: Employment visa"]);
    assert.deepEqual(uaeDetailsFound(undefined), []);
  });
});

describe("move an entry", () => {
  const base = {
    experience: [{ id: "e1", role: "ACCA Part 2", company: "ACCA", location: "", startDate: "2021", endDate: "2022", isCurrent: false, bullets: ["Passed"] }],
    education: [],
    skills: [{ id: "s1", name: "Excel" }, { id: "s2", name: "PMP (PMI, 2022)" }],
    languages: [],
    certifications: [],
  };
  it("a role becomes a certificate with its text kept", () => {
    const moved = moveEntry(base, "experience", 0, "certifications")!;
    assert.equal(moved.cv.experience.length, 0);
    const c = (moved.cv.certifications as { name: string; issuer: string; date?: string }[])[0];
    assert.deepEqual([c.name, c.issuer, c.date], ["ACCA Part 2", "ACCA", "2022"]);
    assert.equal(moved.trimmed, false);
  });
  it("a skill becomes a certificate; the other skill stays", () => {
    const moved = moveEntry(base, "skills", 1, "certifications")!;
    assert.deepEqual(moved.cv.skills.map((s) => s.name), ["Excel"]);
    assert.equal(moved.what, "PMP (PMI, 2022)");
  });
  it("to a skill keeps the name only, and says so", () => {
    assert.equal(moveEntry(base, "experience", 0, "skills")!.trimmed, true);
  });
  it("the list before the move is untouched (Undo puts it back)", () => {
    const before = JSON.stringify(base);
    moveEntry(base, "experience", 0, "education");
    assert.equal(JSON.stringify(base), before);
  });
  it("nothing to move is null", () => {
    assert.equal(moveEntry(base, "skills", 9, "languages"), null);
    assert.equal(moveEntry(base, "skills", 0, "skills"), null);
  });
  it("every section can go to the four others", () => {
    for (const s of MOVE_SECTIONS) assert.equal(moveTargets(s).length, 4);
  });
});

describe("5C checks: scans read by OCR", () => {
  const scan = (name: string) => {
    const parsed = parseTextToDocument(read(corpus, `${name}.ocr.txt`), { softWrapped: true });
    parsed.viaOcr = true;
    return { parsed, cv: mapParsedToCv(parsed) };
  };

  it("a name line the English model could not read is marked, a name it read is not", () => {
    const arabic = scan("scan-arabic-name");
    const marks = reviewFlags(arabic.parsed, arabic.cv).fields.filter((f) => f.path === "personal.firstName");
    assert.deepEqual(marks.map((f) => f.reason), ["read_from_scan"]);
    for (const name of ["scan-clean", "scan-photo", "scan-low-contrast", "scan-two-column"]) {
      const s = scan(name);
      assert.equal(reviewFlags(s.parsed, s.cv).fields.some((f) => f.path === "personal.firstName"), false, name);
    }
  });

  it("every scan carries the scan warning, and the two-column scan the two-column warning", () => {
    for (const name of ["scan-clean", "scan-photo", "scan-low-contrast", "scan-two-column", "scan-arabic-name"]) {
      const s = scan(name);
      const file = reviewFlags(s.parsed, s.cv).file.map((f) => f.reason);
      assert.ok(file.includes("scan"), name);
      assert.equal(file.includes("two_columns"), name === "scan-two-column", name);
    }
  });
});
