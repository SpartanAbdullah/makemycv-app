/**
 * The funnel events added by the analytics audit of December 2026, and the
 * only values their parameters may take.
 *
 * Why a file of its own: lib/analytics.ts is the transport (it will push
 * anything). This is the dictionary. Every event here goes out through one
 * of the functions below, each parameter is a closed list in this file, and
 * analyticsEvents.test.ts fails when a value is not on its list. Nothing a
 * person typed, no file name, no id, no score as a number: a category or a
 * band, or nothing.
 *
 * Existing events keep their names (cv_export, cta_click, cv_import,
 * cv_section_completed, builder_step, …). Names here are only for steps that
 * had no event at all.
 *
 * EVERY NAME BELOW NEEDS ITS TRIGGER AND TAG PUBLISHED IN GTM, and every
 * parameter key its Data Layer Variable and its line in PARAM_KEYS
 * (lib/analytics.ts, both repos). See docs/analytics-events.md.
 */
import { track, trackOncePerSession } from "./analytics";

// ── Bands ───────────────────────────────────────────────────────────────

/** A 0–100 score as a band. Same cut points as JD Match's own bands. */
export const SCORE_BANDS = ["0_39", "40_59", "60_79", "80_100"] as const;
export type ScoreBand = (typeof SCORE_BANDS)[number];

export function scoreBand(score: number): ScoreBand {
  if (!(score >= 40)) return "0_39";
  if (score < 60) return "40_59";
  return score < 80 ? "60_79" : "80_100";
}

/** JD Match's band, as the matcher names it (lib/jdMatch/types.ts). */
export const MATCH_BANDS = ["low", "partial", "good", "strong"] as const;
export type MatchBand = (typeof MATCH_BANDS)[number];

// ── ATS checker ─────────────────────────────────────────────────────────

/** `file_type` on the checker's upload events. An extension bucket, never a name. */
export const UPLOAD_FILE_TYPES = ["pdf", "docx", "other"] as const;
export type UploadFileType = (typeof UPLOAD_FILE_TYPES)[number];

/**
 * `error_reason` on cv_upload_failed. The first block is the importer's own
 * closed set (lib/importers/importErrors.ts), the second is what only the
 * checker can meet.
 */
export const UPLOAD_ERROR_REASONS = [
  "unsupported_type", "empty_file", "too_large", "encrypted_pdf", "no_text_layer",
  "corrupt_pdf", "worker_load_failed", "timeout", "corrupt_docx", "empty_text",
  "parse_exception",
  // checker only
  "mime_mismatch", "rate_limited", "server_error", "no_report_id", "network",
] as const;
export type UploadErrorReason = (typeof UPLOAD_ERROR_REASONS)[number];

export const uploadFileType = (importType: string): UploadFileType =>
  importType === "pdf" || importType === "docx" ? importType : "other";

export const uploadErrorReason = (reason: string): UploadErrorReason =>
  (UPLOAD_ERROR_REASONS as readonly string[]).includes(reason)
    ? (reason as UploadErrorReason)
    : "parse_exception";

/** The upload screen came up. Once per tab: it is the checker funnel's first step. */
export const trackCheckerStart = () =>
  trackOncePerSession("mmcv_evt_checker_start", "checker_start");

/** A file was chosen or dropped (before any check of it). */
export const trackUploadStarted = (fileType: UploadFileType) =>
  track("cv_upload_started", { file_type: fileType });

/** The server answered with a report. */
export const trackUploadSucceeded = (fileType: UploadFileType) =>
  track("cv_upload_succeeded", { file_type: fileType });

export const trackUploadFailed = (fileType: UploadFileType, reason: UploadErrorReason) =>
  track("cv_upload_failed", { file_type: fileType, error_reason: reason });

/**
 * A report was opened. Once per report per tab: `key` only names the
 * sessionStorage slot in this browser and is never sent.
 */
export const trackReportViewed = (key: string, total: number) =>
  trackOncePerSession(`mmcv_evt_report_${key}`, "ats_report_viewed", {
    score_band: scoreBand(total),
  });

/** "Fix in Builder" on a report. The import that follows is cv_import (file_type ats_report). */
export const trackReportCarried = (total: number) =>
  track("report_carried_to_builder", { score_band: scoreBand(total) });

// ── JD Match ────────────────────────────────────────────────────────────

export const JD_OUTCOMES = ["scored", "no_requirements"] as const;
export type JdOutcome = (typeof JD_OUTCOMES)[number];

export const JD_ERROR_REASONS = ["rate_limited", "server_error", "network"] as const;
export type JdErrorReason = (typeof JD_ERROR_REASONS)[number];

/** "Analyse" was pressed with a job ad in the box. */
export const trackJdMatchStarted = () => track("jd_match_started");

/** The ad was read and the CV scored against it. */
export const trackJdMatchCompleted = (outcome: JdOutcome, band: MatchBand) =>
  track("jd_match_completed", { outcome, match_band: band });

export const trackJdMatchFailed = (reason: JdErrorReason) =>
  track("jd_match_failed", { error_reason: reason });

// ── Fixes ───────────────────────────────────────────────────────────────

/**
 * What kind of problem a fix addresses. Fixed list: a new kind is added here,
 * to the test and to docs/analytics-events.md, never typed at a call site.
 */
export const FIX_TYPES = [
  /** A UAE detail is missing: visa status, nationality, availability, licence. */
  "missing_gulf_field",
  /** Another required detail or section is missing (name, email, a job, a skill). */
  "missing_detail",
  /** A number blank (`__`, `{{number}}`) is still to fill. */
  "missing_metric",
  /** A skill or certificate the job ad asks for is not on the CV. */
  "keyword_gap",
  /** A bullet is reworded: AI Improve, the JD Match bullet weaver, the application pack. */
  "weak_bullet",
  /** The summary is reworded. */
  "weak_summary",
  /** Skills suggested by AI for the role. */
  "missing_skill",
  /** Reserved, nothing sends them yet: the checker's findings are text to read, not buttons. */
  "parse_issue",
  "date_format",
  "length",
  "other",
] as const;
export type FixType = (typeof FIX_TYPES)[number];

/** Where the fix was offered. */
export const FIX_SURFACES = ["builder", "review", "export_gate", "jd_match"] as const;
export type FixSurface = (typeof FIX_SURFACES)[number];

/**
 * The four fix events:
 *   fix_started  — the person acted on a suggested fix (opened it, pressed Add);
 *   fix_accepted — a suggestion went into the CV as offered;
 *   fix_edited   — a suggestion went into the CV after the person changed it;
 *   fix_skipped  — a suggestion that was shown was closed or discarded.
 * accepted + edited = fixes applied. `changes` is how many at once (a count).
 */
export const FIX_EVENTS = ["fix_started", "fix_accepted", "fix_edited", "fix_skipped"] as const;
export type FixEvent = (typeof FIX_EVENTS)[number];

export const trackFix = (event: FixEvent, fixType: FixType, surface: FixSurface, changes?: number) =>
  track(event, {
    fix_type: fixType,
    surface,
    ...(typeof changes === "number" && changes > 0 ? { changes } : {}),
  });

/** One fix event per kind of change in a batch (JD Match accepts or discards several at once). */
export function trackFixBatch(
  event: FixEvent,
  surface: FixSurface,
  fixTypes: readonly FixType[],
): void {
  const counts = new Map<FixType, number>();
  for (const type of fixTypes) counts.set(type, (counts.get(type) ?? 0) + 1);
  for (const [type, n] of counts) trackFix(event, type, surface, n);
}

// ── AI helpers ──────────────────────────────────────────────────────────

export const AI_HELPERS = [
  "improve_bullets", "improve_summary", "suggest_skills", "bullet_rewrite",
  "describe", "tailor", "cover_letter", "linkedin_message",
] as const;
export type AiHelper = (typeof AI_HELPERS)[number];

/** `ok` gave text; `nothing` is an honest decline; the rest are failures. */
export const AI_OUTCOMES = ["ok", "nothing", "rate_limited", "error"] as const;
export type AiOutcome = (typeof AI_OUTCOMES)[number];

/** One AI request came back (or failed). Fired once per request, from the hook. */
export const trackAiHelper = (helper: AiHelper, outcome: AiOutcome) =>
  track("ai_helper_used", { helper, outcome });

// ── Builder, first screen ───────────────────────────────────────────────

/**
 * How this tab arrived at the builder (lib/entryPath.ts decides).
 *   checker_report — "Fix in Builder" on a report
 *   import_link    — www's "Already have a CV?" link (?import=1)
 *   template_link  — www's "Use this template" (?template=…)
 *   saved_cv       — a CV was already saved in this browser
 *   site           — from a page on www.makemycv.ae
 *   app            — from another page of the app (checker, JD Match, …)
 *   direct         — no referrer
 *   other          — any other referrer
 */
export const ENTRY_PATHS = [
  "checker_report", "import_link", "template_link", "saved_cv", "site", "app", "direct", "other",
] as const;
export type EntryPath = (typeof ENTRY_PATHS)[number];

/**
 * `left` is not a button: the tab was closed, hidden or sent elsewhere while
 * the first screen was still showing and Continue had not worked. There is no
 * Back button on the first screen, so there is no `back_clicked`.
 */
export const STEP1_ACTIONS = [
  "import_clicked", "describe_clicked", "type_started", "next_clicked", "error_shown", "left",
  // Step 1 experiment 1B (2026-12-18). Continue no longer stops on an empty
  // name or email, so `error_shown` is not sent any more (kept on the list:
  // the history has it). In its place:
  //   skip_clicked   — "Skip for now" on the first screen;
  //   missing_shown  — Continue or Skip went through with a required detail
  //                    still missing or the email malformed (error_reason says
  //                    which, same closed list as error_shown had);
  //   email_prompt_* — the one-time email question in the builder's export
  //                    dialog: shown, accepted (an address was saved and the
  //                    file downloaded), skipped ("Download anyway"). They
  //                    ride on this event so no new tag is needed; a prompt
  //                    that was closed is shown minus the other two.
  "skip_clicked", "missing_shown",
  "email_prompt_shown", "email_prompt_accepted", "email_prompt_skipped",
] as const;
export type Step1Action = (typeof STEP1_ACTIONS)[number];

/** Which group of fields was touched last. The field, never what is in it. */
export const FIELD_GROUPS = ["name", "headline", "email", "phone", "location", "photo", "other", "none"] as const;
export type FieldGroup = (typeof FIELD_GROUPS)[number];

/**
 * `error_reason` on missing_shown (until 2026-12-18 on error_shown): which
 * required detail was missing when the first screen was left.
 */
export const STEP1_ERRORS = ["name_missing", "email_missing", "email_invalid", "name_and_email", "other"] as const;
export type Step1Error = (typeof STEP1_ERRORS)[number];

/** A form control's `name` as a field group. Unknown names are "other". */
export function fieldGroupOf(name: string | null | undefined): FieldGroup {
  switch (name) {
    case "firstName":
    case "lastName":
      return "name";
    case "headline":
      return "headline";
    case "email":
      return "email";
    case "phone":
      return "phone";
    case "location":
      return "location";
    case "photo":
      return "photo";
    default:
      return "other";
  }
}

/** Which required fields failed, as one category. `emailEmpty` tells missing from malformed. */
export function step1Error(failed: readonly string[], emailEmpty: boolean): Step1Error {
  const name = failed.includes("firstName") || failed.includes("lastName");
  const email = failed.includes("email");
  if (name && email) return "name_and_email";
  if (name) return "name_missing";
  if (email) return emailEmpty ? "email_missing" : "email_invalid";
  return "other";
}

export const trackBuilderStart = (entryPath: EntryPath) =>
  trackOncePerSession("mmcv_evt_builder_start", "builder_start", { entry_path: entryPath });

export function trackStep1Action(
  action: Step1Action,
  entryPath: EntryPath,
  detail: { fieldGroup?: FieldGroup; error?: Step1Error } = {},
): void {
  track("builder_step1_action", {
    action,
    entry_path: entryPath,
    ...(detail.fieldGroup ? { field_group: detail.fieldGroup } : {}),
    ...(detail.error ? { error_reason: detail.error } : {}),
  });
}

/** The same, at most once per tab (type_started, left). */
export function trackStep1ActionOnce(
  action: Step1Action,
  entryPath: EntryPath,
  detail: { fieldGroup?: FieldGroup; error?: Step1Error } = {},
): void {
  trackOncePerSession(`mmcv_evt_step1_${action}`, "builder_step1_action", {
    action,
    entry_path: entryPath,
    ...(detail.fieldGroup ? { field_group: detail.fieldGroup } : {}),
    ...(detail.error ? { error_reason: detail.error } : {}),
  });
}

// ── Karak Credits (2026-12-21, held; none of these is in GTM) ───────────────
// pricing_view; checkout_started { variant, rail }; checkout_completed,
// checkout_pending, checkout_failed { rail?, outcome }. `variant` is the pack
// id, `rail` the provider, `outcome` the word the return page was given.
// Never an amount, a payment id, an email address or anything from a CV.
export const CREDITS_EVENTS = ["pricing_view", "checkout_started", "checkout_completed", "checkout_pending", "checkout_failed"] as const;
export type CreditsEvent = (typeof CREDITS_EVENTS)[number];
export const CHECKOUT_BACKS = ["paid", "pending", "failed", "cancelled", "signed_out", "unknown"] as const;
export type CheckoutBack = (typeof CHECKOUT_BACKS)[number];
export const CREDIT_PACK_IDS = ["starter", "job_hunter", "pro"] as const;
export const CREDIT_RAILS = ["ziina", "paypal"] as const;

export function trackCredits(
  event: CreditsEvent,
  params: { variant?: (typeof CREDIT_PACK_IDS)[number]; rail?: (typeof CREDIT_RAILS)[number]; outcome?: CheckoutBack } = {},
): void {
  track(event, {
    ...(params.variant && (CREDIT_PACK_IDS as readonly string[]).includes(params.variant) ? { variant: params.variant } : {}),
    ...(params.rail && (CREDIT_RAILS as readonly string[]).includes(params.rail) ? { rail: params.rail } : {}),
    ...(params.outcome && (CHECKOUT_BACKS as readonly string[]).includes(params.outcome) ? { outcome: params.outcome } : {}),
  });
}

// Karak Credits, part 2 (2026-12-21, held; not in GTM).
// credits_spent { action, context }: `action` is what was paid for, or
//   "trial" for the free tailoring; `context` is the balance afterwards as a
//   band (none | under_1000 | 1000_to_4999 | 5000_plus). Never the balance.
// credits_refused { action, outcome }: the gate said no (sign_in | top_up).
// dashboard_action { action, outcome? }: a tap on the dashboard. For
//   "status", `outcome` is the status chosen. Never a title or a company.
export const CREDIT_SPEND_ACTIONS = ["trial", "tailor", "job_pack", "cover_letter", "linkedin_message", "bullet_fix_session", "premium_template"] as const;
export type CreditSpendAction = (typeof CREDIT_SPEND_ACTIONS)[number];
export const BALANCE_BANDS = ["none", "under_1000", "1000_to_4999", "5000_plus"] as const;
export type BalanceBand = (typeof BALANCE_BANDS)[number];

export function trackCreditsSpent(action: CreditSpendAction, band: BalanceBand): void {
  if (!(CREDIT_SPEND_ACTIONS as readonly string[]).includes(action) || !(BALANCE_BANDS as readonly string[]).includes(band)) return;
  track("credits_spent", { action, context: band });
}

export function trackCreditsRefused(action: CreditSpendAction, outcome: "sign_in" | "top_up"): void {
  if (!(CREDIT_SPEND_ACTIONS as readonly string[]).includes(action) || (outcome !== "sign_in" && outcome !== "top_up")) return;
  track("credits_refused", { action, outcome });
}

export const DASHBOARD_ACTIONS = ["view", "tailor_new", "top_up", "status", "company", "open_application", "open_master", "check_cv", "build_cv"] as const;
export type DashboardAction = (typeof DASHBOARD_ACTIONS)[number];
export const DASHBOARD_STATUSES = ["applied", "interview", "offer", "rejected", "cleared"] as const;

export function trackDashboard(action: DashboardAction, status?: (typeof DASHBOARD_STATUSES)[number]): void {
  if (!(DASHBOARD_ACTIONS as readonly string[]).includes(action)) return;
  track("dashboard_action", {
    action,
    ...(action === "status" && status && (DASHBOARD_STATUSES as readonly string[]).includes(status) ? { outcome: status } : {}),
  });
}
