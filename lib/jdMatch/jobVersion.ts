/**
 * Where "Accept all" on JD Match writes (owner's decision 7, built
 * 2026-12-21, behind the Karak Credits switch).
 *
 * Until Karak Credits, accepting staged changes on JD Match updated the CV in
 * the builder: one CV, re-worded for the last job looked at. With credits a
 * person tailors for many jobs, and the dashboard promises that the main CV
 * is not overwritten. So with the switch on, Accept all writes a VERSION FOR
 * THIS JOB and never the builder's CV:
 *
 *   target "main"  (switch off: exactly what production did before)
 *     Accept writes the working CV to the store. Undo puts the old one back.
 *   target "job"   (switch on)
 *     Accept keeps the working CV as this job's version, in memory on the
 *     page and as a saved application (the copy the dashboard shows, with
 *     the match score either side). The store is not written. Undo drops
 *     the version and the saved application: the page is as it was.
 *
 * Pure: no store, no storage, no React. JdMatchPanel does the writing and
 * asks this file what to write. jobVersion.test.ts pins both targets, and
 * that the "job" target never returns a new main CV.
 */
import type { CvData } from "../types/cv";

export type AcceptTarget = "main" | "job";

export const acceptTarget = (karakOn: boolean): AcceptTarget => (karakOn ? "job" : "main");

/** The CV the staged changes are replayed on: this job's version once there is one, the builder's CV otherwise. */
export const baseFor = (target: AcceptTarget, main: CvData, job: CvData | null): CvData =>
  target === "job" && job ? job : main;

export type AcceptState = { main: CvData; job: CvData | null };

/**
 * What Accept all leaves behind. `writesMain` is the one thing the panel
 * reads to decide whether to call the store: false for "job", always.
 */
export function afterAccept(target: AcceptTarget, state: AcceptState, working: CvData): AcceptState & { writesMain: boolean } {
  if (target === "main") return { main: working, job: null, writesMain: true };
  return { main: state.main, job: working, writesMain: false };
}

/** Undo: back to exactly what there was before that Accept. */
export function afterUndo(target: AcceptTarget, before: AcceptState): AcceptState & { writesMain: boolean } {
  if (target === "main") return { main: before.main, job: null, writesMain: true };
  return { main: before.main, job: before.job, writesMain: false };
}

/** Every sentence that says what Accept all does. One list, so the screens cannot disagree with the code. */
export const ACCEPT_COPY: Record<AcceptTarget, {
  /** In the page's introduction, after "nothing is saved until you Accept all, " */
  intro: string;
  /** In the introduction, about the download. */
  download: string;
  /** The header chip after an accept: "N changes …" */
  chip: string;
  /** The notice after an accept. */
  saved: string;
  /** Under it, when Undo is offered. */
  undo: string;
  /** The Accept all button's tooltip, before the summary. */
  tooltip: string;
  /** The leave dialog. */
  leave: string;
  /** The pack card, before a plan is asked for and under a plan. */
  packAccepting: string;
  /** The pack card when done, after "N change(s) " */
  packDone: string;
}> = {
  main: {
    intro: "which updates the CV in your builder (and Undo then puts it back exactly as it was).",
    download: "Want to keep your main CV as it is? Download for this job gives you a copy with these changes and leaves your main CV untouched.",
    chip: "saved to your CV",
    saved: "Saved to your CV — these changes are now in your builder.",
    undo: "Undo puts your CV back exactly as it was.",
    tooltip: "Save to the CV in your builder",
    leave: "saved to your CV yet. Accept them before leaving, or discard them.",
    packAccepting: "Accepting updates the CV in your builder.",
    packDone: "saved to the CV in your builder.",
  },
  job: {
    intro: "which saves them as your CV for this job. Your main CV in the builder is not changed (and Undo removes that version again).",
    download: "Download for this job gives you the version on the right as a file: your main CV with the changes you kept for this job.",
    chip: "saved for this job",
    saved: "Saved as your CV for this job. Your main CV in the builder is unchanged.",
    undo: "Undo removes this version. Your main CV was not touched either way.",
    tooltip: "Save as your CV for this job (your main CV is not changed)",
    leave: "saved yet. Accept them to keep a CV for this job (your main CV is not changed), or discard them.",
    packAccepting: "Accepting saves a CV for this job. Your main CV in the builder is not changed.",
    packDone: "saved in your CV for this job. Your main CV in the builder is unchanged.",
  },
};
