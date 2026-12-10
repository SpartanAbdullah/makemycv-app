/**
 * The one place the server calls the Messages API (2026-12-11).
 *
 * Every AI route used to carry its own copy of the same fetch. They now call
 * `callAnthropic(route, apiKey, body, timeoutMs)`, which sends exactly what
 * that fetch sent, hands back the same Response, and notes one anonymous
 * row for the cost log (./aiUsage.ts) per call: a retry is a second call and
 * a second row.
 *
 * What a route gets is unchanged: the Response is the one fetch returned,
 * its body unread, and a failed or timed-out request rejects with the same
 * error as before. The log reads a COPY of the body (`res.clone()`) for the
 * token counts and one of three words (ok / refused / invalid_output), and
 * keeps nothing else of it.
 *
 * The row is written AFTER the response has been sent, through `after()`
 * from next/server (on Vercel that is `waitUntil`), so the write can neither
 * slow the answer nor fail it. Outside a request (a script, a unit test)
 * `after()` throws; the write then runs detached, with nobody waiting on it.
 *
 * This file is apart from ./anthropic.ts on purpose: that one has no imports
 * and is read by the reply parsers and their unit tests, and this one pulls
 * in next/server and the database client.
 */
import { after } from "next/server";
import { ANTHROPIC_TIMEOUT_MS, anthropicSignal, isTimeoutError } from "./anthropic";
import { recordAiUsage, replyOutcome, usageTokens, type AiOutcome, type AiRoute, type AiUsageInput } from "./aiUsage";

export const ANTHROPIC_MESSAGES_URL = "https://api.anthropic.com/v1/messages";

/** A Messages API request body. `model` is read for the cost log; nothing else is. */
export type MessagesBody = { model: string } & Record<string, unknown>;

type Reading = Pick<AiUsageInput, "outcome" | "inputTokens" | "outputTokens" | "durationMs">;

export type AnthropicCallerDeps = {
  fetchImpl: typeof fetch;
  /** Runs `task` once the response has gone. Must not throw. */
  schedule: (task: () => Promise<void>) => void;
  write: (usage: AiUsageInput) => Promise<void>;
};

function afterResponse(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    // Not inside a request: nothing to wait for.
    void task();
  }
}

export function makeAnthropicCaller(overrides: Partial<AnthropicCallerDeps> = {}) {
  const schedule = overrides.schedule ?? afterResponse;
  const write = overrides.write ?? recordAiUsage;

  return async function callAnthropic(
    route: AiRoute,
    apiKey: string,
    body: MessagesBody,
    timeoutMs: number = ANTHROPIC_TIMEOUT_MS,
  ): Promise<Response> {
    const startedAt = Date.now();
    const model = body.model;

    /** Note one row for this call. Can never throw into the route. */
    const note = (reading: Promise<Reading>): void => {
      try {
        schedule(async () => {
          try {
            await write({ route, model, ...(await reading) });
          } catch {
            // The log is never worth an error.
          }
        });
      } catch {
        // Nor is failing to schedule it.
      }
    };
    const failed = (outcome: AiOutcome): Promise<Reading> =>
      Promise.resolve({ outcome, inputTokens: 0, outputTokens: 0, durationMs: Date.now() - startedAt });

    let res: Response;
    try {
      // Looked up per call, so a test can stand in for the network.
      res = await (overrides.fetchImpl ?? fetch)(ANTHROPIC_MESSAGES_URL, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
        // Bounded: a stalled upstream answers 504 in 25 s instead of holding
        // the user's spinner until the platform kills the function.
        signal: anthropicSignal(timeoutMs),
      });
    } catch (err) {
      note(failed(isTimeoutError(err) ? "timeout" : "error"));
      throw err;
    }

    if (!res.ok) {
      // Not billed, and the body is Anthropic's error text: the route logs
      // it (logAiFailure), the cost log does not read it.
      note(failed("error"));
      return res;
    }

    let copy: Response;
    try {
      copy = res.clone();
    } catch {
      // A Response fresh from fetch can always be cloned. If that ever stops
      // being true the call still succeeds, and this one call goes unlogged.
      return res;
    }
    // Read now, beside the route's own read of `res`; written later. Never
    // rejects. The duration ends when the whole reply has arrived.
    note(
      copy.json().then(
        (data: unknown): Reading => ({
          outcome: replyOutcome(data),
          ...usageTokens(data),
          durationMs: Date.now() - startedAt,
        }),
        (err: unknown): Reading => ({
          // The time limit covers the body too; anything else is a body that
          // is not JSON, which no route can use.
          outcome: isTimeoutError(err) ? "timeout" : "invalid_output",
          inputTokens: 0,
          outputTokens: 0,
          durationMs: Date.now() - startedAt,
        }),
      ),
    );
    return res;
  };
}

/**
 * POST one request to the Messages API and note it in the cost log.
 * `route` says which feature is asking (AI_ROUTES in ./aiUsage.ts).
 */
export const callAnthropic = makeAnthropicCaller();
