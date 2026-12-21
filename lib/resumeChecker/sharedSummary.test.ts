import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { decodeShared, encodeShared, readSharedHash, sharedCounts, sharedMessage, sharedPath } from "./sharedSummary";
import { CHECK_IDS, buildChecks } from "./checks";
import { CORPUS } from "./corpus";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("a shared summary holds a score and one letter per check, and nothing else", () => {
  for (const c of CORPUS) {
    test(`${c.id}: round trip, and no word of the CV`, () => {
      const report = buildChecks(c.cv, { mode: "checker", parseSignals: c.parseSignals });
      const encoded = encodeShared(report);
      assert.match(encoded, new RegExp(`^1\\.${report.total}\\.[pafnw]{${CHECK_IDS.length}}$`));
      const back = decodeShared(encoded)!;
      assert.equal(back.total, report.total);
      for (const check of report.checks) assert.equal(back.statuses[check.id], check.status, check.id);
      const counts = sharedCounts(back);
      assert.equal(counts.pass, report.checks.filter((x) => x.status === "pass").length);
      assert.equal(counts.toFix, report.checks.filter((x) => x.status === "fail" || x.status === "partial").length);
      // Nothing of the person: not a name, an address, an employer or a job title.
      const personal = [c.cv.personal.firstName, c.cv.personal.lastName, c.cv.personal.email, c.cv.personal.phone, ...c.cv.experience.flatMap((e) => [e.company, e.role])].filter((x): x is string => Boolean(x && x.length > 2));
      for (const word of personal) assert.ok(!encoded.toLowerCase().includes(word.toLowerCase()), word);
      assert.ok(encoded.length < 40);
    });
  }
  test("the link is a fragment on a fixed page, with no report id", () => {
    const p = sharedPath("1.67.pp");
    assert.equal(p, "/resume-checker/shared#r=1.67.pp");
    assert.ok(!p.includes("?"));
  });
  test("anything that is not a summary reads as nothing", () => {
    const good = `1.67.${"p".repeat(CHECK_IDS.length)}`;
    assert.ok(decodeShared(good));
    for (const bad of ["", null, undefined, "2.67." + "p".repeat(CHECK_IDS.length), "1.101." + "p".repeat(CHECK_IDS.length), "1.67.ppp", "1.67." + "x".repeat(CHECK_IDS.length), good + "<script>", "1.-5." + "p".repeat(CHECK_IDS.length)]) {
      assert.equal(decodeShared(bad as string), null, String(bad));
    }
    assert.ok(readSharedHash(`#r=${good}`));
    assert.ok(readSharedHash(`#x=1&r=${good}`));
    assert.equal(readSharedHash("#report=abc"), null);
    assert.equal(readSharedHash(""), null);
  });
  test("the words that go with the link promise nothing", () => {
    const m = sharedMessage(67);
    assert.ok(m.includes("67 out of 100") && m.includes("not my CV"));
    assert.ok(!/%|hired|guarantee|interview/i.test(m));
  });
});

describe("the screens keep the promise", () => {
  const card = read("components", "resume-checker", "ShareWithoutCv.tsx");
  const view = read("components", "resume-checker", "SharedSummaryView.tsx");
  const page = read("app", "resume-checker", "shared", "page.tsx");
  const report = read("app", "resume-checker", "report", "[reportId]", "page.tsx");
  test("both are off unless switched on", () => {
    assert.ok(page.includes("if (!CHECKER_SHARE_ON) notFound();"));
    assert.ok(report.includes("{CHECKER_SHARE_ON && ("));
  });
  test("neither screen makes a network call; the shared page fetches no report", () => {
    assert.ok(!card.includes("fetch(") && !view.includes("fetch("));
    assert.ok(!view.includes("reportId") && !page.includes("getReport"));
  });
  test("the shared page shows labels and statuses, never an evidence sentence", () => {
    assert.ok(!view.includes("evidence") && !view.includes(".fix"));
  });
  test("the card says what the link shows before it is shared", () => {
    assert.ok(card.includes("It does not show your name, your contact details or any text from your CV"));
    assert.ok(card.includes("It does show which checks are not met"));
  });
  test("there is no email-a-report: no box, no switch, no field (owner, 21 Dec 2026)", () => {
    const config = read("lib", "config", "checkerShare.ts");
    const env = read(".env.example");
    const events = read("lib", "analyticsEvents.ts");
    assert.ok(!config.includes("REPORT_EMAIL_ON") && !env.includes("NEXT_PUBLIC_REPORT_EMAIL"));
    for (const src of [card, view, report]) {
      assert.ok(!/REPORT_EMAIL|ReportEmailLater|type="email"|Email me this report|Email it to me/.test(src));
    }
    assert.ok(!events.includes("email_interest"));
  });
  test("the shared score is called self-reported, never verified or confirmed", () => {
    assert.ok(view.includes("Self-reported ATS score"));
    assert.ok(view.includes("MakeMyCV stores nothing about it and cannot"));
    assert.ok(view.includes("Anyone can make a link like this with any score."));
    assert.ok(page.includes('title: "A self-reported ATS score"'));
    assert.ok(card.includes("The page it opens is labelled self-reported"));
    for (const src of [card, view, page]) assert.ok(!/\bverified\b|\bcertified\b|\bofficial\b/i.test(src));
  });
  test("one way to share: the old Share report button gives way when the switch is on", () => {
    assert.equal((report.match(/<ShareButton \/>/g) ?? []).length, 1);
    assert.ok(report.includes("{!CHECKER_SHARE_ON && <ShareButton />}"));
  });
  test("a word that is not on the list is not sent", () => {
    const events = read("lib", "analyticsEvents.ts");
    assert.ok(events.includes("if (!(REPORT_SHARE_ACTIONS as readonly string[]).includes(action)) return;"));
    const body = events.slice(events.indexOf("export function trackReportShare"));
    assert.ok(body.slice(0, body.indexOf("\n}")).includes('track("report_share_action", { action });'));
  });
  test("the report PDF is a report, not a CV export", () => {
    assert.ok(card.includes('triggerBlobDownload(blob, "ATS-report.pdf")'));
    assert.ok(!card.includes("recordCvExport"));
  });
  test("analytics: one closed-list word, nothing else", () => {
    for (const src of [card, view]) {
      const calls = src.match(/trackReportShare\([^)]*\)/g) ?? [];
      assert.ok(calls.length > 0);
      for (const c of calls) assert.ok(/^trackReportShare\((summary \? "shared_page_viewed" : "shared_page_invalid"|"[a-z_]+")\)$/.test(c), c);
    }
  });
});
