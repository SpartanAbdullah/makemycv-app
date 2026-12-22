import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { spendCapResponse, takeSpendUnits } from "@/lib/server/spendGuard";
import {
  CLAUDE_EFFORT,
  CLAUDE_MODEL,
  UPSTREAM_TIMEOUT_BODY,
  UPSTREAM_TIMEOUT_STATUS,
  isTimeoutError,
} from "@/lib/server/anthropic";
import { callAnthropic } from "@/lib/server/anthropicCall";
import { checkRateLimit, getClientIp, makeLimiter } from "@/lib/server/rateLimit";
import { burstWait } from "@/lib/server/burstWait";
import { logAiFailure } from "@/lib/server/logRouteError";
import { FIX_MAX_TOKENS, NOTHING_TO_REWRITE, NOTHING_TO_REWRITE_MESSAGE, parseFixRequest } from "@/lib/fixRewrite/shared";
import { buildFixPrompt } from "@/lib/fixRewrite/prompt";
import { AI_FIXES_ON } from "@/lib/config/aiFixes";
import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { gated } from "@/lib/server/gateHttp";
import { readFixReply } from "@/lib/fixRewrite/reply";

const ROUTE = "api/fix-rewrite";

/**
 * Guided fixing with AI (checker 3B, 2026-12-20): one bullet, or the
 * summary, reworded for one named finding.
 *
 * Privacy: receives one bullet and its job title, or the summary with the
 * headline, job titles, years and skill names (lib/fixRewrite/shared.ts
 * decides, and says so on the page before the first call). Never the name,
 * contact details, employers or the rest of the CV. Nothing is stored or
 * logged: failures are logged by kind only.
 *
 * Truthfulness: the model proposes, lib/fixRewrite/reply.ts decides. A
 * rewrite with a figure, a name, a date, a tool, a licence or a stronger
 * claim that was not sent is not repaired: the answer is 422
 * `nothing_to_rewrite`, which the page shows in plain ink, never in red.
 *
 * Cost: every call goes through callAnthropic (label `fix_rewrite`), which
 * writes the anonymous row in `ai_usage`. One spend unit a call.
 */

const SUPPORT_URL = "https://www.makemycv.ae/support";

const limits = {
  daily: makeLimiter({ limiter: Ratelimit.slidingWindow(20, "24 h"), prefix: "mmcv_fixrw_daily" }),
  burst: makeLimiter({ limiter: Ratelimit.slidingWindow(4, "60 s"), prefix: "mmcv_fixrw_burst" }),
};

// A rewrite inside a paid session does not use up the free allowance. It
// still has a ceiling of its own, so a stolen session cannot run up model
// calls without limit.
const paidLimits = {
  daily: makeLimiter({ limiter: Ratelimit.slidingWindow(200, "24 h"), prefix: "mmcv_fixrw_paid_daily" }),
  burst: limits.burst,
};

function rateLimited(retryAfterSeconds: number) {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    {
      error: "rate_limited",
      message: "You've used your AI rewrites for now. They reset gradually. Your CV is unchanged, and you can still edit each line yourself.",
      supportUrl: SUPPORT_URL,
      retryAfter,
    },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

export async function POST(request: Request) {
  if (!AI_FIXES_ON) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Karak Credits (held, off): a bullet-fix session past the free allowance.
  // With the switch off this line does not run and the route is what it was.
  if (KARAK_CREDITS_ON) return gated(request, "fix_rewrite", (opts) => handle(request, opts));
  return handle(request, { paid: false });
}

async function handle(request: Request, opts: { paid: boolean }): Promise<NextResponse> {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey === "replace_with_your_key") {
      return NextResponse.json({ error: "This feature is temporarily unavailable. Please try again later." }, { status: 503 });
    }
    const throttle = await checkRateLimit(getClientIp(request), opts.paid ? paidLimits : limits);
    if (!throttle.allowed && KARAK_CREDITS_ON && throttle.window === "burst") return burstWait(throttle.retryAfterSeconds);
    if (!throttle.allowed) return rateLimited(throttle.retryAfterSeconds);

    const req = parseFixRequest(await request.json().catch(() => null));
    if (!req) return NextResponse.json({ error: "Nothing to rewrite was sent." }, { status: 400 });

    const spend = await takeSpendUnits(1);
    if (!spend.allowed) return spendCapResponse(spend.retryAfterSeconds, opts.paid);

    const { system, user } = buildFixPrompt(req);
    let apiFailed = false;
    let lastErr: unknown;
    // One retry, for a reply that could not be read or an upstream fault. A
    // "no" from the model or from the checks is an answer and is not retried.
    for (let attempt = 0; attempt < 2; attempt++) {
      let data: unknown;
      try {
        const res = await callAnthropic("fix_rewrite", apiKey, {
          model: CLAUDE_MODEL,
          max_tokens: req.kind === "summary" ? FIX_MAX_TOKENS.summary : FIX_MAX_TOKENS.bullet,
          output_config: { effort: CLAUDE_EFFORT },
          system,
          messages: [{ role: "user", content: user }],
        });
        if (!res.ok) throw new Error(`Anthropic API error: ${res.status}`);
        data = await res.json().catch(() => null);
        apiFailed = false;
      } catch (err) {
        if (isTimeoutError(err)) {
          logAiFailure(ROUTE, "timeout");
          return NextResponse.json(UPSTREAM_TIMEOUT_BODY, { status: UPSTREAM_TIMEOUT_STATUS });
        }
        apiFailed = true;
        lastErr = err;
        continue;
      }
      const reply = readFixReply(data, req);
      if (reply.kind === "rewrite") return NextResponse.json({ rewrite: reply.text });
      if (reply.kind === "declined") {
        return NextResponse.json({ error: NOTHING_TO_REWRITE, message: NOTHING_TO_REWRITE_MESSAGE }, { status: 422 });
      }
    }
    logAiFailure(ROUTE, apiFailed ? "upstream" : "unparseable", apiFailed ? lastErr : undefined);
    return NextResponse.json(
      { error: apiFailed ? "Couldn't reach the rewrite service. Please try again." : "Couldn't read the rewrite this time. Please try again." },
      { status: 502 },
    );
  } catch (err) {
    logAiFailure(ROUTE, "internal", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
