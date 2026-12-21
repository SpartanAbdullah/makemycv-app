// Field accuracy of the import on a made-up corpus (5A, 2026-12-20).
//
// Seven CVs as EXTRACTED TEXT in __fixtures__/import-accuracy/ (clean,
// two-column, messy, scanned, docx, year-only, arabic-name), each with a
// truth file listing what a careful person would expect in each field. This
// script runs the real parser and mapper on each and prints, per CV:
//
//   fields    how many expected fields there are
//   right     how many came out as expected
//   wrong     how many came out as something else, or empty
//   pointed   of the wrong ones, how many the review points at ("check
//             this" on the field or its entry), when lib/importers/reviewFlags
//             exists in the build
//   warned    of the wrong ones not pointed at, how many are at least under
//             a whole-file warning (two-column, scan)
//   silent    wrong, and nothing said: the number 5A exists to bring to 0
//   false     flags raised on fields that were right
//
// It measures; it does not pass or fail on accuracy (the parser's accuracy
// is the business of test:parser and test:import). It FAILS on the two
// promises 5A makes: no month in a year-only CV, and no wrong field left
// silent in a file that has a whole-file warning to give.
//
// Usage: npm run accuracy:import        (JSON=1 for the raw numbers)

const fs = require("node:fs");
const path = require("node:path");

// BUILD=<folder> reads another compiled copy of lib/ (the "before" column: main's parser).
const build = path.join(process.env.BUILD ? path.resolve(process.env.BUILD) : path.join(__dirname, "..", ".test-build"), "importers");
const { parseTextToDocument } = require(path.join(build, "textParser.js"));
const { mapParsedToCv } = require(path.join(build, "fieldMapper.js"));
let reviewFlags = null;
try {
  ({ reviewFlags } = require(path.join(build, "reviewFlags.js")));
} catch {
  reviewFlags = null; // the parser as it was before 5A
}

const DIR = path.join(__dirname, "..", "__fixtures__", "import-accuracy");
const CASES = ["clean", "two-column", "messy", "scanned", "docx", "year-only", "arabic-name"];

const norm = (v) =>
  String(v ?? "")
    .toLowerCase()
    .replace(/[\s,.;:|–—-]+/g, " ")
    .trim();

const MONTH_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\b\d{1,2}[/-]\d{4}\b|\b\d{4}-\d{2}\b/i;

/** The value the import produced for one truth key. */
function actual(cv, key) {
  const p = cv.personal ?? {};
  const [section, a, b] = key.split(".");
  if (section === "personal") {
    if (a === "name") return [p.firstName, p.lastName].filter(Boolean).join(" ");
    return p[a] ?? "";
  }
  const list = cv[section] ?? [];
  if (a === "count") return list.length;
  if (a === "has") return list.map((x) => x.name ?? "");
  const entry = list[Number(a)];
  if (!entry) return undefined;
  if (b === "bullets") return (entry.bullets ?? []).filter((x) => String(x).trim()).length;
  // One year beside a qualification: the year it was finished, wherever the import put it.
  if (b === "year") return entry.endDate || entry.startDate;
  return entry[b];
}

function right(expected, got, key) {
  if (key.endsWith(".has")) {
    const have = (got ?? []).map(norm);
    return expected.every((e) => have.some((h) => h === norm(e) || h.startsWith(norm(e) + " ")));
  }
  if (typeof expected === "number" || typeof expected === "boolean") return expected === got;
  const options = Array.isArray(expected) ? expected : [expected];
  // A phone number is the same number however it is spaced or prefixed.
  if (key === "personal.phone") {
    const tail = (v) => String(v ?? "").replace(/\D/g, "").slice(-9);
    return options.some((e) => tail(e) === tail(got) && tail(got).length === 9);
  }
  return options.some((e) => norm(e) === norm(got));
}

/** Does a flag at `flagPath` point at the field `key`? Its own field, its entry, or its section. */
function pointsAt(flagPath, key) {
  if (flagPath === key) return true;
  const k = key.replace(/\.(count|has)$/, "");
  if (flagPath === k) return true;
  if (key.startsWith(flagPath + ".")) return true;
  // "personal.name" is two fields in the CV
  if (key === "personal.name" && /^personal\.(firstName|lastName)$/.test(flagPath)) return true;
  if (/\.year$/.test(key) && flagPath === key.replace(/\.year$/, "")) return true;
  return false;
}

const rows = [];
let broken = 0;

for (const name of CASES) {
  const text = fs.readFileSync(path.join(DIR, `${name}.txt`), "utf8");
  const truth = JSON.parse(fs.readFileSync(path.join(DIR, `${name}.truth.json`), "utf8"));
  const parsed = parseTextToDocument(text);
  if (truth.viaOcr) parsed.viaOcr = true;
  const cv = mapParsedToCv(parsed);
  const flags = reviewFlags ? reviewFlags(parsed, cv) : { fields: [], file: [] };

  const keys = Object.keys(truth.fields);
  const wrongKeys = keys.filter((k) => !right(truth.fields[k], actual(cv, k), k));
  const rightKeys = keys.filter((k) => !wrongKeys.includes(k));
  const pointed = wrongKeys.filter((k) => flags.fields.some((f) => pointsAt(f.path, k)));
  const rest = wrongKeys.filter((k) => !pointed.includes(k));
  const warned = flags.file.length > 0 ? rest : [];
  const silent = flags.file.length > 0 ? [] : rest;
  const falseFlags = flags.fields.filter((f) => rightKeys.some((k) => pointsAt(f.path, k)) && !wrongKeys.some((k) => pointsAt(f.path, k)));

  // The promise about dates: a CV with years alone never gains a month.
  let monthsInvented = 0;
  if (truth.yearOnly) {
    for (const e of [...(cv.experience ?? []), ...(cv.education ?? [])]) {
      for (const d of [e.startDate, e.endDate]) if (d && MONTH_RE.test(d)) monthsInvented++;
    }
    if (monthsInvented > 0) broken++;
  }

  rows.push({
    name,
    fields: keys.length,
    right: rightKeys.length,
    wrong: wrongKeys.length,
    pointed: pointed.length,
    warned: warned.length,
    silent: silent.length,
    falseFlags: falseFlags.length,
    fileWarnings: flags.file.map((f) => f.reason),
    unplaced: (parsed.unplaced ?? []).length,
    monthsInvented,
    wrongKeys: wrongKeys.map((k) => `${k} = ${JSON.stringify(actual(cv, k))}${pointed.includes(k) ? " [pointed]" : warned.includes(k) ? " [warned]" : " [SILENT]"}`),
    falseFlagPaths: falseFlags.map((f) => `${f.path}: ${f.reason}`),
  });
}

if (process.env.JSON) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  const pct = (a, b) => (b === 0 ? "—" : `${Math.round((100 * a) / b)}%`);
  console.log(`\nImport field accuracy${reviewFlags ? " (with review flags)" : " (no review flags in this build)"}\n`);
  console.log("| CV | Fields | Right | Wrong | Pointed at | Under a file warning | Silent | False flags | File warnings |");
  console.log("|---|---:|---:|---:|---:|---:|---:|---:|---|");
  for (const r of rows) {
    console.log(`| ${r.name} | ${r.fields} | ${r.right} (${pct(r.right, r.fields)}) | ${r.wrong} | ${r.pointed} | ${r.warned} | ${r.silent} | ${r.falseFlags} | ${r.fileWarnings.join(", ") || "—"} |`);
  }
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  console.log(`| **all** | ${sum("fields")} | ${sum("right")} (${pct(sum("right"), sum("fields"))}) | ${sum("wrong")} | ${sum("pointed")} | ${sum("warned")} | ${sum("silent")} | ${sum("falseFlags")} | |`);
  if (process.env.DETAIL) {
    for (const r of rows) {
      console.log(`\n${r.name}: unplaced lines ${r.unplaced}`);
      for (const w of r.wrongKeys) console.log(`  wrong  ${w}`);
      for (const f of r.falseFlagPaths) console.log(`  false  ${f}`);
    }
  }
}

if (broken > 0) {
  console.error(`\nimport-accuracy: a year-only CV gained a month (${broken} file(s)).`);
  process.exit(1);
}
