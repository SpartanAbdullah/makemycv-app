/**
 * Move an entry to another section in the import review (5A, 2026-12-20).
 *
 * When a file's columns are mixed, the parser files things under the wrong
 * heading: a certificate as a skill, a course as a job. Until now the only
 * tools were "remove" and retyping. This moves the entry and keeps its text.
 *
 * What goes where: each entry has a main text (the job title, the
 * qualification, the name), a second text (the employer, the school, the
 * issuer) and dates. A move puts each into the matching place of the target:
 *
 *                 main          second       dates
 *   experience    role          company      start, end
 *   education     degree        school       start, end
 *   certification name          issuer       date (the end, or the start)
 *   skill         name          (dropped)    (dropped)
 *   language      name          (dropped)    (dropped)
 *
 * Achievements go along to a role; to education they become its notes. A
 * move to a skill or a language keeps the main text only: that is said in the
 * confirmation, and Undo puts everything back. Nothing is invented: a field
 * the source did not have is left empty.
 *
 * Pure. The review keeps the list before the move for Undo.
 */
import type { CvData, CvCertification, CvEducation, CvExperience, CvLanguage, CvSkill } from "../types/cv";
import { createId } from "../utils/id";

export const MOVE_SECTIONS = ["experience", "education", "skills", "languages", "certifications"] as const;
export type MoveSection = (typeof MOVE_SECTIONS)[number];

export const MOVE_SECTION_LABELS: Record<MoveSection, string> = {
  experience: "Work experience",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
  certifications: "Certifications",
};

type Movable = Pick<Partial<CvData>, MoveSection>;

type Neutral = { main: string; second: string; start: string; end: string; lines: string[] };

const text = (v?: string | null) => (v ?? "").trim();

function lift(section: MoveSection, entry: unknown): Neutral {
  switch (section) {
    case "experience": {
      const e = entry as CvExperience;
      return {
        main: text(e.role) || text(e.company),
        second: text(e.role) ? text(e.company) : "",
        start: text(e.startDate),
        end: e.isCurrent ? "" : text(e.endDate),
        lines: (e.bullets ?? []).map(text).filter(Boolean),
      };
    }
    case "education": {
      const e = entry as CvEducation;
      return {
        main: text(e.degree) || text(e.school),
        second: text(e.degree) ? text(e.school) : "",
        start: text(e.startDate),
        end: text(e.endDate),
        lines: text(e.notes) ? [text(e.notes)] : [],
      };
    }
    case "certifications": {
      const c = entry as CvCertification;
      return { main: text(c.name), second: text(c.issuer), start: "", end: text(c.date), lines: [] };
    }
    default: {
      const s = entry as CvSkill | CvLanguage;
      return { main: text(s.name), second: "", start: "", end: "", lines: [] };
    }
  }
}

function land(section: MoveSection, n: Neutral): unknown {
  switch (section) {
    case "experience":
      return {
        id: createId(),
        role: n.main,
        company: n.second,
        location: "",
        startDate: n.start,
        endDate: n.end,
        isCurrent: false,
        bullets: n.lines.length ? n.lines : [""],
      } satisfies CvExperience;
    case "education":
      return {
        id: createId(),
        degree: n.main,
        school: n.second,
        field: "",
        startDate: n.start,
        endDate: n.end,
        notes: n.lines.join("; "),
        attested: false,
        attestingBody: "",
      } satisfies CvEducation;
    case "certifications":
      return { id: createId(), name: n.main, issuer: n.second, date: n.end || n.start } satisfies CvCertification;
    case "languages":
      return { id: createId(), name: n.main } satisfies CvLanguage;
    default:
      return { id: createId(), name: n.main } satisfies CvSkill;
  }
}

export type MoveResult<T extends Movable> = {
  cv: T;
  /** The entry's main text, for the confirmation ("Moved “ACCA” to Certifications"). */
  what: string;
  /** True when the target keeps only the main text (a skill or a language) and the source had more. */
  trimmed: boolean;
};

/** The review's lists with one entry moved to the end of another section. Null when there is nothing to move. */
export function moveEntry<T extends Movable>(cv: T, from: MoveSection, index: number, to: MoveSection): MoveResult<T> | null {
  if (from === to) return null;
  const source = (cv[from] ?? []) as unknown[];
  const entry = source[index];
  if (!entry) return null;
  const neutral = lift(from, entry);
  if (!neutral.main) return null;
  const keepsMainOnly = to === "skills" || to === "languages";
  const trimmed = keepsMainOnly && Boolean(neutral.second || neutral.start || neutral.end || neutral.lines.length);
  const next = {
    ...cv,
    [from]: source.filter((_, i) => i !== index),
    [to]: [...((cv[to] ?? []) as unknown[]), land(to, neutral)],
  } as T;
  return { cv: next, what: neutral.main, trimmed };
}

/** Where an entry of this section may go: every other section. */
export function moveTargets(from: MoveSection): MoveSection[] {
  return MOVE_SECTIONS.filter((s) => s !== from);
}
