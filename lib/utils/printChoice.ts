// "Print on my CV" for date of birth and nationality (seniority layer,
// 2026-12). The photo has had its own switch since 2026-12-08
// (lib/utils/photoSetting.ts); these two follow it.
//
// Off by default for a value typed in the builder: these details can be used
// to judge a person unfairly, so they print only when the person says so.
// What a CV already prints keeps printing (a saved CV, an imported file):
// nothing changes under anyone, and nothing is ever deleted.
//
// HOW it is off matters. A value that must not print is MOVED out of the
// field the templates read (personal.dateOfBirth -> personal.dateOfBirthHeld)
// and moved back when print is switched on. A flag beside the value would
// have to be honoured by 14 templates, the PDF and the Word export, and one
// miss prints something the person switched off (see "Templates read
// cv.skills directly" in CLAUDE.md: the same reasoning).

import type { CvPersonal } from "../types/cv";

export type PrintField = "dateOfBirth" | "nationality";
const HELD = { dateOfBirth: "dateOfBirthHeld", nationality: "nationalityHeld" } as const;

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** The value as the form shows it, wherever it is kept. */
export const printValue = (p: CvPersonal, field: PrintField): string =>
  text(p[field]).trim() ? text(p[field]) : text(p[HELD[field]]);

/** Does the CV print it? True only when the value sits in the printed field. */
export const printsOnCv = (p: CvPersonal, field: PrintField): boolean => text(p[field]).trim() !== "";

/**
 * The switch as drawn. On when the CV prints the value; off when the value
 * is held, and off for an empty field (what a newly typed value starts as).
 */
export const printSwitch = (p: CvPersonal, field: PrintField): boolean => printsOnCv(p, field);

/** Type into the field: the text goes wherever the switch says. */
export function setPrintValue(p: CvPersonal, field: PrintField, value: string, on: boolean): CvPersonal {
  return { ...p, [field]: on ? value : "", [HELD[field]]: on ? "" : value };
}

/** Flip the switch: the text moves, unchanged, between the two places. */
export function setPrintSwitch(p: CvPersonal, field: PrintField, on: boolean): CvPersonal {
  return setPrintValue(p, field, printValue(p, field), on);
}

/** The plain note beside the three switches. Describes the choice, never the person. */
export const PRINT_BIAS_NOTE =
  "Date of birth, nationality and a photo can be used to judge an application unfairly. Many UAE employers still expect them, so the choice is yours: each prints only while its switch is on, and switching one off deletes nothing.";
