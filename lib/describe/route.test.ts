/**
 * Source contract for /api/describe (app/api/describe/route.ts) and the flag
 * in front of its button. The route cannot be run from a unit test (it needs
 * a key and a model), so these pin what a later edit must not lose quietly:
 * the flag first, its own rate-limit windows, validation before spend, and
 * that the person's text is neither stored nor logged.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { CLAUDE_MODEL, DESCRIBE_MAX_TOKENS } from "../server/anthropic";
import { IMPORT_ERROR_REASONS, IMPORT_FILE_TYPES } from "../importers/importErrors";
import { DESCRIBE_DISCLOSURE, NOTHING_TO_DRAFT } from "./shared";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const code = strip(read("app", "api", "describe", "route.ts"));

describe("/api/describe", () => {
  test("the small model at low effort, with its own output ceiling", () => {
    assert.equal(CLAUDE_MODEL, "claude-haiku-5-5");
    assert.equal(DESCRIBE_MAX_TOKENS, 4096);
    assert.match(code, /model: CLAUDE_MODEL/);
    assert.match(code, /max_tokens: DESCRIBE_MAX_TOKENS/);
    assert.match(code, /effort: CLAUDE_EFFORT,/);
    // Without the schema about four replies in ten were JSON that did not parse.
    assert.match(code, /format: \{ type: "json_schema", schema: DESCRIBE_SCHEMA \}/);
    // The 5.5 models answer 400 to these.
    assert.doesNotMatch(code, /temperature|top_p|top_k/);
  });

  test("its own per-IP windows: 5 a day, 2 a minute", () => {
    assert.match(code, /slidingWindow\(5, "24 h"\)[\s\S]{0,80}prefix: "mmcv_describe_daily"/);
    assert.match(code, /slidingWindow\(2, "60 s"\)[\s\S]{0,80}prefix: "mmcv_describe_burst"/);
  });

  test("the order: flag, key, per-IP limit, validation, spend, model", () => {
    const at = (needle: string) => {
      const i = code.indexOf(needle);
      assert.ok(i > 0, `route must contain ${needle}`);
      return i;
    };
    const order = [
      // Switched off, the route is not there at all.
      at('if (!DESCRIBE_CV_ON) return NextResponse.json({ error: "Not found" }, { status: 404 });'),
      at("process.env.ANTHROPIC_API_KEY"),
      at("checkRateLimit(ip, limits)"),
      at("parseDescribeRequest(body)"),
      at("await takeSpendUnits(DESCRIBE_SPEND_UNITS)"),
      at("askWithOneRetry<Attempt>("),
    ];
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
  });

  test("every call is charged to the shared budget, the retry included, never the pack's", () => {
    assert.equal((code.match(/takeSpendUnits\(DESCRIBE_SPEND_UNITS\)/g) ?? []).length, 2);
    assert.match(code, /const DESCRIBE_SPEND_UNITS = 2;/);
    assert.doesNotMatch(code, /takePackCall/);
  });

  test("the model is given the cleaned text, never the request body", () => {
    assert.match(code, /const \{ text \} = parsedRequest;/);
    assert.match(code, /askModel\(apiKey, text, /);
    assert.match(code, /readDescribeReply\(await res\.json\(\)\.catch\(\(\) => null\), text\)/);
  });

  test("nothing is stored and the text is not logged", () => {
    assert.doesNotMatch(code, /@vercel\/kv|\bkv\./, "the route must not write to KV itself");
    assert.doesNotMatch(code, /console\.(log|info|warn|error|debug)/, "failures go through logAiFailure only");
    // logAiFailure is given the route, a kind and at most an Error: never the request.
    for (const call of code.match(/logAiFailure\([^;]*\);/g) ?? []) {
      assert.doesNotMatch(call, /\btext\b|\bbody\b|parsedRequest|attempt/, call);
    }
    // errText is only ever handed to the log.
    for (const line of code.split("\n").filter((l) => l.includes("errText") && !l.includes("const errText"))) {
      assert.match(line, /logAiFailure\(/, line);
    }
  });

  test("a decline is a 422 the page can tell from a fault; only the draft goes back", () => {
    assert.match(code, /error: NOTHING_TO_DRAFT/);
    assert.match(code, /status: 422/);
    assert.equal(NOTHING_TO_DRAFT, "nothing_to_draft");
    assert.match(read("hooks", "useDescribeCv.ts"), /res\.status === 422 && data\?\.error === NOTHING_TO_DRAFT/);
    assert.match(code, /NextResponse\.json\(\{ parsed: attempt\.parsed \}\)/);
  });
});

describe("the describe flag", () => {
  test("off unless NEXT_PUBLIC_DESCRIBE_CV is exactly 1", () => {
    assert.match(
      read("lib", "config", "describeCv.ts"),
      /export const DESCRIBE_CV_ON = process\.env\.NEXT_PUBLIC_DESCRIBE_CV === "1";/,
    );
  });

  test("the button is drawn only behind the flag, and only the hook calls the route", () => {
    const step = strip(read("components", "builder", "steps", "PersonalStep.tsx"));
    assert.match(step, /\{DESCRIBE_CV_ON && \(/);
    assert.equal((step.match(/handleDescribe\(\)/g) ?? []).length, 1);
    const shell = strip(read("components", "builder", "BuilderShell.tsx"));
    assert.match(shell, /\{DESCRIBE_CV_ON && describeOpen && \(\s*<DescribeDialog/);
    for (const file of [
      "components/builder/BuilderShell.tsx",
      "components/builder/DescribeDialog.tsx",
      "components/builder/steps/PersonalStep.tsx",
    ]) {
      assert.doesNotMatch(strip(read(...file.split("/"))), /api\/describe/, `${file} must go through the hook`);
    }
    assert.equal((read("hooks", "useDescribeCv.ts").match(/fetch\("\/api\/describe"/g) ?? []).length, 1);
  });

  test("the dialog prints the disclosure above its button, and only the cleaned text is sent", () => {
    const dialog = read("components", "builder", "DescribeDialog.tsx");
    const sentence = dialog.indexOf("{DESCRIBE_DISCLOSURE}");
    const button = dialog.indexOf('data-testid="describe-submit"');
    assert.ok(sentence > 0 && button > sentence, "the sentence comes before the button");
    assert.ok(DESCRIBE_DISCLOSURE.length > 0);
    const hook = strip(read("hooks", "useDescribeCv.ts"));
    assert.match(hook, /const stripped = stripContact\(typed\);/);
    assert.match(hook, /body: JSON\.stringify\(\{ text: stripped\.text \}\)/);
    // The removed details fill the contact fields in the browser.
    assert.match(hook, /\.\.\.stripped\.contact/);
  });

  test("while a draft is being made the dialog cannot be closed, by Escape either", () => {
    // Closing it would not stop the request: the draft would open the review
    // screen on someone who had just left.
    const dialog = strip(read("components", "builder", "DescribeDialog.tsx"));
    assert.match(dialog, /if \(e\.key === "Escape"\) \{\s*if \(!busyRef\.current\) onCancel\(\);/);
    assert.match(dialog, /onClick=\{busy \? undefined : onCancel\}/);
    assert.match(dialog, /onClick=\{onCancel\} disabled=\{busy\}/);
  });

  test("the draft goes through the import review, never straight into the CV, and the text is not kept", () => {
    const shell = strip(read("components", "builder", "BuilderShell.tsx"));
    assert.match(shell, /setImportState\(\{ phase: "review", source: DESCRIBE_SOURCE, parsed \}\)/);
    for (const file of ["components/builder/DescribeDialog.tsx", "hooks/useDescribeCv.ts"]) {
      assert.doesNotMatch(
        strip(read(...file.split("/"))),
        /useCvStore|importCvVersion|updateSection|setData|localStorage|sessionStorage/,
        `${file} must not write the CV or keep the text`,
      );
    }
    // In the builder the text is component state: memory only.
    assert.match(shell, /const \[describeText, setDescribeText\] = useState\(""\);/);
    assert.doesNotMatch(shell, /(?:localStorage|sessionStorage)[^\n]*describe/i);
  });

  test("analytics reuse the import events with a type of their own, and carry no text", () => {
    const shell = strip(read("components", "builder", "BuilderShell.tsx"));
    assert.match(shell, /track\("cta_click", \{ cta_id: "describe_open", cta_location: "builder_personal" \}\)/);
    assert.match(shell, /file_type: importState\.parsed\.viaDescription\s*\? "description"/);
    assert.match(shell, /track\("cv_import_failed", \{ file_type: "description", error_reason: "mapping_empty" \}\)/);
    assert.ok((IMPORT_FILE_TYPES as readonly string[]).includes("description"));
    assert.ok((IMPORT_ERROR_REASONS as readonly string[]).includes("mapping_empty"));
    // No event of its own: a new event name would need a tag in GTM first.
    assert.doesNotMatch(shell, /track\("describe_/);
  });
});
