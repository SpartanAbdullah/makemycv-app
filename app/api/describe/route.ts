import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { spendCapResponse, takeSpendUnits } from "@/lib/server/spendGuard";
import {
  ANTHROPIC_TIMEOUT_MS,
  CLAUDE_EFFORT,
  CLAUDE_MODEL,
  DESCRIBE_MAX_TOKENS,
  UPSTREAM_TIMEOUT_BODY,
  UPSTREAM_TIMEOUT_STATUS,
  anthropicSignal,
  isTimeoutError,
} from "@/lib/server/anthropic";
import { checkRateLimit, getClientIp, makeLimiter } from "@/lib/server/rateLimit";
import { logAiFailure } from "@/lib/server/logRouteError";
import { askWithOneRetry } from "@/lib/ai/improveReply";
import {
  NOTHING_TO_DRAFT,
  NOTHING_TO_DRAFT_MESSAGE,
  describeProblemMessage,
  parseDescribeRequest,
} from "@/lib/describe/shared";
import { DESCRIBE_SCHEMA, buildDescribePrompt } from "@/lib/describe/prompt";
import { readDescribeReply, type DescribeReply } from "@/lib/describe/reply";
import { DESCRIBE_CV_ON } from "@/lib/config/describeCv";

const ROUTE = "api/describe";

/**
 * Draft a CV from a description the person typed in plain words
 * (2026-12-08, behind NEXT_PUBLIC_DESCRIBE_CV, off by default).
 *
 * Privacy: receives the text the person typed. The page removes email
 * addresses, phone numbers and links before it sends, and
 * parseDescribeRequest() removes them again here, so the model never sees
 * them whoever made the request. Processed transiently: nothing is written
 * to KV and the text is not logged (logAiFailure prints the route, a kind
 * and Anthropic's own error body). The page says what is sent above the
 * button (DESCRIBE_DISCLOSURE in lib/describe/shared.ts).
 *
 * Truthfulness: the model is asked to sort the person's own facts into the
 * sections of a CV and add nothing, and lib/describe/reply.ts enforces it in
 * code. A name that holds a word the person did not type, or a sentence that
 * adds a figure, a tool, a licence or a claim, never reaches the browser.
 * The draft is not written anywhere: the page shows it on the import review
 * screen and the person decides what goes into their CV.
 *
 * Mirrors the other Claude routes: server-only key, per-IP windows with
 * their own prefix (mmcv_describe_*), validation before spend, the shared
 * daily budget, a bounded upstream wait and one retry for a reply that could
 * not be read.
 *
 * The route is behind the same flag as its button. With the flag off it
 * answers 404 before anything else: a feature that is switched off must not
 * leave an endpoint that accepts a person's text open to anyone who knows
 * the address.
 */

const SUPPORT_URL = "https://www.makemycv.ae/support";

// A draft is asked for once or twice per CV, not per bullet.
const limits = {
  daily: makeLimiter({
    limiter: Ratelimit.slidingWindow(5, "24 h"),
    prefix: "mmcv_describe_daily",
  }),
  burst: makeLimiter({
    limiter: Ratelimit.slidingWindow(2, "60 s"),
    prefix: "mmcv_describe_burst",
  }),
};

// Up to 4,000 characters in and a whole draft out: twice a small call.
const DESCRIBE_SPEND_UNITS = 2;

function rateLimitedResponse(retryAfterSeconds: number) {
  const safeRetryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    {
      error: "rate_limited",
      message:
        "You've used your CV drafts for now. They reset gradually, and you can " +
        "still fill in the steps yourself or import a file. " +
        "If you'd like to help cover AI costs, tips via Ko-fi are appreciated.",
      supportUrl: SUPPORT_URL,
      retryAfter: safeRetryAfter,
    },
    { status: 429, headers: { "Retry-After": String(safeRetryAfter) } },
  );
}

// A second attempt is only worth starting with this much of the 25 s budget left.
const RETRY_MIN_BUDGET_MS = 10_000;

type Attempt = DescribeReply | { kind: "upstream" };

/** One Messages API call, read into a draft, a decline or an unreadable reply. */
async function askModel(apiKey: string, text: string, timeoutMs: number): Promise<Attempt> {
  const { system, user } = buildDescribePrompt(text);
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: DESCRIBE_MAX_TOKENS,
      // The schema is what keeps the reply parseable: without it about four
      // replies in ten were broken JSON (see DESCRIBE_SCHEMA).
      output_config: {
        effort: CLAUDE_EFFORT,
        format: { type: "json_schema", schema: DESCRIBE_SCHEMA },
      },
      system,
      messages: [{ role: "user", content: user }],
    }),
    signal: anthropicSignal(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "Unknown API error");
    // The upstream body goes to the log, never to the browser.
    logAiFailure(ROUTE, "upstream", new Error(`Anthropic API error: ${res.status} — ${errText}`));
    return { kind: "upstream" };
  }

  // A body that is not JSON reads as `unusable`, like any other bad reply.
  return readDescribeReply(await res.json().catch(() => null), text);
}

export async function POST(request: Request) {
  if (!DESCRIBE_CV_ON) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey === "replace_with_your_key") {
      return NextResponse.json(
        { error: "This feature is temporarily unavailable. Please try again later." },
        { status: 503 },
      );
    }

    const ip = getClientIp(request);
    const throttle = await checkRateLimit(ip, limits);
    if (!throttle.allowed) return rateLimitedResponse(throttle.retryAfterSeconds);

    // Validation before spend: the text is clipped and cleaned again on the
    // server, so the units below really do bound the prompt.
    const body = await request.json().catch(() => null);
    const parsedRequest = parseDescribeRequest(body);
    if (parsedRequest === null) {
      return NextResponse.json({ error: "Type a few sentences about your work first." }, { status: 400 });
    }
    if (typeof parsedRequest === "string") {
      return NextResponse.json({ error: describeProblemMessage(parsedRequest) }, { status: 400 });
    }
    const { text } = parsedRequest;

    const spend = await takeSpendUnits(DESCRIBE_SPEND_UNITS);
    if (!spend.allowed) return spendCapResponse(spend.retryAfterSeconds);

    // One retry when the reply could not be read (cut off, prose instead of
    // JSON). A refusal or an empty draft is an answer and is not asked
    // again. Both attempts share the one 25 s budget, and the second is
    // charged to the spend guard like any other call.
    const startedAt = Date.now();
    const remainingMs = () => ANTHROPIC_TIMEOUT_MS - (Date.now() - startedAt);
    const attempt = await askWithOneRetry<Attempt>(
      (n) => askModel(apiKey, text, n === 1 ? ANTHROPIC_TIMEOUT_MS : remainingMs()),
      async () =>
        remainingMs() >= RETRY_MIN_BUDGET_MS && (await takeSpendUnits(DESCRIBE_SPEND_UNITS)).allowed,
    );

    if (attempt.kind === "upstream") {
      return NextResponse.json(
        { error: "Couldn't reach the writing service. Please try again." },
        { status: 502 },
      );
    }

    if (attempt.kind === "unusable") {
      // Unreadable twice is a fault, not "nothing to draft".
      logAiFailure(ROUTE, "unparseable");
      return NextResponse.json(
        { error: "Couldn't draft your CV this time. Your text is still here. Please try again." },
        { status: 502 },
      );
    }

    // The model declined, or nothing it wrote matched the person's own
    // words: an honest "nothing to draft", which the page shows in plain ink.
    if (attempt.kind === "declined") {
      return NextResponse.json({ error: NOTHING_TO_DRAFT, message: NOTHING_TO_DRAFT_MESSAGE }, { status: 422 });
    }

    return NextResponse.json({ parsed: attempt.parsed });
  } catch (err) {
    if (isTimeoutError(err)) {
      logAiFailure(ROUTE, "timeout");
      return NextResponse.json(UPSTREAM_TIMEOUT_BODY, { status: UPSTREAM_TIMEOUT_STATUS });
    }
    logAiFailure(ROUTE, "internal", err);
    return NextResponse.json(
      { error: "Something went wrong on our side. Your text is still here. Please try again." },
      { status: 500 },
    );
  }
}
