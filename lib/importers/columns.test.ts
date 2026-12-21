import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readColumns, type PositionedItem } from "./pdfColumns";
import { coversText, hasLayoutParts, readDocxLayout } from "./docxLayout";
import { isColumnAnchorLine, parseTextToDocument } from "./textParser";
import { reviewFlags } from "./reviewFlags";
import { mapParsedToCv } from "./fieldMapper";

/** A made-up page: columns of lines at an x, 12pt apart, about 5pt a letter. */
const at = (x: number, top: number, lines: string[], size = 10): PositionedItem[] =>
  lines.map((str, i) => ({ str, transform: [size, 0, 0, size, x, top - i * 12], width: str.length * size * 0.5, height: size }));
const text = (items: PositionedItem[][]) => items.map((b) => b.map((i) => i.str));

const SIDEBAR = ["CONTACT", "sam@example.test", "+971 50 123 4567", "Dubai, UAE", "SKILLS", "Excel", "Tally", "LANGUAGES", "English"];
const MAIN = [
  "PROFILE", "Accountant with six years in trading companies in Dubai", "EXPERIENCE", "Accountant", "Harbour Foods Trading LLC",
  "Feb 2020 - Present", "Prepared VAT returns for four quarters a year", "Reconciled six bank accounts every month", "EDUCATION", "B.Com Accounting",
];

describe("two columns are read as two columns", () => {
  it("a sidebar and a main column under a full-width name", () => {
    // Wide enough to run over the gutter: a line of its own, above both columns.
    const name = at(40, 800, ["Samuel Alexander Example-Montgomery"], 22);
    const r = readColumns([...name, ...at(40, 740, SIDEBAR), ...at(215, 740, MAIN)], isColumnAnchorLine);
    assert.equal(r.verdict, "split");
    // The name, then the main column whole, then the sidebar whole.
    assert.deepEqual(text(r.blocks), [["Samuel Alexander Example-Montgomery"], MAIN, SIDEBAR]);
  });
  it("the column that holds the name leads when no line runs across the top", () => {
    const side = [...at(40, 800, ["Sam Example"], 22), ...at(40, 760, SIDEBAR)];
    const r = readColumns([...side, ...at(215, 800, MAIN)], isColumnAnchorLine);
    assert.equal(r.verdict, "split");
    assert.equal(r.blocks[0][0].str, "Sam Example");
    assert.deepEqual(r.blocks[1].map((i) => i.str), MAIN);
  });
  it("no piece of text is lost or doubled by a split", () => {
    const items = [...at(40, 800, ["Sam Example"], 22), ...at(40, 740, SIDEBAR), ...at(215, 740, MAIN)];
    const r = readColumns(items, isColumnAnchorLine);
    assert.deepEqual(r.blocks.flat().map((i) => i.str).sort(), items.map((i) => i.str).sort());
  });
});

describe("one column stays one column", () => {
  const body = ["EXPERIENCE", "Receptionist", "Blue Wave Clinic", "Booked 60 visits a day", "Answered the phone", "Front Desk Agent", "Corniche Hotel", "Checked guests in", "EDUCATION", "Higher Secondary Certificate", "SKILLS", "Typing"];
  it("dates at the right margin are not a column (no heading on that side)", () => {
    const dates = [
      { str: "Apr 2021 - Present", transform: [10, 0, 0, 10, 470, 788], width: 85, height: 10 },
      { str: "Jan 2018 - Mar 2021", transform: [10, 0, 0, 10, 470, 740], width: 90, height: 10 },
      { str: "2017", transform: [10, 0, 0, 10, 470, 692], width: 22, height: 10 },
      { str: "2015", transform: [10, 0, 0, 10, 470, 668], width: 22, height: 10 },
    ];
    const r = readColumns([...at(56, 800, body), ...dates], isColumnAnchorLine);
    assert.equal(r.verdict, "none");
    assert.equal(r.blocks.length, 1);
  });
  it("a label and value grid is not two columns", () => {
    const labels = at(56, 800, ["Nationality", "Visa status", "Notice period", "Date of birth", "Marital status", "Driving licence", "Religion", "Gender", "Languages known", "Passport", "Height", "Weight"]);
    const values = at(260, 800, ["Indian", "Employment visa", "30 days", "1990", "Single", "Light vehicle", "-", "Male", "English", "-", "-", "-"]);
    assert.equal(readColumns([...labels, ...values], isColumnAnchorLine).verdict, "none");
  });
  it("a short page is left alone", () => {
    assert.equal(readColumns(at(40, 800, ["CONTACT", "a@b.test"]), isColumnAnchorLine).verdict, "none");
  });
  it("text set at an angle is left alone", () => {
    const items = [...at(40, 740, SIDEBAR), ...at(215, 740, MAIN)];
    items[0] = { ...items[0], transform: [0, 10, -10, 0, 40, 740] };
    assert.equal(readColumns(items, isColumnAnchorLine).verdict, "none");
  });
});

describe("columns that cannot be read safely fall back, and say so", () => {
  it("three zones", () => {
    const r = readColumns(
      [...at(40, 740, [...SIDEBAR, "Arabic", "Hindi", "Urdu"]), ...at(215, 740, MAIN.slice(2)), ...at(480, 740, ["EDUCATION", "B.Com", "Cairo", "CERTIFICATIONS", "ACCA", "CMA"])],
      isColumnAnchorLine,
    );
    assert.equal(r.verdict, "unsure");
    assert.equal(r.blocks.length, 1);
  });
  it("a full-width line between the two columns", () => {
    const wide = at(40, 740 - 4 * 12, ["A line that runs across the whole page from the left margin to the right one, over the gutter"]);
    const side = at(40, 740, SIDEBAR).filter((_, i) => i !== 4);
    const main = at(215, 740, MAIN).filter((_, i) => i !== 4);
    assert.equal(readColumns([...side, ...main, ...wide], isColumnAnchorLine).verdict, "unsure");
  });
});

/* ── Word ─────────────────────────────────────────────────────────────── */

const P = (t: string, list = false) => `<w:p>${list ? '<w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr>' : ""}<w:r><w:t>${t}</w:t></w:r></w:p>`;
const TC = (...paras: string[]) => `<w:tc><w:tcPr/>${paras.join("")}</w:tc>`;
const TR = (...cells: string[]) => `<w:tr>${cells.join("")}</w:tr>`;
const DOC = (body: string) => `<?xml version="1.0"?><w:document><w:body>${body}<w:sectPr/></w:body></w:document>`;
const lines = (xml: string) => readDocxLayout(xml, isColumnAnchorLine).text.split("\n");

describe("Word tables, cell by cell", () => {
  it("a label | value table is one line a row", () => {
    const xml = DOC(`<w:tbl>${TR(TC(P("Nationality")), TC(P("Egyptian")))}${TR(TC(P("Visa status:")), TC(P("Employment visa")))}</w:tbl>`);
    assert.deepEqual(lines(xml), ["Nationality: Egyptian", "Visa status: Employment visa"]);
  });
  it("three one-line cells are joined with a bar", () => {
    assert.deepEqual(lines(DOC(`<w:tbl>${TR(TC(P("Accountant")), TC(P("Harbour Foods")), TC(P("2020 - 2022")))}</w:tbl>`)), ["Accountant | Harbour Foods | 2020 - 2022"]);
  });
  it("a sidebar table is read column by column, the fuller column first", () => {
    const xml = DOC(
      `${P("Omar Example")}<w:tbl>` +
        TR(TC(P("CONTACT"), P("omar@example.test")), TC(P("PROFILE"), P("Accountant with six years in trading companies."))) +
        TR(TC(P("SKILLS"), P("Tally")), TC(P("EXPERIENCE"), P("Accountant"), P("Posted supplier invoices", true))) +
        `</w:tbl>`,
    );
    const r = readDocxLayout(xml, isColumnAnchorLine);
    assert.equal(r.columnsRead, true);
    assert.deepEqual(r.text.split("\n"), [
      "Omar Example", "PROFILE", "Accountant with six years in trading companies.", "EXPERIENCE", "Accountant", "• Posted supplier invoices",
      "CONTACT", "omar@example.test", "SKILLS", "Tally",
    ]);
  });
  it("a table with no heading in one column stays row by row", () => {
    const xml = DOC(`<w:tbl>${TR(TC(P("2020 - 2022"), P("Dubai")), TC(P("Accountant"), P("Harbour Foods")))}${TR(TC(P("2017 - 2020"), P("Sharjah")), TC(P("Clerk"), P("Red Dune")))}</w:tbl>`);
    const r = readDocxLayout(xml, isColumnAnchorLine);
    assert.equal(r.columnsRead, false);
    assert.deepEqual(r.text.split("\n"), ["2020 - 2022", "Dubai", "Accountant", "Harbour Foods", "2017 - 2020", "Sharjah", "Clerk", "Red Dune"]);
  });
});

describe("Word text boxes", () => {
  const box = (x: number, y: number, body: string) =>
    `<w:p><w:r><mc:AlternateContent><mc:Choice><w:drawing><wp:anchor><wp:positionH><wp:posOffset>${x}</wp:posOffset></wp:positionH><wp:positionV><wp:posOffset>${y}</wp:posOffset></wp:positionV><wps:txbx><w:txbxContent>${body}</w:txbxContent></wps:txbx></wp:anchor></w:drawing></mc:Choice><mc:Fallback><w:pict><w:txbxContent>${body}</w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`;
  it("are read once each, by place on the page, not in the order they were drawn", () => {
    const xml = DOC(
      P("Liza Example") +
        box(2_700_000, 5_000_000, P("EDUCATION") + P("BSc Nursing")) +
        box(2_700_000, 1_500_000, P("EXPERIENCE") + P("Staff Nurse") + P("Cared for eight patients a shift")) +
        box(500_000, 1_500_000, P("CONTACT") + P("liza@example.test")),
    );
    const r = readDocxLayout(xml, isColumnAnchorLine);
    assert.equal(r.columnsRead, true);
    assert.deepEqual(r.text.split("\n"), ["Liza Example", "EXPERIENCE", "Staff Nurse", "Cared for eight patients a shift", "EDUCATION", "BSc Nursing", "CONTACT", "liza@example.test"]);
  });
  it("without positions they stay in the file's order", () => {
    const bare = (body: string) => `<w:p><w:r><w:pict><w:txbxContent>${body}</w:txbxContent></w:pict></w:r></w:p>`;
    assert.deepEqual(lines(DOC(bare(P("B")) + bare(P("A")))), ["B", "A"]);
  });
});

describe("the new reading never costs a line", () => {
  it("hasLayoutParts is false for plain paragraphs (mammoth reads those as before)", () => {
    assert.equal(hasLayoutParts(DOC(P("Hello"))), false);
    assert.equal(hasLayoutParts(DOC(`<w:tbl>${TR(TC(P("a")))}</w:tbl>`)), true);
  });
  it("coversText: joined cells still cover mammoth's separate lines; a lost line does not", () => {
    assert.equal(coversText("Nationality: Egyptian\nVisa status: Employment visa", "Nationality\n\nEgyptian\n\nVisa status\n\nEmployment visa"), true);
    assert.equal(coversText("Nationality: Egyptian", "Nationality\n\nEgyptian\n\nA line the new reading dropped"), false);
  });
  it("entities and tabs", () => {
    assert.deepEqual(lines(DOC(`<w:tbl>${TR(TC(`<w:p><w:r><w:t>R&amp;D</w:t><w:tab/><w:t>Lead</w:t></w:r></w:p><w:p/>`), TC(P("x"), P("y")))}</w:tbl>`)), ["R&D Lead", "x", "y"]);
  });
});

describe("what the parser learned for a sidebar", () => {
  it("contact details under a Contact heading are read wherever it stands", () => {
    const parsed = parseTextToDocument(
      ["Sam Example", "Accountant", "EXPERIENCE", "Accountant | Harbour Foods LLC    Feb 2020 - Present", "- Closed the books monthly", "EDUCATION", "B.Com Accounting, Cairo University (2017)", "CONTACT", "sam@example.test", "+971 50 123 4567", "Dubai, UAE"].join("\n"),
    );
    assert.equal(parsed.contact?.email, "sam@example.test");
    assert.match(parsed.contact?.phone ?? "", /50 123 4567/);
    assert.equal(parsed.contact?.location, "Dubai, UAE");
    assert.equal(parsed.contact?.name, "Sam Example");
    assert.equal(parsed.education?.length, 1);
  });
  it("a name is not a place because it holds the letters of one", () => {
    for (const name of ["Omar Farouk", "Mukesh Kumar", "Roman Petrov"]) {
      const parsed = parseTextToDocument(`${name}\nomar@example.test\n\nEXPERIENCE\nAccountant | Gulf Foods LLC    Jan 2020 - Present\n- Closed the books monthly\n`);
      assert.equal(parsed.contact?.name, name);
      assert.equal(parsed.contact?.location ?? "", "");
    }
  });
  it("a file with no name read says so", () => {
    const parsed = parseTextToDocument("EXPERIENCE\nAccountant | Gulf Foods LLC    Jan 2020 - Present\n- Closed the books monthly\n");
    const flags = reviewFlags(parsed, mapParsedToCv(parsed));
    assert.ok(flags.fields.some((f) => f.path === "personal.firstName" && f.reason === "name_missing"));
  });
});
