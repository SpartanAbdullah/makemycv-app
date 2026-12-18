/**
 * Five made-up CVs for the checker's tests and its browser check (checker 3A,
 * 2026-12-18). Nobody here is a real person: the names, employers, numbers
 * and addresses are invented, and the addresses use example.com.
 *
 *   clean_ats     a complete single-column CV with Gulf details
 *   two_column    the same quality of content, read from a two-column file
 *   missing_gulf  a solid CV with no visa status, notice period or nationality
 *   weak_bullets  duties instead of results, filler phrases, no figures
 *   fresher       a graduate: no work experience
 */
import type { CvData } from "../types/cv";
import type { ParseSignals } from "./types";

export type CorpusCase = {
  id: "clean_ats" | "two_column" | "missing_gulf" | "weak_bullets" | "fresher";
  label: string;
  cv: CvData;
  parseSignals: ParseSignals;
};

const CLEAN_FILE: ParseSignals = {
  hasTables: false,
  hasImages: false,
  hasUnusualFormatting: false,
  spellingIssues: [],
  extractionConfidence: "high",
};

function blank(): CvData {
  return {
    personal: {
      firstName: "", lastName: "", headline: "", email: "", phone: "",
      location: "", website: "", linkedin: "", summary: "",
    },
    experience: [], education: [], skills: [], languages: [],
    certifications: [], projects: [],
    settings: { templateId: "classic" },
  };
}

const skills = (names: string[]): CvData["skills"] =>
  names.map((name, i) => ({ id: `sk-${i}`, name }));

function cleanAts(): CvData {
  const cv = blank();
  cv.personal = {
    ...cv.personal,
    firstName: "Noor",
    lastName: "Testwell",
    headline: "Senior Accountant",
    email: "noor.testwell@example.com",
    phone: "+971 50 000 0101",
    location: "Dubai, UAE",
    linkedin: "linkedin.com/in/noor-testwell-example",
    nationality: "Jordanian",
    visaStatus: "Employment visa (transferable)",
    availability: "1 month notice",
    drivingLicense: "UAE licence",
    summary:
      "Senior accountant with 8 years in month-end close, VAT returns and audit preparation for trading and logistics companies in the UAE. Led a team of 4 and cut the monthly close from 9 working days to 5. Comfortable with SAP, Oracle NetSuite and advanced Excel modelling for cash-flow forecasts.",
  };
  cv.experience = [
    {
      id: "e1", company: "Harbourline Trading LLC", role: "Senior Accountant", location: "Dubai",
      startDate: "Mar 2021", endDate: "Present", isCurrent: true,
      bullets: [
        "Led the month-end close for 3 entities and cut it from 9 working days to 5.",
        "Prepared quarterly VAT returns covering AED 42 million in sales with no penalties in 3 years.",
        "Built a cash-flow forecast in Excel that the finance director reviews every week.",
        "Trained 4 junior accountants on reconciliations and accrual schedules.",
      ],
    },
    {
      id: "e2", company: "Dunefield Logistics", role: "Accountant", location: "Sharjah",
      startDate: "Jun 2017", endDate: "Feb 2021", isCurrent: false,
      bullets: [
        "Reconciled 14 bank accounts each month and cleared a backlog of 230 open items.",
        "Reduced supplier payment errors by 30% by adding a three-way match before release.",
        "Supported 4 external audits and delivered every schedule on the agreed date.",
      ],
    },
  ];
  cv.education = [
    { id: "ed1", school: "Example University of Amman", degree: "Bachelor of Accounting", field: "Accounting", startDate: "2012", endDate: "2016" },
  ];
  cv.skills = skills([
    "Month-end close", "VAT returns", "IFRS", "SAP", "Oracle NetSuite", "Advanced Excel",
    "Bank reconciliation", "Audit preparation", "Cash-flow forecasting", "Accounts payable", "Team leadership",
  ]);
  cv.languages = [{ id: "l1", name: "Arabic", level: "native" }, { id: "l2", name: "English", level: "professional" }];
  return cv;
}

function missingGulf(): CvData {
  const cv = cleanAts();
  cv.personal = {
    ...cv.personal,
    firstName: "Imran",
    lastName: "Samplewala",
    email: "imran.samplewala@example.com",
    linkedin: "linkedin.com/in/imran-samplewala-example",
    nationality: "",
    visaStatus: "",
    availability: "",
    drivingLicense: "",
  };
  return cv;
}

function weakBullets(): CvData {
  const cv = blank();
  cv.personal = {
    ...cv.personal,
    firstName: "Maria",
    lastName: "Placeholder",
    headline: "Sales Coordinator",
    email: "maria.placeholder@example.com",
    phone: "+971 50 000 0102",
    location: "Abu Dhabi, UAE",
    visaStatus: "Spouse visa",
    availability: "Immediately available",
    nationality: "Filipino",
    summary: "Hard working team player looking for a new opportunity.",
  };
  cv.experience = [
    {
      id: "e1", company: "Palmgate Retail", role: "Sales Coordinator", location: "Abu Dhabi",
      startDate: "2020", endDate: "Present", isCurrent: true,
      bullets: [
        "Responsible for handling customer orders and helping the sales team with their daily tasks.",
        "Duties included answering the phone and replying to emails from customers.",
        "Worked with the warehouse on deliveries.",
      ],
    },
    {
      id: "e2", company: "Coral Mart", role: "Sales Assistant", location: "Abu Dhabi",
      startDate: "2018", endDate: "2020", isCurrent: false,
      bullets: ["Responsible for the shop floor.", "Helped customers find products."],
    },
  ];
  cv.education = [
    { id: "ed1", school: "Example City College", degree: "Diploma in Business", field: "Business", startDate: "2015", endDate: "2017" },
  ];
  cv.skills = skills(["Customer service", "MS Office", "Communication"]);
  return cv;
}

function fresher(): CvData {
  const cv = blank();
  cv.personal = {
    ...cv.personal,
    firstName: "Aarav",
    lastName: "Demo",
    headline: "Mechanical Engineering Graduate",
    email: "aarav.demo@example.com",
    phone: "+971 50 000 0103",
    location: "Sharjah, UAE",
    visaStatus: "Family visa",
    availability: "Immediately available",
    nationality: "Indian",
    summary:
      "Mechanical engineering graduate with a final-year project on solar water pumps and a 3-month site internship. Looking for a graduate trainee role in MEP or maintenance where careful drawings and fieldwork are valued.",
  };
  cv.education = [
    { id: "ed1", school: "Example Institute of Technology", degree: "Bachelor of Engineering", field: "Mechanical Engineering", startDate: "2022", endDate: "2026" },
  ];
  cv.skills = skills(["AutoCAD", "SolidWorks", "MS Excel", "HVAC basics", "Technical drawing", "Site safety"]);
  cv.projects = [
    { id: "p1", name: "Solar water pump for a 2-hectare farm", bullets: ["Sized the pump and panel array and built a working model with 3 classmates."] },
  ];
  return cv;
}

export const CORPUS: CorpusCase[] = [
  { id: "clean_ats", label: "Clean ATS CV", cv: cleanAts(), parseSignals: CLEAN_FILE },
  {
    id: "two_column",
    label: "Two-column file",
    cv: cleanAts(),
    parseSignals: { ...CLEAN_FILE, hasTables: true, hasUnusualFormatting: true, extractionConfidence: "medium" },
  },
  { id: "missing_gulf", label: "Missing Gulf fields", cv: missingGulf(), parseSignals: CLEAN_FILE },
  { id: "weak_bullets", label: "Weak bullets", cv: weakBullets(), parseSignals: CLEAN_FILE },
  { id: "fresher", label: "Fresher", cv: fresher(), parseSignals: CLEAN_FILE },
];
