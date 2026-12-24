/**
 * The audit's funnel events (2026-12): every parameter is a value from a
 * closed list, and nothing a person typed can ride along.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ISSUE_CATEGORIES } from "./resumeChecker/issueCategories";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  AI_HELPERS,
  AI_OUTCOMES,
  ENTRY_PATHS,
  EXPERIENCE_ACTIONS,
  EXPERIENCE_ERRORS,
  FIELD_GROUPS,
  FIX_EVENTS,
  FIX_SURFACES,
  QUEUE_ACTIONS,
  QUEUE_SURFACES,
  trackQueueAction,
  trackQueueViewed,
  FIX_TYPES,
  JD_ERROR_REASONS,
  JD_OUTCOMES,
  MATCH_BANDS,
  SCORE_BANDS,
  STEP1_ACTIONS,
  STEP1_ERRORS,
  UPLOAD_ERROR_REASONS,
  UPLOAD_FILE_TYPES,
  experienceBlockReason,
  fieldGroupOf,
  scoreBand,
  step1Error,
  trackAiHelper,
  trackBuilderStart,
  trackCheckerStart,
  trackExperienceAction,
  trackFix,
  trackFixBatch,
  trackJdMatchCompleted,
  trackJdMatchFailed,
  trackJdMatchStarted,
  trackReportCarried,
  trackReportViewed,
  trackCredits,
  trackStep1Action,
  trackStep1ActionOnce,
  trackUploadFailed,
  trackUploadStarted,
  trackUploadSucceeded,
  uploadErrorReason,
  uploadFileType,
} from "./analyticsEvents";
import { aiOutcomeOf } from "./aiFetch";
import { exportCountBucket } from "./exportRecord";
import { entryPathFrom, readEntryPath, resolveEntryPath } from "./entryPath";
import { IMPORT_ERROR_REASONS } from "./importers/importErrors";

type Pushed = Record<string, unknown>;
const g = globalThis as { window?: unknown };
let saved: unknown;
let dataLayer: Pushed[];
let store: Map<string, string>;

beforeEach(() => {
  saved = g.window;
  dataLayer = [];
  store = new Map();
  g.window = {
    dataLayer,
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
  };
});
afterEach(() => {
  g.window = saved;
});

/** What an event carried, without the keys track() resets to undefined. */
const sent = (i = dataLayer.length - 1): Pushed =>
  Object.fromEntries(Object.entries(dataLayer[i]).filter(([, v]) => v !== undefined));

/** Every value any parameter of these events may take. */
const ALLOWED: Record<string, readonly (string | number)[]> = {
  file_type: UPLOAD_FILE_TYPES,
  error_reason: [...UPLOAD_ERROR_REASONS, ...JD_ERROR_REASONS, ...STEP1_ERRORS, ...EXPERIENCE_ERRORS],
  score_band: SCORE_BANDS,
  match_band: MATCH_BANDS,
  outcome: [...JD_OUTCOMES, ...AI_OUTCOMES],
  fix_type: [...FIX_TYPES, ...ISSUE_CATEGORIES],
  surface: [...FIX_SURFACES, ...QUEUE_SURFACES],
  helper: AI_HELPERS,
  entry_path: ENTRY_PATHS,
  action: [...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS],
  field_group: FIELD_GROUPS,
};

describe("bands", () => {
  it("scoreBand covers 0 to 100 and anything odd falls in the lowest band", () => {
    assert.equal(scoreBand(0), "0_39");
    assert.equal(scoreBand(39.9), "0_39");
    assert.equal(scoreBand(40), "40_59");
    assert.equal(scoreBand(59), "40_59");
    assert.equal(scoreBand(60), "60_79");
    assert.equal(scoreBand(79), "60_79");
    assert.equal(scoreBand(80), "80_100");
    assert.equal(scoreBand(100), "80_100");
    assert.equal(scoreBand(Number.NaN), "0_39");
  });

  it("exportCountBucket: 1, 2, 3 to 5, 6 and more", () => {
    assert.deepEqual([1, 2, 3, 5, 6, 40].map(exportCountBucket), ["1", "2", "3_5", "3_5", "6_plus", "6_plus"]);
    assert.equal(exportCountBucket(0), "1");
    assert.equal(exportCountBucket(Number.NaN), "1");
  });

  it("aiOutcomeOf reads the status only", () => {
    assert.deepEqual([200, 201, 422, 429, 500, 404].map(aiOutcomeOf), ["ok", "ok", "nothing", "rate_limited", "error", "error"]);
  });
});

describe("upload events", () => {
  it("a file type outside pdf and docx is 'other', whatever the extension says", () => {
    assert.equal(uploadFileType("pdf"), "pdf");
    assert.equal(uploadFileType("docx"), "docx");
    assert.equal(uploadFileType("john-smith"), "other");
  });

  it("an unknown reason cannot pass through as text", () => {
    assert.equal(uploadErrorReason("corrupt_pdf"), "corrupt_pdf");
    assert.equal(uploadErrorReason("Sana Khan CV.pdf could not be read"), "parse_exception");
  });

  it("every reason the file readers can give is on the upload list, bar the two that need a parser", () => {
    const notForUploads = ["mapping_empty", "report_expired", "report_fetch_failed", "report_no_cv", "report_network"];
    for (const reason of IMPORT_ERROR_REASONS) {
      if (notForUploads.includes(reason)) continue;
      assert.ok((UPLOAD_ERROR_REASONS as readonly string[]).includes(reason), reason);
    }
  });
});

describe("first screen", () => {
  it("a control's name becomes a group, never anything else", () => {
    assert.equal(fieldGroupOf("firstName"), "name");
    assert.equal(fieldGroupOf("lastName"), "name");
    assert.equal(fieldGroupOf("email"), "email");
    assert.equal(fieldGroupOf(""), "other");
    assert.equal(fieldGroupOf(undefined), "other");
    assert.equal(fieldGroupOf("sana@example.com"), "other");
  });

  it("step1Error names which required field stopped Continue", () => {
    assert.equal(step1Error(["firstName"], true), "name_missing");
    assert.equal(step1Error(["lastName", "email"], true), "name_and_email");
    assert.equal(step1Error(["email"], true), "email_missing");
    assert.equal(step1Error(["email"], false), "email_invalid");
    assert.equal(step1Error(["phone"], false), "other");
  });

  it("entryPathFrom: the link's intent first, then a saved CV, then the referrer's host", () => {
    const app = "app.makemycv.ae";
    assert.equal(entryPathFrom("?importedFrom=abc", "https://www.google.com/", app, true), "checker_report");
    assert.equal(entryPathFrom("?import=1", "https://www.makemycv.ae/", app, false), "import_link");
    assert.equal(entryPathFrom("?template=classic", "", app, true), "template_link");
    assert.equal(entryPathFrom("?step=review", "https://www.makemycv.ae/", app, true), "saved_cv");
    assert.equal(entryPathFrom("", "https://www.makemycv.ae/blog/x?name=Sana", app, false), "site");
    assert.equal(entryPathFrom("", `https://${app}/resume-checker/report/abc`, app, false), "app");
    assert.equal(entryPathFrom("", "", app, false), "direct");
    assert.equal(entryPathFrom("", "https://chatgpt.com/", app, false), "other");
    assert.equal(entryPathFrom("", "not a url", app, false), "other");
  });

  it("resolveEntryPath: kept for the tab, until a link that says what it is for", () => {
    const host = "app.makemycv.ae";
    const at = (search: string, referrer = "") => ({ search, referrer, host });
    assert.equal(resolveEntryPath(at(""), false), "direct");
    // A reload, a later step, a saved CV: the first answer stands.
    assert.equal(resolveEntryPath(at("?step=review", "https://www.makemycv.ae/"), true), "direct");
    // The same tab goes to the checker and its report carries it back.
    assert.equal(resolveEntryPath(at("?importedFrom=abc"), true), "checker_report");
    assert.equal(readEntryPath(), "checker_report");
    // The builder takes the key out of the address: the answer is kept.
    assert.equal(resolveEntryPath(at(""), true), "checker_report");
    assert.equal(resolveEntryPath(at("?template=classic"), true), "template_link");
    assert.equal(resolveEntryPath(at("?import=1"), false), "import_link");
    assert.equal(readEntryPath(), "import_link");
  });
});

describe("the Experience step (4A)", () => {
  it("what stopped Continue is one category, never a field's text", () => {
    assert.equal(experienceBlockReason(["role"]), "title_missing");
    assert.equal(experienceBlockReason(["company"]), "company_missing");
    assert.equal(experienceBlockReason(["startDate"]), "start_missing");
    assert.equal(experienceBlockReason(["bullets"]), "achievements_missing");
    assert.equal(experienceBlockReason(["role", "role"]), "title_missing");
    assert.equal(experienceBlockReason(["role", "bullets"]), "several");
    assert.equal(experienceBlockReason([]), "other");
    assert.equal(experienceBlockReason(["Senior Accountant"]), "other");
  });

  it("an action carries its name, and a reason only when Continue was stopped", () => {
    trackExperienceAction("continue_blocked", "several");
    assert.deepEqual(sent(), { event: "builder_experience_action", action: "continue_blocked", error_reason: "several" });
    trackExperienceAction("empty_roles_removed", "several");
    assert.deepEqual(sent(), { event: "builder_experience_action", action: "empty_roles_removed" });
    trackExperienceAction("dates_swapped");
    assert.deepEqual(sent(), { event: "builder_experience_action", action: "dates_swapped" });
  });
});

describe("what goes on the dataLayer", () => {
  it("the report id names a storage slot and is never sent", () => {
    trackReportViewed("Zx81-report-id", 55);
    assert.deepEqual(sent(), { event: "ats_report_viewed", score_band: "40_59" });
    assert.ok(!JSON.stringify(dataLayer).includes("Zx81-report-id"));
    trackReportViewed("Zx81-report-id", 55);
    assert.equal(dataLayer.length, 1, "a reload does not count the same report twice");
  });

  it("builder_start and the once-only first-screen actions fire once per tab", () => {
    trackBuilderStart("site");
    trackBuilderStart("site");
    trackStep1ActionOnce("type_started", "site", { fieldGroup: "name" });
    trackStep1ActionOnce("type_started", "site", { fieldGroup: "email" });
    assert.deepEqual(dataLayer.map((e) => e.event), ["builder_start", "builder_step1_action"]);
    assert.deepEqual(sent(0), { event: "builder_start", entry_path: "site" });
    assert.deepEqual(sent(1), {
      event: "builder_step1_action",
      action: "type_started",
      entry_path: "site",
      field_group: "name",
    });
  });

  it("a batch is one event per kind of fix, with the count", () => {
    trackFixBatch("fix_accepted", "jd_match", ["keyword_gap", "weak_bullet", "keyword_gap"]);
    assert.deepEqual(dataLayer.map((_, i) => sent(i)), [
      { event: "fix_accepted", fix_type: "keyword_gap", surface: "jd_match", changes: 2 },
      { event: "fix_accepted", fix_type: "weak_bullet", surface: "jd_match", changes: 1 },
    ]);
    dataLayer.length = 0;
    trackFixBatch("fix_skipped", "jd_match", []);
    assert.equal(dataLayer.length, 0, "nothing staged, nothing sent");
  });

  it("every event carries only values from the lists", () => {
    trackCheckerStart();
    trackUploadStarted("pdf");
    trackUploadSucceeded("docx");
    for (const r of UPLOAD_ERROR_REASONS) trackUploadFailed("other", r);
    trackReportViewed("some-report-id", 71);
    trackReportCarried(12);
    trackJdMatchStarted();
    for (const o of JD_OUTCOMES) for (const b of MATCH_BANDS) trackJdMatchCompleted(o, b);
    for (const r of JD_ERROR_REASONS) trackJdMatchFailed(r);
    for (const e of FIX_EVENTS) for (const t of FIX_TYPES) for (const s of FIX_SURFACES) trackFix(e, t, s, 3);
    for (const h of AI_HELPERS) for (const o of AI_OUTCOMES) trackAiHelper(h, o);
    for (const a of QUEUE_ACTIONS) for (const c of ISSUE_CATEGORIES) for (const q of QUEUE_SURFACES) trackQueueAction(a, c, q);
    for (const q of QUEUE_SURFACES) {
      trackQueueViewed(q, 70);
      // A count, capped at 40, and nothing else: no score, no id.
      assert.deepEqual(sent(), { event: "fix_queue_viewed", surface: q, changes: 40 });
    }
    // builder_start is once per page load (a module-level set in
    // lib/analytics.ts), so it is checked on its own above.
    for (const p of ENTRY_PATHS) {
      for (const a of STEP1_ACTIONS) {
        for (const f of FIELD_GROUPS) for (const er of STEP1_ERRORS) trackStep1Action(a, p, { fieldGroup: f, error: er });
      }
    }
    for (const a of EXPERIENCE_ACTIONS) for (const er of EXPERIENCE_ERRORS) trackExperienceAction(a, er);
    assert.ok(dataLayer.length > 500);
    for (let i = 0; i < dataLayer.length; i++) {
      const event = sent(i);
      assert.equal(typeof event.event, "string");
      for (const [key, value] of Object.entries(event)) {
        if (key === "event") continue;
        if (key === "changes") {
          assert.equal(typeof value, "number");
          continue;
        }
        assert.ok(key in ALLOWED, `${String(event.event)} sent an unlisted key: ${key}`);
        assert.ok(ALLOWED[key].includes(value as string), `${String(event.event)}.${key} = ${String(value)}`);
      }
    }
  });
});

describe("the transport knows every key", () => {
  it("each parameter these events send is reset by track() (PARAM_KEYS)", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "lib", "analytics.ts"), "utf8");
    const list = src.slice(src.indexOf("const PARAM_KEYS = ["), src.indexOf("] as const;"));
    for (const key of [...Object.keys(ALLOWED), "changes", "export_count_bucket", "email_present", "tool_name", "cta"]) {
      assert.match(list, new RegExp(`"${key}"`), `${key} is missing from PARAM_KEYS`);
    }
  });

  it("no call site outside lib/analyticsEvents.ts fires these events by name", () => {
    const names = [
      "builder_layer_action",
      "checker_start", "cv_upload_started", "cv_upload_succeeded", "cv_upload_failed",
      "ats_report_viewed", "report_carried_to_builder", "jd_match_started", "jd_match_completed",
      "jd_match_failed", ...FIX_EVENTS, "ai_helper_used", "builder_start", "builder_step1_action",
      "import_review_action",
      "fix_queue_viewed", "fix_queue_action",
      "builder_experience_action",
    ];
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) return e.name === "node_modules" || e.name.startsWith(".") ? [] : walk(full);
        return /\.tsx?$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [full] : [];
      });
    const files = ["app", "components", "hooks", "lib"].flatMap((d) => walk(path.join(process.cwd(), d)));
    for (const file of files) {
      if (file.endsWith(path.join("lib", "analyticsEvents.ts"))) continue;
      const src = fs.readFileSync(file, "utf8");
      for (const name of names) {
        assert.ok(
          !new RegExp(`track(OncePerSession)?\\([^)]*"${name}"`).test(src),
          `${path.relative(process.cwd(), file)} fires ${name} itself: use lib/analyticsEvents.ts`,
        );
      }
    }
  });
});

describe("the credits page's events", () => {
  it("a report shows a pack by its public name: Pro is the product, never a pack", () => {
    for (const variant of ["starter", "job_hunter", "pro"] as const) trackCredits("checkout_started", { variant, rail: "ziina" });
    assert.deepEqual(dataLayer.map((e) => e.variant), ["starter", "job_hunter", "career_marathon"]);
    dataLayer.length = 0;
    trackCredits("checkout_started", { variant: "toString" as never, rail: "ziina" });
    assert.deepEqual(sent(), { event: "checkout_started", rail: "ziina" });
  });
});

describe("the fix queue's events (checker 3A)", () => {
  it("send a category, an action and a surface, and nothing else", () => {
    trackQueueAction("done", "gulf_field", "builder");
    assert.deepEqual(sent(), { event: "fix_queue_action", action: "done", fix_type: "gulf_field", surface: "builder" });
  });

  it("the view is sent once per page load and surface", () => {
    // Once per page load and surface (a module-level set in lib/analytics.ts);
    // the sweep in "every event" has sent it, and checks its shape there.
    trackQueueViewed("checker_report", 99);
    assert.equal(dataLayer.length, 0, "a second view on the same surface is not sent");
  });

  it("the queue's code passes nothing typed and no id to analytics", () => {
    for (const file of [
      "components/resume-checker/FixQueue.tsx",
      "components/builder/FixQueuePanel.tsx",
      "components/resume-checker/FixInBuilderButton.tsx",
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      for (const call of src.match(/track\w*\([^)]*\)/g) ?? []) {
        assert.ok(!/reportId|evidence|label|\.fix\b|email|name|total\b.*,.*total/i.test(call) || /trackReportCarried\(total\)/.test(call), `${file}: ${call}`);
      }
      assert.ok(!/\btrack\(/.test(src), `${file} calls track() directly`);
    }
  });
});
