// Import fixture guard (2026-10-31) — `npm run test:import`.
//
// Runs the REAL adapters (compiled by tsconfig.test.json into .test-build/)
// over the synthetic documents in __fixtures__/import/, with pdf.js's legacy
// build and mammoth injected the way the browser wrappers inject the browser
// builds. Asserts, per file, the ImportParseError reason or the sections the
// mapping produced — the same outcomes scripts/import-smoke.mjs checks in a
// browser, minus the picker and the dataLayer.
//
// Companion to scripts/parser-fixtures.test.cjs (text → ParsedDocument);
// this one covers bytes → text → ParsedDocument → CvData sections, which the
// parser guard cannot (pdf.js and mammoth were browser-only until the
// adapters took an injected module).
//
// Regenerate the documents with `node scripts/make-import-fixtures.mjs`.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FIXTURE_DIR, makeLargePdf } from "./make-import-fixtures.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const build = (p) => require(path.join(root, ".test-build", "importers", p));

const { parsePdfBytes, extractPdfText } = build("pdfAdapter.js");
const { parseDocxBytes, extractDocxText } = build("docxAdapter.js");
const { mapParsedToCv, countSectionsFilled, hasUsableContent, looksLikeCoverLetter, mappingEmptyMessage } = build("fieldMapper.js");
const { gateImportFile, importFileType, importErrorMessage, IMPORT_ERROR_REASONS, ImportParseError } =
  build("importErrors.js");
const { OcrError } = build("ocr.js");

const pdfjs = await import(
  pathToFileURL(path.join(root, "node_modules/pdfjs-dist/legacy/build/pdf.mjs")).href
);
const workerSrc = pathToFileURL(
  path.join(root, "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"),
).href;
// mammoth's Node entry takes { buffer }; the browser build the adapter is
// written against takes { arrayBuffer }. Bridge the two here.
const mammothNode = require("mammoth");
const mammoth = {
  extractRawText: ({ arrayBuffer }) =>
    mammothNode.extractRawText({ buffer: Buffer.from(arrayBuffer) }),
};

let passes = 0;
let failures = 0;
const check = (fixture, label, cond, actual) => {
  if (cond) {
    passes++;
    console.log(`PASS  [${fixture}] ${label}`);
  } else {
    failures++;
    console.log(
      `FAIL  [${fixture}] ${label}` +
        (actual !== undefined ? ` — got: ${JSON.stringify(actual)}` : ""),
    );
  }
};

const bytesOf = (name) => {
  const b = fs.readFileSync(path.join(FIXTURE_DIR, name));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

/** Gate, then adapter, exactly as BuilderShell orders them. Resolves to
 *  { reason } or { parsed, partial, sections }. */
async function runImport(name, data) {
  const gate = gateImportFile({ name, size: data.byteLength });
  if (gate) return { reason: gate.kind, message: gate.message };
  try {
    const type = importFileType(name);
    const parsed =
      type === "docx"
        ? await parseDocxBytes(data, mammoth)
        : await parsePdfBytes(data, { pdfjs, workerSrc });
    const partial = mapParsedToCv(parsed);
    if (!hasUsableContent(partial)) {
      // Same copy choice as BuilderShell (session 7: a letter gets its own).
      return { reason: "mapping_empty", message: mappingEmptyMessage(parsed), parsed };
    }
    return { parsed, partial, sections: countSectionsFilled(partial) };
  } catch (err) {
    if (err instanceof ImportParseError) return { reason: err.kind, message: err.message };
    throw err;
  }
}

const expectReason = async (name, reason, data = bytesOf(name)) => {
  const r = await runImport(name, data);
  check(name, `reason ${reason}`, r.reason === reason, r.reason ?? `imported ${r.sections} sections`);
  if (r.reason) {
    check(name, "reason is in the closed set", IMPORT_ERROR_REASONS.includes(r.reason), r.reason);
    check(name, "message is user copy, not an exception", r.message && !/exception|error:/i.test(r.message), r.message);
  }
  return r;
};

const expectImport = async (name, minSections) => {
  const r = await runImport(name, bytesOf(name));
  if (process.env.DUMP) console.log(`
===== ${name} =====
${JSON.stringify(r.partial, null, 1)}`);
  check(name, `imports with ≥${minSections} sections`, !r.reason && r.sections >= minSections, r.reason ?? r.sections);
  return r;
};

/* ── documents that must import ────────────────────────────────────────── */

{
  const r = await expectImport("text-cv.pdf", 5);
  check("text-cv.pdf", "name", r.partial?.personal?.firstName === "Layla", r.partial?.personal?.firstName);
  check("text-cv.pdf", "email", r.partial?.personal?.email === "layla.haddad@example.com", r.partial?.personal?.email);
  // D1 (2026-10-31): the "Company · City · Dates" line under the title is the
  // tail of that role. Until then the two roles came back as four cards and
  // this check (">= 2") passed anyway — it is exact now.
  const exp = r.partial?.experience ?? [];
  check("text-cv.pdf", "exactly 2 roles (not 4)", exp.length === 2, exp.map((e) => e.role));
  check("text-cv.pdf", "role 1 title/company/location", exp[0]?.role === "Senior Procurement Specialist" && exp[0]?.company === "Falcon Facilities Management" && exp[0]?.location === "Abu Dhabi", exp[0]);
  check("text-cv.pdf", "every role has a start date and bullets", exp.every((e) => e.startDate && e.bullets.length > 0), exp.map((e) => [e.startDate, e.bullets.length]));
  // D3: "BSc …, University of Sharjah (2013 - 2017)" used to give School ")".
  const edu = r.partial?.education?.[0];
  check("text-cv.pdf", "education degree / school split (D3)", edu?.degree === "BSc Supply Chain Management" && edu?.school === "University of Sharjah", edu);
  check("text-cv.pdf", "visa status read", /employment/i.test(r.partial?.personal?.visaStatus ?? ""), r.partial?.personal?.visaStatus);
}
await expectImport("plain-helvetica-cv.pdf", 5);

{
  // The name + contact line live in the Word HEADER. mammoth alone drops them
  // (that was the pre-2026-10-31 behaviour: 5 sections, no name, no email).
  const r = await expectImport("header-contact.docx", 6);
  check("header-contact.docx", "name read from header", r.partial?.personal?.firstName === "Layla", r.partial?.personal?.firstName);
  check("header-contact.docx", "email read from header", r.partial?.personal?.email === "layla.haddad@example.com", r.partial?.personal?.email);
  const text = await extractDocxText(bytesOf("header-contact.docx"), mammoth);
  check("header-contact.docx", "footer boilerplate NOT appended", !/references available/i.test(text));
}
{
  // 2026-12-13: a Word list with no full stops. mammoth drops the markers;
  // the six bullets used to come back as three roles.
  const f = "word-list-bullets.docx";
  const r = await expectImport(f, 4);
  const exp = r.partial?.experience ?? [];
  check(f, "exactly 1 role (not 3)", exp.length === 1, exp.map((e) => e.role));
  check(f, "role and company", exp[0]?.role === "Customer Service Officer" && exp[0]?.company === "Falcon Retail Bank", exp[0]);
  check(f, "dates Mar 2020 to Present", exp[0]?.startDate === "Mar 2020" && exp[0]?.isCurrent === true, [exp[0]?.startDate, exp[0]?.endDate, exp[0]?.isCurrent]);
  check(f, "six bullets", (exp[0]?.bullets ?? []).filter((b) => (typeof b === "string" ? b : b?.text ?? "").trim()).length === 6, exp[0]?.bullets);
}
{
  const r = await expectImport("two-column-table.docx", 5);
  check("two-column-table.docx", "email", r.partial?.personal?.email === "layla.haddad@example.com", r.partial?.personal?.email);
  check("two-column-table.docx", "skills", (r.partial?.skills?.length ?? 0) >= 4, r.partial?.skills?.length);
  // D1: "Role - Company" / "City | dates" — 2 roles, the city is the location
  // and the first (marker-less) bullet is a bullet, not card 2's Company.
  const exp = r.partial?.experience ?? [];
  check("two-column-table.docx", "exactly 2 roles (not 4)", exp.length === 2, exp.map((e) => e.role));
  check("two-column-table.docx", "role 1 company/location", exp[0]?.company === "Falcon Facilities Management" && exp[0]?.location === "Abu Dhabi", exp[0]);
  check("two-column-table.docx", "first bullet stays a bullet", /^Ran 60\+ tenders/.test(exp[0]?.bullets?.[0] ?? ""), exp[0]?.bullets?.[0]);
  check("two-column-table.docx", "every role has a start date", exp.every((e) => e.startDate), exp.map((e) => e.startDate));
}
{
  const r = await expectImport("rtl-mixed.docx", 5);
  check("rtl-mixed.docx", "Latin name survives the Arabic line", r.partial?.personal?.firstName === "Layla", r.partial?.personal?.firstName);
  // The two English roles merge with their "City | Dates" lines (D1).
  check("rtl-mixed.docx", "both roles present", (r.partial?.experience?.length ?? 0) >= 2, r.partial?.experience?.length);
  const exp = r.partial?.experience ?? [];
  check("rtl-mixed.docx", "English roles not split (cards 1-2 are the dated roles)", exp[0]?.role === "Senior Procurement Specialist" && exp[0]?.startDate === "Mar 2021" && exp[1]?.role === "Procurement Officer" && exp[1]?.startDate === "Jun 2017", exp.map((e) => [e.role, e.startDate]));
  // Session 6: the Arabic repeat of role 1 used to become a third card
  // (Company "…أبوظبي (مارس", start "2021"). It is unplaced text now.
  check("rtl-mixed.docx", "exactly 2 roles: the Arabic repeat is not a third card", exp.length === 2, exp.map((e) => e.role));
  check("rtl-mixed.docx", "the Arabic role line is in \"We couldn't place this\"", (r.parsed?.unplaced ?? []).some((l) => l.startsWith("أخصائية مشتريات أولى")), r.parsed?.unplaced);
}
/* ── session 5 production-matrix fixtures (2026-10-31) ─────────────────────
   Copied from _cowork/session5/import/fixtures/ (synthetic persona "Noor
   Testwell"): s5-long-wrapped.pdf = case 1 (react-pdf, 6 pages, 3 roles × 4
   wrapped bullets, "Title — Company" / "City | dates"), s5-header-table.docx
   = case 4 (contact in the Word header, two-column table, mammoth drops the
   list markers). */
{
  const r = await expectImport("s5-long-wrapped.pdf", 6);
  const exp = r.partial?.experience ?? [];
  check("s5-long-wrapped.pdf", "3 roles, not 6 (D1)", exp.length === 3, exp.map((e) => e.role));
  check("s5-long-wrapped.pdf", "every role dated, located, with bullets (D1)", exp.every((e) => e.startDate && e.location && e.bullets.length >= 4), exp.map((e) => [e.startDate, e.location, e.bullets.length]));
  check("s5-long-wrapped.pdf", "role 1 company", exp[0]?.company === "Falcon Facilities Management", exp[0]?.company);
  // D2: the four marked bullets per role wrap onto a second PDF line; each must
  // come back whole (it used to end "…140 technicians and 9", with
  // "supervisors." as the Company or a bullet of its own).
  check("s5-long-wrapped.pdf", "bullet 1 joined across the wrap (D2)", exp[0]?.bullets?.[0]?.endsWith("140 technicians and 9 supervisors."), exp[0]?.bullets?.[0]);
  check("s5-long-wrapped.pdf", "first 4 bullets of every role are whole sentences (D2)", exp.every((e) => e.bullets.slice(0, 4).every((b) => /^[A-Z]/.test(b) && /\.$/.test(b))), exp.map((e) => e.bullets.slice(0, 4)));
  // Session 6: each role ends with an UNMARKED 3-line narrative paragraph,
  // which used to arrive as 3 bullets (one per PDF line). It is one bullet.
  check("s5-long-wrapped.pdf", "exactly 5 bullets per role (4 marked + 1 narrative paragraph)", exp.every((e) => e.bullets.length === 5), exp.map((e) => e.bullets.length));
  check("s5-long-wrapped.pdf", "the narrative paragraph is whole", exp.every((e) => /^Detailed .* narrative:/.test(e.bullets[4] ?? "") && (e.bullets[4] ?? "").endsWith("reused on the next site.")), exp.map((e) => e.bullets[4]));
  // D9 (session 6): the skills line wraps after "Budget"; it is one skill.
  const skills = (r.partial?.skills ?? []).map((s) => s.name ?? s);
  check("s5-long-wrapped.pdf", "\"Budget Control\" is one skill (D9)", skills.includes("Budget Control") && !skills.includes("Budget") && !skills.includes("Control"), skills);
  check("s5-long-wrapped.pdf", "10 skills, as written (D9)", skills.length === 10, skills);
  // Session 7: "… | Driving Licence: UAE," / "valid" wraps; the review shows
  // ONE unplaced line (no vehicle class to map), not two halves.
  const unplaced = r.parsed?.unplaced ?? [];
  check("s5-long-wrapped.pdf", "wrapped \"Driving Licence: UAE, valid\" is one unplaced line (session 7)", unplaced.includes("Driving Licence: UAE, valid") && !unplaced.includes("valid") && !unplaced.includes("Driving Licence: UAE,"), unplaced);
}
{
  const r = await expectImport("s5-header-table.docx", 6);
  const exp = r.partial?.experience ?? [];
  check("s5-header-table.docx", "3 roles, not 6 (D1)", exp.length === 3, exp.map((e) => e.role));
  check("s5-header-table.docx", "4 bullets per role, first bullet not a Company (D1)", exp.every((e) => e.bullets.length === 4 && !/^(Directed|Ran|Supervised)/.test(e.company ?? "")), exp.map((e) => [e.company, e.bullets.length]));
  check("s5-header-table.docx", "cities are locations", exp.map((e) => e.location).join(",") === "Dubai,Abu Dhabi,Sharjah", exp.map((e) => e.location));
  const edu = r.partial?.education ?? [];
  check("s5-header-table.docx", "schools are names, not \")\" (D3)", edu.map((e) => e.school).join(",") === "Heriot-Watt University Dubai,University of Sharjah", edu.map((e) => e.school));
  check("s5-header-table.docx", "degrees without bracket debris (D3)", edu.map((e) => e.degree).join(",") === "MSc Facilities Management,BEng Mechanical Engineering", edu.map((e) => e.degree));
}
{
  // English-centric parser: the Arabic headings are not recognised, but the
  // Latin email still maps Personal. A partial import, not a failure.
  const r = await runImport("arabic-only.pdf", bytesOf("arabic-only.pdf"));
  check("arabic-only.pdf", "partial import (no failure)", !r.reason, r.reason);
  check("arabic-only.pdf", "email found", r.partial?.personal?.email === "layla.haddad@example.com", r.partial?.personal?.email);
  // Chrome-printed Arabic comes out of pdf.js as one item per glyph run in
  // VISUAL order ("ليلى" as "ىليل"). Once NFKC made those letters visible to
  // the name test (D4), the mirrored name must still not be adopted — empty
  // is honest, mirrored is not. Session 7 (E11.R2): pdfAdapter now reads a
  // run of right-to-left items from its right end, so the name comes back in
  // reading order — the check is now that it is EXACTLY the real name (a
  // mirrored one still fails it; the parser's own mirror guard keeps its
  // inline fixture in parser-fixtures.test.cjs).
  const ap = r.partial?.personal ?? {};
  check("arabic-only.pdf", "Arabic name and headline in reading order, never mirrored (D4, E11.R2)", ap.firstName === "ليلى" && ap.lastName === "حداد" && ap.headline === "أخصائية مشتريات", ap);
  check("arabic-only.pdf", "no mirrored name anywhere in the import (D4)", !JSON.stringify([r.partial, r.parsed?.unplaced]).includes("ىليل"));
}

{
  // D8: session-5 matrix case 10a — a cover letter with a contact header.
  // It still imports (contact is real), but "Dear Hiring Manager," is not the
  // headline any more.
  const r = await runImport("s5-cover-letter-contact.pdf", bytesOf("s5-cover-letter-contact.pdf"));
  const p = r.partial?.personal ?? {};
  check("s5-cover-letter-contact.pdf", "name and email read", p.firstName === "Noor" && p.email === "noor.testwell@example.com", p);
  check("s5-cover-letter-contact.pdf", "salutation is not the headline (D8)", !/dear/i.test(p.headline ?? ""), p.headline);
  // Session 6: the review points a letter at /cover-letter.
  check("s5-cover-letter-contact.pdf", "looksLikeCoverLetter (session 6)", looksLikeCoverLetter(r.parsed) === true);
  const cv = await runImport("text-cv.pdf", bytesOf("text-cv.pdf"));
  check("text-cv.pdf", "a CV is not a cover letter (session 6)", looksLikeCoverLetter(cv.parsed) === false);
}

{
  // D7b: session-5 matrix case 7 — 31 pages with "Page N of 31" footers.
  // The footers used to become 10 phantom roles ("Page 2 of 31" …).
  const r = await runImport("s5-31-pages.pdf", bytesOf("s5-31-pages.pdf"));
  const exp = r.partial?.experience ?? [];
  check("s5-31-pages.pdf", "no \"Page N of M\" roles or bullets (D7b)", !/Page \d+ of \d+/.test(JSON.stringify(exp)), exp.map((e) => e.role));
  check("s5-31-pages.pdf", "the one real role, dated, 2 bullets", exp.length === 1 && exp[0]?.startDate === "Mar 2021" && exp[0]?.bullets.length === 2, exp);
  // D7a (session 6): page 31 is past MAX_PDF_PAGES. It used to be skipped
  // with no trace; the parsed document now says 30 of 31 pages were read.
  check("s5-31-pages.pdf", "pages skipped reported: 30 of 31 (D7a)", r.parsed?.pagesSkipped?.read === 30 && r.parsed?.pagesSkipped?.total === 31, r.parsed?.pagesSkipped);
  const raw = await extractPdfText(bytesOf("s5-31-pages.pdf"), { pdfjs, workerSrc });
  check("s5-31-pages.pdf", "extractPdfText: pages 31, pagesRead 30, truncated (D7a)", raw.pages === 31 && raw.pagesRead === 30 && raw.truncated === true, [raw.pages, raw.pagesRead, raw.truncated]);
}
{
  // A document inside the cap carries no pagesSkipped at all.
  const r = await runImport("s5-long-wrapped.pdf", bytesOf("s5-long-wrapped.pdf"));
  check("s5-long-wrapped.pdf", "6 pages, nothing skipped (D7a)", !r.reason && r.parsed?.pagesSkipped === undefined, r.parsed?.pagesSkipped);
}

/* ── Arabic round trip (D4 / backlog E8.3) ───────────────────────────────
   s5-arabic-majority.pdf = session-5 matrix case 3 (Arabic headings, Latin
   email line, Vazirmatn shaped by react-pdf). arabic-export-classic.pdf = a
   CV exported from the builder's Classic template with an Arabic name, role
   and company (synthetic persona "Reem Al Hashimi", example.com; session 7
   re-exported it from the current build with the smoke:arabic Node renderer
   — two roles, a city line, Arabic and Latin bullets). pdf.js returns both
   as presentation forms (U+FB50–U+FEFF); the adapter NFKC-normalises them. */
const PRESENTATION_FORMS = /[ﭐ-﷿ﹰ-﻿]/;
const ARABIC_EXPORT_BULLETS = [
  "قاد فريقاً من 8 محللين لتحسين دقة التنبؤ بالطلب إلى 94% عبر 4 مستودعات في جبل علي",
  "خفّض المخزون الاحتياطي بنسبة 12% بعد تطبيق نظام SAP IBP",
  "Cut freight spend by AED 1.2M across the GCC lane network in 2025.",
];
{
  const r = await runImport("s5-arabic-majority.pdf", bytesOf("s5-arabic-majority.pdf"));
  const p = r.partial?.personal ?? {};
  check("s5-arabic-majority.pdf", "imports (no failure)", !r.reason, r.reason);
  check("s5-arabic-majority.pdf", "Arabic name read, not \"•\" (D4)", p.firstName === "نور" && p.lastName === "تستويل", [p.firstName, p.lastName]);
  check("s5-arabic-majority.pdf", "Arabic headline is the line under the name (D4)", p.headline === "مديرة عمليات المرافق الأولى", p.headline);
  check("s5-arabic-majority.pdf", "email", p.email === "noor.testwell@example.com", p.email);
  check("s5-arabic-majority.pdf", "no presentation forms in any field or unplaced line (D4)", !PRESENTATION_FORMS.test(JSON.stringify([r.partial, r.parsed?.unplaced])));
}
{
  const r = await runImport("arabic-export-classic.pdf", bytesOf("arabic-export-classic.pdf"));
  const p = r.partial?.personal ?? {};
  const exp = r.partial?.experience ?? [];
  check("arabic-export-classic.pdf", "imports (no failure)", !r.reason, r.reason);
  check("arabic-export-classic.pdf", "round trip keeps the Arabic first/last name (E8.3)", p.firstName === "ريم" && p.lastName === "الهاشمي", [p.firstName, p.lastName]);
  check("arabic-export-classic.pdf", "headline", p.headline === "محللة سلسلة التوريد", p.headline);
  check("arabic-export-classic.pdf", "role | company in base letters", exp[0]?.role === "محلل سلسلة التوريد" && exp[0]?.company === "شركة الخليج للخدمات اللوجستية" && exp[0]?.startDate === "Jan 2023", exp[0]);
  check("arabic-export-classic.pdf", "no presentation forms stored (E8.3)", !PRESENTATION_FORMS.test(JSON.stringify(r.partial)));
  // Session 7 (E11.R2): re-exported from the E8.2 build, where the Arabic-first
  // "role | company" line and the bullet markers are laid out right to left.
  check("arabic-export-classic.pdf", "2 roles (E11.R2)", exp.length === 2, exp.map((e) => e.role));
  check("arabic-export-classic.pdf", "role 1 current, location دبي, not a bullet (E11.R2)", exp[0]?.isCurrent === true && exp[0]?.endDate === "Present" && exp[0]?.location === "دبي", exp[0]);
  check("arabic-export-classic.pdf", "role 1 bullets exactly as written, first bullet not the Company (E11.R2)", JSON.stringify(exp[0]?.bullets) === JSON.stringify(ARABIC_EXPORT_BULLETS), exp[0]?.bullets);
  check("arabic-export-classic.pdf", "role 2: منسق مشتريات | شركة الواحة للمقاولات, Jun 2019 – Dec 2022 (E11.R2)", exp[1]?.role === "منسق مشتريات" && exp[1]?.company === "شركة الواحة للمقاولات" && exp[1]?.startDate === "Jun 2019" && exp[1]?.endDate === "Dec 2022" && exp[1]?.bullets?.length === 1 && exp[1]?.bullets?.[0] === "أدار عقود 30 مورّداً في المنطقة الحرة بجبل علي", exp[1]);
  check("arabic-export-classic.pdf", "nothing unplaced (E11.R2)", (r.parsed?.unplaced ?? []).length === 0, r.parsed?.unplaced);
}

/* ── documents that must fail with the right reason ────────────────────── */

await expectReason("scanned-cv.pdf", "no_text_layer");
await expectReason("encrypted-cv.pdf", "encrypted_pdf");
await expectReason("legacy-doc-renamed.docx", "unsupported_type");
await expectReason("empty.pdf", "empty_file");
await expectReason("photo-of-cv.jpg", "unsupported_type");
{
  const r = await expectReason("not-a-cv.pdf", "mapping_empty");
  check("not-a-cv.pdf", "generic mapping_empty copy, not the letter copy (session 7)", r.message === importErrorMessage("mapping_empty"), r.message);
}
{
  // Session 7: import matrix case 10b — a letter with no contact line. The
  // reason stays mapping_empty; the copy says it reads like a cover letter.
  const r = await expectReason("s5-cover-letter-prose.pdf", "mapping_empty");
  check("s5-cover-letter-prose.pdf", "cover-letter copy, not the generic one (10b)", /reads like a cover letter/.test(r.message ?? "") && r.message !== importErrorMessage("mapping_empty"), r.message);
}
{
  const big = makeLargePdf(25 * 1024 * 1024);
  await expectReason("large-25mb.pdf", "too_large", big.buffer.slice(big.byteOffset, big.byteOffset + big.byteLength));
}
// Bytes that are not a PDF at all, under a .pdf name (a renamed .docx).
{
  const r = await expectReason("renamed.pdf", "corrupt_pdf", bytesOf("header-contact.docx"));
  // D11 (session 6): the sniff knows it is a Word file; the copy says so.
  check("renamed.pdf", "copy names the real type (D11)", /actually a Word document with a \.pdf name/.test(r.message ?? ""), r.message);
}
/* D11 (session 6): extension / bytes mismatch, session-5 matrix cases 9a / 9b
   (s5-docx-bytes.pdf = .pdf name, DOCX bytes; s5-pdf-bytes.docx = .docx name,
   PDF bytes). Reasons unchanged; the copy names the real type and the fix. */
{
  const r = await expectReason("s5-docx-bytes.pdf", "corrupt_pdf");
  check("s5-docx-bytes.pdf", "\"actually a Word document … rename it to end in .docx\" (D11)", /actually a Word document/.test(r.message ?? "") && /\.docx/.test(r.message ?? ""), r.message);
}
{
  const r = await expectReason("s5-pdf-bytes.docx", "corrupt_docx");
  check("s5-pdf-bytes.docx", "\"actually a PDF … rename it to end in .pdf\" (D11)", /actually a PDF/.test(r.message ?? "") && /end in \.pdf/.test(r.message ?? ""), r.message);
  check("s5-pdf-bytes.docx", "no Word-specific advice for a PDF (D11)", !/save it again as \.docx/i.test(r.message ?? ""), r.message);
}
{
  // An old .doc (OLE2) renamed .pdf: the Save-As advice, reason still corrupt_pdf.
  const r = await expectReason("legacy-renamed.pdf", "corrupt_pdf", bytesOf("legacy-doc-renamed.docx"));
  check("legacy-renamed.pdf", "copy says older Word .doc (D11)", /older Word \.doc file with a \.pdf name/.test(r.message ?? ""), r.message);
}
{
  // A zip that is not a Word file (e.g. a renamed .xlsx) keeps the generic copy.
  const zip = Buffer.from(bytesOf("header-contact.docx"));
  const s = zip.toString("latin1").replace(/word\//g, "xl/  ");
  const notWord = Buffer.from(s, "latin1");
  const r = await expectReason("other-zip.pdf", "corrupt_pdf", notWord.buffer.slice(notWord.byteOffset, notWord.byteOffset + notWord.byteLength));
  check("other-zip.pdf", "non-Word zip keeps the generic copy", r.message === importErrorMessage("corrupt_pdf"), r.message);
}
// A damaged zip under a .docx name.
{
  const b = Buffer.from(bytesOf("two-column-table.docx"));
  b.fill(0, 64, 2048);
  await expectReason("damaged.docx", "corrupt_docx", b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
// A .docx that is a valid zip with no text (the 0-byte .docx is caught by the gate).
await expectReason("empty.docx", "empty_file", new ArrayBuffer(0));

/* ── timeout wrapper ───────────────────────────────────────────────────── */
{
  const stuck = {
    GlobalWorkerOptions: { workerSrc: "" },
    getDocument: () => ({ promise: new Promise(() => {}), destroy: () => {} }),
  };
  let reason;
  try {
    await extractPdfText(bytesOf("text-cv.pdf"), { pdfjs: stuck, workerSrc: "x", timeoutMs: 50 });
  } catch (err) {
    reason = err.kind;
  }
  check("timeout", "a hung pdf.js task reports timeout", reason === "timeout", reason);
}
{
  // D10 (session 6): the caller's deadline (fixed when the pick started)
  // governs. When loading pdf.js and probing the worker already used it up,
  // extraction does not start at all; when part is left, only that part runs.
  let opened = 0;
  const counting = {
    GlobalWorkerOptions: { workerSrc: "" },
    getDocument: () => { opened++; return { promise: new Promise(() => {}), destroy: () => {} }; },
  };
  let reason;
  try {
    await extractPdfText(bytesOf("text-cv.pdf"), { pdfjs: counting, workerSrc: "x", deadlineAt: Date.now() - 1 });
  } catch (err) {
    reason = err.kind;
  }
  check("deadline", "a spent deadline reports timeout without opening the PDF (D10)", reason === "timeout" && opened === 0, [reason, opened]);
  const t0 = Date.now();
  reason = undefined;
  try {
    // timeoutMs alone would allow 60 s; the absolute deadline leaves 80 ms.
    await extractPdfText(bytesOf("text-cv.pdf"), { pdfjs: counting, workerSrc: "x", timeoutMs: 60_000, deadlineAt: Date.now() + 80 });
  } catch (err) {
    reason = err.kind;
  }
  const took = Date.now() - t0;
  check("deadline", "deadlineAt wins over timeoutMs (D10)", reason === "timeout" && took < 2000, [reason, took]);
}
{
  // A worker that never loads: pdf.js's own wording for the memoised failure.
  const broken = {
    GlobalWorkerOptions: { workerSrc: "" },
    getDocument: () => ({
      promise: Promise.reject(new Error('Setting up fake worker failed: "Failed to fetch dynamically imported module".')),
      destroy: () => {},
    }),
  };
  let reason;
  try {
    await extractPdfText(bytesOf("text-cv.pdf"), { pdfjs: broken, workerSrc: "x" });
  } catch (err) {
    reason = err.kind;
  }
  check("worker", "worker load failure is classified", reason === "worker_load_failed", reason);
}
{
  // Page cap: only maxPages pages are read, the count still reports all.
  const data = bytesOf("text-cv.pdf");
  const r = await extractPdfText(data, { pdfjs, workerSrc, maxPages: 1 });
  check("page-cap", "page count reported", r.pages === 1, r.pages);
  check("page-cap", "a 1-page file under a 1-page cap is not truncated", r.pagesRead === 1 && r.truncated === false, [r.pagesRead, r.truncated]);
}

/* ── scanned PDF: OCR fallback (2026-11-21, lib/importers/ocr.ts) ───────── */

// Flag off = no `ocr` option = today's behaviour. `expectReason("scanned-cv.pdf",
// "no_text_layer")` above is that case; these pin the rest of it.
{
  // A PDF WITH a text layer must never reach OCR, flag on or off, and must
  // parse to exactly the same document.
  let calls = 0;
  const neverCalled = {
    recognise: async () => { calls++; throw new Error("OCR must not run"); },
    onStart: () => { calls++; },
  };
  for (const name of ["text-cv.pdf", "plain-helvetica-cv.pdf", "s5-31-pages.pdf", "arabic-only.pdf"]) {
    const off = await parsePdfBytes(bytesOf(name), { pdfjs, workerSrc });
    const on = await parsePdfBytes(bytesOf(name), { pdfjs, workerSrc, ocr: neverCalled });
    check(name, "same parse with and without the OCR fallback", JSON.stringify(on) === JSON.stringify(off));
    check(name, "viaOcr is not set", on.viaOcr === undefined && off.viaOcr === undefined, [on.viaOcr, off.viaOcr]);
  }
  check("ocr", "the recogniser was never called for a text PDF", calls === 0, calls);
}
{
  // Flag off: the error is the plain one, with the old copy and no OCR mark.
  let err;
  try { await parsePdfBytes(bytesOf("scanned-cv.pdf"), { pdfjs, workerSrc }); } catch (e) { err = e; }
  check("scanned-cv.pdf", "flag off: no_text_layer with the original copy", err?.kind === "no_text_layer" && err?.message === importErrorMessage("no_text_layer"), [err?.kind, err?.message]);
  check("scanned-cv.pdf", "flag off: no ocrOutcome on the error", err?.ocrOutcome === undefined, err?.ocrOutcome);
}
{
  // Flag on, OCR fails: same reason as before, marked for analytics.
  let err;
  try {
    await parsePdfBytes(bytesOf("scanned-cv.pdf"), {
      pdfjs,
      workerSrc,
      ocr: { recognise: async () => { throw new OcrError("load_failed"); } },
    });
  } catch (e) { err = e; }
  check("scanned-cv.pdf", "OCR fails → no_text_layer, ocrOutcome load_failed", err?.kind === "no_text_layer" && err?.ocrOutcome === "load_failed", [err?.kind, err?.ocrOutcome]);
  check("scanned-cv.pdf", "OCR-failed copy is user copy", /scanned image/.test(err?.message ?? "") && !/exception|error:/i.test(err?.message ?? ""), err?.message);
}
{
  // Flag on, real OCR. The browser renders the page with pdf.js and a canvas
  // (scripts/import-smoke.mjs with SMOKE_OCR=1 covers that); Node has no
  // canvas, so this recogniser lifts the page's JPEG straight out of the
  // fixture (it is one DCTDecode image) and reads it with the same
  // tesseract.js version and the same committed language data the browser
  // gets from /ocr/lang/.
  const { createWorker } = require("tesseract.js");
  const recognise = async (data) => {
    const bytes = Buffer.from(data);
    const jpeg = bytes.subarray(
      bytes.indexOf(Buffer.from([0xff, 0xd8, 0xff])),
      bytes.lastIndexOf(Buffer.from([0xff, 0xd9])) + 2,
    );
    const worker = await createWorker("eng", 1, {
      langPath: path.join(root, "public", "ocr", "lang", "4.0.0_fast"),
      cacheMethod: "none",
      gzip: true,
    });
    try {
      const { data: read } = await worker.recognize(jpeg);
      return { text: read.text, confidence: read.confidence, pages: 1, pagesRead: 1 };
    } finally {
      await worker.terminate();
    }
  };
  let started = 0;
  let parsed, failure;
  try {
    parsed = await parsePdfBytes(bytesOf("scanned-cv.pdf"), { pdfjs, workerSrc, ocr: { recognise, onStart: () => started++ } });
  } catch (e) { failure = e; }
  const f = "scanned-cv.pdf (OCR)";
  check(f, "imports instead of failing", !!parsed, failure?.ocrOutcome ?? failure?.message);
  if (parsed) {
    const partial = mapParsedToCv(parsed);
    const exp = partial.experience ?? [];
    if (process.env.DUMP) console.log(JSON.stringify(partial, null, 1));
    check(f, "onStart fired once", started === 1, started);
    check(f, "marked viaOcr", parsed.viaOcr === true, parsed.viaOcr);
    check(f, "no pagesSkipped for a 1-page scan", parsed.pagesSkipped === undefined, parsed.pagesSkipped);
    check(f, "has usable content, ≥5 sections", hasUsableContent(partial) && countSectionsFilled(partial) >= 5, countSectionsFilled(partial));
    check(f, "name", partial.personal?.firstName === "Layla" && partial.personal?.lastName === "Haddad", [partial.personal?.firstName, partial.personal?.lastName]);
    check(f, "phone", /971\s?55\s?987\s?6543/.test(partial.personal?.phone ?? ""), partial.personal?.phone);
    check(f, "an email was read (the review asks the person to check it)", /@example\.com$/.test(partial.personal?.email ?? ""), partial.personal?.email);
    check(f, "exactly 2 roles", exp.length === 2, exp.map((e) => e.role));
    check(f, "role 1 title / company", exp[0]?.role === "Senior Procurement Specialist" && exp[0]?.company === "Falcon Facilities Management", exp[0]);
    check(f, "every role has a start date and bullets", exp.every((e) => e.startDate && e.bullets.length > 0), exp.map((e) => [e.startDate, e.bullets.length]));
    check(f, "bullets carry no OCR bullet mark", exp.every((e) => e.bullets.every((b) => !/^[+«»*•]/.test(b))), exp.flatMap((e) => e.bullets));
    check(f, "education", /Supply Chain/.test(partial.education?.[0]?.degree ?? ""), partial.education?.[0]);
    // The same CV through its text layer (text-cv.pdf is the page this scan
    // is a picture of). Apart from ids, the OCR import must be the same
    // document, with three known differences: the email (the scan loses a
    // dot), the LinkedIn URL (the text layer wraps it; the scan reads it
    // whole) and the language levels ("English - Fluent · Arabic - Native"
    // reads as all dashes, so the levels are dropped, never guessed).
    const strip = (cv) => JSON.parse(JSON.stringify(cv, (k, v) => (k === "id" ? undefined : v)));
    const fromText = strip(mapParsedToCv(await parsePdfBytes(bytesOf("text-cv.pdf"), { pdfjs, workerSrc })));
    const fromScan = strip(partial);
    const emailRead = fromScan.personal.email;
    const langsRead = fromScan.languages;
    check(f, "LinkedIn URL read whole", fromScan.personal.linkedin === "https://linkedin.com/in/laylahaddad-example", fromScan.personal.linkedin);
    check(f, "both languages, and no level the page did not state for them", JSON.stringify(langsRead.map((l) => l.name)) === JSON.stringify(fromText.languages.map((l) => l.name)) && langsRead.every((l, i) => l.level === undefined || l.level === fromText.languages[i].level), langsRead);
    fromScan.personal.email = fromText.personal.email;
    fromScan.personal.linkedin = fromText.personal.linkedin;
    fromScan.languages = fromText.languages;
    const differing = Object.keys(fromText).filter((k) => JSON.stringify(fromText[k]) !== JSON.stringify(fromScan[k]));
    check(f, "otherwise the same CV as the text-layer import of the same page", differing.length === 0, differing.map((k) => [k, fromScan[k]]));
    check(f, "email is what was read, never repaired by guessing", emailRead === "layla.haddad@example.com" || emailRead === "haddad@example.com", emailRead);
  }
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
