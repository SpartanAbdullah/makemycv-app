/**
 * The checks and the fix queue (checker 3A, 2026-12-18), on the made-up
 * corpus in ./corpus.ts.
 *
 * What is pinned:
 *   - every engine rule belongs to exactly one check, so nothing is listed
 *     twice and nothing is dropped;
 *   - the checks add up to the engine's own score and label;
 *   - every check says what was found, and every lost point has a check that
 *     shows the evidence and the fix;
 *   - no figure in a sentence is invented: each one is counted from the CV
 *     in this file or is a threshold of the rubric; no year, no date;
 *   - nothing a person typed (name, email, employer, a bullet) is repeated;
 *   - the queue's points and projected scores follow the rubric's arithmetic.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import {
  buildChecks,
  buildFixQueue,
  CHECK_DEFS,
  CHECK_IDS,
  ISSUE_CATEGORIES,
  type ChecksReport,
} from "./checks";
import { CORPUS, type CorpusCase } from "./corpus";
import {
  computeScore,
  cvWordCount,
  hasQuantifiedMetric,
  startsWithActionVerb,
  totalFromPoints,
  wordCount,
  GRADE_CHIP_LABELS,
} from "../scoreEngine";
import { SUMMARY_WORDS } from "../summaryGuidance";
import { findWeakPhrases } from "../data/genericPhrases";

const ENGINE_SRC = fs.readFileSync(path.join(process.cwd(), "lib", "scoreEngine.ts"), "utf8");
const engineIds = () => [...new Set([...ENGINE_SRC.matchAll(/\bsig\(\s*"([CSAD]\d+)"/g)].map((m) => m[1]))].sort();

const report = (c: CorpusCase): ChecksReport =>
  buildChecks(c.cv, { mode: "checker", parseSignals: c.parseSignals });
const byId = (id: CorpusCase["id"]) => CORPUS.find((c) => c.id === id)!;

describe("checks cover the engine once", () => {
  test("every engine rule is in exactly one check", () => {
    const listed = CHECK_DEFS.flatMap((d) => d.signals);
    assert.equal(new Set(listed).size, listed.length, "a rule is listed under two checks");
    assert.deepEqual([...listed].sort(), engineIds());
  });

  test("check ids and categories come from the closed lists", () => {
    assert.deepEqual(CHECK_DEFS.map((d) => d.id), [...CHECK_IDS]);
    for (const d of CHECK_DEFS) assert.ok(ISSUE_CATEGORIES.includes(d.category), d.id);
  });

  test("nationality is the only check without points", () => {
    assert.deepEqual(CHECK_DEFS.filter((d) => d.signals.length === 0).map((d) => d.id), ["nationality"]);
  });
});

describe("the corpus", () => {
  test("has the five cases the brief names", () => {
    assert.deepEqual(CORPUS.map((c) => c.id), ["clean_ats", "two_column", "missing_gulf", "weak_bullets", "fresher"]);
  });

  for (const c of CORPUS) {
    describe(c.id, () => {
      const r = report(c);
      const engine = computeScore(c.cv, { mode: "checker", parseSignals: c.parseSignals });

      test("the checks add up to the engine's score and label", () => {
        assert.equal(r.total, engine.total);
        assert.equal(r.grade, engine.grade);
        assert.ok(GRADE_CHIP_LABELS[r.grade]);
        assert.equal(r.words, cvWordCount(c.cv));
      });

      test("every check is listed, with evidence, whatever its status", () => {
        assert.equal(r.checks.length, CHECK_IDS.length);
        for (const k of r.checks) {
          assert.ok(k.evidence.trim().length > 10, `${k.id} has no evidence`);
          assert.ok(/[.]$/.test(k.evidence.trim()), `${k.id}: evidence is a sentence`);
        }
        const { pass, improve, waiting, na } = r.counts;
        assert.equal(pass + improve + waiting + na, r.checks.length);
      });

      test("every deduction links to evidence and a fix", () => {
        const queue = buildFixQueue(r);
        for (const k of r.checks) {
          if (k.earned === k.max && k.status !== "fail") continue;
          if (k.status === "waiting") {
            const parent = r.checks.find((o) => o.id === k.waitsFor)!;
            assert.ok(parent.status === "fail" || parent.status === "partial", `${k.id} waits for a check that passes`);
            assert.ok(queue.some((q) => q.id === parent.id));
            continue;
          }
          assert.ok(k.status === "fail" || k.status === "partial", `${k.id} lost points but reads ${k.status}`);
          assert.ok(k.fix.trim().length > 10, `${k.id} lost points with no fix`);
          assert.ok(k.target.step, `${k.id} has nowhere to fix it`);
          assert.ok(queue.some((q) => q.id === k.id), `${k.id} is not in the queue`);
        }
        for (const k of r.checks.filter((x) => x.status === "pass")) assert.equal(k.fix, "");
      });

      test("no invented numbers or dates, and nothing typed is repeated", () => {
        const bullets = c.cv.experience.flatMap((e) => e.bullets).filter((b) => b.trim());
        const roles = c.cv.experience.length;
        const counts = [
          bullets.length, roles, c.cv.education.length, c.cv.skills.length,
          bullets.filter(startsWithActionVerb).length,
          bullets.filter(hasQuantifiedMetric).length,
          bullets.filter((b) => wordCount(b) > 40).length,
          bullets.filter((b) => wordCount(b) > 60).length,
          Math.max(0, ...bullets.map(wordCount)),
          wordCount(c.cv.personal.summary), cvWordCount(c.cv),
          c.parseSignals.spellingIssues.length,
          findWeakPhrases([c.cv.personal.summary, ...bullets].join("\n")).length,
        ];
        const pctOf = (n: number) => (bullets.length ? Math.round((n / bullets.length) * 100) : 0);
        const allowed = new Set<string>([
          ...counts.map(String),
          String(pctOf(bullets.filter(startsWithActionVerb).length)),
          String(pctOf(bullets.filter(hasQuantifiedMetric).length)),
          roles ? (bullets.length / roles).toFixed(1) : "0.0",
          // thresholds of the rubric and of the advice
          "0", "1", "3", "10", "30", "40", "50", "60", "70", "300", "1,200",
          String(SUMMARY_WORDS.min), String(SUMMARY_WORDS.max),
        ]);
        const typed = [
          c.cv.personal.firstName, c.cv.personal.lastName, c.cv.personal.email, c.cv.personal.phone,
          c.cv.personal.nationality ?? "", c.cv.personal.visaStatus ?? "", c.cv.personal.linkedin,
          ...c.cv.experience.flatMap((e) => [e.company, ...e.bullets]),
          ...c.cv.education.map((e) => e.school),
        ].filter((t) => t.trim().length > 3);
        for (const k of r.checks) {
          for (const text of [k.evidence, k.fix]) {
            for (const n of text.replace(/“[^”]*”/g, "").match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
              assert.ok(allowed.has(n), `${c.id}/${k.id}: "${n}" in "${text}" is not a counted figure or a threshold`);
            }
            assert.ok(!/\b(19|20)\d{2}\b/.test(text.replace(/“[^”]*”/g, "")), `${k.id} states a year`);
            for (const t of typed) assert.ok(!text.includes(t), `${k.id} repeats what the person typed`);
          }
        }
      });

      test("the queue's figures follow the rubric", () => {
        const queue = buildFixQueue(r);
        let earned = r.earned;
        let last = r.total;
        for (const q of queue) {
          const lost = r.checks
            .filter((k) => k.id === q.id || k.waitsFor === q.id)
            .reduce((s, k) => s + (k.max - k.earned), 0);
          assert.equal(q.points, totalFromPoints(r.earned + lost, r.max) - r.total, q.id);
          earned += lost;
          assert.equal(q.projected, totalFromPoints(earned, r.max), q.id);
          assert.ok(q.projected >= last, "projected scores never go down");
          last = q.projected;
        }
        if (queue.length > 0) assert.equal(last, 100, "every lost point is in the queue");
        assert.equal(new Set(queue.map((q) => q.id)).size, queue.length);
      });
    });
  }
});

describe("what each case is for", () => {
  test("clean ATS CV: Gulf fields pass and almost nothing is queued", () => {
    const r = report(byId("clean_ats"));
    for (const id of ["visa", "notice", "nationality"] as const) {
      assert.equal(r.checks.find((k) => k.id === id)!.status, "pass");
    }
    assert.ok(buildFixQueue(r).length <= 2);
  });

  test("two-column file: the layout check fails and says what was found", () => {
    const k = report(byId("two_column")).checks.find((x) => x.id === "layout")!;
    assert.notEqual(k.status, "pass");
    assert.match(k.evidence, /table or as columns/);
    assert.equal(report(byId("clean_ats")).checks.find((x) => x.id === "layout")!.status, "pass");
  });

  test("missing Gulf fields: the three blockers lead the queue, nationality at no points", () => {
    const q = buildFixQueue(report(byId("missing_gulf")));
    assert.deepEqual(q.slice(0, 3).map((x) => x.id), ["visa", "notice", "nationality"]);
    assert.equal(q[2].points, 0);
    for (const x of q.slice(0, 3)) assert.ok(x.why && x.why.length > 40);
    assert.equal(q[q.length - 1].optional, true, "optional fields come last");
  });

  test("nationality moves no score", () => {
    const withIt = byId("clean_ats");
    const without = structuredClone(withIt);
    without.cv.personal.nationality = "";
    assert.equal(report(without).total, report(withIt).total);
    assert.equal(report(without).checks.find((k) => k.id === "nationality")!.status, "fail");
  });

  test("weak bullets: action verbs, figures and skills are one finding each", () => {
    const q = buildFixQueue(report(byId("weak_bullets")));
    for (const id of ["action_verbs", "metrics", "skills", "length"]) {
      assert.equal(q.filter((x) => x.id === id).length, 1, id);
    }
    // The engine's own rows named these twice or more.
    const rows = computeScore(byId("weak_bullets").cv, { mode: "checker", parseSignals: byId("weak_bullets").parseSignals })
      .categories.flatMap((c) => c.issues).filter((i) => i.severity !== "good");
    assert.ok(rows.length > q.length);
  });

  test("fresher: no experience is one fix, and the bullet checks wait for it", () => {
    const r = report(byId("fresher"));
    const waiting = r.checks.filter((k) => k.status === "waiting");
    assert.deepEqual(waiting.map((k) => k.id).sort(), ["action_verbs", "bullet_count", "bullet_length", "dates", "metrics"]);
    for (const k of waiting) assert.equal(k.waitsFor, "experience");
    const q = buildFixQueue(r);
    assert.ok(!q.some((x) => waiting.some((w) => w.id === x.id)));
    assert.equal(q.filter((x) => x.id === "experience").length, 1);
  });

  test("a licence of “None” is not scored and not queued", () => {
    const c = structuredClone(byId("missing_gulf"));
    c.cv.personal.drivingLicense = "None";
    const r = report(c);
    assert.equal(r.checks.find((k) => k.id === "licence")!.status, "na");
    assert.ok(!buildFixQueue(r).some((x) => x.id === "licence"));
  });

  test("builder mode without file signals: file checks are “not checked”, never a pass", () => {
    const r = buildChecks(byId("clean_ats").cv, { mode: "builder" });
    assert.equal(r.checks.find((k) => k.id === "layout")!.status, "na");
    assert.equal(r.checks.find((k) => k.id === "spelling")!.status, "na");
    assert.equal(r.total, computeScore(byId("clean_ats").cv).total);
  });
});
