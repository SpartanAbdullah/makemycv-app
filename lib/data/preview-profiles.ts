import type { CvData, CvSettings } from "../types/cv";

/**
 * Realistic UAE dummy profiles used ONLY by the chrome-less capture route
 * (app/preview/[templateId]) to render marketing screenshots of the real
 * templates. Pure data — never touches the Zustand store or localStorage.
 *
 * Conventions (deliberate):
 *  - Phone numbers are masked ("+971 50 4XX XXXX") so no real number is shown.
 *  - Emails use the non-routable @email.ae placeholder domain.
 *  - Every person, employer, client, school and figure is made up
 *    (2026-12-21). Until then the personas worked at real UAE employers
 *    with invented budgets and results, which reads as a claim about those
 *    companies. The names come from one map, checked against real
 *    organisations (docs/fictional-samples-2026-12.md); a new persona takes
 *    its employers from that map or adds a checked name to it.
 *    `sampleNames.test.ts` fails on a real name. Certifications keep their
 *    real names and issuers (CFA, AWS, CIPS): a credential is a product,
 *    and nobody's figures are attached to it. The Arabic and Urdu personas
 *    use the same map in their own script.
 */

const baseSettings = (templateId: string, accentColor = "#1e5b54"): CvSettings => ({
  templateId,
  accentColor,
  fontScale: 1,
  fontFamily: "sans",
  // Density level 3 = neutral (×1.0) on every axis — matches builder defaults.
  pageMargins: 3,
  fontSize: 3,
  lineHeight: 3,
  sectionSpacing: 3,
  sectionOrder: [
    "summary",
    "experience",
    "education",
    "skills",
    "languages",
    "certifications",
    "projects",
  ],
  photoShape: "round",
});

/** classic — senior finance professional (persona shared with marketing site). */
const omarClassic: CvData = {
  personal: {
    firstName: "Omar",
    lastName: "Al-Hashimi",
    headline: "Senior Finance Manager",
    email: "omar.alhashimi@email.ae",
    phone: "+971 50 4XX XXXX",
    location: "Dubai, UAE",
    website: "",
    linkedin: "linkedin.com/in/omar-alhashimi",
    summary:
      "Senior finance manager with 12 years across UAE banking and corporate FP&A. " +
      "Track record of leading multi-entity budgeting cycles, tightening close " +
      "processes and building Power BI reporting layers that leadership actually " +
      "uses. CFA charterholder, fluent in Arabic and English.",
    nationality: "Jordanian",
    visaStatus: "UAE Residence Visa",
    availability: "1 month notice",
  },
  experience: [
    {
      id: "omar-exp-1",
      company: "Tareef Bank",
      role: "Senior Finance Manager",
      location: "Dubai, UAE",
      startDate: "2019-03",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Led AED 120M budget planning across 4 GCC entities, aligning group targets with country CFOs",
        "Cut monthly close cycle from 9 to 5 days by re-sequencing intercompany reconciliations in SAP",
        "Built a Power BI FP&A layer covering 30+ cost centres, replacing 14 manual Excel packs",
        "Partnered with retail banking leadership on pricing reviews that lifted product NIM by 40bps",
      ],
    },
    {
      id: "omar-exp-2",
      company: "Rimal Motors Group",
      role: "Finance Manager — FP&A",
      location: "Dubai, UAE",
      startDate: "2014-06",
      endDate: "2019-02",
      isCurrent: false,
      bullets: [
        "Owned quarterly forecasting for an AED 300M automotive P&L across UAE and Oman",
        "Standardised IFRS reporting packs across 6 business units, cutting review cycles by a third",
        "Managed a team of 4 analysts through 5 clean external audit cycles",
      ],
    },
    {
      id: "omar-exp-3",
      company: "Qaws Audit & Advisory",
      role: "Financial Analyst",
      location: "Dubai, UAE",
      startDate: "2012-09",
      endDate: "2014-05",
      isCurrent: false,
      bullets: [
        "Supported statutory audits for 12 UAE clients across banking and real estate",
        "Built variance-analysis workpapers adopted as the team's standard template",
      ],
    },
  ],
  education: [
    {
      id: "omar-edu-1",
      school: "Sidra Valley University",
      degree: "BSc Finance",
      field: "Finance",
      startDate: "2008",
      endDate: "2012",
      notes: "Graduated with Distinction",
    },
  ],
  skills: [
    { id: "omar-sk-1", name: "IFRS Reporting" },
    { id: "omar-sk-2", name: "FP&A & Budgeting" },
    { id: "omar-sk-3", name: "Financial Modelling" },
    { id: "omar-sk-4", name: "Stakeholder Management" },
    { id: "omar-sk-5", name: "SAP S/4HANA", category: "technical" },
    { id: "omar-sk-6", name: "Power BI", category: "technical" },
    { id: "omar-sk-7", name: "Advanced Excel", category: "technical" },
  ],
  languages: [
    { id: "omar-lang-1", name: "Arabic", level: "native" },
    { id: "omar-lang-2", name: "English", level: "full_professional" },
  ],
  certifications: [
    {
      id: "omar-cert-1",
      name: "CFA Charterholder",
      issuer: "CFA Institute",
      date: "2016",
    },
  ],
  projects: [],
  settings: baseSettings("classic"),
};

/** modern — digital marketing professional. */
const saraModern: CvData = {
  personal: {
    firstName: "Sara",
    lastName: "Mahmoud",
    headline: "Digital Marketing Lead",
    email: "sara.mahmoud@email.ae",
    phone: "+971 55 2XX XXXX",
    location: "Dubai, UAE",
    website: "sara-mahmoud.ae",
    linkedin: "linkedin.com/in/sara-mahmoud-dxb",
    summary:
      "Digital marketing lead with 8 years scaling performance and lifecycle " +
      "marketing for UAE consumer brands. Comfortable owning the full funnel — " +
      "paid acquisition, SEO, CRM journeys and attribution — with budgets above " +
      "AED 10M a year and a bias for measurable growth.",
    nationality: "Egyptian",
    visaStatus: "UAE Residence Visa",
    availability: "Immediately",
  },
  experience: [
    {
      id: "sara-exp-1",
      company: "NasimRide",
      role: "Digital Marketing Lead",
      location: "Dubai, UAE",
      startDate: "2021-04",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Scaled paid acquisition across UAE and KSA, cutting blended CAC 31% while doubling installs",
        "Grew organic sessions from 180K to 540K per month in 14 months through SEO and content ops",
        "Rebuilt lifecycle journeys in Braze, lifting 30-day retention by 4.2 points",
        "Managed an AED 12M annual media budget across Google, Meta, TikTok and programmatic",
      ],
    },
    {
      id: "sara-exp-2",
      company: "Mishkat Bank",
      role: "Digital Marketing Specialist",
      location: "Dubai, UAE",
      startDate: "2017-09",
      endDate: "2021-03",
      isCurrent: false,
      bullets: [
        "Ran always-on acquisition for retail banking products, delivering 25K qualified leads a year",
        "Launched the bank's first bilingual (Arabic/English) social content programme",
        "Cut cost-per-lead 22% by restructuring search campaigns around intent tiers",
      ],
    },
  ],
  education: [
    {
      id: "sara-edu-1",
      school: "Ghaf Valley University",
      degree: "BBA Marketing",
      field: "Marketing",
      startDate: "2012",
      endDate: "2016",
    },
  ],
  skills: [
    { id: "sara-sk-1", name: "Performance Marketing" },
    { id: "sara-sk-2", name: "SEO & Content Strategy" },
    { id: "sara-sk-3", name: "CRM & Lifecycle" },
    { id: "sara-sk-4", name: "Brand Campaigns" },
    { id: "sara-sk-5", name: "Google Ads", category: "technical" },
    { id: "sara-sk-6", name: "Meta Ads", category: "technical" },
    { id: "sara-sk-7", name: "GA4 & Attribution", category: "technical" },
    { id: "sara-sk-8", name: "Braze", category: "technical" },
  ],
  languages: [
    { id: "sara-lang-1", name: "Arabic", level: "native" },
    { id: "sara-lang-2", name: "English", level: "full_professional" },
  ],
  certifications: [
    {
      id: "sara-cert-1",
      name: "Google Ads Certification",
      issuer: "Google",
      date: "2023",
    },
    {
      id: "sara-cert-2",
      name: "Meta Blueprint — Media Buying",
      issuer: "Meta",
      date: "2022",
    },
  ],
  projects: [],
  settings: baseSettings("modern"),
};

/** executive — C-suite operations leader. Navy accent = template's signature. */
const laylaExecutive: CvData = {
  personal: {
    firstName: "Layla",
    lastName: "Khoury",
    headline: "Chief Operating Officer",
    email: "layla.khoury@email.ae",
    phone: "+971 50 6XX XXXX",
    location: "Abu Dhabi, UAE",
    website: "",
    linkedin: "linkedin.com/in/layla-khoury",
    summary:
      "Chief Operating Officer with 18+ years leading large-scale operations " +
      "across the GCC and wider MENA. P&L ownership above USD 80M, with a " +
      "record of restructuring organisations, driving EBITDA growth and " +
      "delivering operational excellence programmes in real estate and retail.",
    nationality: "Lebanese",
    visaStatus: "UAE Residence Visa",
    availability: "3 months notice",
  },
  experience: [
    {
      id: "layla-exp-1",
      company: "Zahra Bay Properties",
      role: "Chief Operating Officer",
      location: "Abu Dhabi, UAE",
      startDate: "2018-01",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Restructured a 350-person operations organisation into asset-class verticals, removing 3 management layers",
        "Delivered 22% YoY EBITDA growth by renegotiating FM contracts and digitising community operations",
        "Own a USD 80M+ operating P&L spanning residential, retail and hospitality portfolios",
        "Sponsored a group-wide ERP and CAFM replacement delivered on time across 60+ assets",
      ],
    },
    {
      id: "layla-exp-2",
      company: "Ramla Developments",
      role: "VP Operations",
      location: "Dubai, UAE",
      startDate: "2011-05",
      endDate: "2017-12",
      isCurrent: false,
      bullets: [
        "Led community and asset operations for a portfolio of 25K+ residential units",
        "Cut service-charge cost per unit 15% over three years without service-level erosion",
        "Built the operations playbook later adopted across international ventures",
        "Scaled the handover team from 90 to 220 through two record delivery years",
      ],
    },
    {
      id: "layla-exp-3",
      company: "Qantara Malls",
      role: "Regional Operations Director",
      location: "Dubai, UAE",
      startDate: "2006-02",
      endDate: "2011-04",
      isCurrent: false,
      bullets: [
        "Directed mall operations across 4 GCC markets through a period of rapid expansion",
        "Launched the group's first centralised command centre for facilities incidents",
        "Delivered AED 30M in energy savings via BMS retrofits across the mall portfolio",
      ],
    },
  ],
  education: [
    {
      id: "layla-edu-1",
      school: "Thames Bridge Business School",
      degree: "MBA",
      field: "General Management",
      startDate: "2004",
      endDate: "2006",
    },
    {
      id: "layla-edu-2",
      school: "Cedar Coast University",
      degree: "BEng Civil Engineering",
      field: "Civil Engineering",
      startDate: "1998",
      endDate: "2002",
    },
  ],
  skills: [
    { id: "layla-sk-1", name: "P&L Ownership" },
    { id: "layla-sk-2", name: "Corporate Strategy" },
    { id: "layla-sk-3", name: "Operational Excellence" },
    { id: "layla-sk-4", name: "Org Design & Restructuring" },
    { id: "layla-sk-5", name: "Digital Transformation" },
    { id: "layla-sk-6", name: "Board & Investor Relations" },
  ],
  languages: [
    { id: "layla-lang-1", name: "Arabic", level: "native" },
    { id: "layla-lang-2", name: "English", level: "full_professional" },
    { id: "layla-lang-3", name: "French", level: "professional" },
  ],
  certifications: [
    {
      id: "layla-cert-1",
      name: "Executive Leadership Programme",
      issuer: "Thames Bridge Business School",
      date: "2015",
    },
  ],
  projects: [],
  settings: baseSettings("executive", "#1E2A4A"),
};

/**
 * ats-clean — fresh-graduate persona. Chosen over "professional" because fresh
 * grads overwhelmingly apply through portals/ATS, and ATS Clean is the registry's
 * single-column maximum-parse layout with prominent education + technical skills.
 */
const aishaGraduate: CvData = {
  personal: {
    firstName: "Aisha",
    lastName: "Al-Mansouri",
    headline: "Business Graduate — Aspiring Financial Analyst",
    email: "aisha.almansouri@email.ae",
    phone: "+971 56 7XX XXXX",
    location: "Sharjah, UAE",
    website: "",
    linkedin: "linkedin.com/in/aisha-almansouri",
    summary:
      "Recent BSc Business Administration graduate (Finance concentration, GPA " +
      "3.7) from Sidra Valley University, with a data-focused " +
      "internship at Qantara Malls. Seeking an entry-level analyst role in " +
      "Dubai or Sharjah where strong Excel, Power BI and research skills can " +
      "contribute from day one.",
    nationality: "Emirati",
    visaStatus: "UAE National",
    availability: "Immediately",
  },
  experience: [
    {
      id: "aisha-exp-1",
      company: "Qantara Malls",
      role: "Business Analyst Intern",
      location: "Dubai, UAE",
      startDate: "2025-06",
      endDate: "2025-08",
      isCurrent: false,
      bullets: [
        "Built a Power BI dashboard tracking footfall and conversion for 12 mall assets, used in weekly trading reviews",
        "Cleaned and reconciled 18 months of leasing data in Excel, cutting report preparation time by half",
        "Presented a competitor pricing study to the revenue team, adopted for two lease renewals",
      ],
    },
    {
      id: "aisha-exp-2",
      company: "Sidra Valley University",
      role: "Research Assistant — School of Business",
      location: "Sharjah, UAE",
      startDate: "2024-09",
      endDate: "2025-05",
      isCurrent: false,
      bullets: [
        "Collected and coded survey data for a study on GCC consumer fintech adoption (n = 1,200)",
        "Automated descriptive statistics in Excel, saving the research team roughly 6 hours per week",
      ],
    },
  ],
  education: [
    {
      id: "aisha-edu-1",
      school: "Sidra Valley University",
      degree: "BSc Business Administration",
      field: "Finance",
      startDate: "2021",
      endDate: "2025",
      notes: "GPA 3.7 / 4.0 — Dean's List (4 semesters)",
    },
  ],
  skills: [
    { id: "aisha-sk-1", name: "Financial Analysis" },
    { id: "aisha-sk-2", name: "Market Research" },
    { id: "aisha-sk-3", name: "Report Writing" },
    { id: "aisha-sk-4", name: "Presentation Skills" },
    { id: "aisha-sk-5", name: "Advanced Excel", category: "technical" },
    { id: "aisha-sk-6", name: "Power BI", category: "technical" },
    { id: "aisha-sk-7", name: "SQL (basic)", category: "technical" },
    { id: "aisha-sk-8", name: "PowerPoint", category: "technical" },
  ],
  languages: [
    { id: "aisha-lang-1", name: "Arabic", level: "native" },
    { id: "aisha-lang-2", name: "English", level: "full_professional" },
  ],
  certifications: [
    {
      id: "aisha-cert-1",
      name: "Google Data Analytics Certificate",
      issuer: "Coursera",
      date: "2025",
    },
  ],
  projects: [
    {
      id: "aisha-proj-1",
      name: "Capstone: UAE Retail REIT Valuation",
      bullets: [
        "Built a DCF and comparables model for a listed UAE REIT; graded A and presented to faculty panel",
      ],
    },
  ],
  settings: baseSettings("ats-clean"),
};

/**
 * banner — hospitality persona (Guest Relations Executive, five-star Dubai
 * hotel). Hospitality is where a photo-led, colour-branded CV is the norm and
 * CVs go straight to hotel HR by email, so the persona carries the full UAE
 * essentials set, three languages and two certifications. photoShape is
 * "square" so the capture shows Banner's signature square portrait (the
 * store default "round" renders a circle instead).
 */
const nadiaHospitality: CvData = {
  personal: {
    firstName: "Nadia",
    lastName: "Haddad",
    headline: "Guest Relations Executive",
    email: "nadia.haddad@email.ae",
    phone: "+971 52 3XX XXXX",
    location: "Dubai, UAE",
    website: "",
    linkedin: "linkedin.com/in/nadia-haddad-dxb",
    summary:
      "Guest Relations Executive with 7 years in five-star Dubai hotels, " +
      "looking after VIP arrivals, loyalty members and long-stay guests. " +
      "Known for turning complaints into return bookings and for coaching " +
      "front-office teams on service standards. Trilingual in Arabic, English " +
      "and French.",
    nationality: "Lebanese",
    visaStatus: "UAE Residence Visa",
    availability: "1 month notice",
    drivingLicense: "UAE Light Vehicle",
  },
  experience: [
    {
      id: "nadia-exp-1",
      company: "Hotel Lazord Downtown",
      role: "Guest Relations Executive",
      location: "Dubai, UAE",
      startDate: "2022-03",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Own the VIP and suite-guest journey for a 220-key luxury hotel, from pre-arrival preferences to farewell follow-up",
        "Lifted the hotel's guest-satisfaction score from 86 to 93 in 18 months by rebuilding the complaint-recovery routine",
        "Coordinate daily with housekeeping, F&B and concierge on 40+ arrivals a day during peak season",
        "Train new front-office colleagues on brand standards and the loyalty programme; 12 onboarded to date",
      ],
    },
    {
      id: "nadia-exp-2",
      company: "Mahara Bay Resort",
      role: "Front Office Agent",
      location: "Dubai, UAE",
      startDate: "2019-06",
      endDate: "2022-02",
      isCurrent: false,
      bullets: [
        "Handled check-in, check-out and cashiering for up to 300 guests a shift in a 1,500-room resort",
        "Upsold room categories and experiences worth AED 1.2M over three years",
        "Served as Arabic- and French-speaking point of contact for GCC and European tour groups",
      ],
    },
    {
      id: "nadia-exp-3",
      company: "Safa Tree Hotels",
      role: "Guest Service Trainee",
      location: "Abu Dhabi, UAE",
      startDate: "2018-07",
      endDate: "2019-05",
      isCurrent: false,
      bullets: [
        "Rotated through reception, concierge and guest relations in a 400-room city hotel",
        "Maintained guest-profile data in Opera and prepared daily arrivals reports for the duty manager",
      ],
    },
  ],
  education: [
    {
      id: "nadia-edu-1",
      school: "Levant Coast University",
      degree: "BA Hospitality & Tourism Management",
      // Same text as the degree: Banner drops a field the degree already names.
      field: "Hospitality & Tourism Management",
      startDate: "2014",
      endDate: "2018",
    },
  ],
  skills: [
    { id: "nadia-sk-1", name: "Guest Relations" },
    { id: "nadia-sk-2", name: "VIP & Loyalty Handling" },
    { id: "nadia-sk-3", name: "Complaint Resolution" },
    { id: "nadia-sk-4", name: "Upselling" },
    { id: "nadia-sk-5", name: "Team Coaching" },
    { id: "nadia-sk-6", name: "Opera Cloud PMS", category: "technical" },
    { id: "nadia-sk-7", name: "Microsoft Office", category: "technical" },
    { id: "nadia-sk-8", name: "TrustYou", category: "technical" },
  ],
  languages: [
    { id: "nadia-lang-1", name: "Arabic", level: "native" },
    { id: "nadia-lang-2", name: "English", level: "full_professional" },
    { id: "nadia-lang-3", name: "French", level: "professional" },
  ],
  certifications: [
    {
      id: "nadia-cert-1",
      name: "Certified Guest Service Professional (CGSP)",
      issuer: "AHLEI",
      date: "2021",
    },
    {
      id: "nadia-cert-2",
      name: "First Aid & CPR Certificate",
      issuer: "Accredited first-aid training centre, Dubai",
      date: "2024",
    },
  ],
  projects: [],
  settings: { ...baseSettings("banner"), photoShape: "square" },
};

/**
 * Generic flat-style avatar for photo-forward templates (professional-photo,
 * onyx, sandstone). A neutral bust silhouette in warm greys on a light
 * background — deliberately NOT a real person's photo, embedded as an SVG
 * data URI so the capture pipeline needs no external fetches. All templates
 * render `personal.photo` through a plain <img src>, which accepts SVG data
 * URIs natively.
 */
const AVATAR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">' +
  '<rect width="240" height="240" fill="#F1ECE4"/>' +
  '<circle cx="120" cy="94" r="42" fill="#988E82"/>' +
  '<path d="M104 128h32v26h-32z" fill="#988E82"/>' +
  '<path d="M120 148c-46 0-77 27-83 68a8 8 0 0 0 8 9h150a8 8 0 0 0 8-9c-6-41-37-68-83-68z" fill="#AFA396"/>' +
  "</svg>";
export const previewAvatarDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(
  AVATAR_SVG,
)}`;

/**
 * Real headshot for photo-forward previews (owner decision 2026-08-03: the
 * marketing hero uses this photo, and template previews should match it).
 * Unsplash License, photo-1771240730278 facearea crop — same asset as the
 * site's public/static/cv-photo-amira.jpg. Served from /public so the
 * capture pipeline still needs no external fetches. The SVG bust above is
 * kept for tests/fallbacks that must not ship a real face.
 */
export const previewPhotoSrc = "/preview-photo.jpg";

/**
 * Re-point a base persona at another template. Spread-only (no deep clone
 * needed — templates never mutate props), so the four personas above stay the
 * single source of truth. `accentColor` should be the target template's
 * signature accent (the resolveTheme fallback in lib/templates/<id>.tsx),
 * because the persisted settings.accentColor would otherwise override it.
 * `withPhoto` attaches the preview headshot for photo-forward templates.
 */
const forTemplate = (
  base: CvData,
  templateId: string,
  accentColor: string,
  opts?: { withPhoto?: boolean },
): CvData => ({
  ...base,
  personal: opts?.withPhoto
    ? { ...base.personal, photo: previewPhotoSrc, showPhoto: true }
    : base.personal,
  settings: { ...base.settings, templateId, accentColor },
});

/**
 * gulf-standard — mid-career expat persona for the traditional Gulf CV
 * (template audit 2026-10, shortlist item 1): a Pakistani Senior Procurement
 * Officer in Dubai construction with every Personal Details row populated
 * (nationality, date of birth, visa status, availability, driving licence,
 * two languages), a degree whose field is NOT repeated inside the degree
 * text (exercises the de-dup rule), an attested degree, three roles and two
 * certifications. Square photo so the capture shows the passport frame that
 * defines the template.
 */
const rashidGulf: CvData = {
  personal: {
    firstName: "Rashida",
    lastName: "Khan",
    headline: "Senior Procurement Officer — Construction",
    email: "rashida.khan@email.ae",
    phone: "+971 52 3XX XXXX",
    location: "Dubai, UAE",
    website: "",
    linkedin: "linkedin.com/in/rashida-khan-procurement",
    summary:
      "Senior procurement officer with 14 years in construction supply chains, " +
      "12 of them in the UAE, buying for high-rise, infrastructure and fit-out " +
      "projects worth AED 180M a year. Runs tendering, subcontract negotiation " +
      "and vendor pre-qualification end to end, with a record of saving 9% " +
      "against budget and halving purchase-order cycle times on Oracle Fusion.",
    nationality: "Pakistani",
    dateOfBirth: "14 March 1988",
    drivingLicense: "Light Vehicle",
    visaStatus: "Employment visa",
    availability: "30 days notice",
  },
  experience: [
    {
      id: "rashid-exp-1",
      company: "Sanad Ridge Contracting",
      role: "Senior Procurement Officer",
      location: "Dubai, UAE",
      startDate: "2019-05",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Manage AED 180M of annual procurement across MEP, facade and fit-out packages for three high-rise projects",
        "Negotiated framework agreements with 40+ subcontractors and suppliers, saving 9% against tender budgets",
        "Cut average purchase-order cycle time from 12 to 6 days by moving approvals onto the Oracle Fusion workflow",
        "Lead a team of 4 buyers; own vendor pre-qualification and quarterly supplier performance scorecards",
      ],
    },
    {
      id: "rashid-exp-2",
      company: "Hajar Peak Civil Engineering",
      role: "Procurement Officer",
      location: "Dubai, UAE",
      startDate: "2014-09",
      endDate: "2019-04",
      isCurrent: false,
      bullets: [
        "Sourced civil and structural materials for 6 residential and infrastructure projects worth AED 400M combined",
        "Built a 300-vendor approved supplier list with documented quality and HSE pre-qualification",
        "Reconciled site deliveries against purchase orders and invoices, cutting payment disputes by a third",
      ],
    },
    {
      id: "rashid-exp-3",
      company: "Indus Ridge Engineering",
      role: "Assistant Buyer",
      location: "Lahore, Pakistan",
      startDate: "2010-08",
      endDate: "2014-07",
      isCurrent: false,
      bullets: [
        "Processed 120+ purchase orders a month for structural steel and fabrication consumables",
        "Maintained price histories and lead-time records that fed the annual sourcing plan",
      ],
    },
  ],
  education: [
    {
      id: "rashid-edu-1",
      school: "Ravi Plains University",
      degree: "Bachelor of Business Administration",
      field: "Supply Chain Management",
      startDate: "2006",
      endDate: "2010",
      attested: true,
      attestingBody: "UAE Ministry of Foreign Affairs (MOFA)",
    },
  ],
  skills: [
    { id: "rashid-sk-1", name: "Strategic Sourcing" },
    { id: "rashid-sk-2", name: "Contract Negotiation" },
    { id: "rashid-sk-3", name: "Vendor Management" },
    { id: "rashid-sk-4", name: "Tender Evaluation" },
    { id: "rashid-sk-5", name: "Cost Control" },
    { id: "rashid-sk-6", name: "FIDIC Subcontracts" },
    { id: "rashid-sk-7", name: "Oracle Fusion Procurement", category: "technical" },
    { id: "rashid-sk-8", name: "SAP MM", category: "technical" },
    { id: "rashid-sk-9", name: "Aconex", category: "technical" },
    { id: "rashid-sk-10", name: "Advanced Excel", category: "technical" },
  ],
  languages: [
    { id: "rashid-lang-1", name: "English", level: "full_professional" },
    { id: "rashid-lang-2", name: "Urdu", level: "native" },
  ],
  certifications: [
    {
      id: "rashid-cert-1",
      name: "CIPS Level 4 Diploma in Procurement and Supply",
      issuer: "Chartered Institute of Procurement & Supply",
      date: "2018",
    },
    {
      id: "rashid-cert-2",
      name: "Certified Professional in Supply Management (CPSM)",
      issuer: "Institute for Supply Management",
      date: "2022",
    },
  ],
  projects: [],
  settings: { ...baseSettings("gulf-standard", "#1E3A5F"), photoShape: "square" },
};

/**
 * chronicle — mid-career expat persona for the timeline (template audit
 * 2026-10, shortlist item 3): an Indian engineering manager in Dubai payments
 * with FOUR roles across two countries so the rail and dots read as a career
 * line, a degree whose field is not repeated inside the degree text, three
 * languages and two certifications. No photo (Chronicle's default).
 */
const priyaChronicle: CvData = {
  personal: {
    firstName: "Priya",
    lastName: "Nair",
    headline: "Engineering Manager — Payments Platforms",
    email: "priya.nair@email.ae",
    phone: "+971 50 8XX XXXX",
    location: "Dubai, UAE",
    website: "",
    linkedin: "linkedin.com/in/priya-nair-payments",
    summary:
      "Engineering manager with 12 years in payments and fintech, the last six " +
      "in Dubai. Leads two squads (14 engineers) building card-processing and " +
      "settlement services that clear 9M transactions a day across the GCC. " +
      "Known for calm incident command, predictable delivery and growing senior " +
      "engineers out of mid-level hires.",
    nationality: "Indian",
    visaStatus: "UAE Residence Visa",
    availability: "2 months notice",
    drivingLicense: "UAE Light Vehicle",
  },
  experience: [
    {
      id: "priya-exp-1",
      company: "QafilaPay",
      role: "Engineering Manager",
      location: "Dubai, UAE",
      startDate: "2022-04",
      endDate: "",
      isCurrent: true,
      bullets: [
        "Lead two squads (14 engineers) owning the card-authorisation and settlement services behind 9M daily transactions across the GCC",
        "Cut Sev-1 incidents from 11 to 3 a year by introducing error budgets, on-call rotations and blameless post-mortems",
        "Delivered the mobile-wallet tokenisation programme for 6 UAE issuing banks on schedule",
        "Hired 9 engineers and promoted 4 to senior in two years; attrition held under 8%",
      ],
    },
    {
      id: "priya-exp-2",
      company: "NasimRide",
      role: "Senior Software Engineer",
      location: "Dubai, UAE",
      startDate: "2019-09",
      endDate: "2022-03",
      isCurrent: false,
      bullets: [
        "Built the wallet ledger service (Kotlin, Kafka, PostgreSQL) that moved NasimRide Pay to double-entry accounting",
        "Reduced p99 payment-authorisation latency from 1.8s to 420ms by re-platforming onto AWS EKS",
        "Mentored 5 engineers and ran the backend interview loop for the Dubai office",
      ],
    },
    {
      id: "priya-exp-3",
      company: "Nilgiri Softworks",
      role: "Software Engineer",
      location: "Bengaluru, India",
      startDate: "2015-07",
      endDate: "2019-08",
      isCurrent: false,
      bullets: [
        "Developed core-banking integration services in Java and Spring for two European retail banks",
        "Automated regression suites that cut release testing from 5 days to 1",
        "Led a 6-person offshore team through PSD2 open-banking API delivery",
      ],
    },
    {
      id: "priya-exp-4",
      company: "Shevaroy Systems",
      role: "Graduate Engineer Trainee",
      location: "Chennai, India",
      startDate: "2013-07",
      endDate: "2015-06",
      isCurrent: false,
      bullets: [
        "Maintained batch settlement jobs for a US card issuer, clearing a 3-month defect backlog",
        "Completed the company's 12-week engineering foundation programme in the top 5% of the cohort",
      ],
    },
  ],
  education: [
    {
      id: "priya-edu-1",
      school: "Coromandel Coast Institute of Technology",
      degree: "Bachelor of Technology",
      // Not contained in the degree text: Chronicle prints "Bachelor of
      // Technology · Computer Science and Engineering".
      field: "Computer Science and Engineering",
      startDate: "2009",
      endDate: "2013",
      notes: "First Class with Distinction",
    },
  ],
  skills: [
    { id: "priya-sk-1", name: "Engineering Leadership" },
    { id: "priya-sk-2", name: "Agile Delivery" },
    { id: "priya-sk-3", name: "Incident Management" },
    { id: "priya-sk-4", name: "Stakeholder Management" },
    { id: "priya-sk-5", name: "Hiring & Mentoring" },
    { id: "priya-sk-6", name: "Java & Spring Boot", category: "technical" },
    { id: "priya-sk-7", name: "Kotlin", category: "technical" },
    { id: "priya-sk-8", name: "AWS (EKS, RDS)", category: "technical" },
    { id: "priya-sk-9", name: "Kafka", category: "technical" },
    { id: "priya-sk-10", name: "PostgreSQL", category: "technical" },
    { id: "priya-sk-11", name: "Terraform", category: "technical" },
  ],
  languages: [
    { id: "priya-lang-1", name: "English", level: "full_professional" },
    { id: "priya-lang-2", name: "Malayalam", level: "native" },
    { id: "priya-lang-3", name: "Hindi", level: "professional" },
  ],
  certifications: [
    {
      id: "priya-cert-1",
      name: "AWS Certified Solutions Architect — Associate",
      issuer: "Amazon Web Services",
      date: "2023",
    },
    {
      id: "priya-cert-2",
      name: "Certified ScrumMaster (CSM)",
      issuer: "Scrum Alliance",
      date: "2020",
    },
  ],
  projects: [],
  settings: baseSettings("chronicle", "#0E7490"),
};

/**
 * harvard — fresh UAE graduate persona for the one-page serif format
 * (template audit 2026-10, shortlist item 4): a 2026 Hafeet Technical
 * University computer-engineering graduate with a summer internship, a
 * teaching-assistant term, a capstone project and a GPA line. Degree
 * ("Bachelor of Science") and field ("Computer Engineering") are distinct so
 * the title prints both. Density is the template's default (font 2,
 * spacing 2) so the sheet is one page; no photo — Harvard has no slot.
 */
const mariamHarvard: CvData = {
  personal: {
    firstName: "Mariam",
    lastName: "Al-Suwaidi",
    headline: "Computer Engineering Graduate",
    email: "mariam.alsuwaidi@email.ae",
    phone: "+971 54 2XX XXXX",
    location: "Abu Dhabi, UAE",
    website: "",
    linkedin: "linkedin.com/in/mariam-alsuwaidi",
    summary:
      "Computer engineering graduate (GPA 3.6) from Hafeet Technical " +
      "University with a software internship at Wameed Telecom and a capstone IoT project " +
      "deployed on campus. Seeking a graduate software developer role in Abu " +
      "Dhabi or Dubai where strong Python, Java and embedded-systems skills can " +
      "contribute from the first month.",
    nationality: "Emirati",
    visaStatus: "UAE National",
    availability: "Immediately",
  },
  experience: [
    {
      id: "mariam-exp-1",
      company: "Wameed Telecom",
      role: "Software Engineering Intern",
      location: "Abu Dhabi, UAE",
      startDate: "2025-06",
      endDate: "2025-08",
      isCurrent: false,
      bullets: [
        "Built a Python service that reconciles 40K daily SIM-activation records between two billing systems, replacing a manual spreadsheet check",
        "Wrote unit and integration tests that took the team's API coverage from 55% to 80%",
        "Presented the internship project to the digital-platforms leadership team; adopted into the Q4 backlog",
      ],
    },
    {
      id: "mariam-exp-2",
      company: "Hafeet Technical University",
      role: "Teaching Assistant — Introduction to Programming",
      location: "Al Ain, UAE",
      startDate: "2025-09",
      endDate: "2026-01",
      isCurrent: false,
      bullets: [
        "Ran weekly Python lab sessions for 60 first-year students and graded 400+ assignments",
        "Wrote a debugging checklist that cut repeat questions in office hours by about a third",
      ],
    },
  ],
  education: [
    {
      id: "mariam-edu-1",
      school: "Hafeet Technical University",
      degree: "Bachelor of Science",
      field: "Computer Engineering",
      startDate: "2022",
      endDate: "2026",
      notes:
        "GPA 3.6 / 4.0 — Dean's List (3 semesters). Key modules: Data Structures, " +
        "Embedded Systems, Machine Learning, Computer Networks",
    },
  ],
  skills: [
    { id: "mariam-sk-1", name: "Problem Solving" },
    { id: "mariam-sk-2", name: "Teamwork" },
    { id: "mariam-sk-3", name: "Technical Writing" },
    { id: "mariam-sk-4", name: "Presentation" },
    { id: "mariam-sk-5", name: "Python", category: "technical" },
    { id: "mariam-sk-6", name: "Java", category: "technical" },
    { id: "mariam-sk-7", name: "C", category: "technical" },
    { id: "mariam-sk-8", name: "SQL", category: "technical" },
    { id: "mariam-sk-9", name: "Git", category: "technical" },
    { id: "mariam-sk-10", name: "Arduino & Raspberry Pi", category: "technical" },
    { id: "mariam-sk-11", name: "TensorFlow (basic)", category: "technical" },
  ],
  languages: [
    { id: "mariam-lang-1", name: "Arabic", level: "native" },
    { id: "mariam-lang-2", name: "English", level: "full_professional" },
  ],
  certifications: [
    {
      id: "mariam-cert-1",
      name: "CCNA: Introduction to Networks",
      issuer: "Cisco Networking Academy",
      date: "2025",
    },
  ],
  projects: [
    {
      id: "mariam-proj-1",
      name: "Capstone: Smart Parking Sensor Network",
      bullets: [
        "Designed a 24-node LoRaWAN occupancy sensor network for the campus car park with a Raspberry Pi gateway and a Flask dashboard",
        "Graded A; 94% detection accuracy over a two-week pilot, presented to the College of Engineering panel",
      ],
    },
  ],
  settings: { ...baseSettings("harvard"), fontSize: 2, sectionSpacing: 2 },
};

/** Profiles keyed by the template id they are designed for. */
export const previewProfiles: Record<string, CvData> = {
  classic: omarClassic,
  modern: saraModern,
  executive: laylaExecutive,
  "ats-clean": aishaGraduate,
  "gulf-standard": forTemplate(rashidGulf, "gulf-standard", "#1E3A5F", {
    withPhoto: true,
  }),
  // Chronicle's default is no photo; Harvard has no photo slot at all.
  chronicle: priyaChronicle,
  harvard: mariamHarvard,
  // Derived variants — persona chosen to fit each template's positioning:
  // navy/charcoal executive layouts get Layla (COO), corporate single/sidebar
  // layouts get Omar (finance), warm/photo-forward layouts get Sara
  // (marketing, has a personal website + full UAE-essentials chips).
  "exec-split": forTemplate(laylaExecutive, "exec-split", "#1B2A4A"),
  "corp-sidebar": forTemplate(omarClassic, "corp-sidebar", "#0F172A"),
  onyx: forTemplate(laylaExecutive, "onyx", "#262626", { withPhoto: true }),
  sandstone: forTemplate(saraModern, "sandstone", "#ECE3D2", {
    withPhoto: true,
  }),
  banner: forTemplate(nadiaHospitality, "banner", "#1e5b54", {
    withPhoto: true,
  }),
  professional: forTemplate(omarClassic, "professional", "#1f2937"),
  "professional-photo": forTemplate(saraModern, "professional-photo", "#1f2937", {
    withPhoto: true,
  }),
};

/** Template ids the capture pipeline screenshots (scripts/capture-previews.js). */
export const previewTemplateIds = Object.keys(previewProfiles);

/**
 * Profile for a template id. Templates without a dedicated persona reuse the
 * classic (Omar) profile re-pointed at the requested template so any
 * /preview/<id> URL renders real content.
 */
export function getPreviewProfile(templateId: string): CvData {
  const exact = previewProfiles[templateId];
  if (exact) return exact;
  return {
    ...omarClassic,
    settings: { ...omarClassic.settings, templateId },
  };
}

/**
 * SYNTHETIC bilingual (Arabic + English) overlay of a template's persona, for
 * the preview-vs-PDF fidelity harness only (`/preview/<id>?persona=bilingual`,
 * `scripts/pdf-fidelity.mjs --persona=bilingual`). It exists to show what the
 * live preview and the react-pdf download do with Arabic script — font
 * fallback, glyph shaping, bidi order and text extraction — so the Arabic
 * runs sit where a UAE candidate plausibly writes them: the name in both
 * scripts, a bilingual headline and location, one Arabic sentence in the
 * summary, an Arabic-named skill, the Arabic language in its own script and
 * one Arabic bullet. Not a marketing persona; the email says so.
 */
export function getBilingualPreviewProfile(templateId: string): CvData {
  const base = getPreviewProfile(templateId);
  const [firstRole, ...otherRoles] = base.experience;
  return {
    ...base,
    personal: {
      ...base.personal,
      firstName: "Ahmed",
      lastName: "Al-Rashid · أحمد الراشد",
      headline: `${base.personal.headline} | ثنائي اللغة (عربي / إنجليزي)`,
      email: "bilingual.synthetic@email.ae",
      location: `${base.personal.location} · دبي، الإمارات`,
      summary:
        `${base.personal.summary} ` +
        "يجيد العمل في بيئات ثنائية اللغة ويحرر التقارير المالية باللغتين العربية والإنجليزية.",
    },
    experience: firstRole
      ? [
          {
            ...firstRole,
            bullets: [
              ...firstRole.bullets,
              "أعدّ تقارير الإدارة الشهرية باللغة العربية لمجلس الإدارة",
            ],
          },
          ...otherRoles,
        ]
      : base.experience,
    skills: [...base.skills, { id: "bilingual-sk-ar", name: "التحرير باللغة العربية" }],
    languages: base.languages.map((lang) =>
      lang.name === "Arabic" ? { ...lang, name: "Arabic · العربية" } : lang,
    ),
  };
}

/* ── Arabic PDF suite (session 4, 2026-10-31) ─────────────────────────────
   Four SYNTHETIC personas for `npm run smoke:arabic`, `/preview/<id>?persona=…`
   and `scripts/pdf-fidelity.mjs --persona=…`. They cover the cases the PDF
   path has to get right: a CV written entirely in Arabic, an Arabic-first
   bilingual CV, an English CV that only carries an Arabic name and Arabic job
   titles, and a dense all-Arabic CV that must paginate. Not marketing
   personas; every email says so. */

export const ARABIC_PERSONA_IDS = [
  "arabic-only",
  "arabic-first",
  "arabic-name",
  "arabic-dense",
  // session 6 (E8.7): what session-5 production verification showed
  "arabic-dense2",
  "arabic-midline",
  "urdu-name",
] as const;
export type ArabicPersonaId = (typeof ARABIC_PERSONA_IDS)[number];

/** Every persona id the preview route and the harnesses accept. */
export const PERSONA_IDS = ["bilingual", ...ARABIC_PERSONA_IDS] as const;
export type PersonaId = (typeof PERSONA_IDS)[number];

const AR_BULLETS = [
  "أعدّ تقارير الإدارة الشهرية والميزانيات التقديرية لمجلس الإدارة وفق المعايير الدولية للتقارير المالية (IFRS)",
  "قاد فريقاً من 12 محاسباً عبر ثلاث شركات تابعة في الإمارات والسعودية وخفّض فترة الإقفال الشهري من 12 إلى 6 أيام",
  "طبّق نظام Oracle NetSuite وأتمت تسويات البنوك، ما رفع دقة التقارير بنسبة 30% وقلّص الأخطاء اليدوية",
  "تفاوض مع البنوك على تسهيلات ائتمانية بقيمة 45 مليون درهم بشروط أفضل بنسبة 1.5% من العروض السابقة",
  "أشرف على التدقيق الخارجي السنوي مع شركات الأربعة الكبار دون أي ملاحظات جوهرية لثلاث سنوات متتالية",
  "صمّم لوحات متابعة الأداء المالي (Power BI) للإدارة التنفيذية وربطها بمؤشرات الأداء الرئيسية لكل قطاع",
  "حضّر ملف ضريبة القيمة المضافة وضريبة الشركات الإماراتية وقدّم الإقرارات في مواعيدها دون غرامات",
  "درّب 20 موظفاً في الفروع على سياسات الإنفاق الجديدة ونظام الموافقات الإلكتروني",
];

const AR_EXPERIENCE = [
  {
    company: "مجموعة رمال للسيارات",
    role: "مدير مالي أول",
    location: "دبي",
    startDate: "2021-03",
    endDate: "",
    isCurrent: true,
  },
  {
    company: "زهرة باي العقارية",
    role: "رئيس قسم المحاسبة",
    location: "أبوظبي",
    startDate: "2017-06",
    endDate: "2021-02",
    isCurrent: false,
  },
  {
    company: "قوس للتدقيق والاستشارات",
    role: "محاسب أول — التدقيق",
    location: "الشارقة",
    startDate: "2014-01",
    endDate: "2017-05",
    isCurrent: false,
  },
  {
    company: "بنك مشكاة",
    role: "محلل مالي",
    location: "دبي",
    startDate: "2012-07",
    endDate: "2013-12",
    isCurrent: false,
  },
  {
    company: "سند ريدج للمقاولات",
    role: "محاسب تكاليف",
    location: "أبوظبي",
    startDate: "2010-09",
    endDate: "2012-06",
    isCurrent: false,
  },
  {
    company: "قنطرة مولز",
    role: "مساعد محاسب",
    location: "دبي",
    startDate: "2008-08",
    endDate: "2010-08",
    isCurrent: false,
  },
];

function arabicOnlyProfile(base: CvData, dense: boolean): CvData {
  // dense: six roles with seven bullets each — past page 1 in every layout,
  // including the compact Harvard sheet and the wide-column sidebars.
  const roles = dense ? AR_EXPERIENCE : AR_EXPERIENCE.slice(0, 3);
  const perRole = dense ? 7 : 4;
  return {
    ...base,
    personal: {
      ...base.personal,
      firstName: "أحمد",
      lastName: "الراشد",
      headline: "مدير مالي أول — محاسب قانوني معتمد (CPA)",
      email: "arabic.synthetic@email.ae",
      phone: "+971 50 123 4567",
      location: "دبي، الإمارات العربية المتحدة",
      website: "",
      linkedin: "linkedin.com/in/ahmed-alrashid",
      summary:
        "مدير مالي يحمل خبرة تزيد على 12 عاماً في الشركات القابضة والتطوير العقاري في دولة الإمارات، يجيد إعداد التقارير المالية الموحدة وإدارة السيولة والعلاقات المصرفية، وقاد تحوّل الأنظمة المالية إلى Oracle NetSuite مع تدريب الفرق على السياسات الجديدة.",
      nationality: "إماراتي",
      visaStatus: "مواطن",
      availability: "متاح خلال شهر",
      drivingLicense: "رخصة قيادة إماراتية",
      photo: undefined,
      showPhoto: false,
    },
    experience: roles.map((r, i) => ({
      ...r,
      id: `ar-exp-${i}`,
      bullets: Array.from({ length: perRole }, (_, k) => AR_BULLETS[(i * 2 + k) % AR_BULLETS.length]),
    })),
    education: [
      {
        id: "ar-edu-1",
        school: "جامعة حفيت التقنية",
        degree: "بكالوريوس في المحاسبة",
        field: "المحاسبة والتمويل",
        startDate: "2008",
        endDate: "2012",
        notes: "بتقدير امتياز مع مرتبة الشرف",
        attested: true,
        attestingBody: "وزارة الخارجية — الإمارات",
      },
    ],
    skills: [
      { id: "ar-sk-1", name: "التقارير المالية الموحدة" },
      { id: "ar-sk-2", name: "المعايير الدولية IFRS" },
      { id: "ar-sk-3", name: "إدارة السيولة والخزينة" },
      { id: "ar-sk-4", name: "Oracle NetSuite" },
      { id: "ar-sk-5", name: "ضريبة القيمة المضافة" },
      { id: "ar-sk-6", name: "إعداد الميزانيات" },
      { id: "ar-sk-7", name: "Power BI" },
      { id: "ar-sk-8", name: "قيادة الفرق" },
    ],
    languages: [
      { id: "ar-l-1", name: "العربية", level: "native" },
      { id: "ar-l-2", name: "الإنجليزية", level: "professional" },
    ],
    certifications: [
      { id: "ar-c-1", name: "محاسب قانوني معتمد (CPA)", issuer: "AICPA", date: "2016" },
      { id: "ar-c-2", name: "شهادة ضريبة القيمة المضافة", issuer: "الهيئة الاتحادية للضرائب", date: "2018" },
    ],
    projects: [
      {
        id: "ar-p-1",
        name: "التحوّل إلى Oracle NetSuite",
        bullets: ["قاد الانتقال من النظام القديم خلال 9 أشهر لثلاث شركات دون توقف العمليات"],
      },
    ],
  };
}

/* ── Session 6 (E8.7) personas ──────────────────────────────────────────
   arabic-dense2: the session-5 "Dense-2" shape — six Arabic roles, two
   Arabic education entries with notes, and a comma-joined skills list that
   mixes Arabic and Latin items; reaches page 2 in every layout.
   arabic-midline: Arabic-first bullets with Latin and numbers in the MIDDLE
   and at the END ("… (Power BI) …", "… SAP IBP", "12%") — the lines an LTR
   base used to scramble (ARABIC_PRODUCTION §3).
   urdu-name: an Urdu CV whose name ends in an isolated heh goal (ہ, U+FBA6
   is not in Vazirmatn — E8.4) with the Urdu letters ٹ ڈ ڑ ک گ ں ھ ے ۓ. */

export const AR_MIDLINE_BULLETS = [
  "صمّم لوحات متابعة (Power BI) لمستوى الخدمة في 3 مستودعات",
  "خفّض المخزون الاحتياطي بنسبة 12% بعد تطبيق نظام SAP IBP",
  "قاد فريقاً من 8 محللين لتحسين دقة التنبؤ بالطلب إلى 94% عبر 4 مستودعات في جبل علي",
];

function arabicDense2Profile(base: CvData): CvData {
  const dense = arabicOnlyProfile(base, true);
  return {
    ...dense,
    experience: dense.experience.map((e, i) => ({
      ...e,
      bullets: i === 0 ? [...AR_MIDLINE_BULLETS.slice(0, 2), ...e.bullets.slice(0, 5)] : e.bullets,
    })),
    education: [
      {
        id: "ar2-edu-1",
        school: "جامعة وادي الغاف",
        degree: "ماجستير في إدارة سلاسل الإمداد",
        field: "اللوجستيات",
        startDate: "2014",
        endDate: "2016",
        notes: "رسالة عن تحسين المخزون في الموانئ الخليجية",
      },
      {
        id: "ar2-edu-2",
        school: "جامعة حفيت التقنية",
        degree: "بكالوريوس في الهندسة الصناعية",
        field: "",
        startDate: "2009",
        endDate: "2013",
        notes: "مرتبة الشرف الأولى",
      },
    ],
    skills: [
      "تخطيط الطلب",
      "إدارة المخزون",
      "SAP IBP",
      "Power BI",
      "التفاوض مع الموردين",
      "الامتثال الجمركي",
      "تحليل البيانات",
      "إدارة المستودعات",
    ].map((name, i) => ({ id: `ar2-sk-${i}`, name })),
  };
}

function arabicMidlineProfile(base: CvData): CvData {
  const ar = arabicOnlyProfile(base, false);
  return {
    ...ar,
    personal: { ...ar.personal, email: "arabic-midline.synthetic@email.ae" },
    experience: ar.experience.map((e, i) => ({
      ...e,
      bullets: i === 0 ? [...AR_MIDLINE_BULLETS, ...e.bullets.slice(0, 1)] : e.bullets.slice(0, 2),
    })),
  };
}

function urduNameProfile(base: CvData): CvData {
  const ar = arabicOnlyProfile(base, false);
  return {
    ...ar,
    personal: {
      ...ar.personal,
      firstName: "طاہرہ",
      lastName: "ملک",
      headline: "سینئر سپلائی چین تجزیہ کار",
      email: "urdu-name.synthetic@email.ae",
      location: "دبئی، متحدہ عرب امارات",
      summary: "سپلائی چین کے لیے منصوبہ بندی اور تجزیہ",
      nationality: "پاکستانی",
      visaStatus: "رہائشی ویزا",
      availability: "ایک مہینے میں",
      drivingLicense: "",
    },
    experience: ar.experience.slice(0, 2).map((e, i) => ({
      ...e,
      role: ["سپلائی چین تجزیہ کار", "گودام نگران"][i] ?? e.role,
      company: ["ڈھاؤ لائن لاجسٹکس", "سینڈ لائن ڈیلیوریز"][i] ?? e.company,
      bullets: [
        "ہر مہینے کے لیے مانگ کی پیشگوئی تیار کی اور درستگی 94% تک پہنچائی",
        "ٹرک، ڈرائیور اور گودام کے اخراجات میں کمی کی؛ نئے راستے بناۓ اور منافع بڑھایا",
      ],
    })),
  };
}

function arabicFirstProfile(base: CvData): CvData {
  const ar = arabicOnlyProfile(base, false);
  return {
    ...ar,
    personal: {
      ...ar.personal,
      headline: "مدير مالي أول | Senior Finance Manager (CPA)",
      email: "arabic-first.synthetic@email.ae",
      location: "دبي، الإمارات · Dubai, UAE",
      summary:
        "مدير مالي يحمل خبرة تزيد على 12 عاماً في الشركات القابضة والتطوير العقاري في الإمارات، يجيد إعداد التقارير المالية الموحدة وإدارة السيولة. " +
        "Bilingual finance leader who reports in Arabic and English and led an Oracle NetSuite migration across three entities.",
    },
    experience: ar.experience.map((e, i) => ({
      ...e,
      role: `${e.role} — ${["Senior Finance Manager", "Head of Accounting", "Senior Auditor"][i] ?? e.role}`,
      bullets: [
        ...e.bullets.slice(0, 3),
        "Reduced month-end close from 12 to 6 days — خفّض فترة الإقفال الشهري من 12 إلى 6 أيام",
      ],
    })),
    skills: [
      ...ar.skills.slice(0, 5),
      { id: "ar-sk-en-1", name: "IFRS 16" },
      { id: "ar-sk-en-2", name: "Consolidation" },
      { id: "ar-sk-en-3", name: "Treasury" },
    ],
    languages: [
      { id: "arf-l-1", name: "العربية (لغة أم)", level: "native" },
      { id: "arf-l-2", name: "English", level: "professional" },
    ],
  };
}

const AR_NAMES: Record<string, string> = {
  Omar: "عمر الفارسي",
  Sara: "سارة الحوسني",
  Layla: "ليلى المنصوري",
  Aisha: "عائشة النعيمي",
  Rashid: "راشد الكعبي",
  Priya: "بريا ناير",
  Mariam: "مريم السويدي",
  Nadia: "نادية حداد",
};
const AR_ROLE_TITLES = ["مدير أول", "رئيس قسم", "أخصائي أول", "منسق"];

function arabicNameProfile(base: CvData): CvData {
  const arabicName = AR_NAMES[base.personal.firstName] ?? "أحمد الراشد";
  return {
    ...base,
    personal: {
      ...base.personal,
      lastName: `${base.personal.lastName} · ${arabicName}`,
      headline: `${base.personal.headline} — ${AR_ROLE_TITLES[0]}`,
      email: "arabic-name.synthetic@email.ae",
    },
    experience: base.experience.map((e, i) => ({
      ...e,
      role: `${e.role} — ${AR_ROLE_TITLES[i % AR_ROLE_TITLES.length]}`,
    })),
  };
}

/**
 * SYNTHETIC skills overlay (2026-11-28, backlog F3/F4): the template's own
 * persona with sixteen skills, half tagged technical, in the interleaved order
 * a user adds them. Long multi-word names make every template wrap its skills,
 * which is where a list printed as one line reads like a sentence (F3), and the
 * mix shows each template's general/technical split (F4). Review tooling only:
 * `/preview/<id>?persona=skills-mix`, `pdf-fidelity.mjs --persona=skills-mix`.
 */
const SKILLS_MIX: ReadonlyArray<readonly [string, "technical"?]> = [
  ["Stakeholder Management"],
  ["Microsoft Excel (Advanced)", "technical"],
  ["Team Leadership"],
  ["Power BI", "technical"],
  ["Budget Planning & Forecasting"],
  ["SAP S/4HANA", "technical"],
  ["Negotiation"],
  ["SQL", "technical"],
  ["Client Relationship Management"],
  ["Oracle NetSuite", "technical"],
  ["Cross-cultural Communication"],
  ["Salesforce CRM", "technical"],
  ["Problem Solving"],
  ["Python", "technical"],
  ["Time Management"],
  ["Tally ERP 9", "technical"],
];

function skillsMixProfile(base: CvData): CvData {
  return {
    ...base,
    skills: SKILLS_MIX.map(([name, category], i) => ({
      id: `skills-mix-${i}`,
      name,
      ...(category ? { category } : {}),
    })),
  };
}

/**
 * The skills-mix persona with the Highlights switch on (user feedback
 * 2026-12-08): skills as chips, labels and headings in the accent colour, on
 * ATS Clean and Classic; every other template ignores the switch and renders
 * as `skills-mix`. Review tooling only: `/preview/<id>?persona=highlights`,
 * `pdf-fidelity.mjs --persona=highlights`.
 */
function highlightsProfile(base: CvData): CvData {
  const mixed = skillsMixProfile(base);
  return { ...mixed, settings: { ...mixed.settings, highlights: true } };
}

/**
 * The profile for a persona id, or null when the id is unknown. `bilingual`
 * is the session-3 overlay above; the four `arabic-*` ids are the session-4
 * suite; `skills-mix` is the skills overlay above. Photos are dropped from the all-Arabic personas (no synthetic face
 * for a synthetic name); the overlays keep the base persona's.
 */
export function getPersonaProfile(templateId: string, persona: string): CvData | null {
  const base = getPreviewProfile(templateId);
  switch (persona) {
    case "bilingual":
      return getBilingualPreviewProfile(templateId);
    case "arabic-only":
      return arabicOnlyProfile(base, false);
    case "arabic-dense":
      return arabicOnlyProfile(base, true);
    case "arabic-first":
      return arabicFirstProfile(base);
    case "arabic-name":
      return arabicNameProfile(base);
    case "arabic-dense2":
      return arabicDense2Profile(base);
    case "arabic-midline":
      return arabicMidlineProfile(base);
    case "urdu-name":
      return urduNameProfile(base);
    case "skills-mix":
      return skillsMixProfile(base);
    case "highlights":
      return highlightsProfile(base);
    default:
      return null;
  }
}
