import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { gated } from "@/lib/server/gateHttp";
import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { spendCapResponse, takeSpendUnits } from "@/lib/server/spendGuard";
import {
  CLAUDE_EFFORT,
  CLAUDE_MODEL,
  UPSTREAM_TIMEOUT_BODY,
  UPSTREAM_TIMEOUT_STATUS,
  isTimeoutError,
  responseText,
} from "@/lib/server/anthropic";
import { callAnthropic } from "@/lib/server/anthropicCall";
import { checkRateLimit, getClientIp, makeLimiter } from "@/lib/server/rateLimit";
import { burstWait } from "@/lib/server/burstWait";
import {
  MESSAGE_WORDS,
  parseLinkedinMessageRequest,
  type LinkedinMessageRequest,
} from "@/lib/linkedinMessage/payload";
import {
  LINKEDIN_SYSTEM_PROMPT,
  buildLinkedinUserPrompt,
  parseLinkedinModelOutput,
  type LinkedinModelOutcome,
} from "@/lib/linkedinMessage/prompt";
import { trimToWordLimit } from "@/lib/linkedinMessage/length";
import { logAiFailure } from "@/lib/server/logRouteError";

const ROUTE = "api/linkedin-message";

/**
 * LinkedIn recruiter message (2026-10-31 — product #3 in CLAUDE.md).
 *
 * Privacy: receives a SMALL EXCERPT of the CV (lib/linkedinMessage/payload.ts
 * says exactly which fields: headline, latest role + ≤2 bullets, ≤3 skill
 * names, visa/availability) plus the job / recruiter text the user pasted.
 * No name, no contact details, no photo, no summary. Processed transiently;
 * not persisted or logged. The page discloses this list before the user
 * clicks Generate, and the privacy policy on www names the feature.
 *
 * Truthfulness: the same contract as the cover letter — only facts from the
 * excerpt; {{number}} where a figure would help; the UI refuses to copy a
 * message that still carries a placeholder. REFUSAL IS A VALID OUTPUT: when
 * the paste is not a job / recruiter context the model declines and this
 * route answers 422 so the UI can say so plainly.
 *
 * Mirrors the cover-letter route: server-only key, per-IP windows with their
 * own prefix (mmcv_li_*), global spend cap (1 unit), fence-tolerant parse.
 */

const SUPPORT_URL = "https://www.makemycv.ae/support";

const limits = {
  daily: makeLimiter({
    limiter: Ratelimit.slidingWindow(6, "24 h"),
    prefix: "mmcv_li_daily",
  }),
  burst: makeLimiter({
    limiter: Ratelimit.slidingWindow(2, "60 s"),
    prefix: "mmcv_li_burst",
  }),
};

// Karak Credits (held, off): a request paid for with credits, or covered by a
// job pack, is outside the free daily allowance above. It still has a burst
// window and a generous ceiling of its own, so a stolen session cannot run
// up model calls without limit.
const paidLimits = {
  daily: makeLimiter({
    limiter: Ratelimit.slidingWindow(60, "24 h"),
    prefix: "mmcv_li_paid_daily",
  }),
  burst: limits.burst,
};

function rateLimitedResponse(retryAfterSeconds: number) {
  const safeRetryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    {
      error: "rate_limited",
      message:
        "You've used your LinkedIn messages for now. They reset gradually. " +
        "If you'd like to help cover AI costs, tips via Ko-fi are appreciated.",
      supportUrl: SUPPORT_URL,
      retryAfter: safeRetryAfter,
    },
    { status: 429, headers: { "Retry-After": String(safeRetryAfter) } },
  );
}

async function callHaiku(apiKey: string, req: LinkedinMessageRequest): Promise<string> {
  const res = await callAnthropic(
    "linkedin_message",
    apiKey,
    {
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      output_config: { effort: CLAUDE_EFFORT },
      system: LINKEDIN_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildLinkedinUserPrompt(req) }],
    },
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => "Unknown API error");
    throw new Error(`Anthropic API error: ${res.status} — ${errText}`);
  }
  return responseText(await res.json());
}

/**
 * With Karak Credits on, the request goes through the spend gate first
 * (lib/server/spendGate.ts): it decides free, trial, paid or refused, and
 * gives back whatever was taken when the answer below is not a 200. With the
 * switch off this is the route exactly as it was.
 */
export async function POST(request: Request) {
  if (KARAK_CREDITS_ON) return gated(request, "linkedin_message", (opts) => handle(request, opts));
  return handle(request, { paid: false });
}

async function handle(request: Request, opts: { paid: boolean }): Promise<NextResponse> {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey === "replace_with_your_key") {
      return NextResponse.json({ error: "This feature is temporarily unavailable. Please try again later." }, { status: 503 });
    }

    const ip = getClientIp(request);
    const throttle = await checkRateLimit(ip, opts.paid ? paidLimits : limits);
    if (!throttle.allowed && KARAK_CREDITS_ON && throttle.window === "burst") return burstWait(throttle.retryAfterSeconds);
    if (!throttle.allowed) return rateLimitedResponse(throttle.retryAfterSeconds);

    const body = await request.json().catch(() => null);
    const req = parseLinkedinMessageRequest(body);
    if (!req) {
      return NextResponse.json(
        {
          error:
            "Paste the job ad or the recruiter's message (a few sentences at least), and make sure your CV has a role, a headline or some skills.",
        },
        { status: 400 },
      );
    }

    const spend = await takeSpendUnits(1);
    if (!spend.allowed) return spendCapResponse(spend.retryAfterSeconds, opts.paid);

    let outcome: LinkedinModelOutcome | null = null;
    let apiFailed = false;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2 && outcome === null; attempt++) {
      try {
        const raw = await callHaiku(apiKey, req);
        apiFailed = false;
        outcome = parseLinkedinModelOutput(raw, req.variant);
      } catch (err) {
        // A timeout is not retried — the user has already waited 25 s.
        if (isTimeoutError(err)) {
          logAiFailure(ROUTE, "timeout");
          return NextResponse.json(UPSTREAM_TIMEOUT_BODY, { status: UPSTREAM_TIMEOUT_STATUS });
        }
        apiFailed = true;
        lastErr = err;
      }
    }
    if (outcome === null) {
      logAiFailure(ROUTE, apiFailed ? "upstream" : "unparseable", apiFailed ? lastErr : undefined);
      return NextResponse.json(
        {
          error: apiFailed
            ? "Couldn't reach the writing service. Please try again."
            : "Couldn't write a message from this. Try pasting more of the job ad, or add a role to your CV.",
        },
        { status: 502 },
      );
    }
    if (outcome.kind === "refusal") {
      // An honest decline, not an error: the paste did not read as a job or a
      // recruiter's message, so there is nothing truthful to reply to.
      return NextResponse.json(
        {
          error: "refused",
          message:
            "This doesn't read as a job ad or a recruiter's message, so there's nothing to reply to. " +
            "Paste the role description or the note the recruiter sent you.",
          reason: outcome.reason,
        },
        { status: 422 },
      );
    }
    // Length enforcement (backlog E5). The brief is 60–90 words and the model
    // overshot it in both e2e runs (101, 102). The prompt now states 90 as a
    // hard ceiling; when a draft still runs over, it is cut here at a sentence
    // boundary (never inside "2.5" or "AED 1.2M") and the response says so
    // (`outcome: "trimmed"`) so the UI can flag it and analytics can count it.
    // No second model call: it would double latency and spend for one unit.
    let text = outcome.text;
    let lengthOutcome: "ok" | "trimmed" = "ok";
    if (req.variant === "message") {
      const cut = trimToWordLimit(text, MESSAGE_WORDS.max);
      text = cut.text;
      if (cut.trimmed) lengthOutcome = "trimmed";
    }
    return NextResponse.json({ message: text, variant: req.variant, outcome: lengthOutcome });
  } catch (err) {
    logAiFailure(ROUTE, "internal", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
