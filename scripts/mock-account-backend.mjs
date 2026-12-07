// Local stand-in for Supabase PostgREST (/rest/v1/*) and Resend (/emails), for
// the Pro accounts smoke (scripts/account-smoke.mjs). No real database and no
// real email: everything lives in this process and is gone when it stops.
//
// The tables and their rules are the unit tests' own in-memory database
// (lib/server/accountTestDb.ts), so compile the tests first:
//
//   npx tsc -p tsconfig.test.json
//   node scripts/mock-account-backend.mjs          (port 4546)
//
// The app is pointed at it with four server-side variables (never NEXT_PUBLIC,
// so they need no rebuild):
//
//   SUPABASE_URL=http://localhost:4546  SUPABASE_SERVICE_ROLE_KEY=smoke
//   RESEND_API_URL=http://localhost:4546  RESEND_API_KEY=smoke
//
// Two extra addresses for the smoke: GET /__emails (what was "sent") and
// GET /__tables (every row).
import http from "node:http";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";

const require = createRequire(import.meta.url);
const { makeTestDb } = require("../.test-build/server/accountTestDb.js");

const PORT = Number(process.env.MOCK_PORT ?? 4546);
const db = makeTestDb();
const emails = [];

const readBody = (req) =>
  new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data ? JSON.parse(data) : null));
  });

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const json = (code, body) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    try {
      if (url.pathname === "/emails" && req.method === "POST") {
        emails.push(await readBody(req));
        return json(200, { id: randomUUID() });
      }
      if (url.pathname === "/__emails") return json(200, emails);
      if (url.pathname === "/__tables") return json(200, db.tables);

      const m = /^\/rest\/v1\/(\w+)$/.exec(url.pathname);
      if (!m || !db.tables[m[1]]) return json(404, { message: "no such table" });
      if (!req.headers.authorization) return json(401, { message: "no key" });
      const table = m[1];
      const select = url.searchParams.get("select") ?? "*";
      const query = url.search.slice(1);
      const prefer = String(req.headers.prefer ?? "");

      if (req.method === "GET") return json(200, await db.select(table, query));
      if (req.method === "PATCH") return json(200, await db.patch(table, query, await readBody(req), select));
      if (req.method === "DELETE") {
        const gone = await db.remove(table, query);
        return json(200, Array.from({ length: gone }, () => ({ id: randomUUID() })));
      }
      if (req.method === "POST") {
        const body = await readBody(req);
        const onConflict = url.searchParams.get("on_conflict");
        if (onConflict && prefer.includes("ignore-duplicates")) {
          return json(201, await db.insertNew(table, Array.isArray(body) ? body : [body], onConflict, select));
        }
        if (onConflict) return json(201, [await db.upsert(table, body, onConflict, select)]);
        return json(201, [await db.insert(table, body, select)]);
      }
      return json(405, {});
    } catch (err) {
      return json(400, { message: String(err).slice(0, 200) });
    }
  })
  .listen(PORT, () => console.log(`mock account backend on :${PORT}`));
