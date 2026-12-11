/**
 * List prices of the Claude models the server calls, in US dollars per
 * million tokens. The ONE place a price lives: the cost log
 * (lib/server/aiUsage.ts) reads it and nothing else does.
 *
 * AN ESTIMATE, NOT AN INVOICE. These are Anthropic's public list prices for
 * the first-party API, copied on the date below. They do not know about
 * credits, discounts, taxes or a price change after that date. The Claude
 * Console's usage page is the bill; this is for seeing where the money goes.
 *
 * Copied 2026-12-11 from https://platform.claude.com/docs/en/about-claude/pricing
 * ("Model pricing" table and "Long context pricing"), which agreed with the
 * model table of Claude Code's bundled claude-api reference (cached
 * 2026-11-03). When a model in lib/server/anthropic.ts changes, add its row
 * here from that page. A model with no row, or with `null`, is stored with
 * no cost at all (est_cost_usd is null) rather than a guessed one, and
 * aiUsage.test.ts fails until the new model has a row.
 */

export type AiRateCard = {
  /** USD per million input tokens. */
  inputPerMTok: number;
  /** USD per million output tokens (thinking tokens are output tokens). */
  outputPerMTok: number;
};

export type AiModelPrice = AiRateCard & {
  /**
   * A second rate card for long prompts. The pricing page: a request whose
   * prompt is over the threshold pays the higher prices for the whole
   * request, and the prompt's length counts all of its input tokens.
   */
  longPrompt?: AiRateCard & { overInputTokens: number };
};

export const AI_PRICING_AS_OF = "2026-12-11";

export const AI_PRICES_USD: Readonly<Record<string, AiModelPrice | null>> = {
  // CLAUDE_MODEL: every AI route except /api/tailor.
  "claude-haiku-5-5": {
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
    // No route can reach this today (the largest prompt is the checker's
    // 100,000 characters), but the price is the price.
    longPrompt: { overInputTokens: 100_000, inputPerMTok: 0.5, outputPerMTok: 2.5 },
  },
  // TAILOR_MODEL: /api/tailor (the application pack).
  "claude-sonnet-5-5": {
    inputPerMTok: 2,
    outputPerMTok: 10,
  },
};
