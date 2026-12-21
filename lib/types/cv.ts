export type SkillLevel = "beginner" | "intermediate" | "advanced";
export type LanguageLevel =
  | "elementary"
  | "conversational"
  | "professional"
  | "full_professional"
  | "native"
  | "beginner"
  | "intermediate"
  | "advanced"
  // Written by the v1→v2 migration (lib/store/migrate.ts maps the legacy
  // "advanced" language level to "fluent"); the union was missing it, so
  // migrated users carried a level the type system didn't model.
  | "fluent";
export type PlanTier = "free" | "pro";

export type CvPersonal = {
  firstName: string;
  lastName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  summary: string;
  photo?: string;
  showPhoto?: boolean;
  nationality?: string;
  country?: string;
  dateOfBirth?: string;
  /**
   * Date of birth and nationality while their "print on CV" switch is OFF
   * (seniority layer, 2026-12). A value the person does not want printed is
   * MOVED here, out of the field the templates read, so no template, PDF or
   * Word export can print it: the same reason a set-aside skill leaves
   * `cv.skills`. Switching print on moves it back. Nothing is deleted.
   * lib/utils/printChoice.ts is the only code that writes these.
   */
  dateOfBirthHeld?: string;
  nationalityHeld?: string;
  drivingLicense?: string;
  // UAE-essentials block on the Contact step. Both are optional strings so
  // imported CVs (PDF/DOCX/LinkedIn) that don't carry these still validate.
  visaStatus?: string;
  availability?: string;
};

export type CvExperience = {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  bullets: string[];
};

export type CvEducation = {
  id: string;
  school: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  notes?: string;
  /** Where the school is (optional, free text). Printed after the school's name. */
  location?: string;
  attested?: boolean;
  attestingBody?: string;
};

export type CvSkill = {
  id: string;
  name: string;
  level?: SkillLevel;
  // Optional grouping: "technical" skills render under a separate "Technical
  // Skills" heading (or "Technical" sub-label / Harvard's "Technical:" line)
  // on every template, live and PDF (backlog F4, 2026-11-28). Set from the
  // suggestion's kind when picked, and by the user in the Skills step.
  // Absent = general skill.
  category?: "technical" | "general";
};

export type CvLanguage = {
  id: string;
  name: string;
  level?: LanguageLevel;
};

export type CvCertification = {
  id: string;
  name: string;
  issuer: string;
  date?: string;
};

export type CvProject = {
  id: string;
  name: string;
  link?: string;
  bullets: string[];
};

export type PhotoShape = "round" | "square" | "hidden";

export type CvFontFamily = "sans" | "display" | "serif";

/**
 * Job-domain taxonomy that drives per-domain content personalization
 * (wording, idea bullets, soft skills, AI prompt). Runtime helpers — the
 * keyword table, labels, and inference — live in lib/data/roleFamily.ts;
 * this is just the canonical type so lib/types stays the source of truth.
 * "generic" is the always-available fallback.
 */
export type RoleFamily =
  | "sales"
  | "marketing"
  | "finance"
  | "accounting"
  | "operations"
  | "logistics"
  | "hr"
  | "admin"
  | "engineering"
  | "it"
  | "hospitality"
  | "retail"
  | "realestate"
  | "healthcare"
  | "education"
  | "customerservice"
  | "executive"
  | "generic";

/** Career stage (seniority layer, 2026-12; lib/seniority.ts). Kept in the
 *  browser with the CV; never sent to analytics or to an AI route. */
export type Seniority = "entry" | "mid" | "senior";

/** A board, advisory or committee seat. Shaped like a job (so "Move to…"
 *  can carry an entry here), with the organisation where a job has its
 *  employer. */
export type CvBoardRole = {
  id: string;
  organisation: string;
  role: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  bullets: string[];
};

export type CvSettings = {
  templateId: string;
  accentColor?: string;
  fontScale?: number;
  fontFamily?: CvFontFamily;
  sectionOrder?: string[];
  photoShape?: PhotoShape;
  // Design & Font density controls, each a 1–5 level (3 = neutral = current
  // default). resolveTheme maps them to multipliers (lib/templates/theme.ts):
  //   pageMargins → marginScale, fontSize → fontScale,
  //   lineHeight  → lineScale,   sectionSpacing → spaceScale.
  // All optional → old CVs load unchanged (undefined ⇒ level 3 ⇒ ×1.0).
  // NOTE: the `fontScale` field above is a dead legacy multiplier kept only for
  // saved-data compat; the live font-size control drives `fontSize` instead.
  pageMargins?: number;
  fontSize?: number;
  lineHeight?: number;
  sectionSpacing?: number;
  // Highlights (user feedback 2026-12-08): on ATS Clean and Classic, skills
  // print as chips and the labels and section headings take the accent colour.
  // Opt-in: undefined / false is the plain layout, so no saved CV changes.
  // Only the templates in TEMPLATES_WITH_HIGHLIGHTS (lib/templates/
  // capabilities.ts) read it; the others ignore it.
  highlights?: boolean;
  // Personalization (Phase 1): the job domain we tailor content for.
  // `domain` is inferred from the headline and confirmable via the chip;
  // `domainSource` records whether the value was inferred or user-chosen so
  // auto-inference never clobbers a manual pick. Both optional → old CVs load
  // fine with no migration; domain is inferred lazily on first headline blur.
  domain?: RoleFamily;
  domainSource?: "inferred" | "user";
  /** Chosen by the person on the first screen. Unset = read from the
   *  headline when it says so plainly, else mid-level (lib/seniority.ts). */
  seniority?: Seniority;
};

export type CvData = {
  personal: CvPersonal;
  experience: CvExperience[];
  education: CvEducation[];
  skills: CvSkill[];
  languages: CvLanguage[];
  certifications: CvCertification[];
  projects: CvProject[];
  /** Board & Advisory. Optional: a CV saved before 2026-12 has none. */
  board?: CvBoardRole[];
  settings: CvSettings;
};
