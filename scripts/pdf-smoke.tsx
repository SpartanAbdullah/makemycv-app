/**
 * PDF smoke render — exports all 10 templates with a stress-test fixture so
 * output regressions are caught without clicking through the app.
 *
 * Run: npm run test:pdf-smoke   (also part of the aggregate `npm test`)
 * Output: .smoke-pdfs/<templateId>.pdf
 *
 * Exit 0 = pass (every template rendered without throwing). The
 * "Incomplete or corrupt PNG file" warnings are expected — the fixture's
 * 1x1 base64 photo exists purely to exercise the <Image> path.
 *
 * The fixture deliberately stresses the known failure modes: long name +
 * long email (sidebar hyphenation), scheme-less URLs (link normalization),
 * mixed-case skill names (casing corruption), a 10-bullet role (page-break
 * behavior), and yyyy-mm dates (date normalization).
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import ReactPDF from "@react-pdf/renderer";
import { CVDocument } from "../components/pdf/CVDocument";
import { previewProfiles } from "../lib/data/preview-profiles";
import { registerPdfFontsFromDir, warmPdfFonts } from "../lib/pdf/fonts";
import type { CvData } from "../lib/types/cv";

const fixture: CvData = {
  personal: {
    firstName: "Abdullah",
    lastName: "Muhammad",
    headline: "Odoo Administrator",
    email: "sendmailtoabdullah@gmail.com",
    phone: "+971 56 910 0798",
    location: "Dubai, UAE",
    website: "makemycv.ae",
    linkedin: "linkedin.com/in/abdullah2431",
    summary:
      "Proficient Odoo Administrator with 3 years of specialized expertise in ERP system administration, configuration, and technical support. Core competencies include Odoo module management, database administration, customization, user training, and workflow optimization. Skilled in troubleshooting complex system issues, ensuring data integrity, and maintaining peak operational performance.",
    nationality: "Pakistan",
    visaStatus: "Employment visa",
    availability: "30 days notice",
    drivingLicense: "UAE Light Vehicle",
    // 1x1 PNG so photo-bearing layouts exercise their <Image> path.
    photo:
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    showPhoto: true,
  },
  experience: [
    {
      id: "exp1",
      company: "Interior360 General Trading LLC",
      role: "Odoo Administrator",
      location: "Dubai",
      startDate: "2025-02",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Manage Odoo database & codebase using Odoo.sh with daily staging rebuilds and automated backup verification across three environments",
        "Odoo 17 Enterprise edition administration covering access rights, record rules, and scheduled actions for 45+ internal users",
        "Configuration & process design for CRM, Sale, Purchase, Accounting, Inventory, Employee, and Payroll applications",
        "Odoo implementation & user training with role-specific playbooks and quarterly refresher workshops",
        "Custom module building & managing, including a bespoke project-costing module integrated with analytic accounting",
        "Developed & integrated Outlook email logging into Contacts & CRM with marked activities and SLA timers",
        "Developed custom reporting in QWeb and spreadsheet dashboards consumed by management weekly",
        "Reduced inventory discrepancy by 8% through cycle-count automation and barcode workflows",
        "Introduced LinkedIn learning tracks for team development with completion tracking in Odoo",
        "Managed petty cash of warehouse & expense management digitization end to end",
      ],
    },
    {
      id: "exp2",
      company: "Al Huzaifa Furniture",
      role: "Warehouse Administrator",
      location: "Sharjah",
      startDate: "2022-11",
      endDate: "2025-02",
      isCurrent: false,
      bullets: [
        "Managed warehouse work force of 12 across two shifts",
        "Prepared inventory reports and reduced discrepancy by 8%",
        "Improved attendance & salary register system with biometric integration",
      ],
    },
  ],
  education: [
    {
      id: "edu1",
      school: "Virtual University of Pakistan",
      degree: "ADP in Web Design & Development",
      field: "Web Engineering",
      startDate: "2017",
      endDate: "2022",
      notes: "Graduated with Distinction",
      attested: true,
      attestingBody: "MOFA – UAE Ministry of Foreign Affairs",
    },
    {
      // Field already named in the degree (must print once) and attested
      // without a body (prints "Attested" only where the live template does).
      id: "edu2",
      school: "University of the Punjab",
      degree: "BSc Finance",
      field: "Finance",
      startDate: "2013",
      endDate: "2017",
      attested: true,
    },
  ],
  skills: [
    { id: "s1", name: "JavaScript" },
    { id: "s2", name: "PostgreSQL" },
    { id: "s3", name: "Odoo.sh Platform Management" },
    { id: "s4", name: "iOS Companion Apps" },
    { id: "s5", name: "ERP Process Optimization" },
    { id: "s6", name: "Database Administration" },
    { id: "s7", name: "Team Leadership & Workforce Management" },
    { id: "s8", name: "Financial Reporting & Analysis" },
  ],
  languages: [
    { id: "l1", name: "English", level: "professional" },
    { id: "l2", name: "Arabic", level: "elementary" },
    { id: "l3", name: "Urdu", level: "native" },
  ],
  certifications: [
    {
      id: "c1",
      name: "Google Project Management Professional Certificate",
      issuer: "Google",
      date: "Sep 2025",
    },
    {
      id: "c2",
      name: "McKinsey Forward Program",
      issuer: "McKinsey.org",
      date: "April 2025",
    },
  ],
  projects: [
    {
      id: "p1",
      name: "Hisaab",
      link: "usehisaab.com",
      bullets: [
        "Built an app for expats to manage their expenses, splits, sharing accommodation or group sharing, plus loans management inside with notifications",
      ],
    },
    {
      id: "p2",
      name: "Long Link Stress Test",
      link: "github.com/abdullah/very-long-repository-name-for-wrap-testing",
      bullets: ["Verifies long URLs neither hyphenate nor overflow narrow columns"],
    },
  ],
  settings: { templateId: "classic" },
};

const TEMPLATE_IDS = [
  "classic",
  "modern",
  "executive",
  "ats-clean",
  "exec-split",
  "corp-sidebar",
  "professional",
  "professional-photo",
  "onyx",
  "sandstone",
  "banner",
  "gulf-standard",
  "chronicle",
  "harvard",
];

// The 2026-10 personas render as their own PDFs (<id>-persona.pdf):
// Chronicle's four-role timeline, and Harvard's graduate sheet, which
// scripts/pdf-ops-check.mjs asserts stays on ONE page.
const PERSONA_IDS = ["chronicle", "harvard"];

// The templates with the opt-in Highlights switch (TEMPLATES_WITH_HIGHLIGHTS
// in lib/templates/capabilities.ts; capabilities.test.ts keeps the two lists equal).
const HIGHLIGHT_IDS = [
  "ats-clean",
  "classic",
  "modern",
  "professional",
  "professional-photo",
  "gulf-standard",
  "chronicle",
  "banner",
];

async function main() {
  // react-pdf turns rgba() into 8-digit hex that pdfkit misparses as solid
  // neon green (audit 2026-10): every colour handed to the PDF must be an
  // opaque hex, so fail loudly if one creeps back into the layouts.
  const pdfSource = readFileSync(
    join(process.cwd(), "components", "pdf", "CVDocument.tsx"),
    "utf8",
  );
  if (/rgba\(/.test(pdfSource)) {
    throw new Error(
      "CVDocument.tsx contains rgba() colours — use an opaque hex via mix() instead",
    );
  }
  const outDir = join(process.cwd(), ".smoke-pdfs");
  mkdirSync(outDir, { recursive: true });
  // Embed the real faces (Inter / Bricolage / Instrument Serif) from
  // public/fonts/pdf as the browser does, so metrics — and therefore line
  // breaks and page counts — match the download instead of Helvetica's.
  const fontsReady = registerPdfFontsFromDir(
    join(process.cwd(), "public", "fonts", "pdf"),
  );
  console.log(
    fontsReady
      ? "fonts: embedded from public/fonts/pdf"
      : "fonts: registration failed, Helvetica fallback",
  );
  // The fixture has an Arabic language name; warm the glyph caches the way
  // the download does (lib/pdf/fonts.ts) before the first subset.
  await warmPdfFonts(true);
  // Every template renders three times: the fixture as is; with the
  // experience list tripled (<id>-long.pdf) so each layout also crosses a
  // page break — audit 2026-10: the Executive band left a white notch on
  // page 2 that a one-page render could never show; and at the density
  // extremes (<id>-airy.pdf: page margins level 1, everything else level 5)
  // so the scaled page padding, bleed bands and section gaps are exercised
  // away from the neutral 1.0 multipliers. scripts/pdf-ops-check.mjs
  // (chained after this in `npm run smoke:pdf`) inspects the output.
  const passes: Array<{ suffix: string; long: boolean; settings?: Partial<CvData["settings"]> }> = [
    { suffix: "", long: false },
    { suffix: "-long", long: true },
    {
      suffix: "-airy",
      long: false,
      settings: { fontSize: 5, lineHeight: 5, sectionSpacing: 5, pageMargins: 1 },
    },
  ];
  for (const pass of passes) {
    const experience = pass.long
      ? [0, 1, 2].flatMap((n) =>
          fixture.experience.map((e) => ({ ...e, id: `${e.id}-p${n}` })),
        )
      : fixture.experience;
    for (const templateId of TEMPLATE_IDS) {
      const data: CvData = {
        ...fixture,
        experience,
        settings: { ...fixture.settings, ...pass.settings, templateId },
      };
      const doc = createElement(CVDocument, { data, plan: "pro", templateId });
      const file = join(outDir, `${templateId}${pass.suffix}.pdf`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await ReactPDF.renderToFile(doc as any, file);
      console.log(`rendered ${file}`);
    }
  }
  // Highlights (2026-12-08): the two templates that draw the opt-in switch
  // render once more with it on (<id>-highlights.pdf), with a general and a
  // technical skill group and a colour picked, so pdf-ops-check sees the
  // chips, the accent labels and the accent headings.
  for (const templateId of HIGHLIGHT_IDS) {
    const data: CvData = {
      ...fixture,
      skills: fixture.skills.map((sk, i) => (i % 2 ? { ...sk, category: "technical" as const } : sk)),
      settings: { ...fixture.settings, templateId, highlights: true, accentColor: "#1E40AF" },
    };
    const doc = createElement(CVDocument, { data, plan: "pro", templateId });
    const file = join(outDir, `${templateId}-highlights.pdf`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await ReactPDF.renderToFile(doc as any, file);
    console.log(`rendered ${file}`);
  }
  for (const templateId of PERSONA_IDS) {
    const persona = previewProfiles[templateId];
    if (!persona) throw new Error(`no preview persona for ${templateId}`);
    const doc = createElement(CVDocument, { data: persona, plan: "pro", templateId });
    const file = join(outDir, `${templateId}-persona.pdf`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await ReactPDF.renderToFile(doc as any, file);
    console.log(`rendered ${file}`);
  }
  // Board & Advisory (seniority layer, 2026-12): every template renders once
  // with two made-up seats (<id>-board.pdf); pdf-ops-check then looks for the
  // heading, a seat's title and a bullet in the text layer of each.
  for (const templateId of TEMPLATE_IDS) {
    const data: CvData = {
      ...fixture,
      board: [
        {
          id: "b1",
          organisation: "Safa Tree Hotels",
          role: "Independent Board Member",
          startDate: "2021",
          endDate: "",
          isCurrent: true,
          bullets: ["Chaired the audit committee", "Advised on the regional expansion plan"],
        },
        { id: "b2", organisation: "Thames Bridge Business School", role: "Advisory Council Member", startDate: "2018", endDate: "2020", isCurrent: false, bullets: [] },
      ],
      settings: { ...fixture.settings, templateId },
    };
    const doc = createElement(CVDocument, { data, plan: "pro", templateId });
    const file = join(outDir, `${templateId}-board.pdf`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await ReactPDF.renderToFile(doc as any, file);
    console.log(`rendered ${file}`);
  }
}

main().catch((err) => {
  console.error("smoke render failed:", err);
  process.exit(1);
});
