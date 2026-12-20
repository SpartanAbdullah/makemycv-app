// The PDF and Word files of the import accuracy corpus (5B, 2026-12-20).
//
// 5B reads a page by where its text sits, so its fixtures have to be real
// files with real positions: text files cannot show a gutter. Every person
// here is made up. The files are committed; run this again only to change
// one (`node scripts/make-accuracy-fixtures.mjs`), then re-run
// `npm run accuracy:import`.
//
//   two-column-pdf   sidebar on the left, the name across the top
//   canva-style      the name inside the wide left column, a narrow sidebar
//                    on the right, dates at the right edge of the role lines
//   three-zone       three columns: must NOT be split (falls back to the
//                    old reading, with the two-column warning)
//   table-docx       Word: a layout table with a sidebar cell on each row,
//                    and a "label | value" table of personal details
//   textbox-docx     Word: a sidebar and a main column as two text boxes,
//                    stored main column first
//   dates-right      one column with dates at the right margin: must NOT be
//                    split (the control for false splits)

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

const require = createRequire(import.meta.url);
const JSZip = require("jszip");
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "__fixtures__", "import-accuracy");

/* ── A PDF of positioned Helvetica lines ───────────────────────────────── */

const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7E]/g, "?");

/** blocks: [{ x, y, size, leading?, bold?, lines: [string | { text, right }] }] — y is the first baseline. */
function pdfOf(blocks) {
  let content = "";
  for (const b of blocks) {
    const leading = b.leading ?? Math.round(b.size * 1.45);
    let y = b.y;
    for (const line of b.lines) {
      const text = typeof line === "string" ? line : line.text;
      if (text) content += `BT /${b.bold ? "F2" : "F1"} ${b.size} Tf 1 0 0 1 ${b.x} ${y} Tm (${esc(text)}) Tj ET\n`;
      // A second piece on the same baseline (a date at the right margin).
      if (typeof line !== "string" && line.right) {
        content += `BT /F1 ${b.size} Tf 1 0 0 1 ${line.rightX ?? 470} ${y} Tm (${esc(line.right)}) Tj ET\n`;
      }
      y -= leading;
    }
  }
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}endstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** A column of headed sections as blocks. sections: [[heading, lines]] */
function column(x, top, sections, { size = 9.5, headSize = 10.5, gap = 10 } = {}) {
  const blocks = [];
  let y = top;
  for (const [heading, lines] of sections) {
    if (heading) {
      blocks.push({ x, y, size: headSize, bold: true, lines: [heading] });
      y -= Math.round(headSize * 1.6);
    }
    const leading = Math.round(size * 1.45);
    blocks.push({ x, y, size, leading, lines });
    y -= leading * lines.length + gap;
  }
  return blocks;
}

const write = (name, bytes) => {
  fs.writeFileSync(path.join(DIR, name), bytes);
  console.log(`wrote ${name} (${bytes.length} bytes)`);
};
const truth = (name, note, fields, extra = {}) =>
  fs.writeFileSync(path.join(DIR, `${name}.truth.json`), JSON.stringify({ note, ...extra, fields }, null, 2) + "\n");

/* ── two-column-pdf: the two-column corpus CV, as a page ───────────────── */

write(
  "two-column-pdf.pdf",
  pdfOf([
    { x: 40, y: 790, size: 22, bold: true, lines: ["Imran Sheikh"] },
    { x: 40, y: 768, size: 11, lines: ["Site Engineer"] },
    ...column(40, 725, [
      ["CONTACT", ["imran.sheikh@example.test", "+971 52 444 5566", "Abu Dhabi, UAE"]],
      ["SKILLS", ["AutoCAD", "Primavera P6", "Quantity take-off", "Site supervision"]],
      ["LANGUAGES", ["English", "Urdu", "Hindi"]],
      ["DETAILS", ["Nationality: Indian", "Visa: Employment visa", "Notice: 60 days"]],
    ]),
    ...column(215, 725, [
      ["PROFILE", ["Civil engineer with seven years on residential towers and road", "works in Dubai and Abu Dhabi."]],
      ["EXPERIENCE", [
        "Site Engineer", "Al Noor Contracting LLC", "Feb 2021 - Present",
        "- Supervised concrete works on a 32-floor tower", "- Checked shop drawings against IFC drawings",
        "", "Junior Site Engineer", "Gulf Bridge Builders", "Aug 2017 - Jan 2021",
        "- Prepared daily site reports for the consultant",
      ]],
      ["EDUCATION", ["B.Tech Civil Engineering", "Anna University", "2013 - 2017"]],
    ]),
  ]),
);
fs.copyFileSync(path.join(DIR, "two-column.truth.json"), path.join(DIR, "two-column-pdf.truth.json"));

/* ── canva-style ───────────────────────────────────────────────────────── */

write(
  "canva-style.pdf",
  pdfOf([
    { x: 48, y: 780, size: 26, bold: true, lines: ["Hana Yusuf"] },
    { x: 48, y: 756, size: 12, lines: ["Marketing Executive"] },
    ...column(48, 712, [
      ["ABOUT ME", ["Marketing executive with five years in retail and hospitality", "brands across Dubai. Runs paid social and email campaigns."]],
      ["WORK EXPERIENCE", [
        { text: "Marketing Executive", right: "Mar 2022 - Present", rightX: 300 },
        "Palm Retail Group, Dubai",
        "- Ran paid social campaigns for 14 stores",
        "- Grew the email list from 20,000 to 46,000 subscribers",
        "- Managed a monthly media budget of AED 120,000",
        "",
        { text: "Marketing Coordinator", right: "Jun 2019 - Feb 2022", rightX: 300 },
        "Creek Hospitality LLC, Dubai",
        "- Wrote weekly offers for three hotel restaurants",
        "- Coordinated photo shoots with two agencies",
      ]],
      ["EDUCATION", ["BA Mass Communication", "University of Jordan", "2015 - 2019"]],
    ], { size: 9.5, headSize: 11 }),
    ...column(420, 780, [
      ["CONTACT", ["hana.yusuf@example.test", "+971 50 222 3344", "Dubai, UAE"]],
      ["SKILLS", ["Meta Ads Manager", "Google Analytics", "Mailchimp", "Copywriting", "Canva"]],
      ["LANGUAGES", ["Arabic", "English"]],
      ["PERSONAL", ["Nationality: Jordanian", "Visa: Employment visa"]],
    ], { size: 8.5, headSize: 9.5 }),
  ]),
);
truth("canva-style", "A designed two-column page: the name in the wide left column, a narrow sidebar on the right, dates at the right of the role lines.", {
  "personal.name": "Hana Yusuf",
  "personal.headline": "Marketing Executive",
  "personal.email": "hana.yusuf@example.test",
  "personal.phone": "+971 50 222 3344",
  "personal.location": "Dubai, UAE",
  "personal.nationality": "Jordanian",
  "personal.visaStatus": "Employment visa",
  "experience.count": 2,
  "experience.0.role": "Marketing Executive",
  "experience.0.company": ["Palm Retail Group", "Palm Retail Group, Dubai"],
  "experience.0.startDate": "Mar 2022",
  "experience.0.isCurrent": true,
  "experience.0.bullets": 3,
  "experience.1.role": "Marketing Coordinator",
  "experience.1.company": ["Creek Hospitality LLC", "Creek Hospitality LLC, Dubai"],
  "experience.1.startDate": "Jun 2019",
  "experience.1.endDate": "Feb 2022",
  "experience.1.bullets": 2,
  "education.count": 1,
  "education.0.degree": "BA Mass Communication",
  "education.0.school": "University of Jordan",
  "education.0.year": "2019",
  "skills.count": 5,
  "skills.has": ["Meta Ads Manager", "Mailchimp", "Canva"],
  "languages.has": ["Arabic", "English"],
});

/* ── three-zone: must fall back ────────────────────────────────────────── */

write(
  "three-zone.pdf",
  pdfOf([
    { x: 40, y: 790, size: 22, bold: true, lines: ["Peter Mwangi"] },
    { x: 40, y: 768, size: 11, lines: ["Warehouse Supervisor"] },
    ...column(40, 725, [
      ["CONTACT", ["peter.mwangi@example.test", "+971 54 777 8899", "Sharjah, UAE"]],
      ["LANGUAGES", ["English", "Swahili"]],
    ], { size: 8.5 }),
    ...column(215, 725, [
      ["EXPERIENCE", [
        "Warehouse Supervisor", "Desert Line Logistics", "Jan 2020 - Present",
        "- Led a team of 18 pickers", "- Cut picking errors by a third",
        "", "Storekeeper", "Union Foods Trading", "Mar 2016 - Dec 2019",
        "- Kept stock records for 900 items",
      ]],
    ], { size: 8.5 }),
    ...column(410, 725, [
      ["SKILLS", ["Inventory control", "Forklift operation", "SAP WM", "Team leading"]],
      ["EDUCATION", ["Diploma in Logistics", "Kenya Institute of Management", "2015"]],
    ], { size: 8.5 }),
  ]),
);
truth("three-zone", "Three columns side by side. 5B does not read this; it must leave the old reading in place and say so.", {
  "personal.name": "Peter Mwangi",
  "personal.headline": "Warehouse Supervisor",
  "personal.email": "peter.mwangi@example.test",
  "personal.phone": "+971 54 777 8899",
  "personal.location": "Sharjah, UAE",
  "experience.count": 2,
  "experience.0.role": "Warehouse Supervisor",
  "experience.0.company": "Desert Line Logistics",
  "experience.0.startDate": "Jan 2020",
  "experience.0.isCurrent": true,
  "experience.0.bullets": 2,
  "experience.1.role": "Storekeeper",
  "experience.1.company": "Union Foods Trading",
  "experience.1.startDate": "Mar 2016",
  "experience.1.endDate": "Dec 2019",
  "experience.1.bullets": 1,
  "education.count": 1,
  "education.0.degree": "Diploma in Logistics",
  "education.0.school": "Kenya Institute of Management",
  "skills.count": 4,
  "skills.has": ["Forklift operation", "SAP WM"],
  "languages.has": ["English", "Swahili"],
}, { expectFallback: true });

/* ── dates-right: one column, must not be split ────────────────────────── */

write(
  "dates-right.pdf",
  pdfOf([
    { x: 56, y: 790, size: 20, bold: true, lines: ["Aisha Rahman"] },
    { x: 56, y: 770, size: 10, lines: ["Receptionist"] },
    { x: 56, y: 754, size: 9.5, lines: ["aisha.rahman@example.test | +971 55 111 2233 | Ajman, UAE"] },
    ...column(56, 720, [
      ["EXPERIENCE", [
        { text: "Receptionist", right: "Apr 2021 - Present" },
        "Blue Wave Clinic",
        "- Booked 60 visits a day",
        "- Answered the phone",
        "",
        { text: "Front Desk Agent", right: "Jan 2018 - Mar 2021" },
        "Corniche Hotel",
        "- Checked guests in",
        "- Kept the cash float",
      ]],
      ["EDUCATION", [{ text: "Higher Secondary Certificate", right: "2017" }, "Dhaka City College"]],
      ["SKILLS", ["Opera PMS, MS Office, Typing"]],
      ["LANGUAGES", ["English, Bengali, Hindi"]],
    ]),
  ]),
);
truth("dates-right", "One column, short lines, dates at the right margin: an empty band runs down the page. It is not a second column.", {
  "personal.name": "Aisha Rahman",
  "personal.headline": "Receptionist",
  "personal.email": "aisha.rahman@example.test",
  "personal.phone": "+971 55 111 2233",
  "personal.location": "Ajman, UAE",
  "experience.count": 2,
  "experience.0.role": "Receptionist",
  "experience.0.company": "Blue Wave Clinic",
  "experience.0.startDate": "Apr 2021",
  "experience.0.isCurrent": true,
  "experience.0.bullets": 2,
  "experience.1.role": "Front Desk Agent",
  "experience.1.company": "Corniche Hotel",
  "experience.1.startDate": "Jan 2018",
  "experience.1.endDate": "Mar 2021",
  "experience.1.bullets": 2,
  "education.count": 1,
  "education.0.degree": "Higher Secondary Certificate",
  "education.0.school": "Dhaka City College",
  "education.0.year": "2017",
  "skills.count": 3,
  "skills.has": ["Opera PMS", "Typing"],
  "languages.has": ["English", "Bengali", "Hindi"],
}, { expectOneColumn: true });

/* ── table-docx ────────────────────────────────────────────────────────── */

const p = (text, bold = false) => new Paragraph({ children: [new TextRun({ text, bold })] });
const cell = (children, width) => new TableCell({ children, width: { size: width, type: WidthType.PERCENTAGE } });
{
  // The sidebar is the LEFT cell of each row; the main column the right cell.
  // Read row by row, "Skills" lands between the profile and the jobs.
  const rows = [
    [[p("CONTACT", true), p("omar.farouk@example.test"), p("+971 56 333 4455"), p("Dubai, UAE")],
     [p("PROFILE", true), p("Accountant with six years in trading companies in Dubai. Handles payables, bank reconciliation and VAT returns.")]],
    [[p("SKILLS", true), p("Tally ERP"), p("Zoho Books"), p("VAT returns"), p("Bank reconciliation")],
     [p("EXPERIENCE", true), p("Accountant", true), p("Harbour Foods Trading LLC"), p("Feb 2020 - Present"), p("Prepared VAT returns for four quarters a year"), p("Reconciled six bank accounts monthly"),
      p("Junior Accountant", true), p("Red Dune General Trading"), p("Jul 2017 - Jan 2020"), p("Posted supplier invoices and payments")]],
    [[p("LANGUAGES", true), p("Arabic"), p("English")],
     [p("EDUCATION", true), p("B.Com Accounting"), p("Cairo University"), p("2013 - 2017")]],
  ];
  const details = [["Nationality", "Egyptian"], ["Visa status", "Employment visa"], ["Notice period", "30 days"]];
  const doc = new Document({
    sections: [{
      children: [
        p("Omar Farouk", true),
        p("Accountant"),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.map(([l, r]) => new TableRow({ children: [cell(l, 30), cell(r, 70)] })) }),
        p("PERSONAL DETAILS", true),
        new Table({ width: { size: 60, type: WidthType.PERCENTAGE }, rows: details.map(([k, v]) => new TableRow({ children: [cell([p(k)], 40), cell([p(v)], 60)] })) }),
      ],
    }],
  });
  write("table-docx.docx", await Packer.toBuffer(doc));
}
truth("table-docx", "Word: a three-row layout table (sidebar cell | main cell on each row) and a label | value table of personal details.", {
  "personal.name": "Omar Farouk",
  "personal.headline": "Accountant",
  "personal.email": "omar.farouk@example.test",
  "personal.phone": "+971 56 333 4455",
  "personal.location": "Dubai, UAE",
  "personal.nationality": "Egyptian",
  "personal.visaStatus": "Employment visa",
  "personal.availability": ["30 days", "30 days notice"],
  "experience.count": 2,
  "experience.0.role": "Accountant",
  "experience.0.company": "Harbour Foods Trading LLC",
  "experience.0.startDate": "Feb 2020",
  "experience.0.isCurrent": true,
  "experience.0.bullets": 2,
  "experience.1.role": "Junior Accountant",
  "experience.1.company": "Red Dune General Trading",
  "experience.1.startDate": "Jul 2017",
  "experience.1.endDate": "Jan 2020",
  "experience.1.bullets": 1,
  "education.count": 1,
  "education.0.degree": "B.Com Accounting",
  "education.0.school": "Cairo University",
  "education.0.year": "2017",
  "skills.count": 4,
  "skills.has": ["Tally ERP", "Zoho Books"],
  "languages.has": ["Arabic", "English"],
});

/* ── textbox-docx: written as raw WordprocessingML ─────────────────────── */

{
  const wp = (t, bold) => `<w:p><w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${t.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</w:t></w:r></w:p>`;
  // One anchored text box at (x, y) in EMU, with the old-Word fallback copy
  // that every real file carries (the same text a second time).
  const box = (id, x, y, paras) => {
    const body = paras.map(([t, b]) => wp(t, b)).join("");
    return `<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${id}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${x}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${y}</wp:posOffset></wp:positionV><wp:extent cx="2000000" cy="3000000"/><wp:wrapNone/><wp:docPr id="${id}" name="Text Box ${id}"/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr/><wps:txbx><w:txbxContent>${body}</w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback><w:pict><v:shape><v:textbox><w:txbxContent>${body}</w:txbxContent></v:textbox></v:shape></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`;
  };
  const EMU = 12700; // one point
  const main1 = [["PROFILE", 1], ["Registered nurse with eight years in medical and surgical wards in Sharjah and Dubai."], ["EXPERIENCE", 1],
    ["Staff Nurse", 1], ["Al Salam Hospital"], ["May 2019 - Present"], ["Cared for 8 patients a shift on a surgical ward"], ["Trained four new nurses on the handover checklist"]];
  const main2 = [["Staff Nurse", 1], ["City Care Clinic"], ["Feb 2016 - Apr 2019"], ["Assisted in the outpatient minor procedures room"],
    ["EDUCATION", 1], ["BSc Nursing"], ["University of Santo Tomas"], ["2011 - 2015"]];
  const side1 = [["CONTACT", 1], ["liza.cruz@example.test"], ["+971 58 666 7788"], ["Sharjah, UAE"]];
  const side2 = [["SKILLS", 1], ["Wound care"], ["IV therapy"], ["Patient education"], ["LANGUAGES", 1], ["English"], ["Tagalog"]];
  // Stored in the order a designer drew them: main column first, then the
  // sidebar, and the lower main box before the upper sidebar box.
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:v="urn:schemas-microsoft-com:vml"><w:body>${wp("Liza Cruz", 1)}${wp("Staff Nurse")}${box(3, 215 * EMU, 430 * EMU, main2)}${box(1, 215 * EMU, 120 * EMU, main1)}${box(4, 40 * EMU, 300 * EMU, side2)}${box(2, 40 * EMU, 120 * EMU, side1)}<w:sectPr/></w:body></w:document>`;
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", xml);
  write("textbox-docx.docx", await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}
truth("textbox-docx", "Word: the sidebar and the main column are four text boxes, stored out of reading order, each with its old-Word fallback copy.", {
  "personal.name": "Liza Cruz",
  "personal.headline": "Staff Nurse",
  "personal.email": "liza.cruz@example.test",
  "personal.phone": "+971 58 666 7788",
  "personal.location": "Sharjah, UAE",
  "experience.count": 2,
  "experience.0.role": "Staff Nurse",
  "experience.0.company": "Al Salam Hospital",
  "experience.0.startDate": "May 2019",
  "experience.0.isCurrent": true,
  "experience.0.bullets": 2,
  "experience.1.role": "Staff Nurse",
  "experience.1.company": "City Care Clinic",
  "experience.1.startDate": "Feb 2016",
  "experience.1.endDate": "Apr 2019",
  "experience.1.bullets": 1,
  "education.count": 1,
  "education.0.degree": "BSc Nursing",
  "education.0.school": "University of Santo Tomas",
  "education.0.year": "2015",
  "skills.count": 3,
  "skills.has": ["Wound care", "IV therapy"],
  "languages.has": ["English", "Tagalog"],
});
