// Board & Advisory roles (seniority layer, 2026-12).
//
// The section prints on every template, in the preview, the PDF and the Word
// file. Each of those 30 renderers already draws a block of "name + bullets"
// entries for Projects, in its own type and spacing. Board roles are handed
// to that same block under their own heading, so the section looks like the
// template it is in and no renderer needed a second design. The cost: a
// role's dates sit in its title line, not in a column of their own.

import type { CvBoardRole, CvProject } from "../types/cv";

export const BOARD_HEADING = "Board & Advisory";

const has = (v: unknown) => typeof v === "string" && v.trim() !== "";

/** A seat with at least an organisation or a role. An untouched card prints nothing. */
export const meaningfulBoard = (board: readonly CvBoardRole[] | undefined): CvBoardRole[] =>
  (board ?? []).filter((b) => has(b.organisation) || has(b.role));

/** "2019 – Present", "2019 – 2022", "2019", or "" when no date was given. Dates print as typed. */
export function boardDates(b: Pick<CvBoardRole, "startDate" | "endDate" | "isCurrent">): string {
  const start = (b.startDate ?? "").trim();
  const end = b.isCurrent ? "Present" : (b.endDate ?? "").trim();
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

/** "Non-Executive Director, Zahra Bay Properties (2019 – Present)". */
export function boardTitle(b: CvBoardRole): string {
  const who = [b.role, b.organisation].map((v) => (v ?? "").trim()).filter(Boolean).join(", ");
  const when = boardDates(b);
  return when ? `${who} (${when})` : who;
}

/** The seats as the entries a template's Projects block draws. */
export const boardAsProjects = (board: readonly CvBoardRole[] | undefined): CvProject[] =>
  meaningfulBoard(board).map((b) => ({
    id: `board-${b.id}`,
    name: boardTitle(b),
    bullets: (b.bullets ?? []).map((x) => x.trim()).filter(Boolean),
  }));

export const emptyBoardRole = (id: string): CvBoardRole => ({
  id,
  organisation: "",
  role: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  bullets: [],
});

/**
 * The titled blocks a renderer draws where it used to draw Projects alone:
 * Board & Advisory first, then Projects. A block with no entries is left
 * out. Every renderer maps over this list, so a third block would be one
 * line here.
 */
export function titledBlocks(
  board: readonly CvBoardRole[] | undefined,
  projects: readonly CvProject[],
): Array<readonly [string, CvProject[]]> {
  const out: Array<readonly [string, CvProject[]]> = [];
  const seats = boardAsProjects(board);
  if (seats.length > 0) out.push([BOARD_HEADING, seats] as const);
  if (projects.length > 0) out.push(["Projects", [...projects]] as const);
  return out;
}
