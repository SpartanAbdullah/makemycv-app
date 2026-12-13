// Phantom-role regression corpus (2026-12-13) — `npm run test:phantom-roles`.
//
// The fault: bullets with no marker (every Word file: mammoth drops list
// markers; and PDFs whose glyphs are lost) were read as new role headers, and
// a year inside a sentence was read as a job date, so one role with six
// bullets was imported as three roles. See docs/import-parser-fixes-2026-12.md.
//
// Every file in __fixtures__/phantom-roles/ is invented text. For each one
// this script states the roles the parser must return: how many, each one's
// title, company, dates and number of bullets. A sentence must never be a
// role title or a company.
//
// DUMP=1 npm run test:phantom-roles   prints what the parser returned.

const fs = require("node:fs");
const path = require("node:path");

const { parseTextToDocument } = require(
  path.join(__dirname, "..", ".test-build", "importers", "textParser.js"),
);

const DIR = path.join(__dirname, "..", "__fixtures__", "phantom-roles");

/** softWrapped: the text comes from a PDF text layer (lines wrap at the margin). */
const CASES = [
  {
    file: "01-word-unmarked-six-bullets.txt",
    roles: [
      { role: "Customer Service Officer", company: "Falcon Retail Bank", start: "Mar 2020", end: "Present", bullets: 6 },
    ],
  },
  {
    file: "02-glyph-six-bullets.txt",
    roles: [
      { role: "Customer Service Officer", company: "Falcon Retail Bank", start: "Mar 2020", end: "Present", bullets: 6 },
    ],
  },
  {
    file: "03-year-inside-a-sentence.txt",
    roles: [
      { role: "Warehouse Supervisor", company: "Dune Cargo Services", start: "Jan 2019", end: "Present", bullets: 6 },
      { role: "Stores Assistant", company: "Palm Line Trading LLC", start: "2016", end: "2018", bullets: 2 },
    ],
  },
  {
    file: "04-word-unmarked-three-roles.txt",
    roles: [
      { role: "Site Engineer", company: "Redstone Contracting LLC", start: "Feb 2021", end: "Present", bullets: 4 },
      { role: "Junior Site Engineer", company: "Marble Arch Building Co.", start: "Jun 2018", end: "Jan 2021", bullets: 3 },
      { role: "Graduate Trainee", company: "Oasis Infra Projects", start: "2017", end: "2018", bullets: 2 },
    ],
  },
  {
    file: "05-two-column-lost-glyphs.txt",
    softWrapped: true,
    roles: [
      { role: "Accountant", company: "Harbour Foods Trading LLC", start: "Apr 2019", end: "Present", bullets: 5 },
      { role: "Accounts Assistant", company: "Sandbar Retail Group", start: "Mar 2016", end: "Mar 2019", bullets: 3 },
    ],
  },
  {
    file: "06-messy.txt",
    roles: [
      { role: "delivery team leader", company: "Quickdrop Couriers", start: "2021", end: "Present", bullets: 6 },
      { role: "Light vehicle driver", company: "City Fresh Supermarket", start: "03/2017", end: "12/2020", bullets: 4 },
      { role: "Office Assistant", company: "Bright Typing Centre", start: "2015", end: "2017", bullets: 2 },
    ],
  },
];

let passes = 0;
let failures = 0;
const check = (file, label, cond, actual) => {
  if (cond) {
    passes++;
    console.log(`PASS  [${file}] ${label}`);
  } else {
    failures++;
    console.log(`FAIL  [${file}] ${label}` + (actual !== undefined ? ` — got: ${JSON.stringify(actual)}` : ""));
  }
};

/** A line of the source that was a bullet must not come back as a title or a company. */
const SENTENCE_START =
  /^(?:Answered|Made|Moved|Carried|Trained|Kept|Ran|Won|Promoted|Took|Since|Wrote|Received|Joined|Supervised|Checked|Raised|Counted|Spent|Prepared|Posted|Closed|Handled|Filed|Sent|Did|Plan|Check|In|I|Reduced|Drove|Was|Loaded|Helped|Typed|Responsibilities)\b/;

for (const c of CASES) {
  const text = fs.readFileSync(path.join(DIR, c.file), "utf8");
  const doc = parseTextToDocument(text, c.softWrapped ? { softWrapped: true } : {});
  const exp = doc.experience;
  if (process.env.DUMP) {
    console.log(`\n===== ${c.file} =====`);
    console.log(JSON.stringify(exp, null, 2));
  }
  const brief = exp.map((e) => `${e.role ?? ""} @ ${e.company ?? ""} [${e.startDate ?? ""}–${e.endDate ?? ""}] ×${(e.bullets ?? []).length}`);
  check(c.file, `${c.roles.length} role(s)`, exp.length === c.roles.length, brief);
  c.roles.forEach((want, i) => {
    const got = exp[i] ?? {};
    const n = i + 1;
    check(c.file, `role ${n} title "${want.role}"`, got.role === want.role, got.role);
    check(c.file, `role ${n} company "${want.company}"`, got.company === want.company, got.company);
    check(c.file, `role ${n} dates ${want.start} to ${want.end}`, got.startDate === want.start && got.endDate === want.end, [got.startDate, got.endDate]);
    check(c.file, `role ${n} has ${want.bullets} bullets`, (got.bullets ?? []).length === want.bullets, got.bullets);
  });
  const sentenceAsHeader = exp.filter(
    (e) => SENTENCE_START.test(e.role ?? "") || SENTENCE_START.test(e.company ?? "") || SENTENCE_START.test(e.location ?? ""),
  );
  check(c.file, "no sentence is a title, a company or a location", sentenceAsHeader.length === 0, sentenceAsHeader.map((e) => [e.role, e.company, e.location]));
}

/* ── Header shapes: the next role must still open ──────────────────────────
   The other half of the rule. Each text has two roles whose bullets carry no
   marker; the second role's header is written a different way each time. */
const HEAD = "Sam Tester\nsam.tester@example.com\n\nExperience\n";
const SHAPES = [
  {
    name: "lower-case titles stacked over the employer and the dates",
    text: "Senior accountant\nBlue Harbour LLC\nJan 2020 - Present\nPrepared monthly accounts for three entities\nReconciled 12 bank accounts each month\nAccounts assistant\nGreen Field Trading\n2016 - 2019\nPosted supplier invoices\nFiled paper records",
    want: ["Senior accountant @ Blue Harbour LLC [Jan 2020–Present] ×2", "Accounts assistant @ Green Field Trading [2016–2019] ×2"],
  },
  {
    name: "title, then employer and dates on one line",
    text: "Sales Executive\nNova Motors LLC | Mar 2019 - Present\nSold about 14 cars a month\nFollowed up leads from the website\nShowroom Host\nNova Motors LLC | Jan 2017 - Feb 2019\nGreeted walk-in customers\nBooked test drives",
    want: ["Sales Executive @ Nova Motors LLC [Mar 2019–Present] ×2", "Showroom Host @ Nova Motors LLC [Jan 2017–Feb 2019] ×2"],
  },
  {
    name: "dates on the line above the header",
    text: "Jan 2020 - Present\nNurse | City Clinic\nGave injections and took vitals\nKept patient charts up to date\n2015 - 2019\nNursing Assistant | Old Town Hospital\nHelped patients with daily care\nChanged dressings under supervision",
    want: ["Nurse @ City Clinic [Jan 2020–Present] ×2", "Nursing Assistant @ Old Town Hospital [2015–2019] ×2"],
  },
  {
    name: "no dates at all",
    text: "Call centre agent\nSky Telecom\nAnswered billing calls\nLogged every call in the CRM\nShop assistant\nCorner Mart\nServed customers at the till\nStocked shelves each morning",
    want: ["Call centre agent @ Sky Telecom [–] ×2", "Shop assistant @ Corner Mart [–] ×2"],
  },
  {
    name: "a current role written in the present tense",
    text: "Operations Manager | Desert Logistics | 2021 - Present\nManage a team of 14 across two depots\nLead the weekly planning meeting\nReport on-time delivery to the regional director\nSupport the 2024 warehouse move\nOperations Supervisor | Desert Logistics | 2018 - 2021\nSupervised the night shift",
    want: ["Operations Manager @ Desert Logistics [2021–Present] ×4", "Operations Supervisor @ Desert Logistics [2018–2021] ×1"],
  },
  {
    name: "a sentence that names a city is not the location",
    text: "Warehouse Lead | Gulf Stores\nJan 2019 - Present\nManaged two warehouses in Dubai and Sharjah\nCut picking errors by a third",
    want: ["Warehouse Lead @ Gulf Stores [Jan 2019–Present] ×2"],
    noLocation: true,
  },
  {
    name: "marked bullets, then a lower-case title (unchanged rule)",
    text: "Buyer | Orbit Trading | 2020 - Present\n• Tracked orders in SAP\nPurchasing clerk\nOrbit Trading\n2018 - 2020\n• Raised purchase orders",
    want: ["Buyer @ Orbit Trading [2020–Present] ×1", "Purchasing clerk @ Orbit Trading [2018–2020] ×1"],
  },
];
for (const c of SHAPES) {
  const exp = parseTextToDocument(HEAD + c.text).experience;
  const got = exp.map((e) => `${e.role ?? ""} @ ${e.company ?? ""} [${e.startDate ?? ""}–${e.endDate ?? ""}] ×${(e.bullets ?? []).length}`);
  check("header shapes", c.name, JSON.stringify(got) === JSON.stringify(c.want), got);
  if (c.noLocation) check("header shapes", `${c.name}: location empty`, !exp[0]?.location, exp[0]?.location);
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
