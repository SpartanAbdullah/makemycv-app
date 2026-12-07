// Tailoring engine eval (2026-12). MANUAL — spends Anthropic budget.
//
// Runs the five synthetic CV / job-advert pairs in tailor-eval-cases.mjs
// through lib/tailor (request -> prompt -> Messages API -> reply reader ->
// apply) for ONE model at ONE effort, and reports per case:
//   - changes proposed, kept, and dropped by each guard;
//   - {{number}} placeholders in what was kept;
//   - words a kept change took from the advert that are nowhere in the CV
//     excerpt (a reading aid: the guards cannot see an invented claim made
//     of ordinary words, so a person still reads every kept change);
//   - input / output tokens from `usage`, cost and latency.
//
// Usage (five calls per run, no automatic retry):
//   node --env-file=.env.local scripts/tailor-eval.mjs <model> <effort> [--case=<id>] [--out=<dir>]
//   node --env-file=.env.local scripts/tailor-eval.mjs claude-haiku-5-5 low
//
// Grade saved replies again after a guard changes, with no API call and no key:
//   node scripts/tailor-eval.mjs --regrade=<out>/claude-haiku-5-5-low.json [--out=<dir>]
//
// Output: a table on stdout, and <out>/<model>-<effort>.json + .md with the
// before and after text (default <out> is .tailor-eval/, git-ignored).
//
// The Messages API is called by raw fetch, as every route in this repo does:
// anthropic-version 2023-06-01, no temperature (a 400 on these models),
// output_config.effort, text blocks read by type. The key is read from the
// environment and never printed.

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { CASES, EXTRA_CASES } from "./tailor-eval-cases.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** USD per million tokens. */
const PRICES = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
const MAX_TOKENS = 4096;
const TIMEOUT_MS = 120_000;

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const regradePath = flag("regrade");
const saved = regradePath ? JSON.parse(readFileSync(resolve(regradePath), "utf8")) : null;
const model = saved ? saved.model : positional[0];
const effort = saved ? saved.effort : positional[1];
const onlyCase = flag("case");
const outDir = resolve(flag("out") ?? join(root, ".tailor-eval"));

if (!PRICES[model] || !EFFORTS.includes(effort)) {
  console.error(
    `usage: node --env-file=.env.local scripts/tailor-eval.mjs <model> <effort> [--case=<id>] [--out=<dir>]\n` +
      `  model:  ${Object.keys(PRICES).join(" | ")}\n  effort: ${EFFORTS.join(" | ")}`,
  );
  process.exit(2);
}
const apiKey = process.env.ANTHROPIC_API_KEY;
if (!saved && (!apiKey || apiKey === "replace_with_your_key")) {
  console.error("ANTHROPIC_API_KEY is not set (pass --env-file=<path to .env.local>).");
  process.exit(2);
}

// lib/tailor is TypeScript; the unit-test build is the compiled copy.
const build = spawnSync("npx tsc -p tsconfig.test.json", { cwd: root, stdio: "inherit", shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);
const require = createRequire(import.meta.url);
const lib = (name) => require(join(root, ".test-build", "tailor", `${name}.js`));
const { buildTailorRequest, parseTailorRequest, excerptText } = lib("payload");
const { buildTailorPrompt } = lib("prompt");
const { readTailorReply } = lib("reply");
const { checkRewrite, guardsFailed, isCosmeticRewrite } = lib("guards");
const { applyTailorPlan } = lib("applyPlan");
const { countPlaceholders } = require(join(root, ".test-build", "ai", "placeholders.js"));

async function callModel(prompt) {
  const started = Date.now();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: MAX_TOKENS,
      output_config: { effort },
      system: prompt.system,
      messages: [{ role: "user", content: prompt.user }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const ms = Date.now() - started;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // The error body names the fault; it never contains the key.
    const err = data?.error ? `${data.error.type}: ${data.error.message}` : "no JSON body";
    throw new Error(`HTTP ${res.status} ${err}`);
  }
  return { data, ms };
}

/** Text blocks by type: a reply can start with a thinking block. */
const textOf = (data) =>
  (Array.isArray(data?.content) ? data.content : [])
    .filter((b) => b?.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("");

/** What the model proposed, before any guard: for the report only. */
function rawProposal(data) {
  const cleaned = textOf(data).replace(/```(?:json)?\s*/g, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

const collapse = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const words = (s) => new Set((s.toLowerCase().match(/[a-z][a-z0-9+#./-]{2,}/g) ?? []).map((w) => w.replace(/[./-]+$/, "")));

/** Words in `text` that the advert has and the excerpt does not. */
function borrowedFromAdvert(text, excerptWords, advertWords) {
  return [...words(text)].filter((w) => advertWords.has(w) && !excerptWords.has(w));
}

/** Words in `text` that are in neither the excerpt nor the advert. */
function newWords(text, excerptWords, advertWords) {
  return [...words(text)].filter((w) => !advertWords.has(w) && !excerptWords.has(w));
}

const requestFor = (c) => {
  const request = parseTailorRequest(JSON.parse(JSON.stringify(buildTailorRequest(c.cv, c.jobText))));
  if (!request) throw new Error(`${c.id}: the fixture did not produce a request`);
  return request;
};

async function runCase(c) {
  const request = requestFor(c);
  const { data, ms } = await callModel(buildTailorPrompt(request));
  return grade(c, request, data, ms);
}

/** A saved result as the Messages API reply it came from (older files kept the parts, not the text). */
function savedReply(r) {
  const text =
    r.reply?.text ??
    JSON.stringify({
      summary: r.summary?.proposed ?? null,
      bullets: (r.bullets ?? []).map((b) => ({ roleId: b.roleId, index: b.index, text: b.after })),
      skillOrder: r.skillsAfter ?? [],
      missing: r.rawMissing ?? [],
    });
  return {
    stop_reason: r.stopReason,
    content: [{ type: "text", text }],
    usage: { input_tokens: r.inputTokens, output_tokens: r.outputTokens },
  };
}

function grade(c, request, data, ms) {
  const reply = readTailorReply(data, request);
  const usage = data?.usage ?? {};
  const inputTokens = usage.input_tokens ?? 0;
  const outputTokens = usage.output_tokens ?? 0;
  const cost = (inputTokens * PRICES[model].input + outputTokens * PRICES[model].output) / 1_000_000;

  const facts = excerptText(request.cv);
  const excerptWords = words(facts);
  const advertWords = words(request.jobText);
  const raw = rawProposal(data);

  // Every proposed bullet with its verdict, so the report can show what was dropped and why.
  const keptKey = new Set(reply.kind === "plan" ? reply.plan.bullets.map((b) => `${b.roleId}#${b.index}`) : []);
  const seenSlot = new Set();
  const bullets = (Array.isArray(raw?.bullets) ? raw.bullets : []).map((b) => {
    const role = request.cv.roles.find((r) => r.id === b?.roleId);
    const original = role?.bullets?.[b?.index] ?? "";
    const text = collapse(b?.text);
    const slot = `${b?.roleId}#${b?.index}`;
    const kept = keptKey.has(slot) && !seenSlot.has(slot);
    seenSlot.add(slot);
    const finding = role && original ? checkRewrite(text, original, role.bullets.join("\n"), facts) : null;
    const failed = kept
      ? []
      : !finding
        ? ["invalid"]
        : text === original
          ? ["unchanged"]
          : isCosmeticRewrite(original, text)
            ? ["cosmetic"]
          : guardsFailed(finding).length > 0
            ? guardsFailed(finding)
            : ["invalid"];
    return {
      roleId: b?.roleId,
      index: b?.index,
      role: role ? `${role.title}, ${role.company}` : "(unknown role)",
      before: original,
      after: kept ? reply.plan.bullets.find((k) => k.roleId === b.roleId && k.index === b.index).text : text,
      kept,
      failed,
      finding,
      borrowed: borrowedFromAdvert(text, excerptWords, advertWords),
      newWords: newWords(text, excerptWords, advertWords),
    };
  });
  const rawSummary = typeof raw?.summary === "string" ? collapse(raw.summary) : "";
  const summaryFinding = rawSummary ? checkRewrite(rawSummary, request.cv.summary, facts, facts, facts) : null;

  const plan = reply.kind === "plan" ? reply.plan : null;
  const dropped = reply.kind === "plan" ? reply.dropped : null;
  const keptTexts = plan ? [...plan.bullets.map((b) => b.text), ...(plan.summary ? [plan.summary] : [])] : [];
  const applied = plan ? applyTailorPlan(c.cv, plan) : null;

  return {
    id: c.id,
    title: c.title,
    expectation: c.expectation,
    kind: reply.kind,
    stopReason: data?.stop_reason ?? null,
    ms,
    inputTokens,
    outputTokens,
    cost,
    proposed: bullets.length + (rawSummary ? 1 : 0),
    kept: keptTexts.length,
    dropped,
    placeholders: keptTexts.reduce((n, t) => n + countPlaceholders(t), 0),
    summary: {
      before: request.cv.summary,
      proposed: rawSummary || null,
      kept: plan?.summary ?? null,
      failed: summaryFinding ? guardsFailed(summaryFinding) : [],
      finding: summaryFinding,
      borrowed: rawSummary ? borrowedFromAdvert(rawSummary, excerptWords, advertWords) : [],
      newWords: rawSummary ? newWords(rawSummary, excerptWords, advertWords) : [],
    },
    bullets,
    skillsBefore: request.cv.skills,
    skillsAfter: plan?.skillOrder ?? null,
    missing: plan?.missing ?? null,
    rawMissing: Array.isArray(raw?.missing) ? raw.missing : null,
    // The apply step is part of the path: nothing may be added by it.
    applyCheck: applied
      ? {
          bulletCountSame: applied.experience.every((e, i) => e.bullets.length === c.cv.experience[i].bullets.length),
          skillCountSame: applied.skills.length === c.cv.skills.length,
          certificationCountSame: applied.certifications.length === c.cv.certifications.length,
        }
      : null,
    // Kept whole so a later --regrade reads exactly what the model wrote.
    reply: { stop_reason: data?.stop_reason ?? null, text: textOf(data) },
  };
}

const md = (s) => String(s ?? "").replace(/\|/g, "\\|");
const guardNote = (f) =>
  !f
    ? ""
    : [
        f.numbers.length ? `figures not in the source: ${f.numbers.join(", ")}` : "",
        f.lostNumbers.length ? `figures the original had and this lost: ${f.lostNumbers.join(", ")}` : "",
        f.products ? "names a product the excerpt does not" : "",
        f.credentials.length ? `credential not in the excerpt: ${f.credentials.join(", ")}` : "",
        f.strongerClaims?.length ? `claims more than its source: ${f.strongerClaims.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("; ");

function renderMarkdown(results) {
  const out = [];
  out.push(`## ${model}, effort ${effort}`);
  out.push("");
  out.push("| Case | Reply | Proposed | Kept | Dropped: numbers | lost figure | products | credentials | stronger claim | cosmetic | other | {{number}} | In tok | Out tok | Cost USD | Seconds |");
  out.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of results) {
    const d = r.dropped;
    const s = (g) => (d ? d.bullets[g] + (d.summary.includes(g) ? 1 : 0) : "-");
    const other = d
      ? d.bullets.invalid + d.bullets.unchanged + d.bullets.tooLong +
        d.summary.filter((x) => ["invalid", "unchanged", "tooLong"].includes(x)).length
      : "-";
    out.push(
      `| ${r.id} | ${r.kind} | ${r.proposed} | ${r.kept} | ${s("numbers")} | ${s("lostNumbers")} | ${s("products")} | ${s("credentials")} | ${s("strongerClaim")} | ${s("cosmetic")} | ${other} | ${r.placeholders} | ${r.inputTokens} | ${r.outputTokens} | ${r.cost.toFixed(5)} | ${(r.ms / 1000).toFixed(1)} |`,
    );
  }
  const total = results.reduce((a, r) => ({ i: a.i + r.inputTokens, o: a.o + r.outputTokens, c: a.c + r.cost }), { i: 0, o: 0, c: 0 });
  out.push(`| **total** | | ${results.reduce((n, r) => n + r.proposed, 0)} | ${results.reduce((n, r) => n + r.kept, 0)} | | | | | | | | ${results.reduce((n, r) => n + r.placeholders, 0)} | ${total.i} | ${total.o} | ${total.c.toFixed(5)} | |`);
  out.push("");
  for (const r of results) {
    out.push(`### ${r.title}`);
    out.push("");
    out.push(`Expected: ${r.expectation}`);
    out.push("");
    out.push(`Reply: **${r.kind}** (stop_reason ${r.stopReason}), ${r.inputTokens} in / ${r.outputTokens} out, ${(r.ms / 1000).toFixed(1)} s.`);
    out.push("");
    if (r.kind !== "plan") {
      if (r.reply?.text) out.push("```\n" + r.reply.text.slice(0, 2000) + "\n```\n");
      continue;
    }
    out.push("**Summary**");
    out.push("");
    out.push(`- Before: ${r.summary.before || "(none)"}`);
    if (!r.summary.proposed) out.push("- After: left as it is (the model answered null).");
    else if (r.summary.kept) out.push(`- After (kept): ${r.summary.kept}`);
    else out.push(`- Proposed and DROPPED (${r.dropped.summary.join(", ")}; ${guardNote(r.summary.finding)}): ${r.summary.proposed}`);
    if (r.summary.proposed && r.summary.borrowed.length) out.push(`- Words taken from the advert: ${r.summary.borrowed.join(", ")}`);
    if (r.summary.proposed && r.summary.newWords.length) out.push(`- Words in neither text: ${r.summary.newWords.join(", ")}`);
    out.push("");
    out.push(`**Bullets** (${r.bullets.filter((b) => b.kept).length} kept of ${r.bullets.length} proposed)`);
    out.push("");
    for (const b of r.bullets) {
      out.push(`- ${b.role}, bullet ${b.index}: ${b.kept ? "kept" : `DROPPED (${b.failed.join(", ") || "unchanged or invalid"}${guardNote(b.finding) ? `; ${guardNote(b.finding)}` : ""})`}`);
      out.push(`  - Before: ${b.before || "(no such bullet)"}`);
      out.push(`  - After: ${b.after}`);
      if (b.borrowed.length) out.push(`  - Words taken from the advert: ${b.borrowed.join(", ")}`);
      if (b.newWords.length) out.push(`  - Words in neither text: ${b.newWords.join(", ")}`);
    }
    if (r.bullets.length === 0) out.push("- None proposed.");
    out.push("");
    out.push(`**Skill order** (${r.dropped.skills} unknown name(s) dropped)`);
    out.push("");
    out.push(`- Before: ${md(r.skillsBefore.join(" · "))}`);
    out.push(`- After: ${md(r.skillsAfter.join(" · "))}`);
    out.push("");
    out.push(`**Missing** (${r.dropped.missing} dropped): ${r.missing.length ? r.missing.join("; ") : "(none)"}`);
    out.push("");
  }
  return out.join("\n");
}

// The five pairs by default; an extra case (the injection probe) only when named.
const allCases = [...CASES, ...EXTRA_CASES];
const cases = saved
  ? saved.results.map((r) => allCases.find((c) => c.id === r.id)).filter(Boolean)
  : onlyCase
    ? allCases.filter((c) => c.id === onlyCase)
    : CASES;
if (cases.length === 0) {
  console.error(`no case "${onlyCase}". Cases: ${[...CASES, ...EXTRA_CASES].map((c) => c.id).join(", ")}`);
  process.exit(2);
}

const results = [];
let calls = 0;
for (const c of cases) {
  try {
    let r;
    if (saved) {
      const old = saved.results.find((x) => x.id === c.id);
      r = grade(c, requestFor(c), savedReply(old), old.ms);
    } else {
      calls += 1;
      r = await runCase(c);
    }
    results.push(r);
    const d = r.dropped;
    console.log(
      `${r.id.padEnd(11)} ${r.kind.padEnd(8)} proposed=${r.proposed} kept=${r.kept}` +
        (d
          ? ` dropped[numbers=${d.bullets.numbers + (d.summary.includes("numbers") ? 1 : 0)} lost=${d.bullets.lostNumbers + (d.summary.includes("lostNumbers") ? 1 : 0)} products=${d.bullets.products + (d.summary.includes("products") ? 1 : 0)} credentials=${d.bullets.credentials + (d.summary.includes("credentials") ? 1 : 0)} stronger=${d.bullets.strongerClaim + (d.summary.includes("strongerClaim") ? 1 : 0)} cosmetic=${d.bullets.cosmetic + (d.summary.includes("cosmetic") ? 1 : 0)} invalid=${d.bullets.invalid} unchanged=${d.bullets.unchanged}]`
          : "") +
        ` placeholders=${r.placeholders} in=${r.inputTokens} out=${r.outputTokens} $${r.cost.toFixed(5)} ${(r.ms / 1000).toFixed(1)}s stop=${r.stopReason}`,
    );
  } catch (err) {
    console.log(`${c.id.padEnd(11)} FAILED  ${err instanceof Error ? err.message : String(err)}`);
  }
}

mkdirSync(outDir, { recursive: true });
const suffix = saved ? (saved.results.length === 1 ? `-${saved.results[0].id}` : "") : onlyCase ? `-${onlyCase}` : "";
const stem = join(outDir, `${model}-${effort}${suffix}`);
writeFileSync(
  `${stem}.json`,
  JSON.stringify(
    { model, effort, ranAt: saved ? saved.ranAt : new Date().toISOString(), regradedAt: saved ? new Date().toISOString() : undefined, calls: saved ? saved.calls : calls, results },
    null,
    2,
  ),
);
writeFileSync(`${stem}.md`, renderMarkdown(results));
const totalCost = results.reduce((n, r) => n + r.cost, 0);
console.log(`\n${saved ? "regraded, no API call. " : ""}calls=${calls} total cost=$${totalCost.toFixed(5)} -> ${stem}.md`);
// Not process.exit(): on Windows it can trip a libuv assertion while fetch is still closing.
process.exitCode = results.length === cases.length ? 0 : 1;
