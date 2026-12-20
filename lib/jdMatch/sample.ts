// The example on the JD Match landing (6C, 2026-12-20).
//
// A made-up job ad, a made-up CV and what the ad asks for, so a first-time
// visitor can see what the tool shows before pasting anything. Nothing is
// sent anywhere: the "requirements" below are written by hand (they are what
// the reading step would return for this ad), and the match is worked out in
// the browser by the same matcher the real tool uses.
//
// Everything here is fiction and says so on the page: the company does not
// exist and the person does not exist. No figure is a claim about anyone.

import type { CvData } from "../types/cv";
import type { JdRequirements } from "./types";

export const SAMPLE_COMPANY = "Dunefield Logistics (a made-up company)";

export const SAMPLE_AD = `Accountant, Dunefield Logistics (a made-up company)

We are looking for an Accountant for our finance team. You will handle accounts payable and bank reconciliation, prepare VAT returns and support the month-end close. You should be confident in Excel and have used an ERP such as SAP. Knowledge of IFRS is expected. An ACCA qualification, or progress towards one, is an advantage. Good communication with suppliers is important.`;

export const SAMPLE_REQUIREMENTS: JdRequirements = {
  jobTitle: "Accountant",
  hardSkills: ["accounts payable", "bank reconciliation", "VAT returns", "month-end close", "IFRS"],
  tools: ["Excel", "SAP"],
  certifications: ["ACCA"],
  softSkills: ["communication"],
  keywords: ["suppliers"],
};

/** The made-up CV the example is matched against, built on an empty CV. */
export function sampleCv(empty: CvData): CvData {
  const cv: CvData = JSON.parse(JSON.stringify(empty));
  cv.personal = {
    ...cv.personal,
    firstName: "Sample",
    lastName: "Person",
    headline: "Junior Accountant",
    summary: "Junior accountant with two years in accounts payable and bank reconciliation for a trading company. Comfortable with Excel and Tally.",
  };
  cv.experience = [
    {
      ...cv.experience[0],
      id: "sample-role",
      role: "Junior Accountant",
      company: "Harbourline Trading (a made-up company)",
      startDate: "Jan 2023",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Processed accounts payable invoices and supplier payments every week.",
        "Prepared the monthly bank reconciliation for four accounts.",
        "Helped prepare the quarterly VAT returns.",
      ],
    },
  ];
  cv.skills = [
    { id: "sample-s1", name: "Excel" },
    { id: "sample-s2", name: "Tally" },
    { id: "sample-s3", name: "Accounts payable" },
  ] as CvData["skills"];
  return cv;
}
