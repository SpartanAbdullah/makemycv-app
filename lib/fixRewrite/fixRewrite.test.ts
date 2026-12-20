import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  FIX_DISCLOSURE,
  FIX_LIMITS,
  bulletRequest,
  bulletTargets,
  parseFixRequest,
  summaryRequest,
  type FixRequest,
} from "./shared";
import { buildFixPrompt } from "./prompt";
import { declineReason, readFixReply } from "./reply";
import { defaultCvData } from "../store/cvStore";
import type { CvData as _Cv } from "../types/cv";
const createEmptyCv = (): _Cv => JSON.parse(JSON.stringify(defaultCvData));
import type { CvData } from "../types/cv";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

function cvWith(bullets: string[], summary = ""): CvData {
  const cv = createEmptyCv();
  cv.personal = { ...cv.personal, firstName: "Sana", lastName: "Qureshi", email: "sana@example.com", phone: "+971 50 000 0000", headline: "Accountant", summary };
  cv.experience = [
    { ...cv.experience[0], id: "r1", role: "Accountant", company: "Falcon Trading LLC", startDate: "Jan 2021", endDate: "Present", bullets },
  ];
  cv.skills = [{ id: "s1", name: "Excel" }, { id: "s2", name: "VAT returns" }] as CvData["skills"];
  return cv;
}

const reply = (text: string) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });
const bullet = (text: string, kind: "action_verbs" | "metrics" | "bullet_length" | "filler" = "action_verbs"): FixRequest =>
  ({ kind, role: "Accountant", bullet: text });

describe("which bullets a finding is about", () => {
  test("action verbs: only bullets that do not open with one", () => {
    const cv = cvWith(["Responsible for accounts payable for the trading division", "Managed 14 bank accounts every month"]);
    const t = bulletTargets(cv, "action_verbs");
    assert.deepEqual(t.map((x) => x.bulletIndex), [0]);
    assert.equal(t[0].roleId, "r1");
  });
  test("figures: only bullets with no figure; at most the limit", () => {
    const many = Array.from({ length: 12 }, (_, i) => `Prepared the monthly report for branch ${"abcdefghijkl"[i]}`);
    assert.equal(bulletTargets(cvWith(many), "metrics").length, FIX_LIMITS.targets);
    assert.equal(bulletTargets(cvWith(["Reconciled 14 bank accounts every month"]), "metrics").length, 0);
  });
});

describe("what is sent, and what the page says is sent", () => {
  test("a bullet request is the bullet and its job title, nothing else", () => {
    const cv = cvWith(["Responsible for accounts payable"]);
    const req = bulletRequest("action_verbs", bulletTargets(cv, "action_verbs")[0]);
    assert.deepEqual(Object.keys(req).sort(), ["bullet", "kind", "role"]);
    const sent = JSON.stringify(req);
    for (const secret of ["Sana", "Qureshi", "example.com", "+971", "Falcon"]) assert.ok(!sent.includes(secret), secret);
    assert.match(FIX_DISCLOSURE.bullet, /job title/i);
    assert.match(FIX_DISCLOSURE.bullet, /Nothing else from your CV is sent/);
  });
  test("a summary request has no name, contact detail or employer", () => {
    const cv = cvWith(["Reconciled 14 bank accounts"], "Accountant with five years in trading companies.");
    const req = summaryRequest(cv);
    const sent = JSON.stringify(req);
    for (const secret of ["Sana", "Qureshi", "example.com", "+971", "Falcon"]) assert.ok(!sent.includes(secret), secret);
    assert.match(FIX_DISCLOSURE.summary, /summary/i);
    assert.match(FIX_DISCLOSURE.summary, /skill/i);
  });
  test("the parser takes only the known shape, and cuts what is too long", () => {
    assert.equal(parseFixRequest(null), null);
    assert.equal(parseFixRequest({ kind: "skills", bullet: "x" }), null);
    assert.equal(parseFixRequest({ kind: "metrics", role: "A", bullet: "   " }), null);
    const ok = parseFixRequest({ kind: "metrics", role: "A", bullet: "x".repeat(5000), extra: "ignored" });
    assert.ok(ok && ok.kind === "metrics" && ok.bullet.length <= FIX_LIMITS.bulletChars);
    assert.ok(!("extra" in (ok as object)));
  });
  test("the hook posts the request and nothing else, to this route only", () => {
    const hook = read("hooks", "useFixRewrite.ts");
    assert.equal((hook.match(/fetch\(/g) ?? []).length, 1);
    assert.ok(hook.includes('fetch("/api/fix-rewrite"'));
    assert.ok(hook.includes("body: JSON.stringify(request)"));
    assert.ok(!hook.includes("useCvStore"));
  });
  test("nothing is sent before the consent press", () => {
    const ui = read("components", "builder", "FixRewrites.tsx");
    const start = ui.slice(ui.indexOf("const start = "), ui.indexOf("/** Replace the line"));
    assert.ok(start.indexOf("hasConsent()") < start.indexOf("run(item)"), "consent is checked before the call");
    assert.ok(ui.includes("FIX_DISCLOSURE[which]"));
  });
});

describe("the prompt", () => {
  test("the person's text goes in as data, and the reply contract is stated", () => {
    const p = buildFixPrompt(bullet("Responsible for accounts payable"));
    assert.ok(p.user.includes("Responsible for accounts payable"));
    assert.match(p.system, /"rewrite"/);
    assert.match(p.system, /never|do not/i);
  });
  test("a blank for a figure is offered only where a figure is the finding", () => {
    assert.ok(buildFixPrompt(bullet("Prepared reports", "metrics")).user.includes("{{number}}") || buildFixPrompt(bullet("Prepared reports", "metrics")).system.includes("{{number}}"));
  });
});

describe("the checks on a reply", () => {
  const src = "Responsible for accounts payable and vendor payments";
  test("a plain rewording is kept", () => {
    const r = readFixReply(reply('{"rewrite":"Processed accounts payable and vendor payments"}'), bullet(src));
    assert.deepEqual(r, { kind: "rewrite", text: "Processed accounts payable and vendor payments" });
  });
  test("an empty rewrite is an honest no", () => {
    assert.equal(readFixReply(reply('{"rewrite":""}'), bullet(src)).kind, "declined");
  });
  test("prose that is not JSON is unusable, so it is asked once more", () => {
    assert.equal(readFixReply(reply("Sure! Here is a better bullet."), bullet(src)).kind, "unusable");
    assert.equal(readFixReply(null, bullet(src)).kind, "unusable");
  });
  test("an invented figure is refused", () => {
    assert.ok(declineReason("Processed 120 vendor payments a month in accounts payable", bullet(src, "metrics")));
  });
  test("a blank is allowed for the figures finding, and only there", () => {
    assert.equal(declineReason("Processed {{number}} vendor payments a month in accounts payable", bullet(src, "metrics")), null);
    assert.ok(declineReason("Processed {{number}} vendor payments a month in accounts payable", bullet(src, "action_verbs")));
  });
  test("a stronger claim is refused", () => {
    assert.ok(declineReason("Managed accounts payable and vendor payments", bullet(src)));
  });
  test("an invented employer, tool or date is refused", () => {
    assert.ok(declineReason("Processed accounts payable and vendor payments at Emaar", bullet(src)));
    assert.ok(declineReason("Processed accounts payable and vendor payments in SAP", bullet(src)));
    assert.ok(declineReason("Processed accounts payable and vendor payments since March", bullet(src)));
  });
  test("the same sentence again is not offered", () => {
    assert.ok(declineReason("Responsible for the accounts payable and vendor payments", bullet(src)));
  });
  test("a summary may use the job titles and skills that were sent, and nothing else", () => {
    const cv = cvWith(["Reconciled 14 bank accounts"], "I am hard working person looking for good opportunity in accounts.");
    const req = summaryRequest(cv);
    assert.equal(declineReason("Accountant with experience in VAT returns and Excel, looking for an accounts role.", req), null);
    assert.ok(declineReason("Accountant with 8 years of experience in VAT returns.", req));
    assert.ok(declineReason("Accountant at Falcon Trading with experience in Oracle.", req));
  });
});

describe("the route", () => {
  const route = read("app", "api", "fix-rewrite", "route.ts");
  test("every call is logged through callAnthropic under its own label", () => {
    assert.ok(route.includes('callAnthropic("fix_rewrite"'));
    assert.ok(!route.includes("api.anthropic.com"));
  });
  test("a refusal is a 422 the page shows in plain ink, and a limit is a 429", () => {
    assert.ok(route.includes("status: 422"));
    assert.ok(route.includes("status: 429"));
    assert.ok(route.includes("takeSpendUnits("));
  });
  test("off unless the switch is on: no button, and the route answers 404 before anything else", () => {
    assert.ok(read("lib", "config", "aiFixes.ts").includes('process.env.NEXT_PUBLIC_AI_FIXES === "1"'));
    const post = route.slice(route.indexOf("export async function POST"));
    assert.ok(post.indexOf("if (!AI_FIXES_ON) return NextResponse.json") < post.indexOf("ANTHROPIC_API_KEY"));
    assert.ok(read("components", "builder", "FixQueuePanel.tsx").includes("{AI_FIXES_ON && open && current && isFixKind(current.id) && ("));
  });
  test("it logs failures by kind only, never the text", () => {
    assert.ok(!/console\.(log|error|warn)/.test(route));
  });
});
