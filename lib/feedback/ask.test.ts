import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import {
  claimAsk,
  FEEDBACK_COPY,
  FEEDBACK_EMAIL,
  FEEDBACK_MAILTO,
  FEEDBACK_PAGE_TYPES,
  FEEDBACK_SURFACES,
  mayAsk,
  noteAsk,
  pageType,
  releaseAsk,
  parseAsk,
  QUIET_DAYS,
  reviewUrl,
  trackFeedbackClick,
  trackFeedbackDismiss,
  trackFeedbackView,
  type FeedbackSurface,
} from "./ask";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const NOW = Date.UTC(2026, 11, 23);
const DAY = 86_400_000;
const mark = (state: string, daysAgo: number) => JSON.stringify({ v: 1, state, at: NOW - daysAgo * DAY });

const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
const had = g.window;
before(() => {
  g.window = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
    location: { pathname: "/resume-checker/report/abc123secret" },
    dataLayer: [],
  };
});
beforeEach(() => {
  store.clear();
  (g.window as { dataLayer: unknown[] }).dataLayer = [];
});
after(() => {
  g.window = had;
});
const sent = () => JSON.parse(JSON.stringify((g.window as { dataLayer: unknown[] }).dataLayer)) as Record<string, unknown>[];

describe("the feedback ask", () => {
  it("says the owner's words", () => {
    assert.equal(`${FEEDBACK_COPY.title} ${FEEDBACK_COPY.body}`, "Did MakeMyCV help? Tell us what worked — and what annoyed you. We read every email.");
    assert.equal(FEEDBACK_COPY.email, "Email your experience");
    assert.equal(FEEDBACK_COPY.review, "Leave a review");
    assert.doesNotMatch(Object.values(FEEDBACK_COPY).join(" "), /star|5-|credit|discount|reward|gift|win|free/i, "nothing is offered for a review");
  });

  it("the draft goes to us with a subject and four questions, and nothing else", () => {
    const [to, query] = FEEDBACK_MAILTO.slice("mailto:".length).split("?");
    assert.equal(to, FEEDBACK_EMAIL);
    const q = new URLSearchParams(query);
    assert.deepEqual([...q.keys()], ["subject", "body"]);
    assert.equal(q.get("subject"), "My MakeMyCV experience");
    assert.deepEqual(q.get("body")!.split(/\r\n/).filter(Boolean), [
      "What were you trying to do?",
      "What worked?",
      "What was confusing or annoying?",
      "What should we build next?",
    ]);
    assert.ok(!query.includes("+"), "a mail app prints a plus as a plus");
  });

  it("no review address, or a bad one, means no review button", () => {
    for (const bad of [undefined, "", "  ", "trustpilot", "http://example.test/r", "javascript:alert(1)", "https://me:pw@example.test/"]) assert.equal(reviewUrl(bad), null, String(bad));
    assert.equal(reviewUrl(" https://example.test/review "), "https://example.test/review");
    for (const f of ["FeedbackCard.tsx", "FeedbackLine.tsx"]) assert.match(read("components", "feedback", f), /\{REVIEW_URL && \(/, f);
  });

  it("stays away 7 days after being seen, 60 after a dismiss, 180 after an answer", () => {
    assert.ok(mayAsk(null, NOW));
    for (const [state, days] of Object.entries(QUIET_DAYS)) {
      assert.equal(mayAsk(mark(state, days - 0.01), NOW), false, state);
      assert.equal(mayAsk(mark(state, days), NOW), true, state);
    }
    assert.deepEqual(QUIET_DAYS, { seen: 7, dismissed: 60, answered: 180 });
  });

  it("an unreadable mark is dropped, and a clock that was wrong does not silence it for years", () => {
    for (const bad of ["", "{", "null", "5", '{"v":2,"state":"seen","at":1}', '{"v":1,"state":"toString","at":1}', '{"v":1,"state":"seen","at":"x"}']) assert.equal(parseAsk(bad, NOW), null, bad);
    assert.ok(mayAsk(mark("answered", -400), NOW));
  });

  // Before anything calls noteAsk: "asked on this page load" is module state.
  it("one card on a page: the place is held, given back, and gone once asked", () => {
    const [a, b] = [{}, {}];
    store.set("mmcv_feedback_ask", JSON.stringify({ v: 1, state: "dismissed", at: Date.now() - 59 * DAY }));
    assert.equal(claimAsk(a), false, "too soon");
    store.clear();
    assert.equal(claimAsk(a), true);
    assert.equal(claimAsk(b), false, "another card has it");
    releaseAsk(b);
    assert.equal(claimAsk(b), false, "only the holder gives it back");
    assert.equal(claimAsk(a), true, "asked twice by the same card (React runs effects twice in development)");
    releaseAsk(a);
    assert.equal(claimAsk(b), true, "left without being seen: the next card may ask");
    noteAsk("seen");
    releaseAsk(b);
    store.clear();
    assert.equal(claimAsk(a), false, "asked once on this page load, whatever storage says");
  });

  it("an answer is not written over by a later look or dismiss", () => {
    noteAsk("seen");
    noteAsk("answered");
    noteAsk("seen");
    noteAsk("dismissed");
    assert.equal(JSON.parse(store.get("mmcv_feedback_ask")!).state, "answered");
    assert.deepEqual(Object.keys(JSON.parse(store.get("mmcv_feedback_ask")!)).sort(), ["at", "state", "v"]);
  });

  it("everybody is asked alike: no card is given a score, a rating or an answer", () => {
    for (const f of [["components", "feedback", "FeedbackCard.tsx"], ["components", "feedback", "FeedbackLine.tsx"], ["components", "feedback", "FeedbackSeen.tsx"], ["lib", "feedback", "ask.ts"]]) {
      const src = code(read(...f));
      assert.doesNotMatch(src, /stars|\bscore|rated|grade|useCvStore|cvStore|scoreEngine/i, f.join("/"));
      assert.doesNotMatch(src, /fetch\(|sendBeacon|XMLHttpRequest|<form|<input|<textarea/, `${f.join("/")}: no form and no request`);
    }
    const uses = [
      ["components", "builder", "steps", "ReviewStep.tsx"],
      ["app", "resume-checker", "report", "[reportId]", "page.tsx"],
      ["components", "jdmatch", "JdMatchPanel.tsx"],
      ["components", "coverletter", "CoverLetterPanel.tsx"],
      ["components", "linkedin", "LinkedinMessagePanel.tsx"],
      ["components", "dashboard", "Dashboard.tsx"],
    ].map((f) => code(read(...f)));
    const cards = uses.flatMap((src) => src.match(/<FeedbackCard[^>]*>/g) ?? []);
    assert.deepEqual(
      cards.map((c) => c.match(/^<FeedbackCard surface="(\w+)" \/>$/)?.[1]),
      ["post_download", "checker_report", "jd_match_result", "cover_letter_end", "linkedin_message_end", "dashboard"],
    );
    assert.match(uses[0], /\{hasDownloaded && !guarded\?\.failed && \(\s*<div[^>]*>\s*<FeedbackCard/, "only after a download");
    assert.doesNotMatch(code(read("app", "resume-checker", "report", "[reportId]", "page.tsx")), /TipJar/, "no tip pop-up on a report (owner, 23 Dec 2026)");
    assert.match(uses[2], /\{!tailorError && !tailorPlan\.error && <FeedbackCard/, "not beside an error");
    assert.match(uses[3], /\{!error && !isLoading && <FeedbackCard/, "not beside an error");
    assert.match(uses[4], /\{!error && !isLoading && <FeedbackCard/, "not beside an error");
  });

  it("is on no page about paying, no dialog and not in the strip after a download", () => {
    for (const f of [["components", "credits", "CreditsPage.tsx"], ["components", "builder", "ExportGateDialog.tsx"], ["components", "builder", "DownloadSupportCard.tsx"], ["components", "builder", "BuilderShell.tsx"], ["app", "builder", "error.tsx"], ["app", "error.tsx"]]) {
      assert.doesNotMatch(read(...f), /FeedbackCard|FeedbackLine/, f.join("/"));
    }
  });

  it("the events carry words from closed lists and never the address", () => {
    trackFeedbackView("checker_report");
    trackFeedbackView("checker_report");
    trackFeedbackClick("checker_report", "email");
    trackFeedbackClick("checker_report", "review");
    trackFeedbackDismiss("checker_report");
    trackFeedbackClick("somewhere" as FeedbackSurface, "email");
    trackFeedbackClick("checker_report", "sana@example.test" as "email");
    const base = { surface: "checker_report", context: "checker_report" };
    assert.deepEqual(sent(), [
      { event: "feedback_view", ...base, action: "email" },
      { event: "feedback_click", ...base, action: "email" },
      { event: "feedback_click", ...base, action: "review" },
      { event: "feedback_dismiss", ...base },
    ]);
    assert.doesNotMatch(JSON.stringify(sent()), /abc123secret|@/);
  });

  it("every page is one word from the list", () => {
    const cases: Record<string, string> = {
      "/": "home", "/about": "about", "/pro/": "pro", "/blog/uae-cv-format": "blog", "/cv-examples-uae/nurse": "cv_examples",
      "/gratuity-calculator": "free_tool", "/builder": "builder", "/resume-checker": "checker", "/resume-checker/report/x1": "checker_report",
      "/jd-match": "jd_match", "/cover-letter": "cover_letter", "/linkedin-message": "linkedin_message", "/dashboard": "dashboard", "/privacy": "other", "/blogger": "other",
    };
    for (const [p, want] of Object.entries(cases)) assert.equal(pageType(p), want, p);
    assert.deepEqual(new Set(Object.values(cases)), new Set(FEEDBACK_PAGE_TYPES));
  });

  it("the dictionary names every event, place and page type", () => {
    const doc = read("docs", "analytics-events.md");
    for (const w of ["feedback_view", "feedback_click", "feedback_dismiss", ...FEEDBACK_SURFACES, ...FEEDBACK_PAGE_TYPES]) assert.ok(doc.includes(`\`${w}\``), w);
  });
});
