/**
 * The email question before a download (Step 1 experiment 1B, 2026-12-18).
 *
 * Step 1 no longer insists on an email address, so the builder asks for it
 * where it matters: when the CV is about to be downloaded. It asks ONCE per
 * CV in this browser. "Download anyway" is always there, and after the one
 * ask a missing email never opens the export dialog again by itself; the
 * Review step's list keeps naming it.
 *
 * The mark below says only "this browser has been asked". It holds no
 * address. reset() clears it, so the next person at a shared computer is
 * asked about their own CV.
 */
import type { CvData } from "./types/cv";
import {
  EMAIL_EMPTY_LABEL,
  getMissingItems,
  type MissingItem,
} from "./validation/cvRequirements";

export const EMAIL_PROMPT_KEY = "mmcv_email_prompt";

export function emailPromptSeen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(EMAIL_PROMPT_KEY) === "1";
  } catch {
    // Storage blocked: ask each time rather than never.
    return false;
  }
}

export function markEmailPromptSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EMAIL_PROMPT_KEY, "1");
  } catch {
    /* storage blocked: the question will come again */
  }
}

export function clearEmailPrompt(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(EMAIL_PROMPT_KEY);
  } catch {
    /* storage blocked: nothing to remove */
  }
}

/** True when the CV has no email at all. A malformed one is not "missing". */
export const emailIsEmpty = (cv: CvData): boolean => !(cv.personal.email ?? "").trim();

/**
 * What the builder's export dialog shows for this CV.
 *   askEmail — put the email question in the dialog (empty email, not asked yet);
 *   missing  — the required items still missing, WITHOUT "email is empty":
 *              that one is the question's job, and it is asked once.
 * An email that is typed but malformed stays in `missing`: it would be
 * printed on the CV as it stands.
 */
/** The missing list as the builder's export dialog shows it. */
export const withoutEmailEmpty = (items: MissingItem[]): MissingItem[] =>
  items.filter((m) => m.label !== EMAIL_EMPTY_LABEL);

export function exportGatePlan(
  cv: CvData,
  seen: boolean,
): { askEmail: boolean; missing: MissingItem[] } {
  return {
    askEmail: emailIsEmpty(cv) && !seen,
    missing: withoutEmailEmpty(getMissingItems(cv)),
  };
}
