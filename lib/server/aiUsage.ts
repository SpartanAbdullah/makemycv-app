/**
 * The AI cost log (2026-12-11): one anonymous row per call to the Messages
 * API, so the owner can see what the AI features cost per day, per route and
 * per checker report. Server-only.
 *
 * WHAT A ROW HOLDS, AND NOTHING ELSE (owner's rule, 2026-12-11):
 *
 *   created_at     set by the database when the row is written
 *   route          one of AI_ROUTES
 *   model          the model id the code asked for
 *   input_tokens   from the reply's `usage`
 *   output_tokens  from the reply's `usage`
 *   outcome        one of AI_OUTCOMES
 *   duration_band  one of DURATION_BANDS (never the milliseconds)
 *   est_cost_usd   tokens x the list price in lib/config/aiPricing.ts
 *
 * No text of any kind: not the prompt, not the reply, not an error message.
 * Nothing about the caller: no IP address, no hash of one, no user, session
 * or request id, no country, no user agent. A row cannot be tied to a person
 * or to another row. `buildUsageRow()` is the only way a row is made, it
 * takes numbers and two enums, and aiUsage.test.ts fails when it returns any
 * other key. Adding a column is the owner's decision, not a refactor.
 *
 * The write can never cost the user anything: it happens after the response
 * has been sent (lib/server/anthropicCall.ts), does nothing when Supabase is
 * not configured, has its own short timeout and never throws. A failed write
 * prints the table and the HTTP status only: the database's own error text
 * can quote the row.
 *
 * Rows are kept for 12 months. There is no scheduled job in this app (see
 * `issueCode` / `signIn` in ./account.ts), so a small share of the writes
 * also delete what is older.
 *
 * Table and views: supabase/migrations/20261211_ai_usage.sql.
 */
import { AI_PRICES_USD } from "../config/aiPricing";
import { responseText } from "./anthropic";
import { sbDeleteOnly, sbInsertOnly, supabaseConfigured } from "./supabase";

export const AI_USAGE_TABLE = "ai_usage";

/**
 * Which feature made the call. A label is the argument of one
 * `callAnthropic()` call site, never anything read from a request. A new
 * route gets a new label here AND in the CHECK constraint of the migration.
 * The résumé checker's labels start with `checker_` (the per-report view
 * selects them by that prefix).
 */
export const AI_ROUTES = [
  "ai_improve", // /api/ai-improve
  "jd_match", // /api/jd-match
  "jd_rewrite_bullet", // /api/jd-match/rewrite-bullet
  "cover_letter", // /api/cover-letter
  "linkedin_message", // /api/linkedin-message
  "tailor", // /api/tailor
  "describe", // /api/describe
  "checker_parse", // /api/resume-checker/parse (lib/resumeChecker/parse.ts)
  "fix_rewrite", // /api/fix-rewrite (checker 3B; needs 20261220_ai_usage_fix_rewrite.sql)
] as const;
export type AiRoute = (typeof AI_ROUTES)[number];

/**
 * What became of ONE call, as far as the call itself can tell (a retry is a
 * second call and a second row):
 *
 *   ok              HTTP 200 and the reply's text holds JSON that parses
 *   refused         HTTP 200 with stop_reason "refusal"
 *   invalid_output  HTTP 200 but no JSON to read: cut off at max_tokens,
 *                   prose, an empty reply, or a body that is not JSON
 *   error           Anthropic answered non-2xx, or the request failed
 *   timeout         our own time limit fired (anthropicSignal)
 *
 * Every route asks the model for JSON, which is why one test fits them all.
 * What this cannot see is a route's own verdict on JSON that did parse (a
 * letter that is too short, a plan whose every change failed the checks, a
 * model that answered `[]`): those are "ok" here.
 */
export const AI_OUTCOMES = ["ok", "refused", "invalid_output", "error", "timeout"] as const;
export type AiOutcome = (typeof AI_OUTCOMES)[number];

/** How long the call took, as a band. The milliseconds are never stored. */
export const DURATION_BANDS = ["under_1s", "1_3s", "3_10s", "10_30s", "over_30s"] as const;
export type DurationBand = (typeof DURATION_BANDS)[number];

/** The columns the code writes. `created_at` is the database's `default now()`. */
export const AI_USAGE_COLUMNS = [
  "route",
  "model",
  "input_tokens",
  "output_tokens",
  "outcome",
  "duration_band",
  "est_cost_usd",
] as const;

export type AiUsageRow = {
  route: AiRoute;
  model: string;
  input_tokens: number;
  output_tokens: number;
  outcome: AiOutcome;
  duration_band: DurationBand;
  est_cost_usd: number | null;
};

/** What the call site knows about one call. */
export type AiUsageInput = {
  route: AiRoute;
  model: string;
  inputTokens: number;
  outputTokens: number;
  outcome: AiOutcome;
  durationMs: number;
};

/** Stored in place of a model id that is not shaped like one. */
export const UNKNOWN_MODEL = "unknown";
/** A model id: lower-case letters, digits, dots and hyphens. Never free text. */
const MODEL_ID_RE = /^[a-z0-9][a-z0-9.-]{0,63}$/;
/** Far above any real call (the largest reply is 8,192 tokens); keeps a bad number out of the sums. */
const MAX_TOKENS_PER_ROW = 10_000_000;

function tokenCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Math.floor(value), MAX_TOKENS_PER_ROW);
}

export function durationBand(ms: number): DurationBand {
  if (!(ms >= 1_000)) return "under_1s"; // also NaN and negatives
  if (ms < 3_000) return "1_3s";
  if (ms < 10_000) return "3_10s";
  if (ms < 30_000) return "10_30s";
  return "over_30s";
}

/**
 * List-price estimate of one call in US dollars, or null when the model has
 * no price in lib/config/aiPricing.ts (never a guess). Eight decimal places:
 * one small Haiku call is a few hundredths of a cent.
 */
export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number | null {
  const price = Object.prototype.hasOwnProperty.call(AI_PRICES_USD, model) ? AI_PRICES_USD[model] : null;
  if (!price) return null;
  const input = tokenCount(inputTokens);
  const output = tokenCount(outputTokens);
  const card = price.longPrompt && input > price.longPrompt.overInputTokens ? price.longPrompt : price;
  const usd = (input * card.inputPerMTok + output * card.outputPerMTok) / 1_000_000;
  return Math.round(usd * 1e8) / 1e8;
}

/**
 * The row for one call: exactly AI_USAGE_COLUMNS, or null when the route or
 * the outcome is not on its list (then nothing is written at all).
 *
 * It reads six named fields and ignores everything else on the object it is
 * given, so nothing a caller attaches by mistake can reach the table. A
 * model id that is not shaped like one is stored as "unknown".
 */
export function buildUsageRow(input: unknown): AiUsageRow | null {
  if (!input || typeof input !== "object") return null;
  const { route, model, inputTokens, outputTokens, outcome, durationMs } = input as Record<string, unknown>;
  if (!(AI_ROUTES as readonly unknown[]).includes(route)) return null;
  if (!(AI_OUTCOMES as readonly unknown[]).includes(outcome)) return null;

  const modelId = typeof model === "string" && MODEL_ID_RE.test(model) ? model : UNKNOWN_MODEL;
  const input_tokens = tokenCount(inputTokens);
  const output_tokens = tokenCount(outputTokens);
  return {
    route: route as AiRoute,
    model: modelId,
    input_tokens,
    output_tokens,
    outcome: outcome as AiOutcome,
    duration_band: durationBand(typeof durationMs === "number" ? durationMs : 0),
    // A call we stopped waiting for never told us its usage, and Anthropic
    // may still bill what it had generated: the cost is unknown, not zero.
    est_cost_usd: outcome === "timeout" ? null : estimateCostUsd(modelId, input_tokens, output_tokens),
  };
}

/**
 * Token counts from a Messages API reply's `usage`.
 *
 * Prompt-cache tokens (`cache_creation_input_tokens`,
 * `cache_read_input_tokens`) are added into the input count and so priced at
 * the plain input rate: the true rates are 1.25x or 2x for a cache write and
 * 0.1x or less for a cache read. No route uses prompt caching today, so both
 * are zero; if one starts to, this estimate drifts until they are priced
 * apart. Thinking tokens are already inside `output_tokens`.
 */
export function usageTokens(data: unknown): { inputTokens: number; outputTokens: number } {
  const usage = (data as { usage?: unknown } | null)?.usage;
  if (!usage || typeof usage !== "object") return { inputTokens: 0, outputTokens: 0 };
  const u = usage as Record<string, unknown>;
  return {
    inputTokens: Math.min(
      tokenCount(u.input_tokens) + tokenCount(u.cache_creation_input_tokens) + tokenCount(u.cache_read_input_tokens),
      MAX_TOKENS_PER_ROW,
    ),
    outputTokens: tokenCount(u.output_tokens),
  };
}

/** True when `text` holds a JSON object or array that parses, code fences aside. */
function holdsJson(text: string): boolean {
  const cleaned = text.replace(/```(?:json)?\s*/g, "").replace(/```/g, "").trim();
  for (const [open, close] of [["{", "}"], ["[", "]"]] as const) {
    const start = cleaned.indexOf(open);
    const end = cleaned.lastIndexOf(close);
    if (start === -1 || end <= start) continue;
    try {
      JSON.parse(cleaned.slice(start, end + 1));
      return true;
    } catch {
      // try the other bracket
    }
  }
  return false;
}

/**
 * The outcome of a call that answered HTTP 200, read from the parsed body.
 * It returns one of three words and keeps nothing of what it read.
 */
export function replyOutcome(data: unknown): Extract<AiOutcome, "ok" | "refused" | "invalid_output"> {
  if (!data || typeof data !== "object") return "invalid_output";
  if ((data as { stop_reason?: unknown }).stop_reason === "refusal") return "refused";
  return holdsJson(responseText(data)) ? "ok" : "invalid_output";
}

// --- Writing ---

/** Upper bound on one write. Nobody is waiting, but the function is. */
const WRITE_TIMEOUT_MS = 4_000;
const RETENTION_MONTHS = 12;
/** One write in fifty also deletes what is past its 12 months... */
const SWEEP_CHANCE = 0.02;
/** ...and one instance does so at most once a day. */
const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000;
/** A missing table would otherwise print a line for every AI call. */
const LOG_EVERY_MS = 10 * 60 * 1000;

export type AiUsageDeps = {
  configured: () => boolean;
  insert: (table: string, row: AiUsageRow) => Promise<unknown>;
  remove: (table: string, filter: string) => Promise<unknown>;
  now: () => Date;
  random: () => number;
};

const liveDeps: AiUsageDeps = {
  configured: supabaseConfigured,
  insert: (table, row) => sbInsertOnly(table, row, WRITE_TIMEOUT_MS),
  remove: (table, filter) => sbDeleteOnly(table, filter, WRITE_TIMEOUT_MS),
  now: () => new Date(),
  random: Math.random,
};

/**
 * "ai_usage insert 404": the table, the step and the HTTP status, and never
 * anything else. The database client's error text carries the first 200
 * characters of PostgREST's answer, which for a rejected row can quote the
 * row; an error that is not from the database is reduced to "failed".
 */
export function describeUsageError(step: "insert" | "sweep", err: unknown): string {
  const message = err instanceof Error ? err.message : "";
  const status = /^Supabase [A-Z]+ \S+ → (\d{3})(?:\s|$)/.exec(message);
  return `${AI_USAGE_TABLE} ${step} ${status ? status[1] : "failed"}`;
}

let lastLoggedAt = 0;
function logUsageError(step: "insert" | "sweep", err: unknown, nowMs: number): void {
  if (lastLoggedAt !== 0 && nowMs - lastLoggedAt < LOG_EVERY_MS) return;
  lastLoggedAt = nowMs;
  console.error(`[aiUsage] ${describeUsageError(step, err)}`);
}

let lastSweepAt = 0;

/** The PostgREST filter for rows past their 12 months. */
export function expiredFilter(now: Date): string {
  const cutoff = new Date(now.getTime());
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  return `created_at=lt.${encodeURIComponent(cutoff.toISOString())}`;
}

/**
 * Write one row. Resolves whatever happens: with Supabase not configured it
 * does nothing, a row that cannot be built is not written, and a failed
 * write is one short log line. Call it only after the response has gone
 * (lib/server/anthropicCall.ts does).
 */
export async function recordAiUsage(input: AiUsageInput, overrides: Partial<AiUsageDeps> = {}): Promise<void> {
  try {
    const deps = { ...liveDeps, ...overrides };
    if (!deps.configured()) return;
    const row = buildUsageRow(input);
    if (!row) return;
    const nowMs = deps.now().getTime();

    try {
      await deps.insert(AI_USAGE_TABLE, row);
    } catch (err) {
      logUsageError("insert", err, nowMs);
      return; // a database that just refused a write is not asked to delete
    }

    // Retention. Marked before the request, so two writes at the same moment
    // do not both sweep; a sweep that fails is tried again another day.
    const due = lastSweepAt === 0 || nowMs - lastSweepAt >= SWEEP_EVERY_MS;
    if (due && deps.random() < SWEEP_CHANCE) {
      lastSweepAt = nowMs;
      try {
        await deps.remove(AI_USAGE_TABLE, expiredFilter(deps.now()));
      } catch (err) {
        logUsageError("sweep", err, nowMs);
      }
    }
  } catch {
    // Nothing here may ever reach the request that made the call.
  }
}

/** Tests only: forget when this instance last swept and last logged. */
export function resetAiUsageStateForTests(): void {
  lastSweepAt = 0;
  lastLoggedAt = 0;
}
