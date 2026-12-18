// Local stand-in for the checker's report store (Vercel KV's REST API), for
// the fix-queue smoke (scripts/checker-queue-smoke.mjs). It holds the five
// made-up CVs of lib/resumeChecker/corpus.ts as stored reports and nothing
// else, so a report page and the builder's import can be driven with no AI
// key, no KV and no upload. Compile the tests first:
//
//   npx tsc -p tsconfig.test.json
//   node scripts/mock-report-store.mjs            (port 4547)
//
// The app is pointed at it with two server-side variables (.env.smoke.local,
// never the real .env.local):
//
//   KV_REST_API_URL=http://localhost:4547   KV_REST_API_TOKEN=smoke
//
// A report's id is "corpus-<case id>", e.g. /resume-checker/report/corpus-weak_bullets.
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { CORPUS } = require("../.test-build/resumeChecker/corpus.js");
const { computeScore } = require("../.test-build/scoreEngine.js");

const PORT = Number(process.env.MOCK_PORT ?? 4547);
const reports = new Map(
  CORPUS.map((c) => [
    `report:corpus-${c.id}`,
    JSON.stringify({
      cv: c.cv,
      parseSignals: c.parseSignals,
      score: computeScore(c.cv, { mode: "checker", parseSignals: c.parseSignals }),
      createdAt: "2026-12-18T00:00:00.000Z",
      rawText: "",
    }),
  ]),
);

http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      let command = [];
      try {
        command = JSON.parse(body || "[]");
      } catch {
        /* not a command */
      }
      const b64 = /base64/i.test(String(req.headers["upstash-encoding"] ?? ""));
      const answer = (one) => {
        const [name, key] = Array.isArray(one) ? one : [];
        const found = String(name).toUpperCase() === "GET" ? (reports.get(key) ?? null) : null;
        // The Upstash client asks for base64 values and decodes them itself.
        return { result: found !== null && b64 ? Buffer.from(found, "utf8").toString("base64") : found };
      };
      // The client batches commands: a pipeline is a list of commands and
      // wants a list of answers back.
      const out = Array.isArray(command[0]) ? command.map(answer) : answer(command);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(out));
    });
  })
  .listen(PORT, () => console.log(`mock report store on :${PORT} (${reports.size} reports)`));
