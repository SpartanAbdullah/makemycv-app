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
import { type IssueCategory } from "./resumeChecker/issueCategories";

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

// ── The fix queue (checker 3A, 2026-12-18) ──────────────────────────────

/** Where the queue is drawn: on a checker report, or in the builder after
 *  the report's CV was imported. */
export const QUEUE_SURFACES = ["checker_report", "builder"] as const;
export type QueueSurface = (typeof QUEUE_SURFACES)[number];

/**
 *   opened  — "Fix this" on a card, or one of the top fixes on the report;
 *   done    — "Done" and the check now passes (or scores higher);
 *   not_yet — "Done" and the check reads the same as before;
 *   skipped — "Skip".
 */
export const QUEUE_ACTIONS = ["opened", "done", "not_yet", "skipped"] as const;
export type QueueAction = (typeof QUEUE_ACTIONS)[number];

/** The queue came into view. `changes` is how many fixes it holds: a count. */
export const trackQueueViewed = (surface: QueueSurface, fixes: number) =>
  trackOncePerSession(`mmcv_evt_queue_${surface}`, "fix_queue_viewed", {
    surface,
    changes: Math.max(0, Math.min(40, Math.round(fixes))),
  });

/** One press on a queue card. The category of the issue, never the issue's
 *  text, the score, the report or anything from the CV. */
export const trackQueueAction = (action: QueueAction, category: IssueCategory, surface: QueueSurface) =>
  track("fix_queue_action", { action, fix_type: category, surface });

// ── AI helpers ──────────────────────────────────────────────────────────

export const AI_HELPERS = [
  "improve_bullets", "improve_summary", "suggest_skills", "bullet_rewrite",
  "describe", "tailor", "cover_letter", "linkedin_message",
  // Checker 3B: one bullet or the summary reworded from the fix queue.
  "fix_rewrite",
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
  // Guided start (2026-12-21, held). The first screen offers three ways to
  // start as cards:
  //   start_shown    — the cards were drawn (an empty CV), once per tab;
  //   hand_clicked   — "Fill by hand" (import_clicked and describe_clicked
  //                    above are the other two cards);
  //   headline_chip  — an example headline was tapped (never which one);
  //   headline_later — "Not sure yet" under the headline.
  "start_shown", "hand_clicked", "headline_chip", "headline_later",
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

/* ── The Experience step (4A, 2026-12-20) ──────────────────────────────────
 * What Continue and Skip did there, as categories. Nothing typed, no role
 * count, no date.
 *
 *   continue_blocked       — Continue stopped on a role with something
 *                            missing (error_reason says which kind of field)
 *   empty_roles_removed    — Continue took cards nobody typed in off the list
 *   empty_roles_restored   — the toast's Undo put them back
 *   dates_swapped          — "Swap the dates" under an end before its start
 *   skip_clicked           — "Skip for now" on this step
 */
export const EXPERIENCE_ACTIONS = [
  "continue_blocked", "empty_roles_removed", "empty_roles_restored", "dates_swapped", "skip_clicked",
] as const;
export type ExperienceAction = (typeof EXPERIENCE_ACTIONS)[number];

/** `error_reason` on continue_blocked: which kind of required field was missing. */
export const EXPERIENCE_ERRORS = [
  "title_missing", "company_missing", "start_missing", "achievements_missing", "several", "other",
] as const;
export type ExperienceError = (typeof EXPERIENCE_ERRORS)[number];

/** The form's field names as one category. More than one kind is "several". */
export function experienceBlockReason(fields: readonly string[]): ExperienceError {
  const kinds = new Set(fields);
  if (kinds.size > 1) return "several";
  if (kinds.has("role")) return "title_missing";
  if (kinds.has("company")) return "company_missing";
  if (kinds.has("startDate")) return "start_missing";
  if (kinds.has("bullets")) return "achievements_missing";
  return "other";
}

export function trackExperienceAction(action: ExperienceAction, error?: ExperienceError): void {
  track("builder_experience_action", {
    action,
    ...(action === "continue_blocked" && error ? { error_reason: error } : {}),
  });
}
/* ── Seniority layer (2026-12, held) ─────────────────────────────────────────
 *
 * One event, `builder_layer_action`, with one word from a closed list. It
 * says THAT something was used, never what was typed or chosen: not the
 * career stage, not a board seat's organisation, not a date of birth. The
 * stage itself stays in the browser (lib/seniority.ts). Not in GTM until the
 * release.
 */
export const LAYER_ACTIONS = [
  // Career stage: the control was used (never which stage).
  "stage_chosen",
  // Board & Advisory on the Experience step.
  "board_opened", "board_added", "board_removed",
  // A "print on my CV" switch was flipped.
  "print_dob_on", "print_dob_off", "print_nationality_on", "print_nationality_off",
  // An AI suggestion was accepted with every "How many?" box filled, or
  // with at least one left empty (the number phrase was taken out).
  "ai_accept_numbers_filled", "ai_accept_number_dropped",
] as const;
export type LayerAction = (typeof LAYER_ACTIONS)[number];

export function trackLayerAction(action: LayerAction): void {
  track("builder_layer_action", { action });
}

export const trackBoardAction = (what: "opened" | "added" | "removed") =>
  trackLayerAction(`board_${what}` as LayerAction);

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

// ── Import review (5A, 2026-12-20; NOT in GTM until it is released) ─────

/**
 * `action` on import_review_action: what the import review said or what was
 * done in it. A category only: never a field's text, a file name or which
 * entry. `flags_shown` carries `changes`, the number of places marked
 * "Check this" when the review opened (a count).
 */
export const IMPORT_REVIEW_ACTIONS = [
  "flags_shown",
  "warning_two_columns", "warning_scan", "warning_much_unplaced", "warning_sections_not_found",
  "entry_moved", "move_undone", "unplaced_copied",
  // 5B: the file's two columns were read one after the other.
  "columns_read",
] as const;
export type ImportReviewAction = (typeof IMPORT_REVIEW_ACTIONS)[number];

export function trackImportReview(action: ImportReviewAction | string, changes?: number): void {
  if (!(IMPORT_REVIEW_ACTIONS as readonly string[]).includes(action)) return;
  track("import_review_action", {
    action,
    ...(typeof changes === "number" && changes > 0 ? { changes: Math.min(Math.round(changes), 99) } : {}),
  });
}

/* ── Checker 3B: AI rewrites in the fix queue (2026-12-20, held) ─────────────
 * `fix_rewrite_action { action, fix_type }`: what was done with a rewrite,
 * and for which kind of finding. Never the text. `fix_type` is the FixKind
 * (a closed list; the key already exists). Not in GTM until the release.
 */
export const FIX_REWRITE_ACTIONS = [
  "consented", "requested", "nothing", "rate_limited", "error",
  "accepted", "accepted_edited", "skipped", "undone",
] as const;
export type FixRewriteAction = (typeof FIX_REWRITE_ACTIONS)[number];

export function trackFixRewrite(action: FixRewriteAction, kind: string): void {
  track("fix_rewrite_action", { action, fix_type: kind });
}

/* ── Experience 4B: coaching on a bullet (2026-12-20, held) ──────────────────
 * `bullet_coach_action { action, fix_type }`: what was done with the tip
 * under a bullet on the Experience step. `fix_type` is the kind of finding
 * (a FixKind) or "none". Never the bullet, the number typed or the rewrite.
 * `nudge_shown` is sent once per page load, not once per bullet.
 */
export const BULLET_COACH_ACTIONS = [
  "nudge_shown", "nudge_dismissed", "number_inserted", "starter_inserted",
  "consented", "requested", "nothing", "rate_limited", "error",
  "accepted", "accepted_edited", "skipped", "undone",
] as const;
export type BulletCoachAction = (typeof BULLET_COACH_ACTIONS)[number];
export const BULLET_COACH_KINDS = ["action_verbs", "metrics", "bullet_length", "filler", "none"] as const;
export type BulletCoachKind = (typeof BULLET_COACH_KINDS)[number];

export function trackBulletCoach(action: BulletCoachAction, kind: BulletCoachKind): void {
  track("bullet_coach_action", { action, fix_type: kind });
}

/* ── Education step (2026-12-20, held) ───────────────────────────────────────
 * `builder_education_action { action }`: the Education step's own moments,
 * the same words as the Experience step's. Nothing typed, no count.
 */
export const EDUCATION_ACTIONS = [
  "continue_blocked", "empty_entries_removed", "empty_entries_restored", "dates_swapped", "skip_clicked",
] as const;
export type EducationAction = (typeof EDUCATION_ACTIONS)[number];

export function trackEducationAction(action: EducationAction): void {
  track("builder_education_action", { action });
}

/* ── Checker 3C: sharing a report without the CV (2026-12-21, held) ──────────
 * `report_share_action { action }`: one closed-list word. Never the score as
 * a number, the shared string, a report id or an address. A word that is
 * not on the list is not sent.
 */
export const REPORT_SHARE_ACTIONS = [
  "summary_shared", "summary_copied", "pdf_downloaded", "pdf_failed",
  "shared_page_viewed", "shared_page_invalid", "shared_page_check_cta",
] as const;
export type ReportShareAction = (typeof REPORT_SHARE_ACTIONS)[number];

export function trackReportShare(action: ReportShareAction): void {
  if (!(REPORT_SHARE_ACTIONS as readonly string[]).includes(action)) return;
  track("report_share_action", { action });
}
// ── Karak Credits (2026-12-21, held; none of these is in GTM) ───────────────
// pricing_view; checkout_started { variant, rail }; checkout_completed,
// checkout_pending, checkout_failed { rail?, outcome }. `variant` is the pack
// by its public name (CREDIT_PACK_VARIANTS), `rail` the provider, `outcome` the word the return page was given.
// Never an amount, a payment id, an email address or anything from a CV.
export const CREDITS_EVENTS = ["pricing_view", "checkout_started", "checkout_completed", "checkout_pending", "checkout_failed"] as const;
export type CreditsEvent = (typeof CREDITS_EVENTS)[number];
export const CHECKOUT_BACKS = ["paid", "pending", "failed", "cancelled", "signed_out", "unknown", "refunded", "checking"] as const;
export type CheckoutBack = (typeof CHECKOUT_BACKS)[number];
/** Pack id to what a report shows. "Pro" is the product, so the pack stored as "pro" reads career_marathon (24 Dec 2026, before any sale). */
export const CREDIT_PACK_VARIANTS = { starter: "starter", job_hunter: "job_hunter", pro: "career_marathon" } as const;
export const CREDIT_RAILS = ["ziina", "paypal"] as const;

export function trackCredits(
  event: CreditsEvent,
  params: { variant?: keyof typeof CREDIT_PACK_VARIANTS; rail?: (typeof CREDIT_RAILS)[number]; outcome?: CheckoutBack } = {},
): void {
  track(event, {
    ...(params.variant && Object.keys(CREDIT_PACK_VARIANTS).includes(params.variant) ? { variant: CREDIT_PACK_VARIANTS[params.variant] } : {}),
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
