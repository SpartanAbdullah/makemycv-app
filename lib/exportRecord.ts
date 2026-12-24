/**
 * Recording a CV download — the one place that does it (product audit
 * 2026-11, E5).
 *
 * `cv_export` is the number the product is judged on. It used to be fired
 * inline in BuilderShell, and JD Match's "Download for this job" — the
 * download made by the most engaged users — exported the same file without
 * the event, without the attempt counter and without the post-download card.
 * Both now call these two functions, so a download cannot be counted one way
 * in one place and another way (or not at all) somewhere else.
 * `exportAsks.test.ts` fails if a download path fires the event itself.
 *
 * A JSON backup is housekeeping, not a finished CV: never record it here.
 */
import { track } from "./analytics";
import { APPLICATION_PACK_ON } from "./config/applicationPack";
import { HUMAN_REVIEW_ON } from "./config/humanReview";
import { fieldValidators } from "./validation/cvRequirements";
import {
  markSupportShown,
  nextExportNumber,
  resolveExportAsk,
  sentenceForExport,
  supportMayShow,
  type AnswerableAsk,
  type ExportAsk,
  type ExportSentence,
} from "./exportAsks";

export type CvExportFormat = "pdf" | "docx";

/** `export_count_bucket` on cv_export: which export this is for this browser. */
export type ExportCountBucket = "1" | "2" | "3_5" | "6_plus";

/**
 * `email_present` on cv_export (Step 1 experiment 1B, 2026-12-18): whether the
 * CV that was just exported carries a usable email address. The guardrail for
 * the experiment: Step 1 no longer insists on an email, so the share of
 * downloads that go out without one has to be readable. A category, never
 * the address.
 */
export const EMAIL_PRESENT = ["yes", "no"] as const;
export type EmailPresent = (typeof EMAIL_PRESENT)[number];

export const emailPresent = (email: string | undefined | null): EmailPresent =>
  fieldValidators.email(email ?? "") ? "yes" : "no";

export function exportCountBucket(exportNumber: number): ExportCountBucket {
  if (!(exportNumber >= 2)) return "1";
  if (exportNumber === 2) return "2";
  return exportNumber <= 5 ? "3_5" : "6_plus";
}

/**
 * Attempt counter for the export funnel: cv_export_started → cv_export. The
 * gap between the two is the render-failure rate. Call it before rendering.
 */
export function recordCvExportStarted(format: CvExportFormat, templateId: string): void {
  track("cv_export_started", { format, template: templateId });
}

/**
 * Call it once the file exists — after the await, so it counts exports that
 * produced a file, not clicks and not attempts that threw. Returns what the
 * post-download card should show for this export; decided once, here, so
 * answering a star mid-card cannot swap the row out from under the thanks
 * line.
 *
 * No `plan` parameter: every call site passes "pro", so it would be a
 * constant masquerading as a dimension. Add it when a real free/pro split
 * exists.
 */
export function recordCvExport(
  format: CvExportFormat,
  templateId: string,
  canAsk: (ask: AnswerableAsk) => boolean,
  /** The email field of the CV that was exported. Read here, sent as yes / no. */
  email: string | undefined | null,
  /** The free builder only. JD Match tailors, which is what MakeMyCV Pro is for: no tip is asked there. */
  offerSupport: boolean,
): { ask: ExportAsk; sentence: ExportSentence } {
  // The count is this browser's own (mmcv_export_asks, the counter the
  // post-download card already keeps): no account, no id. It goes out as a
  // bucket so repeat exporting can be read without one (analytics audit
  // 2026-12). Without storage every export reads as the first.
  const exportNumber = nextExportNumber();
  track("cv_export", {
    format,
    template: templateId,
    export_count_bucket: exportCountBucket(exportNumber),
    email_present: emailPresent(email),
  });
  const sentence = sentenceForExport(exportNumber, HUMAN_REVIEW_ON, offerSupport && supportMayShow());
  if (sentence === "support") markSupportShown();
  return { ask: resolveExportAsk(exportNumber, canAsk, APPLICATION_PACK_ON), sentence };
}
