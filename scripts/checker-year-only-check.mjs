// Year-only dates in the checker (2026-12-20). MANUAL: one or two real calls.
//
// Sends made-up CVs through the checker's own parse prompt and prints the
// dates the model returns, before and after the code's guard
// (lib/resumeChecker/datePrecision.ts). The first CV gives years only; the
// second states real months, one of them a January, which must survive.
//
//   npx tsc -p tsconfig.test.json
//   node scripts/checker-year-only-check.mjs --key-file=<path to an env file>
//
// Only the ANTHROPIC_API_KEY line of the key file is read; it is never printed.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const { PARSE_SYSTEM_PROMPT, buildParseUserPrompt } = require("../.test-build/resumeChecker/parseReply.js");
const { keepStatedPrecision } = require("../.test-build/resumeChecker/datePrecision.js");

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

const CASES = {
  "years only": `Noor Testwell
Accountant
noor.testwell@example.com | +971 50 000 0101 | Dubai, UAE

EXPERIENCE
Accountant | Harbourline Trading LLC | 2019 - 2021
- Prepared monthly bank reconciliations for four accounts.
Junior Accountant | Dunefield Logistics | 2017 - 2019
- Processed supplier invoices and payments.

EDUCATION
Bachelor of Accounting | Example University of Amman | 2013 - 2017

CERTIFICATIONS
Example Bookkeeping Certificate, 2018`,
  "months stated": `Sample Person
Sales Coordinator
sample.person@example.com | Abu Dhabi, UAE

EXPERIENCE
Sales Coordinator | Palmgate Retail | Jan 2020 - Present
- Handled customer orders for the Abu Dhabi shops.
Sales Assistant | Coral Mart | Mar 2018 - Dec 2019
- Helped customers and kept the shelves stocked.

EDUCATION
Diploma in Business | Example City College | 2015 - 2017`,
};

let bad = 0;
for (const [name, text] of Object.entries(CASES)) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 4000,
      output_config: { effort: "low" },
      system: PARSE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildParseUserPrompt(text) }],
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    console.log(name, "API error", res.status);
    bad++;
    continue;
  }
  const raw = (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("");
  let parsed;
  try {
    parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    console.log(name, "reply was not JSON");
    bad++;
    continue;
  }
  const dates = (doc) => [
    ...(doc.experience ?? []).flatMap((e) => [e.startDate, e.endDate]),
    ...(doc.education ?? []).flatMap((e) => [e.startDate, e.endDate]),
    ...(doc.certifications ?? []).map((c) => c.date),
  ];
  const guarded = keepStatedPrecision(parsed, text);
  console.log(`\n${name}`);
  console.log("  model returned:", JSON.stringify(dates(parsed)));
  console.log("  after the guard:", JSON.stringify(dates(guarded.parsed)), `(${guarded.changed} changed)`);
  console.log(`  tokens in ${data.usage?.input_tokens} out ${data.usage?.output_tokens}`);
  if (name === "years only" && dates(guarded.parsed).some((d) => d && !/^\d{4}$/.test(d))) bad++;
  if (name === "months stated" && !dates(guarded.parsed).includes("2020-01")) bad++;
}
console.log(bad ? `\n${bad} PROBLEM(S)` : "\nYears stay years, and a stated January is kept.");
process.exit(bad ? 1 : 0);
