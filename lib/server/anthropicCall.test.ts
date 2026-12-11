/**
 * Tests for the one place the server calls the Messages API
 * (lib/server/anthropicCall.ts).
 *
 * Two things are guarded. The route gets exactly what its own fetch used to
 * give it (the same request out, the same Response or the same error back,
 * the body unread). And the cost log gets one row's worth of numbers per
 * call, written only when the scheduled task runs, which can never fail or
 * hold up the call. No network: fetch is a stand-in.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { ANTHROPIC_TIMEOUT_MS } from "./anthropic";
import type { AiUsageInput } from "./aiUsage";
import { ANTHROPIC_MESSAGES_URL, makeAnthropicCaller } from "./anthropicCall";

type Sent = { url: string; init: RequestInit };

const BODY = {
  model: "claude-haiku-5-5",
  max_tokens: 2048,
  output_config: { effort: "low" },
  system: "You extract requirements.",
  messages: [{ role: "user", content: "Layla Haddad, accountant, passport X123" }],
};

const REPLY = {
  stop_reason: "end_turn",
  content: [{ type: "text", text: '{"jobTitle":"Accountant"}' }],
  usage: { input_tokens: 812, output_tokens: 96 },
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

function harness(respond: (sent: Sent) => Promise<Response> | Response) {
  const sent: Sent[] = [];
  const tasks: (() => Promise<void>)[] = [];
  const rows: AiUsageInput[] = [];
  const call = makeAnthropicCaller({
    fetchImpl: (async (url: unknown, init?: RequestInit) => {
      const s = { url: String(url), init: init ?? {} };
      sent.push(s);
      return respond(s);
    }) as typeof fetch,
    schedule: (task) => {
      tasks.push(task);
    },
    write: async (usage) => {
      rows.push(usage);
    },
  });
  /** What `after()` does once the response has gone. */
  const flush = async () => {
    for (const task of tasks.splice(0)) await task();
  };
  return { call, sent, tasks, rows, flush };
}

describe("callAnthropic: what the route sees is unchanged", () => {
  test("sends the same request the routes used to send", async () => {
    const h = harness(() => json(REPLY));
    await h.call("jd_match", "sk-test", BODY);
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].url, "https://api.anthropic.com/v1/messages");
    assert.equal(ANTHROPIC_MESSAGES_URL, "https://api.anthropic.com/v1/messages");
    assert.equal(h.sent[0].init.method, "POST");
    assert.deepEqual(h.sent[0].init.headers, {
      "x-api-key": "sk-test",
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    });
    assert.deepEqual(JSON.parse(String(h.sent[0].init.body)), BODY);
    assert.ok(h.sent[0].init.signal instanceof AbortSignal, "every call is bounded");
  });

  test("the time limit is the caller's, 25 s when none is given", async () => {
    const original = AbortSignal.timeout;
    const asked: number[] = [];
    AbortSignal.timeout = (ms: number) => {
      asked.push(ms);
      return original.call(AbortSignal, ms);
    };
    try {
      const h = harness(() => json(REPLY));
      await h.call("jd_match", "sk-test", BODY);
      await h.call("checker_parse", "sk-test", BODY, 45_000);
      await h.flush();
    } finally {
      AbortSignal.timeout = original;
    }
    assert.deepEqual(asked, [ANTHROPIC_TIMEOUT_MS, 45_000]);
  });

  test("returns fetch's own Response with its body still unread", async () => {
    const response = json(REPLY);
    const h = harness(() => response);
    const res = await h.call("jd_match", "sk-test", BODY);
    assert.equal(res, response);
    assert.equal(res.bodyUsed, false);
    assert.deepEqual(await res.json(), REPLY);
  });

  test("a non-2xx answer comes back as it is, its error text for the route to read", async () => {
    const h = harness(() => json({ type: "error", error: { type: "overloaded_error" } }, 529));
    const res = await h.call("cover_letter", "sk-test", BODY);
    assert.equal(res.ok, false);
    assert.equal(res.status, 529);
    assert.match(await res.text(), /overloaded_error/);
  });

  test("a timeout or a network failure rejects with the very same error", async () => {
    const timeout = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    const network = new TypeError("fetch failed");
    for (const err of [timeout, network]) {
      const h = harness(() => {
        throw err;
      });
      await assert.rejects(h.call("tailor", "sk-test", { ...BODY, model: "claude-sonnet-5-5" }), (caught) => caught === err);
    }
  });
});

describe("callAnthropic: one row's worth of numbers per call, after the response", () => {
  test("nothing is written until the scheduled task runs", async () => {
    const h = harness(() => json(REPLY));
    const res = await h.call("jd_match", "sk-test", BODY);
    await res.json();
    assert.equal(h.tasks.length, 1, "one task per call");
    assert.deepEqual(h.rows, [], "the write waits for the response to go");
    await h.flush();
    assert.equal(h.rows.length, 1);
  });

  test("a good reply: route, model, tokens from usage, ok, a duration", async () => {
    const h = harness(() => json(REPLY));
    await h.call("jd_match", "sk-test", BODY);
    await h.flush();
    const [row] = h.rows;
    assert.deepEqual(Object.keys(row).sort(), ["durationMs", "inputTokens", "model", "outcome", "outputTokens", "route"]);
    assert.deepEqual(
      { ...row, durationMs: 0 },
      { route: "jd_match", model: "claude-haiku-5-5", inputTokens: 812, outputTokens: 96, outcome: "ok", durationMs: 0 },
    );
    assert.ok(Number.isFinite(row.durationMs) && row.durationMs >= 0);
  });

  test("nothing of the prompt, the reply or the key is handed to the log", async () => {
    const h = harness(() => json(REPLY));
    await h.call("jd_match", "sk-test", BODY);
    await h.flush();
    assert.doesNotMatch(JSON.stringify(h.rows), /Layla|X123|Accountant|requirements|sk-test/);
  });

  test("the route may read the body before or after the log does", async () => {
    const h = harness(() => json(REPLY));
    const res = await h.call("jd_match", "sk-test", BODY);
    await h.flush(); // the log's copy first
    assert.deepEqual(await res.json(), REPLY); // the route's own read still works
    assert.equal(h.rows[0].inputTokens, 812);
  });

  test("a refusal and a cut-off reply are told apart, and still cost their tokens", async () => {
    const refused = harness(() => json({ stop_reason: "refusal", content: [], usage: { input_tokens: 500, output_tokens: 4 } }));
    await refused.call("linkedin_message", "sk-test", BODY);
    await refused.flush();
    assert.deepEqual([refused.rows[0].outcome, refused.rows[0].inputTokens, refused.rows[0].outputTokens], ["refused", 500, 4]);

    const cut = harness(() =>
      json({
        stop_reason: "max_tokens",
        content: [{ type: "text", text: '{"letter":"Dear Hiring Mana' }],
        usage: { input_tokens: 700, output_tokens: 2048 },
      }),
    );
    await cut.call("cover_letter", "sk-test", BODY);
    await cut.flush();
    assert.deepEqual([cut.rows[0].outcome, cut.rows[0].outputTokens], ["invalid_output", 2048]);
  });

  test("a 200 whose body is not JSON is invalid_output with no tokens", async () => {
    const h = harness(() => new Response("<html>bad gateway</html>", { status: 200 }));
    await h.call("describe", "sk-test", BODY);
    await h.flush();
    assert.deepEqual(
      [h.rows[0].outcome, h.rows[0].inputTokens, h.rows[0].outputTokens],
      ["invalid_output", 0, 0],
    );
  });

  test("a non-2xx answer is an error row with no tokens, and its body is not read by the log", async () => {
    const response = json({ type: "error", error: { message: "Layla Haddad" } }, 400);
    const h = harness(() => response);
    const res = await h.call("ai_improve", "sk-test", BODY);
    await h.flush();
    assert.deepEqual(
      { ...h.rows[0], durationMs: 0 },
      { route: "ai_improve", model: "claude-haiku-5-5", inputTokens: 0, outputTokens: 0, outcome: "error", durationMs: 0 },
    );
    assert.equal(res.bodyUsed, false);
  });

  test("a timeout and a network failure are rows too", async () => {
    const timeout = Object.assign(new Error("aborted"), { name: "TimeoutError" });
    const h = harness(() => {
      throw timeout;
    });
    await assert.rejects(h.call("checker_parse", "sk-test", BODY, 45_000));
    await h.flush();
    assert.deepEqual([h.rows[0].route, h.rows[0].outcome, h.rows[0].inputTokens], ["checker_parse", "timeout", 0]);

    const down = harness(() => {
      throw new TypeError("fetch failed");
    });
    await assert.rejects(down.call("jd_rewrite_bullet", "sk-test", BODY));
    await down.flush();
    assert.equal(down.rows[0].outcome, "error");
  });

  test("a retry is a second call and a second row", async () => {
    const h = harness(() => json(REPLY));
    await h.call("tailor", "sk-test", { ...BODY, model: "claude-sonnet-5-5" });
    await h.call("tailor", "sk-test", { ...BODY, model: "claude-sonnet-5-5" });
    await h.flush();
    assert.deepEqual(h.rows.map((r) => [r.route, r.model]), [
      ["tailor", "claude-sonnet-5-5"],
      ["tailor", "claude-sonnet-5-5"],
    ]);
  });
});

describe("callAnthropic: the log can never cost the call anything", () => {
  test("a write that throws is swallowed", async () => {
    const tasks: (() => Promise<void>)[] = [];
    const call = makeAnthropicCaller({
      fetchImpl: (async () => json(REPLY)) as typeof fetch,
      schedule: (task) => {
        tasks.push(task);
      },
      write: async () => {
        throw new Error("database is down");
      },
    });
    const res = await call("jd_match", "sk-test", BODY);
    assert.deepEqual(await res.json(), REPLY);
    for (const task of tasks) await task(); // must not reject
  });

  test("a scheduler that throws is swallowed", async () => {
    const call = makeAnthropicCaller({
      fetchImpl: (async () => json(REPLY)) as typeof fetch,
      schedule: () => {
        throw new Error("no request scope");
      },
      write: async () => {},
    });
    const res = await call("jd_match", "sk-test", BODY);
    assert.deepEqual(await res.json(), REPLY);
  });

  test("outside a request, where after() throws, the write runs detached and the call is unaffected", async () => {
    // The default scheduler: next/server's after(), which has no request here.
    const rows: AiUsageInput[] = [];
    let wrote: () => void = () => {};
    const written = new Promise<void>((resolve) => {
      wrote = resolve;
    });
    const call = makeAnthropicCaller({
      fetchImpl: (async () => json(REPLY)) as typeof fetch,
      write: async (usage) => {
        rows.push(usage);
        wrote();
      },
    });
    const res = await call("jd_match", "sk-test", BODY);
    assert.deepEqual(await res.json(), REPLY);
    await written;
    assert.equal(rows[0].outcome, "ok");
  });
});
