// Checker 3B eval (2026-12-20). MANUAL: spends a little Anthropic budget.
//
// Runs the made-up CVs of lib/resumeChecker/corpus.ts (no real person)
// through lib/fixRewrite exactly as /api/fix-rewrite does (prompt, Messages
// API, reply reader and guards) and reports, per call: what the model
// wrote, whether the checks kept it, tokens, cost at the list prices in
// lib/config/aiPricing.ts, and latency. Then the cost of a whole fix session
// (every wording fix of a CV pressed once).
//
//   npx tsc -p tsconfig.test.json
//   node scripts/fix-rewrite-eval.mjs --key-file=<path to an env file> [--out=<dir>]
//
// Only the ANTHROPIC_API_KEY line of the key file is read; it is never
// printed. The route itself goes through callAnthropic (the cost log); this
// script calls the API by raw fetch because it runs outside the server.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { CORPUS } = require("../.test-build/resumeChecker/corpus.js");
const { bulletTargets, bulletRequest, summaryRequest, FIX_KINDS, FIX_MAX_TOKENS } = require("../.test-build/fixRewrite/shared.js");
const { buildFixPrompt } = require("../.test-build/fixRewrite/prompt.js");
const { readFixReply } = require("../.test-build/fixRewrite/reply.js");
const { AI_PRICES_USD } = require("../.test-build/config/aiPricing.js");

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

function readKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  const file = arg("key-file");
  if (!file) return undefined;
  const line = readFileSync(resolve(file), "utf8").split(/\r?\n/).find((l) => l.startsWith("ANTHROPIC_API_KEY="));
  if (!line) return undefined;
  let value = line.slice("ANTHROPIC_API_KEY=".length).trim();
  if (value.startsWith('"') || value.startsWith("'")) value = value.slice(1, -1);
  return value;
}

const key = readKey();
if (!key) {
  console.error("No key: pass --key-file=<env file> or set ANTHROPIC_API_KEY.");
  process.exit(2);
}
const MODEL = "claude-haiku-5-5";
const EFFORT = "low";
const price = AI_PRICES_USD[MODEL];
const out = resolve(arg("out") ?? ".fix-rewrite-eval");
mkdirSync(out, { recursive: true });

async function call(req) {
  const { system, user } = buildFixPrompt(req);
  const started = Date.now();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: req.kind === "summary" ? FIX_MAX_TOKENS.summary : FIX_MAX_TOKENS.bullet,
      output_config: { effort: EFFORT },
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  const ms = Date.now() - started;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return { ok: false, status: res.status, ms, inTok: 0, outTok: 0, cost: 0, kind: "error", wrote: JSON.stringify(data?.error ?? {}).slice(0, 200) };
  }
  const inTok = data.usage?.input_tokens ?? 0;
  const outTok = data.usage?.output_tokens ?? 0;
  const reply = readFixReply(data, req);
  const wrote = (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  const cost = (inTok * price.inputPerMTok + outTok * price.outputPerMTok) / 1e6;
  return { ok: true, ms, inTok, outTok, cost, kind: reply.kind, why: reply.why, kept: reply.text, wrote };
}

const rows = [];
for (const c of CORPUS.filter((x) => ["weak_bullets", "fresher", "clean_ats"].includes(x.id))) {
  for (const kind of FIX_KINDS) {
    let reqs;
    if (kind === "summary") reqs = (c.cv.personal.summary ?? "").trim() ? [summaryRequest(c.cv)] : [];
    else reqs = bulletTargets(c.cv, kind).map((t) => bulletRequest(kind, t));
    for (const req of reqs) {
      let r = await call(req);
      let calls = 1;
      if (r.ok && r.kind === "unusable") {
        const again = await call(req); // the route's one retry
        calls = 2;
        r = { ...again, inTok: r.inTok + again.inTok, outTok: r.outTok + again.outTok, cost: r.cost + again.cost, ms: r.ms + again.ms };
      }
      rows.push({ cv: c.id, kind, calls, original: req.kind === "summary" ? req.summary : req.bullet, ...r });
      console.log(
        `${c.id.padEnd(13)} ${kind.padEnd(13)} ${String(r.kind).padEnd(9)} ${String(r.why ?? "").padEnd(14)} in ${String(r.inTok).padStart(4)} out ${String(r.outTok).padStart(4)} USD ${r.cost.toFixed(6)} ${r.ms}ms`,
      );
    }
  }
}

const sum = (list, f) => list.reduce((s, r) => s + f(r), 0);
const lines = [
  "",
  "| CV | calls | shown | honest no | unreadable/error | input tok | output tok | cost (USD) | median ms |",
  "|---|---|---|---|---|---|---|---|---|",
];
for (const id of [...new Set(rows.map((r) => r.cv))]) {
  const list = rows.filter((r) => r.cv === id);
  const ms = list.map((r) => r.ms / r.calls).sort((a, b) => a - b);
  lines.push(
    `| ${id} | ${sum(list, (r) => r.calls)} | ${list.filter((r) => r.kind === "rewrite").length} | ${list.filter((r) => r.kind === "declined").length} | ${list.filter((r) => r.kind === "unusable" || r.kind === "error").length} | ${sum(list, (r) => r.inTok)} | ${sum(list, (r) => r.outTok)} | ${sum(list, (r) => r.cost).toFixed(5)} | ${Math.round(ms[Math.floor(ms.length / 2)] ?? 0)} |`,
  );
}
const calls = sum(rows, (r) => r.calls);
const total = sum(rows, (r) => r.cost);
lines.push("", `All: ${calls} calls, ${total.toFixed(5)} USD, ${(total / Math.max(1, calls)).toFixed(6)} USD a call (${MODEL}, effort ${EFFORT}, list prices).`);
console.log(lines.join("\n"));

const plain = rows.map((r) => {
  const copy = { ...r };
  delete copy.ok;
  return copy;
});
writeFileSync(join(out, "results.json"), JSON.stringify(plain, null, 2));
const detail = rows.map(
  (r) =>
    `\n**${r.cv} / ${r.kind}** (${r.kind === "rewrite" ? "shown" : r.kind}${r.why ? `: ${r.why}` : ""})\n\n- Before: ${r.original}\n- Model: ${r.wrote}\n- Shown: ${r.kept ?? "nothing"}`,
);
writeFileSync(join(out, "results.md"), ["# Fix rewrite eval", ...lines, "", "## What the model wrote and what was kept", ...detail].join("\n"));
console.log(`\nSaved to ${out}`);
