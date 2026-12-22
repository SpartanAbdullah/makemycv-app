/**
 * Tests for the tailoring reply reader (lib/tailor/reply.ts): the three kinds
 * of reply, and every rule a plan has to satisfy whatever the model wrote.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { planChangesCv, readTailorReply, type TailorReply } from "./reply";
import { TAILOR_LIMITS, clipText, type TailorRequest } from "./payload";

const request: TailorRequest = {
  jobText: "Senior Accountant for a Dubai trading group. IFRS reporting, VAT returns, SAP, ACCA preferred.",
  cv: {
    headline: "Accountant",
    summary: "Accountant with 6 years in UAE trading companies, covering month-end close and VAT.",
    roles: [
      {
        id: "r1",
        title: "Accountant",
        company: "Example Trading LLC",
        period: "Jan 2021 – Present",
        bullets: [
          "Prepared monthly accounts for 4 group companies.",
          "",
          "Filed quarterly VAT returns and handled supplier queries in Tally.",
          "y".repeat(TAILOR_LIMITS.bulletChars),
        ],
      },
      {
        id: "r2",
        title: "Junior Accountant",
        company: "Sample Foods LLC",
        period: "2018 – 2020",
        bullets: ["Reconciled 12 bank accounts each month."],
      },
    ],
    skills: ["Bank Reconciliation", "VAT", "Tally", "Month-end Close"],
    certifications: [],
    visaStatus: "Employment visa",
    availability: "30 days notice",
  },
};

const reply = (body: unknown, stop_reason = "end_turn") => ({
  stop_reason,
  content: [{ type: "text", text: typeof body === "string" ? body : JSON.stringify(body) }],
});

type Plan = Extract<TailorReply, { kind: "plan" }>;
function plan(body: unknown, req: TailorRequest = request): Plan {
  const out = readTailorReply(reply(body), req);
  assert.equal(out.kind, "plan");
  return out as Plan;
}

const bullet = (roleId: string, index: number, text: string) => ({ roleId, index, text });
const only = (...bullets: unknown[]) => ({ summary: null, bullets, skillOrder: [], missing: [] });

describe("the three kinds of reply", () => {
  test("a clean plan is read", () => {
    const out = plan({
      summary: "Accountant with 6 years in UAE trading companies, covering VAT returns and month-end close.",
      bullets: [bullet("r1", 0, "Prepared monthly management accounts for 4 group companies.")],
      skillOrder: ["VAT", "Month-end Close", "Bank Reconciliation", "Tally"],
      missing: ["IFRS", "SAP"],
    });
    assert.equal(out.plan.summary, "Accountant with 6 years in UAE trading companies, covering VAT returns and month-end close.");
    assert.deepEqual(out.plan.bullets, [
      {
        roleId: "r1",
        index: 0,
        original: "Prepared monthly accounts for 4 group companies.",
        text: "Prepared monthly management accounts for 4 group companies.",
      },
    ]);
    assert.deepEqual(out.plan.skillOrder, ["VAT", "Month-end Close", "Bank Reconciliation", "Tally"]);
    assert.deepEqual(out.plan.missing, ["IFRS", "SAP"]);
    assert.equal(out.dropped.bullets.total, 0);
    assert.deepEqual(out.dropped.summary, []);
    assert.equal(planChangesCv(out.plan, request), true);
  });

  test("a fenced reply is still read, and a thinking block before it is skipped", () => {
    const body = JSON.stringify(only(bullet("r2", 0, "Reconciled 12 bank accounts every month.")));
    const out = readTailorReply(
      {
        stop_reason: "end_turn",
        content: [
          { type: "thinking", thinking: "", signature: "sig" },
          { type: "text", text: "```json\n" + body + "\n```" },
        ],
      },
      request,
    );
    assert.equal(out.kind, "plan");
    assert.equal((out as Plan).plan.bullets.length, 1);
  });

  test("a refusal is a decline, not a fault", () => {
    assert.deepEqual(readTailorReply({ stop_reason: "refusal", content: [] }, request), { kind: "declined" });
  });

  test("a reply that proposes nothing at all is a decline", () => {
    assert.deepEqual(readTailorReply(reply(only()), request), { kind: "declined" });
    // Echoing the skills back in the same order proposes nothing either.
    assert.deepEqual(
      readTailorReply(reply({ summary: null, bullets: [], skillOrder: request.cv.skills, missing: [] }), request),
      { kind: "declined" },
    );
  });

  test("a mismatch that only lists what is missing is a plan that changes nothing", () => {
    const out = plan({ summary: null, bullets: [], skillOrder: request.cv.skills, missing: ["Python", "AWS"] });
    assert.deepEqual(out.plan.missing, ["Python", "AWS"]);
    assert.equal(planChangesCv(out.plan, request), false);
  });

  test("a cut-off reply, prose, an empty reply and a wrong shape are unusable", () => {
    const cut = '{"summary": null, "bullets": [{"roleId": "r1", "index": 0, "text": "Prepared monthly"}, {"roleId": "r1", "ind';
    assert.deepEqual(readTailorReply(reply(cut, "max_tokens"), request), { kind: "unusable" });
    assert.deepEqual(readTailorReply(reply('{"summary": "Accountant with', "max_tokens"), request), { kind: "unusable" });
    assert.deepEqual(readTailorReply(reply("I could not find anything to change."), request), { kind: "unusable" });
    assert.deepEqual(readTailorReply(reply(""), request), { kind: "unusable" });
    assert.deepEqual(readTailorReply(reply("[]"), request), { kind: "unusable" });
    assert.deepEqual(readTailorReply(reply({ note: "nothing" }), request), { kind: "unusable" });
    assert.deepEqual(readTailorReply(null, request), { kind: "unusable" });
  });
});

describe("a bullet rewrite must point at a real bullet and change it", () => {
  test("an unknown role id is dropped", () => {
    const out = plan(only(bullet("nope", 0, "Prepared accounts."), bullet("r2", 0, "Reconciled 12 bank accounts every month.")));
    assert.equal(out.plan.bullets.length, 1);
    assert.equal(out.plan.bullets[0].roleId, "r2");
    assert.equal(out.dropped.bullets.invalid, 1);
    assert.equal(out.dropped.bullets.total, 1);
  });

  test("an index past the end, a negative one and a fraction are dropped: nothing is appended", () => {
    const out = plan(only(bullet("r2", 1, "Closed the books early."), bullet("r2", -1, "x"), bullet("r2", 0.5, "x")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.invalid, 3);
  });

  test("a blank bullet is never filled in", () => {
    const out = plan(only(bullet("r1", 1, "Led the finance team.")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.invalid, 1);
  });

  test("a bullet that was cut at the limit is not rewritten", () => {
    const out = plan(only(bullet("r1", 3, "A tidy short version.")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.invalid, 1);
  });

  test("a second rewrite of the same bullet, junk entries and blank text are dropped", () => {
    const out = plan(
      only(
        bullet("r2", 0, "Reconciled 12 bank accounts every month."),
        bullet("r2", 0, "Reconciled 12 bank accounts monthly, on time."),
        "not an entry",
        { roleId: "r2", index: 0 },
        bullet("r1", 0, "   "),
      ),
    );
    assert.equal(out.plan.bullets.length, 1);
    assert.equal(out.dropped.bullets.invalid, 4);
  });

  test("a rewrite identical to the original is dropped as unchanged", () => {
    const out = plan(only(bullet("r2", 0, "  Reconciled 12 bank accounts   each month. ")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.unchanged, 1);
  });

  test("600 characters is kept and 601 is dropped", () => {
    const base = "Reconciled 12 bank accounts each month ";
    const at = base + "a".repeat(TAILOR_LIMITS.replyBulletChars - base.length);
    assert.equal(at.length, 600);
    assert.equal(plan(only(bullet("r2", 0, at))).plan.bullets.length, 1);
    const over = plan(only(bullet("r2", 0, at + "a")));
    assert.equal(over.plan.bullets.length, 0);
    assert.equal(over.dropped.bullets.tooLong, 1);
  });
});

describe("numbers guard", () => {
  test("a figure the role's bullets do not have drops the rewrite", () => {
    const out = plan(only(bullet("r1", 0, "Prepared monthly accounts for 4 group companies, cutting close time by 30%.")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.numbers, 1);
  });

  test("a figure from another bullet of the same role is allowed; from another role it is not", () => {
    const sameRole = plan(only(bullet("r1", 2, "Filed quarterly VAT returns for 4 group companies and handled supplier queries in Tally.")));
    assert.equal(sameRole.plan.bullets.length, 1);
    const otherRole = plan(only(bullet("r1", 0, "Prepared monthly accounts for 4 group companies and reconciled 12 bank accounts.")));
    assert.equal(otherRole.plan.bullets.length, 0);
    assert.equal(otherRole.dropped.bullets.numbers, 1);
  });

  test("a placeholder is allowed, and every spelling of it becomes {{number}}", () => {
    const out = plan(only(bullet("r1", 2, "Filed quarterly VAT returns and resolved [X] supplier queries a month in Tally.")));
    assert.equal(out.plan.bullets[0].text, "Filed quarterly VAT returns and resolved {{number}} supplier queries a month in Tally.");
  });

  test("a rewrite that loses a figure the bullet had is dropped", () => {
    const out = plan(only(bullet("r1", 0, "Prepared monthly accounts for the group companies.")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.lostNumbers, 1);
    assert.equal(out.dropped.bullets.numbers, 0);
  });

  test("a summary at the sent limit is left alone: the page could not put a rewrite in, so nobody may pay for one", () => {
    const long = { ...request, cv: { ...request.cv, summary: request.cv.summary.padEnd(TAILOR_LIMITS.summaryChars, " Month-end close and VAT.") } };
    assert.equal(long.cv.summary.length, TAILOR_LIMITS.summaryChars);
    const out = plan({ summary: "Accountant with 6 years in UAE trading companies, covering VAT returns and month-end close.", bullets: [], skillOrder: [], missing: ["ACCA"] }, long);
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, ["invalid"]);
    assert.equal(planChangesCv(out.plan, long), false);
  });

  test("…also when the cut fell on a space, for a summary and for a bullet, through both clips", () => {
    const long = "Accountant with VAT. ".repeat(80);
    for (const pad of [0, 1, 2, 3, 4]) {
      const text = "x".repeat(pad) + long;
      const twice = (max: number) => clipText(clipText(text, max), max);
      const req = { ...request, cv: { ...request.cv, summary: twice(TAILOR_LIMITS.summaryChars), roles: [{ ...request.cv.roles[0], bullets: [twice(TAILOR_LIMITS.bulletChars)] }] } };
      const out = plan({ summary: "Accountant who covers VAT and month-end close.", bullets: [bullet("r1", 0, "Prepared VAT returns.")], skillOrder: [], missing: ["ACCA"] }, req);
      assert.deepEqual([out.plan.summary, out.plan.bullets, planChangesCv(out.plan, req)], [null, [], false]);
    }
  });

  test("a summary that loses the years of experience is dropped", () => {
    const out = plan({ summary: "Accountant with experience in UAE trading companies, covering VAT and month-end close.", bullets: [], skillOrder: [], missing: [] });
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, ["lostNumbers"]);
  });

  test("the summary is checked against the whole excerpt", () => {
    const ok = plan({ summary: "Accountant with 6 years in UAE trading companies; reconciles 12 bank accounts a month.", bullets: [], skillOrder: [], missing: [] });
    assert.ok(ok.plan.summary);
    const bad = plan({ summary: "Accountant with 8 years in UAE trading companies.", bullets: [], skillOrder: [], missing: [] });
    assert.equal(bad.plan.summary, null);
    // 6 became 8: one figure invented, one lost.
    assert.deepEqual(bad.dropped.summary, ["numbers", "lostNumbers"]);
  });
});

describe("product guard", () => {
  test("a product the excerpt does not name drops the rewrite", () => {
    const out = plan(only(bullet("r1", 0, "Prepared monthly accounts for 4 group companies in SAP.")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.products, 1);
    assert.equal(out.dropped.bullets.numbers, 0);
    assert.equal(out.dropped.bullets.lostNumbers, 0);
  });

  test("a product named anywhere in the excerpt is allowed", () => {
    const out = plan(only(bullet("r1", 0, "Prepared monthly accounts for 4 group companies in Tally.")));
    assert.equal(out.plan.bullets.length, 1);
  });

  test("the summary may not name one either", () => {
    const out = plan({ summary: "Accountant with 6 years in UAE trading companies, working in SAP and Excel.", bullets: [], skillOrder: [], missing: [] });
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, ["products"]);
  });
});

describe("credential guard", () => {
  test("a credential the excerpt does not have drops the rewrite", () => {
    const out = plan(only(bullet("r1", 0, "Prepared monthly accounts for 4 group companies as an ACCA member.")));
    assert.equal(out.plan.bullets.length, 0);
    assert.equal(out.dropped.bullets.credentials, 1);
  });

  test("a claim word with no credential named drops it too", () => {
    const out = plan({ summary: "Certified accountant with 6 years in UAE trading companies.", bullets: [], skillOrder: [], missing: [] });
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, ["credentials"]);
  });

  test("a credential the CV lists may be named, and called a certification", () => {
    const withCert: TailorRequest = { ...request, cv: { ...request.cv, certifications: ["ACCA"] } };
    const out = plan(
      { summary: "ACCA-certified accountant with 6 years in UAE trading companies.", bullets: [], skillOrder: [], missing: [] },
      withCert,
    );
    assert.equal(out.plan.summary, "ACCA-certified accountant with 6 years in UAE trading companies.");
  });

  test("a rewrite that breaks several rules is counted once in the total and once per guard", () => {
    const out = plan(only(bullet("r1", 0, "PMP-certified accountant who led 9 staff in SAP.")));
    assert.deepEqual(out.dropped.bullets, {
      total: 1, invalid: 0, unchanged: 0, cosmetic: 0, tooLong: 0,
      numbers: 1, lostNumbers: 1, products: 1, credentials: 1, strongerClaim: 1,
    });
  });

  // The two weak spots seen on production, 2026-12-05 and 2026-12-06.
  test("a rewrite that puts the candidate in charge is dropped", () => {
    const out = plan(only(bullet("r1", 2, "Managed quarterly VAT returns and supplier queries in Tally.")));
    assert.deepEqual(out.plan.bullets, []);
    assert.equal(out.dropped.bullets.strongerClaim, 1);
    assert.equal(out.dropped.bullets.total, 1);
  });

  test("the same bullet with a plain verb is kept", () => {
    const out = plan(only(bullet("r1", 2, "Filed quarterly VAT returns on time and handled supplier queries in Tally.")));
    assert.equal(out.plan.bullets.length, 1);
    assert.equal(out.dropped.bullets.total, 0);
  });

  test("a rewrite that only changes a word's form or a helping word is dropped as cosmetic", () => {
    const tense = plan(only(bullet("r2", 0, "Reconcile 12 bank accounts each month.")));
    assert.deepEqual(tense.plan.bullets, []);
    assert.equal(tense.dropped.bullets.cosmetic, 1);
    assert.equal(tense.dropped.bullets.total, 1);
    // Exclusive with the guards: it never reaches them.
    assert.equal(tense.dropped.bullets.strongerClaim, 0);
  });

  test("the summary may use a word of charge that a bullet backs, and no other", () => {
    const req: TailorRequest = {
      ...request,
      cv: {
        ...request.cv,
        roles: [
          { ...request.cv.roles[0], bullets: ["Managed the month-end close for 4 group companies."] },
          request.cv.roles[1],
        ],
      },
    };
    const backed = "Accountant with 6 years in UAE trading companies who manages the month-end close and VAT.";
    assert.equal(plan({ summary: backed, bullets: [], skillOrder: [], missing: [] }, req).plan.summary, backed);
    const unbacked = plan({ summary: backed, bullets: [], skillOrder: [], missing: [] });
    assert.equal(unbacked.plan.summary, null);
    assert.deepEqual(unbacked.dropped.summary, ["strongerClaim"]);
  });

  test("a summary that only changes a word's form is dropped as cosmetic", () => {
    const out = plan({
      summary: "Accountants with 6 years in UAE trading company, cover the month-end close and VAT",
      bullets: [],
      skillOrder: [],
      missing: [],
    });
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, ["cosmetic"]);
  });
});

describe("summary", () => {
  test("null and blank mean leave it alone", () => {
    const out = plan({ summary: "   ", bullets: [], skillOrder: [], missing: ["IFRS"] });
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, []);
  });

  test("a CV with no summary does not get one written for it", () => {
    const noSummary: TailorRequest = { ...request, cv: { ...request.cv, summary: "" } };
    const out = plan({ summary: "Accountant in UAE trading companies.", bullets: [], skillOrder: [], missing: [] }, noSummary);
    assert.equal(out.plan.summary, null);
    assert.deepEqual(out.dropped.summary, ["invalid"]);
  });

  test("the same summary back is unchanged, and an over-long one is dropped", () => {
    const same = plan({ summary: request.cv.summary, bullets: [], skillOrder: [], missing: ["IFRS"] });
    assert.deepEqual(same.dropped.summary, ["unchanged"]);
    const long = plan({ summary: "Accountant. " + "a".repeat(TAILOR_LIMITS.replySummaryChars), bullets: [], skillOrder: [], missing: [] });
    assert.deepEqual(long.dropped.summary, ["tooLong"]);
  });
});

describe("skillOrder is the CV's own skills and nothing else", () => {
  test("unknown names are dropped and skills left out are appended in their original order", () => {
    const out = plan({ summary: null, bullets: [], skillOrder: ["vat", "SAP", "IFRS", "Tally", "VAT"], missing: [] });
    assert.deepEqual(out.plan.skillOrder, ["VAT", "Tally", "Bank Reconciliation", "Month-end Close"]);
    assert.equal(out.dropped.skills, 3); // SAP, IFRS, and the repeated VAT
  });

  test("a missing or malformed list leaves the order as it is", () => {
    const out = plan({ summary: null, bullets: [], skillOrder: "VAT", missing: ["IFRS"] });
    assert.deepEqual(out.plan.skillOrder, request.cv.skills);
  });
});

describe("missing is a short list to read", () => {
  test("capped at 12 short, distinct terms", () => {
    const many = Array.from({ length: 20 }, (_, i) => `Requirement ${i}`);
    const out = plan({ summary: null, bullets: [], skillOrder: [], missing: ["IFRS", "ifrs", 7, "x".repeat(61), ...many] });
    assert.equal(out.plan.missing.length, TAILOR_LIMITS.missing);
    assert.equal(out.plan.missing[0], "IFRS");
    assert.equal(out.plan.missing.includes("ifrs"), false);
    assert.equal(out.dropped.missing, 3 + (20 - 11));
  });

  test("a term the excerpt already contains word for word is not called missing", () => {
    const out = plan({ summary: null, bullets: [], skillOrder: [], missing: ["VAT", "Tally", "IFRS"] });
    assert.deepEqual(out.plan.missing, ["IFRS"]);
    assert.equal(out.dropped.missing, 2);
  });

  test("a degree, a language and the driving licence are not called missing: the excerpt never had them", () => {
    const out = plan({
      summary: null,
      bullets: [],
      skillOrder: [],
      missing: ["BSc Nursing", "Bachelor's degree in accounting", "Arabic", "Fluent English", "Valid UAE driving licence", "IFRS", "Master data management"],
    });
    assert.deepEqual(out.plan.missing, ["IFRS", "Master data management"]);
    assert.equal(out.dropped.missing, 5);
  });

  test("a missing credential stays in the list and never reaches the summary or a bullet", () => {
    const out = plan({
      summary: "Accountant with 6 years in UAE trading companies, ACCA preferred.",
      bullets: [],
      skillOrder: [],
      missing: ["ACCA"],
    });
    assert.deepEqual(out.plan.missing, ["ACCA"]);
    assert.equal(out.plan.summary, null);
  });
});
