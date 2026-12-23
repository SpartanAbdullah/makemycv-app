/**
 * Source contract for /api/tailor (app/api/tailor/route.ts) and the flag in
 * front of its UI. The route cannot be run from a unit test (it needs a key
 * and a model), so these pin the things a later edit must not lose quietly:
 * its own model and price, its own rate-limit windows, validation before
 * spend, and that neither the CV nor the job ad is stored or logged.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { CLAUDE_MODEL, TAILOR_EFFORT, TAILOR_MAX_TOKENS, TAILOR_MODEL } from "../server/anthropic";
import { NOTHING_TO_CHANGE } from "./outcome";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const route = read("app", "api", "tailor", "route.ts");
// Comments describe what the code must not do; only the code is checked.
const code = route.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("/api/tailor", () => {
  test("its own model, at low effort, priced apart from the Haiku routes", () => {
    assert.equal(TAILOR_MODEL, "claude-sonnet-5-5");
    assert.equal(TAILOR_EFFORT, "low");
    assert.equal(TAILOR_MAX_TOKENS, 4096);
    assert.notEqual(TAILOR_MODEL, CLAUDE_MODEL);
    assert.match(code, /model: TAILOR_MODEL/);
    assert.match(code, /max_tokens: TAILOR_MAX_TOKENS/);
    assert.match(code, /output_config: \{ effort: TAILOR_EFFORT \}/);
    assert.doesNotMatch(code, /CLAUDE_MODEL/);
    // The 5.5 models answer 400 to these.
    assert.doesNotMatch(code, /temperature|top_p|top_k/);
  });

  test("its own per-IP windows: 6 a day, 2 a minute", () => {
    assert.match(code, /slidingWindow\(6, "24 h"\)[\s\S]{0,80}prefix: "mmcv_tailor_daily"/);
    assert.match(code, /slidingWindow\(2, "60 s"\)[\s\S]{0,80}prefix: "mmcv_tailor_burst"/);
  });

  test("the order: flag, key, per-IP limit, validation, spend, model", () => {
    const at = (needle: string) => {
      const i = code.indexOf(needle);
      assert.ok(i > 0, `route must contain ${needle}`);
      return i;
    };
    const order = [
      // Switched off, the route is not there at all.
      at('if (!APPLICATION_PACK_ON) return NextResponse.json({ error: "Not found" }, { status: 404 });'),
      at("process.env.ANTHROPIC_API_KEY"),
      at("checkRateLimit(ip, opts.paid ? paidLimits : limits)"),
      at("parseTailorRequest(body)"),
      at("takePackCall(opts.paid)"),
      at("askWithOneRetry<Attempt>("),
    ];
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
  });

  test("every call is charged, the retry included", () => {
    assert.equal((code.match(/takePackCall\(opts\.paid\)/g) ?? []).length, 2);
  });

  test("a plan that changes nothing is marked, so nobody pays for \"nothing to change\"", () => {
    assert.match(code, /if \(KARAK_CREDITS_ON && !planChangesCv\(attempt\.plan, req\)\) answer\.headers\.set\(NOT_CHARGED_HEADER, "1"\);/);
    const gateHttp = fs.readFileSync(path.join(process.cwd(), "lib", "server", "gateHttp.ts"), "utf8").replace(/\r\n/g, "\n");
    assert.match(gateHttp, /if \(res\.status !== 200 \|\| notCharged\) \{\s*const back = await giveBack\(route, ticket\);/);
    // "This used no credits" is said only when they really went back; a give-back that failed is said, and the owner is told.
    assert.match(gateHttp, /res\.headers\.set\("x-credits-used", notCharged && back \? "none" : ticket\.kind\);/);
    assert.match(gateHttp, /if \(!back && ticket\.kind === "paid" && res\.status !== 200\) return notGivenBack\(\);/);
    assert.match(gateHttp, /if \(err instanceof NotGivenBackError\) \{[\s\S]{0,160}return notGivenBack\(\);/);
    assert.match(gateHttp, /if \(ticket\.kind === "paid"\) await alertOwner\("not_given_back", null\);/);
    assert.match(gateHttp, /res\.headers\.delete\(NOT_CHARGED_HEADER\);/);
  });

  test("the pack never draws on the budget the free AI tools share", () => {
    assert.doesNotMatch(code, /takeSpendUnits/);
  });

  test("nothing is stored and neither text is logged", () => {
    assert.doesNotMatch(code, /@vercel\/kv|\bkv\./, "the route must not write to KV itself");
    assert.doesNotMatch(code, /console\.(log|info|warn|error|debug)/, "failures go through logAiFailure only");
    // logAiFailure is given the route, a kind and at most an Error: never the request.
    for (const call of code.match(/logAiFailure\([^;]*\);/g) ?? []) {
      assert.doesNotMatch(call, /\breq\b|\bbody\b|jobText|\.cv\b/, call);
    }
  });

  test("a decline is a 422 the hook can tell from a fault; the upstream text never reaches the browser", () => {
    assert.match(code, /error: NOTHING_TO_CHANGE/);
    assert.match(code, /status: 422/);
    assert.equal(NOTHING_TO_CHANGE, "nothing_to_change");
    assert.match(read("hooks", "useTailorPlan.ts"), /res\.status === 422 && data\?\.error === NOTHING_TO_CHANGE/);
    // errText is only ever handed to the log.
    for (const line of code.split("\n").filter((l) => l.includes("errText") && !l.includes("const errText"))) {
      assert.match(line, /logAiFailure\(/, line);
    }
    assert.match(code, /\{ plan: attempt\.plan, dropped: attempt\.dropped \}/);
  });
});

describe("the application pack flag", () => {
  test("off unless NEXT_PUBLIC_APPLICATION_PACK is exactly 1", () => {
    assert.match(
      read("lib", "config", "applicationPack.ts"),
      /export const APPLICATION_PACK_ON = process\.env\.NEXT_PUBLIC_APPLICATION_PACK === "1";/,
    );
  });

  test("the panel renders the pack only behind the flag, and only the pack calls the route", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /\{APPLICATION_PACK_ON && fixable && \(\s*<ApplicationPack/);
    assert.equal((panel.match(/<ApplicationPack\b/g) ?? []).length, 1);
    // One way in: the card's button. Nothing tailors on load or on analyse.
    assert.equal((panel.match(/tailorPlan\.run\(/g) ?? []).length, 1);
    assert.equal((panel.match(/startPack\b/g) ?? []).length, 2, "startPack: its definition and the card's onStart");
  });

  test("the pack's download is the page's own download path", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /onDownload=\{\(\) => downloadTailored\("pdf", "pack"\)\}/);
    const pack = read("components", "jdmatch", "ApplicationPack.tsx");
    assert.doesNotMatch(pack, /downloadCV|exportToDocx|recordCvExport|triggerBlobDownload|\.download\b/);
  });

  test("analytics carry counts, never text", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    const calls = panel.match(/track\("pack_[a-z_]+"[^)]*\)/g) ?? [];
    assert.deepEqual(
      calls.map((c) => c.replace(/\s+/g, " ")).sort(),
      [
        'track("pack_accepted", { changes: kept })',
        'track("pack_nothing_to_change")',
        'track("pack_plan_shown", { changes: items.length })',
        'track("pack_started")',
      ],
    );
    assert.match(read("lib", "analytics.ts"), /"changes",/);
  });
});
