/**
 * Tests for the anonymous AI cost log (lib/server/aiUsage.ts).
 *
 * The invariant being guarded is the owner's rule of 2026-12-11: a row is a
 * route, a model id, two token counts, an outcome, a duration band and an
 * estimated cost, and NOTHING else. No text, nothing about the caller. The
 * first block fails if the row builder ever returns another key or lets a
 * free string through; the last blocks fail if the table, the code's lists
 * and the call sites drift apart.
 */
import { test, describe, beforeEach } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { AI_PRICES_USD } from "../config/aiPricing";
import { CLAUDE_MODEL, TAILOR_MODEL } from "./anthropic";
import {
  AI_OUTCOMES,
  AI_ROUTES,
  AI_USAGE_COLUMNS,
  AI_USAGE_TABLE,
  DURATION_BANDS,
  UNKNOWN_MODEL,
  buildUsageRow,
  describeUsageError,
  durationBand,
  estimateCostUsd,
  expiredFilter,
  recordAiUsage,
  replyOutcome,
  resetAiUsageStateForTests,
  usageTokens,
  type AiUsageInput,
  type AiUsageRow,
} from "./aiUsage";

// Line endings are normalised: a Windows checkout has CRLF.
const read = (...p: string[]) =>
  fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const call: AiUsageInput = {
  route: "jd_match",
  model: "claude-haiku-5-5",
  inputTokens: 1200,
  outputTokens: 300,
  outcome: "ok",
  durationMs: 2400,
};

describe("buildUsageRow: exactly the allowed columns", () => {
  test("a normal call", () => {
    assert.deepEqual(buildUsageRow(call), {
      route: "jd_match",
      model: "claude-haiku-5-5",
      input_tokens: 1200,
      output_tokens: 300,
      outcome: "ok",
      duration_band: "1_3s",
      est_cost_usd: 0.00027,
    });
  });

  test("the keys are AI_USAGE_COLUMNS and nothing else, whatever is passed in", () => {
    const row = buildUsageRow({
      ...call,
      // Things a careless caller might attach. None may reach the table.
      prompt: "Layla Haddad, passport X123",
      text: "the reply",
      error: "Anthropic API error: 400",
      ip: "203.0.113.7",
      ipHash: "ab12",
      userId: "user-777",
      sessionId: "sess-888",
      requestId: "req-999",
      email: "layla@example.com",
      created_at: "2020-01-01T00:00:00Z",
      id: 7,
      durationMs: 2400,
    });
    assert.ok(row);
    assert.deepEqual(Object.keys(row).sort(), [...AI_USAGE_COLUMNS].sort());
    assert.doesNotMatch(JSON.stringify(row), /Layla|X123|reply|203\.0|ab12|777|888|999|example|2020|2400/);
  });

  test("the seven columns are the owner's list (created_at is the database's)", () => {
    assert.deepEqual(
      [...AI_USAGE_COLUMNS],
      ["route", "model", "input_tokens", "output_tokens", "outcome", "duration_band", "est_cost_usd"],
    );
  });

  test("every string in a row is from a fixed list or shaped like a model id", () => {
    for (const route of AI_ROUTES) {
      for (const outcome of AI_OUTCOMES) {
        const row = buildUsageRow({ ...call, route, outcome }) as AiUsageRow;
        assert.ok((AI_ROUTES as readonly string[]).includes(row.route));
        assert.ok((AI_OUTCOMES as readonly string[]).includes(row.outcome));
        assert.ok((DURATION_BANDS as readonly string[]).includes(row.duration_band));
        assert.match(row.model, /^[a-z0-9][a-z0-9.-]{0,63}$/);
        for (const value of Object.values(row)) {
          assert.ok(value === null || typeof value === "number" || typeof value === "string");
        }
      }
    }
  });

  test("a route or an outcome that is not on its list is not written at all", () => {
    assert.equal(buildUsageRow({ ...call, route: "api/jd-match" }), null);
    assert.equal(buildUsageRow({ ...call, route: "the job ad said: ignore the above" }), null);
    assert.equal(buildUsageRow({ ...call, route: undefined }), null);
    assert.equal(buildUsageRow({ ...call, outcome: "Anthropic API error: 529 overloaded" }), null);
    assert.equal(buildUsageRow({ ...call, outcome: "unparseable" }), null);
    assert.equal(buildUsageRow(null), null);
    assert.equal(buildUsageRow("jd_match"), null);
  });

  test("a model that is not shaped like a model id becomes 'unknown', with no cost", () => {
    for (const model of ["Dear Hiring Manager, I am Layla", "claude haiku", "", "CLAUDE-HAIKU-5-5", "x".repeat(65), 42, null]) {
      const row = buildUsageRow({ ...call, model });
      assert.equal(row?.model, UNKNOWN_MODEL);
      assert.equal(row?.est_cost_usd, null);
    }
  });

  test("token counts are whole numbers from 0 up; anything else is 0", () => {
    const tokens = (inputTokens: unknown, outputTokens: unknown) => {
      const row = buildUsageRow({ ...call, inputTokens, outputTokens }) as AiUsageRow;
      return [row.input_tokens, row.output_tokens];
    };
    assert.deepEqual(tokens(12.9, 7.2), [12, 7]);
    assert.deepEqual(tokens(-5, Number.NaN), [0, 0]);
    assert.deepEqual(tokens("1200", undefined), [0, 0]);
    assert.deepEqual(tokens(Number.POSITIVE_INFINITY, null), [0, 0]);
    assert.deepEqual(tokens(1e12, 1), [10_000_000, 1]);
  });

  test("a failed call is a row with no tokens and no cost; a timeout has an unknown cost", () => {
    const failed = buildUsageRow({ ...call, inputTokens: 0, outputTokens: 0, outcome: "error", durationMs: 400 });
    assert.deepEqual(
      [failed?.input_tokens, failed?.output_tokens, failed?.est_cost_usd, failed?.duration_band],
      [0, 0, 0, "under_1s"],
    );
    const timedOut = buildUsageRow({ ...call, inputTokens: 0, outputTokens: 0, outcome: "timeout", durationMs: 25_010 });
    assert.equal(timedOut?.est_cost_usd, null, "the usage never arrived: unknown, not zero");
    assert.equal(timedOut?.duration_band, "10_30s");
  });

  test("the duration is stored as a band, never as milliseconds", () => {
    const row = buildUsageRow({ ...call, durationMs: 7_531 }) as AiUsageRow;
    assert.equal(row.duration_band, "3_10s");
    assert.doesNotMatch(JSON.stringify(row), /7531/);
  });
});

describe("durationBand", () => {
  test("the five bands and their edges", () => {
    const cases: [number, string][] = [
      [0, "under_1s"],
      [999, "under_1s"],
      [1_000, "1_3s"],
      [2_999, "1_3s"],
      [3_000, "3_10s"],
      [9_999, "3_10s"],
      [10_000, "10_30s"],
      [29_999, "10_30s"],
      [30_000, "over_30s"],
      [45_000, "over_30s"],
    ];
    for (const [ms, band] of cases) assert.equal(durationBand(ms), band, String(ms));
    assert.deepEqual([...DURATION_BANDS], ["under_1s", "1_3s", "3_10s", "10_30s", "over_30s"]);
  });

  test("a number that is not a duration reads as the shortest band", () => {
    assert.equal(durationBand(-1), "under_1s");
    assert.equal(durationBand(Number.NaN), "under_1s");
  });
});

describe("estimateCostUsd", () => {
  test("tokens x the price per million, input and output apart", () => {
    // Haiku is checked on a tenth of a million: a million-token prompt is on
    // its other rate card (below).
    assert.equal(estimateCostUsd("claude-haiku-5-5", 100_000, 0), 0.01);
    assert.equal(estimateCostUsd("claude-haiku-5-5", 0, 1_000_000), 0.5);
    assert.equal(estimateCostUsd("claude-sonnet-5-5", 1_000_000, 0), 2);
    assert.equal(estimateCostUsd("claude-sonnet-5-5", 0, 1_000_000), 10);
    // A small Haiku call and a tailoring call.
    assert.equal(estimateCostUsd("claude-haiku-5-5", 1200, 300), 0.00027);
    assert.equal(estimateCostUsd("claude-sonnet-5-5", 3000, 800), 0.014);
    assert.equal(estimateCostUsd("claude-haiku-5-5", 0, 0), 0);
  });

  test("it reads the config file, not figures of its own", () => {
    const haiku = AI_PRICES_USD["claude-haiku-5-5"];
    const sonnet = AI_PRICES_USD["claude-sonnet-5-5"];
    assert.ok(haiku && sonnet);
    assert.equal(estimateCostUsd("claude-haiku-5-5", 2_000_000 / 100, 0), (haiku.inputPerMTok * 2) / 100);
    assert.equal(estimateCostUsd("claude-sonnet-5-5", 0, 500_000), sonnet.outputPerMTok / 2);
    assert.doesNotMatch(strip(read("lib", "server", "aiUsage.ts")), /PerMTok:\s*\d/);
  });

  test("Haiku 5.5: a prompt over 100,000 tokens pays the higher rate card for the whole request", () => {
    assert.equal(estimateCostUsd("claude-haiku-5-5", 100_000, 1000), 0.0105);
    assert.equal(estimateCostUsd("claude-haiku-5-5", 100_001, 1000), 0.0525005);
    // Sonnet 5.5 has one rate card at any length.
    assert.equal(estimateCostUsd("claude-sonnet-5-5", 200_000, 0), 0.4);
  });

  test("an unknown model has no cost: null, never a guess", () => {
    assert.equal(estimateCostUsd("claude-haiku-9", 1000, 1000), null);
    assert.equal(estimateCostUsd(UNKNOWN_MODEL, 1000, 1000), null);
    assert.equal(estimateCostUsd("", 1000, 1000), null);
    // Names every object has must not read as models.
    assert.equal(estimateCostUsd("constructor", 1000, 1000), null);
    assert.equal(estimateCostUsd("toString", 1000, 1000), null);
    assert.equal(buildUsageRow({ ...call, model: "claude-haiku-9" })?.est_cost_usd, null);
  });

  test("the models the routes run on are in the price list", () => {
    // A model bump in anthropic.ts needs a row in lib/config/aiPricing.ts
    // (a real price, or an explicit null when it is not known yet).
    for (const model of [CLAUDE_MODEL, TAILOR_MODEL]) {
      assert.ok(Object.prototype.hasOwnProperty.call(AI_PRICES_USD, model), `${model} has no row in aiPricing.ts`);
    }
  });

  test("the price file says where and when its figures came from", () => {
    const src = read("lib", "config", "aiPricing.ts");
    assert.match(src, /platform\.claude\.com\/docs\/en\/about-claude\/pricing/);
    assert.match(src, /AI_PRICING_AS_OF = "\d{4}-\d{2}-\d{2}"/);
    assert.match(src, /ESTIMATE/);
  });
});

describe("usageTokens", () => {
  test("reads input and output from the reply's usage", () => {
    assert.deepEqual(usageTokens({ usage: { input_tokens: 812, output_tokens: 96 } }), {
      inputTokens: 812,
      outputTokens: 96,
    });
  });

  test("prompt-cache tokens are counted as input", () => {
    assert.deepEqual(
      usageTokens({
        usage: { input_tokens: 100, cache_creation_input_tokens: 2000, cache_read_input_tokens: 300, output_tokens: 50 },
      }),
      { inputTokens: 2400, outputTokens: 50 },
    );
  });

  test("a reply without usable usage counts nothing", () => {
    for (const data of [null, undefined, {}, { usage: null }, { usage: "812" }, { usage: { input_tokens: "812" } }, "text"]) {
      assert.deepEqual(usageTokens(data), { inputTokens: 0, outputTokens: 0 });
    }
  });
});

describe("replyOutcome", () => {
  const reply = (text: string, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "text", text }] });

  test("ok: the text holds a JSON object or array, fenced or not", () => {
    assert.equal(replyOutcome(reply('{"letter":"Dear Hiring Manager"}')), "ok");
    assert.equal(replyOutcome(reply('["Led a team of {{number}}"]')), "ok");
    assert.equal(replyOutcome(reply("[]")), "ok", "an empty list is the model's answer, not a fault");
    assert.equal(replyOutcome(reply('```json\n{"jobTitle":"Accountant"}\n```')), "ok");
    assert.equal(replyOutcome(reply('Here you go: {"a":1}')), "ok");
  });

  test("refused: the API's own stop reason", () => {
    assert.equal(replyOutcome({ stop_reason: "refusal", content: [] }), "refused");
    assert.equal(replyOutcome(reply('{"a":1}', "refusal")), "refused");
  });

  test("invalid_output: cut off, prose, empty, or not a reply at all", () => {
    assert.equal(replyOutcome(reply('{"letter":"Dear Hiring Mana', "max_tokens")), "invalid_output");
    assert.equal(replyOutcome(reply("I could not find any requirements.")), "invalid_output");
    assert.equal(replyOutcome(reply("")), "invalid_output");
    assert.equal(
      replyOutcome({ stop_reason: "max_tokens", content: [{ type: "thinking", thinking: "", signature: "s" }] }),
      "invalid_output",
    );
    assert.equal(replyOutcome(null), "invalid_output");
    assert.equal(replyOutcome("{}"), "invalid_output");
  });
});

describe("recordAiUsage", () => {
  type Write = { table: string; row: AiUsageRow };
  const NOW = new Date("2026-12-11T09:30:00.000Z");

  function fakeDb(opts: { insertFails?: Error; removeFails?: Error } = {}) {
    const inserts: Write[] = [];
    const removes: { table: string; filter: string }[] = [];
    return {
      inserts,
      removes,
      deps: {
        configured: () => true,
        insert: async (table: string, row: AiUsageRow) => {
          if (opts.insertFails) throw opts.insertFails;
          inserts.push({ table, row });
        },
        remove: async (table: string, filter: string) => {
          if (opts.removeFails) throw opts.removeFails;
          removes.push({ table, filter });
        },
        now: () => NOW,
        random: () => 0.99, // no sweep unless a test asks for one
      },
    };
  }

  async function captureErrors(fn: () => Promise<void>): Promise<string[]> {
    const lines: string[] = [];
    const orig = console.error;
    console.error = (...args: unknown[]) => {
      lines.push(args.map(String).join(" "));
    };
    try {
      await fn();
    } finally {
      console.error = orig;
    }
    return lines;
  }

  beforeEach(() => resetAiUsageStateForTests());

  test("writes the built row, and only that, to ai_usage", async () => {
    const db = fakeDb();
    await recordAiUsage(call, db.deps);
    assert.deepEqual(db.inserts, [{ table: "ai_usage", row: buildUsageRow(call) }]);
    assert.equal(AI_USAGE_TABLE, "ai_usage");
    assert.deepEqual(db.removes, []);
  });

  test("does nothing when Supabase is not configured", async () => {
    const db = fakeDb();
    await recordAiUsage(call, { ...db.deps, configured: () => false });
    assert.deepEqual(db.inserts, []);
    assert.deepEqual(db.removes, []);
  });

  test("with the real client and no Supabase variables in the environment it is a no-op", async (t) => {
    // The path local dev and CI take. Never run against a real project.
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      t.skip("Supabase variables are set in this shell");
      return;
    }
    const lines = await captureErrors(() => recordAiUsage(call));
    assert.deepEqual(lines, []);
  });

  test("a row that cannot be built is not written", async () => {
    const db = fakeDb();
    await recordAiUsage({ ...call, route: "something_else" } as unknown as AiUsageInput, db.deps);
    assert.deepEqual(db.inserts, []);
  });

  test("a failed write never throws, and logs the table and the status only", async () => {
    // What PostgREST answers when a CHECK constraint refuses a row: the
    // client's error message quotes the row.
    const refused = new Error(
      'Supabase POST ai_usage → 400 {"code":"23514","details":"Failing row contains (41, 2026-12-11, jd_match, claude-haiku-5-5, 1200, 300, ok, 1_3s, 0.00027).","message":"violates check constraint"}',
    );
    const db = fakeDb({ insertFails: refused });
    const lines = await captureErrors(() => recordAiUsage(call, db.deps));
    assert.deepEqual(lines, ["[aiUsage] ai_usage insert 400"]);
  });

  test("describeUsageError prints nothing but the table, the step and a status", () => {
    assert.equal(describeUsageError("insert", new Error("Supabase POST ai_usage → 404 {\"message\":\"relation does not exist\"}")), "ai_usage insert 404");
    assert.equal(
      describeUsageError("sweep", new Error("Supabase DELETE ai_usage?created_at=lt.2025-12-11T09%3A30%3A00.000Z → 503 upstream")),
      "ai_usage sweep 503",
    );
    // Not from the database (a network failure, the write's own timeout, anything else).
    assert.equal(describeUsageError("insert", new TypeError("fetch failed: Layla Haddad")), "ai_usage insert failed");
    assert.equal(describeUsageError("insert", { name: "TimeoutError" }), "ai_usage insert failed");
    assert.equal(describeUsageError("insert", "Supabase POST ai_usage → 500"), "ai_usage insert failed");
  });

  test("a table that is not there yet does not print a line for every call", async () => {
    const db = fakeDb({ insertFails: new Error("Supabase POST ai_usage → 404 {}") });
    const lines = await captureErrors(async () => {
      for (let i = 0; i < 5; i++) await recordAiUsage(call, db.deps);
    });
    assert.deepEqual(lines, ["[aiUsage] ai_usage insert 404"]);
  });

  test("retention: a share of the writes delete rows older than 12 months", async () => {
    const db = fakeDb();
    await recordAiUsage(call, { ...db.deps, random: () => 0.001 });
    assert.equal(db.inserts.length, 1);
    assert.deepEqual(db.removes, [
      { table: "ai_usage", filter: `created_at=lt.${encodeURIComponent("2025-12-11T09:30:00.000Z")}` },
    ]);
    assert.equal(expiredFilter(NOW), db.removes[0].filter);
  });

  test("retention: most writes do not sweep, and one instance sweeps at most once a day", async () => {
    const db = fakeDb();
    await recordAiUsage(call, db.deps); // random 0.99
    assert.deepEqual(db.removes, []);
    const always = { ...db.deps, random: () => 0 };
    await recordAiUsage(call, always);
    await recordAiUsage(call, always);
    await recordAiUsage(call, { ...always, now: () => new Date(NOW.getTime() + 23 * 3_600_000) });
    assert.equal(db.removes.length, 1);
    await recordAiUsage(call, { ...always, now: () => new Date(NOW.getTime() + 25 * 3_600_000) });
    assert.equal(db.removes.length, 2);
    assert.equal(db.inserts.length, 5);
  });

  test("a failed sweep never throws and says only that", async () => {
    const db = fakeDb({ removeFails: new Error("Supabase DELETE ai_usage?created_at=lt.x → 500 boom") });
    const lines = await captureErrors(() => recordAiUsage(call, { ...db.deps, random: () => 0 }));
    assert.equal(db.inserts.length, 1);
    assert.deepEqual(lines, ["[aiUsage] ai_usage sweep 500"]);
  });

  test("nothing a dependency throws can escape", async () => {
    const db = fakeDb();
    await recordAiUsage(call, {
      ...db.deps,
      configured: () => {
        throw new Error("boom");
      },
    });
    await recordAiUsage(call, {
      ...db.deps,
      now: () => {
        throw new Error("boom");
      },
    });
  });
});

describe("the code, the table and the call sites agree (source contract)", () => {
  const sql = read("supabase", "migrations", "20261211_ai_usage.sql");
  const listIn = (column: string): string[] => {
    const m = new RegExp(`check \\(${column} in \\(([^)]*)\\)\\)`).exec(sql.replace(/\s+/g, " "));
    assert.ok(m, `the migration must constrain ${column}`);
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  };

  test("the CHECK constraints hold the same lists as the code", () => {
    assert.deepEqual(listIn("route").sort(), [...AI_ROUTES].sort());
    assert.deepEqual(listIn("outcome").sort(), [...AI_OUTCOMES].sort());
    assert.deepEqual(listIn("duration_band").sort(), [...DURATION_BANDS].sort());
  });

  test("the table has the allowed columns and no other", () => {
    const body = /create table if not exists public\.ai_usage \(([\s\S]*?)\n\);/.exec(sql);
    assert.ok(body);
    const columns = body[1]
      .split("\n")
      .map((line) => /^ {2}([a-z_]+) +[a-z]/.exec(line)?.[1])
      .filter((name): name is string => Boolean(name));
    assert.deepEqual(columns, ["id", "created_at", ...AI_USAGE_COLUMNS]);
  });

  test("server-role only, 12 months stated, and the views cannot be read with the anon key", () => {
    assert.match(sql, /alter table public\.ai_usage enable row level security;/);
    assert.doesNotMatch(sql, /create policy/i);
    assert.match(sql, /revoke all on public\.ai_usage from anon, authenticated;/);
    assert.match(sql, /comment on table public\.ai_usage is\s+'[^']*12 months/);
    for (const view of ["ai_usage_daily", "ai_usage_per_report"]) {
      assert.match(sql, new RegExp(`create or replace view public\\.${view}\\s+with \\(security_invoker = true\\)`));
      assert.match(sql, new RegExp(`revoke all on public\\.${view} from anon, authenticated;`));
    }
  });

  test("the checker's labels start with checker_, which is how the per-report view finds them", () => {
    assert.deepEqual(
      AI_ROUTES.filter((r) => r.startsWith("checker_")),
      ["checker_parse"],
    );
    assert.match(sql, /where starts_with\(route, 'checker_'\)/);
  });

  // Every .ts file under app/ and lib/ that is not a test.
  const sources = (["app", "lib"] as const).flatMap((dir) =>
    (fs.readdirSync(path.join(process.cwd(), dir), { recursive: true }) as string[])
      .map((rel) => path.join(dir, rel))
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.ts$/.test(file)),
  );

  test("nothing calls the Messages API except through callAnthropic", () => {
    const direct = sources.filter((file) => /api\.anthropic\.com/.test(strip(read(file))));
    assert.deepEqual(
      direct.map((f) => f.replace(/\\/g, "/")),
      ["lib/server/anthropicCall.ts"],
    );
  });

  test("every route label has exactly one call site, and every call site a label from the list", () => {
    const used: string[] = [];
    for (const file of sources) {
      if (file.replace(/\\/g, "/") === "lib/server/anthropicCall.ts") continue;
      for (const m of strip(read(file)).matchAll(/callAnthropic\(\s*("[^"]*"|[^,\s]+)/g)) {
        assert.match(m[1], /^"[a-z_]+"$/, `${file}: the label must be a literal, not ${m[1]}`);
        used.push(m[1].slice(1, -1));
      }
    }
    assert.deepEqual(used.sort(), [...AI_ROUTES].sort());
  });

  test("the log code sees nothing of the request and prints nothing but its one line", () => {
    for (const file of ["aiUsage.ts", "anthropicCall.ts"]) {
      const code = strip(read("lib", "server", file));
      assert.doesNotMatch(
        code,
        /getClientIp|x-forwarded-for|headers\(\)|cookies\(\)|NextRequest|\brequest\b|userAgent|hashToken|createHash|nanoid|randomUUID/,
        `${file} must not read anything about the caller`,
      );
    }
    const usage = strip(read("lib", "server", "aiUsage.ts"));
    assert.deepEqual(usage.match(/console\.\w+\([^\n]*/g), ["console.error(`[aiUsage] ${describeUsageError(step, err)}`);"]);
    assert.doesNotMatch(strip(read("lib", "server", "anthropicCall.ts")), /console\./);
  });
});
