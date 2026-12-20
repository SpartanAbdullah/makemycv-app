// What the column reading does to the ATS checker's score (2026-12-20).
//
// For every PDF and Word file in the accuracy corpus and in the import
// fixtures, the text is extracted twice: the way the checker read it until
// now, and with the import's column reading (5B). Where the two texts
// differ, each goes down the checker's own road (parse -> CV -> score) and
// the two reports are printed side by side. Files whose text is the same
// byte for byte are counted and not scored: their score cannot move.
//
// Two roads, because the checker has two:
//   fallback   the text parser alone (what a report is built from when the
//              model's reply cannot be used). No network, same every run.
//   model      the real route: the model reads the text. Only with
//              ANTHROPIC_API_KEY set (a fraction of a US cent per file);
//              the model's reading varies a little from run to run, so each
//              text is read RUNS times (default 3) and the median is shown.
//
// It measures and never fails: the score rubric is not touched here.
//
// Usage: npm run score:checker-columns   (JSON=1 for the raw numbers)

const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.join(__dirname, "..");
const build = path.join(root, ".test-build");
const { extractPdfText } = require(path.join(build, "importers/pdfAdapter.js"));
const { extractDocxText } = require(path.join(build, "importers/docxAdapter.js"));
const { parseTextToDocument } = require(path.join(build, "importers/textParser.js"));
const { mapParsedToCv } = require(path.join(build, "importers/fieldMapper.js"));
const { computeScore } = require(path.join(build, "scoreEngine.js"));
const { defaultCvData } = require(path.join(build, "store/cvStore.js"));
const { columnsVerdict } = require(path.join(build, "resumeChecker/columnsVerdict.js"));
const mammothNode = require("mammoth");
const mammoth = { extractRawText: ({ arrayBuffer }) => mammothNode.extractRawText({ buffer: Buffer.from(arrayBuffer) }) };

const RUNS = Number(process.env.RUNS ?? 3);
const USE_MODEL = Boolean(process.env.ANTHROPIC_API_KEY);
const DIRS = [path.join(root, "__fixtures__", "import-accuracy"), path.join(root, "__fixtures__", "import")];

const bytesOf = (file) => {
  const b = fs.readFileSync(file);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

let pdfjs = null;
let workerSrc = null;
async function textOf(file, columns) {
  if (file.endsWith(".pdf")) {
    if (!pdfjs) {
      pdfjs = await import(pathToFileURL(path.join(root, "node_modules/pdfjs-dist/legacy/build/pdf.mjs")).href);
      workerSrc = pathToFileURL(path.join(root, "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")).href;
    }
    const out = await extractPdfText(bytesOf(file), { pdfjs, workerSrc, columns });
    return { text: out.text, read: out.columns ?? "none" };
  }
  let read = "none";
  const text = await extractDocxText(bytesOf(file), mammoth, columns ? { layout: true, onColumns: () => (read = "split") } : {});
  return { text, read };
}

/** ParsedDocument -> the CV the route scores (same merge as parseCvText). */
function cvOf(parsed) {
  const partial = mapParsedToCv(parsed);
  return {
    ...defaultCvData,
    ...partial,
    personal: { ...defaultCvData.personal, ...(partial.personal ?? {}) },
    experience: partial.experience?.length ? partial.experience : defaultCvData.experience,
    education: partial.education?.length ? partial.education : defaultCvData.education,
    skills: partial.skills ?? defaultCvData.skills,
    languages: partial.languages ?? defaultCvData.languages,
    certifications: partial.certifications ?? defaultCvData.certifications,
    projects: partial.projects ?? defaultCvData.projects,
    settings: defaultCvData.settings,
  };
}
const SIGNALS = { hasTables: false, hasImages: false, hasUnusualFormatting: false, spellingIssues: [], extractionConfidence: "medium" };

function summary(cv, parseSignals) {
  const score = computeScore(cv, { mode: "checker", parseSignals });
  return {
    total: score.total,
    grade: score.grade,
    errors: score.issueCounts.error,
    review: score.issueCounts.review,
    roles: cv.experience.filter((e) => (e.jobTitle || e.company || "").trim()).length,
    schools: cv.education.filter((e) => (e.school || e.degree || "").trim()).length,
    skills: cv.skills.length,
    named: Boolean((cv.personal.firstName || "").trim()),
    email: Boolean((cv.personal.email || "").trim()),
  };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function viaModel(text) {
  const { parseCvText } = require(path.join(build, "resumeChecker/parse.js"));
  const runs = [];
  for (let k = 0; k < RUNS; k++) {
    try {
      const out = await parseCvText(text);
      runs.push({ ...summary(out.cv, out.parseSignals), fallback: out.usedFallback });
    } catch (err) {
      runs.push({ failed: err?.kind ?? "error" });
    }
  }
  const good = runs.filter((r) => !r.failed);
  if (good.length === 0) return { failed: runs[0].failed };
  const mid = good.find((r) => r.total === median(good.map((r) => r.total)));
  return { ...mid, totals: good.map((r) => r.total), failedRuns: runs.length - good.length, fallbackRuns: good.filter((r) => r.fallback).length };
}

(async () => {
  const rows = [];
  let same = 0;
  let unreadable = 0;
  const newNotes = [];
  for (const dir of DIRS) {
    for (const f of fs.readdirSync(dir).sort()) {
      if (!/\.(pdf|docx)$/.test(f)) continue;
      const file = path.join(dir, f);
      let before, after;
      try {
        before = await textOf(file, false);
        after = await textOf(file, true);
      } catch {
        unreadable++; // encrypted, damaged, renamed: the checker stops at the same error as before
        continue;
      }
      if (before.text === after.text) {
        same++;
        // Same text, but the panel may now say something it did not.
        const was = columnsVerdict("none", before.text) ?? "none";
        const now = columnsVerdict(after.read, after.text) ?? "none";
        if (was !== now) newNotes.push(`${path.basename(dir)}/${f}: note ${was} -> ${now}`);
        continue;
      }
      if (after.text.trim().length < 200) continue;
      const row = {
        file: `${path.basename(dir)}/${f}`,
        read: after.read,
        note: columnsVerdict(after.read, after.text) ?? "none",
        noteBefore: columnsVerdict("none", before.text) ?? "none",
        chars: [before.text.length, after.text.length],
        fallback: [summary(cvOf(parseTextToDocument(before.text)), SIGNALS), summary(cvOf(parseTextToDocument(after.text)), SIGNALS)],
      };
      if (USE_MODEL) row.model = [await viaModel(before.text), await viaModel(after.text)];
      rows.push(row);
    }
  }

  if (process.env.JSON === "1") {
    console.log(JSON.stringify({ same, unreadable, newNotes, rows }, null, 2));
    return;
  }
  const cell = (s) => (s.failed ? `failed (${s.failed})` : `${s.total} ${s.grade} · ${s.errors} errors, ${s.review} to review · ${s.roles} roles, ${s.schools} schools, ${s.skills} skills${s.named ? "" : " · no name"}${s.email ? "" : " · no email"}${s.totals ? ` · runs ${s.totals.join("/")}` : ""}`);
  console.log(`Files whose text is the same with and without the column reading: ${same} (score cannot move)`);
  for (const n of newNotes) console.log(`  same text, new note   ${n}`);
  console.log(`Files that cannot be opened either way: ${unreadable}`);
  console.log(`Files whose text changes: ${rows.length}\n`);
  for (const r of rows) {
    console.log(`${r.file}   reader: ${r.read}   note before: ${r.noteBefore}   note after: ${r.note}   characters ${r.chars[0]} -> ${r.chars[1]}`);
    console.log(`  fallback  before  ${cell(r.fallback[0])}`);
    console.log(`  fallback  after   ${cell(r.fallback[1])}`);
    if (r.model) {
      console.log(`  model     before  ${cell(r.model[0])}`);
      console.log(`  model     after   ${cell(r.model[1])}`);
    }
    console.log("");
  }
  if (!USE_MODEL) console.log("Model road not run (no ANTHROPIC_API_KEY).");
})();
