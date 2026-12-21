import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { TIP_SOURCES, tips } from "./tips";

describe("tips: a citation is a link or nothing", () => {
  test("every citation is one of the listed pages, on https", () => {
    const listed = Object.values(TIP_SOURCES);
    for (const t of tips) {
      if (!t.citation) continue;
      assert.ok(listed.some((s) => s === t.citation), t.id);
      assert.match(t.citation.url, /^https:\/\/[a-z0-9.-]+\//, t.id);
      assert.ok(t.citation.label.length > 8, t.id);
    }
    assert.equal(tips.filter((t) => t.citation).length, 5);
  });

  test("the card prints a citation as a link that opens safely", () => {
    const card = fs.readFileSync(path.join(process.cwd(), "components", "builder", "TodaysTipCard.tsx"), "utf8");
    assert.match(card, /href=\{tip\.citation\.url\}/);
    assert.match(card, /rel="noopener noreferrer"/);
  });

  test("nothing is attributed to our own observation or to a source with no page", () => {
    for (const t of tips) {
      const words = `${t.quote} ${t.citation?.label ?? ""}`;
      assert.doesNotMatch(words, /\bour (review|research|reviews|data)\b|hands-on reviews|MakeMyCV/i, t.id);
      assert.doesNotMatch(words, /\b(Bayt|Naukrigulf|LinkedIn|Jobscan|Workable|ILO)\b.*\b(survey|panel|benchmark|report|trends|brief)\b/i, t.id);
    }
  });

  test("a tip without a source states no measured fact about recruiters or software", () => {
    const measured = /\b\d+(\.\d+)? (seconds?|percent)\b|\d+%|\bcallbacks?\b|\bpenalis|\bstudy\b|\bsurvey\b|\bon average\b|\bmost (UAE|recruiters|employers|applicant)/i;
    for (const t of tips) {
      if (t.citation) continue;
      assert.doesNotMatch(t.quote, measured, t.id);
      assert.doesNotMatch(t.quote, /\b(recruiters|shortlists|employers) (scan|filter|search|read|dial|skip)\b/i, t.id);
    }
  });

  test("every tip keeps its id (the rotation and the step pools depend on them)", () => {
    assert.equal(tips.length, 36);
    assert.equal(new Set(tips.map((t) => t.id)).size, 36);
  });
});
