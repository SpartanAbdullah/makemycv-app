import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { NOT_CHARGED_HEADER, gated } from "@/lib/server/gateHttp";
import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { spendCapResponse, takePackCall } from "@/lib/server/spendGuard";
import {
  ANTHROPIC_TIMEOUT_MS,
  TAILOR_EFFORT,
  TAILOR_MAX_TOKENS,
  TAILOR_MODEL,
  UPSTREAM_TIMEOUT_BODY,
  UPSTREAM_TIMEOUT_STATUS,
  isTimeoutError,
} from "@/lib/server/anthropic";
import { callAnthropic } from "@/lib/server/anthropicCall";
import { checkRateLimit, getClientIp, makeLimiter } from "@/lib/server/rateLimit";
import { burstWait } from "@/lib/server/burstWait";
import { logAiFailure } from "@/lib/server/logRouteError";
import { askWithOneRetry } from "@/lib/ai/improveReply";
import { parseTailorRequest, type TailorRequest } from "@/lib/tailor/payload";
import { buildTailorPrompt } from "@/lib/tailor/prompt";
import { planChangesCv, readTailorReply, type TailorReply } from "@/lib/tailor/reply";
import { NOTHING_TO_CHANGE, NOTHING_TO_CHANGE_MESSAGE } from "@/lib/tailor/outcome";
import { APPLICATION_PACK_ON } from "@/lib/config/applicationPack";

const ROUTE = "api/tailor";

/**
 * Tailor a whole CV to one job ad (2026-12-05, the application pack on JD
 * Match — behind NEXT_PUBLIC_APPLICATION_PACK, off by default).
 *
 * Privacy: receives the job ad and an EXCERPT of the CV. lib/tailor/payload.ts
 * says exactly which fields (headline, summary, up to 8 roles with their
 * bullets, skill names, certification names, visa status, availability) and
 * re-clips every one of them here. No name, no contact details, no photo.
 * Processed transiently: nothing is written to KV and neither text is logged
 * (logAiFailure prints the route, a kind and Anthropic's own error body). The
 * page lists what is sent above the button (lib/tailor/disclosure.ts).
 *
 * Truthfulness: the model is asked to re-word and re-order only, and
 * lib/tailor/reply.ts enforces it in code — a rewrite that adds a figure, a
 * product or a credential, or loses a figure, never reaches the browser. The
 * `missing` list is for the user to read; nothing in it is applied here.
 *
 * Mirrors the other Claude routes: server-only key, per-IP windows with their
 * own prefix (mmcv_tailor_*), validation before spend, the global spend cap,
 * a bounded upstream wait and one retry for a reply that could not be read.
 * It runs on TAILOR_MODEL and each call counts against the pack's own daily
 * budget (takePackCall), never the budget the free AI tools share.
 *
 * The route is behind the same flag as its UI. With the flag off it answers
 * 404 before anything else: a feature that is switched off must not leave a
 * paid endpoint that accepts CV text open to anyone who knows the address.
 */

const SUPPORT_URL = "https://www.makemycv.ae/support";

const limits = {
  daily: makeLimiter({
    limiter: Ratelimit.slidingWindow(6, "24 h"),
    prefix: "mmcv_tailor_daily",
  }),
  burst: makeLimiter({
    limiter: Ratelimit.slidingWindow(2, "60 s"),
    prefix: "mmcv_tailor_burst",
  }),
};

// Karak Credits (held, off): a request paid for with credits, or covered by a
// job pack, is outside the free daily allowance above. It still has a burst
// window and a generous ceiling of its own, so a stolen session cannot run
// up model calls without limit.
const paidLimits = {
  daily: makeLimiter({
    limiter: Ratelimit.slidingWindow(60, "24 h"),
    prefix: "mmcv_tailor_paid_daily",
  }),
  burst: limits.burst,
};

function rateLimitedResponse(retryAfterSeconds: number) {
  const safeRetryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    {
      error: "rate_limited",
      message:
        "You've used your CV tailoring for now. It resets gradually. " +
        "If you'd like to help cover AI costs, tips via Ko-fi are appreciated.",
      supportUrl: SUPPORT_URL,
      retryAfter: safeRetryAfter,
    },
    { status: 429, headers: { "Retry-After": String(safeRetryAfter) } },
  );
}

// A second attempt is only worth starting with this much of the 25 s budget
// left: a tailoring call answers in a few seconds, and the user is watching.
const RETRY_MIN_BUDGET_MS = 10_000;

type Attempt = TailorReply | { kind: "upstream" };

/** One Messages API call, read into a plan, a decline or an unreadable reply. */
async function askModel(apiKey: string, req: TailorRequest, timeoutMs: number): Promise<Attempt> {
  const { system, user } = buildTailorPrompt(req);
  const res = await callAnthropic(
    "tailor",
    apiKey,
    {
      model: TAILOR_MODEL,
      max_tokens: TAILOR_MAX_TOKENS,
      output_config: { effort: TAILOR_EFFORT },
      system,
      messages: [{ role: "user", content: user }],
    },
    timeoutMs,
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "Unknown API error");
    // The upstream body goes to the log, never to the browser.
    logAiFailure(ROUTE, "upstream", new Error(`Anthropic API error: ${res.status} — ${errText}`));
    return { kind: "upstream" };
  }

  // A body that is not JSON reads as `unusable`, like any other bad reply.
  return readTailorReply(await res.json().catch(() => null), req);
}

const nothingToChange = () =>
  NextResponse.json({ error: NOTHING_TO_CHANGE, message: NOTHING_TO_CHANGE_MESSAGE }, { status: 422 });

/**
 * With Karak Credits on, the request goes through the spend gate first
 * (lib/server/spendGate.ts): it decides free, trial, paid or refused, and
 * gives back whatever was taken when the answer below is not a 200. With the
 * switch off this is the route exactly as it was.
 */
export async function POST(request: Request) {
  if (!APPLICATION_PACK_ON) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (KARAK_CREDITS_ON) return gated(request, "tailor", (opts) => handle(request, opts));
  return handle(request, { paid: false });
}

async function handle(request: Request, opts: { paid: boolean }): Promise<NextResponse> {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey === "replace_with_your_key") {
      return NextResponse.json(
        { error: "This feature is temporarily unavailable. Please try again later." },
        { status: 503 },
      );
    }

    const ip = getClientIp(request);
    const throttle = await checkRateLimit(ip, opts.paid ? paidLimits : limits);
    if (!throttle.allowed && KARAK_CREDITS_ON && throttle.window === "burst") return burstWait(throttle.retryAfterSeconds);
    if (!throttle.allowed) return rateLimitedResponse(throttle.retryAfterSeconds);

    // Validation before spend: every string is clipped again on the server,
    // so the units below really do bound the prompt.
    const body = await request.json().catch(() => null);
    const req = parseTailorRequest(body);
    if (!req) {
      return NextResponse.json(
        {
          error:
            "Paste the full job ad, and make sure your CV has a summary, a bullet point or a few skills to work with.",
        },
        { status: 400 },
      );
    }

    const spend = await takePackCall(opts.paid);
    if (!spend.allowed) return spendCapResponse(spend.retryAfterSeconds, opts.paid);

    // One retry when the reply could not be read (cut off, prose instead of
    // JSON). A refusal or an empty plan is an answer and is not asked again.
    // Both attempts share the one 25 s budget, and the second is charged to
    // the spend guard like any other call — if the cap says no, the first
    // reply stands.
    const startedAt = Date.now();
    const remainingMs = () => ANTHROPIC_TIMEOUT_MS - (Date.now() - startedAt);
    const attempt = await askWithOneRetry<Attempt>(
      (n) => askModel(apiKey, req, n === 1 ? ANTHROPIC_TIMEOUT_MS : remainingMs()),
      async () => remainingMs() >= RETRY_MIN_BUDGET_MS && (await takePackCall(opts.paid)).allowed,
    );

    if (attempt.kind === "upstream") {
      return NextResponse.json(
        { error: "Couldn't reach the writing service. Please try again." },
        { status: 502 },
      );
    }

    if (attempt.kind === "unusable") {
      // Unreadable twice is a fault, not "nothing to change": saying the CV
      // needs no changes when the reply was cut off would be a false answer.
      logAiFailure(ROUTE, "unparseable");
      return NextResponse.json(
        { error: "Couldn't prepare the changes this time. Nothing was lost — please try again." },
        { status: 502 },
      );
    }

    // The model declined or proposed nothing: an honest "nothing to change".
    if (attempt.kind === "declined") return nothingToChange();

    // Every proposal failed the checks and nothing is missing either: there
    // is nothing to show, which is the same honest answer.
    if (!planChangesCv(attempt.plan, req) && attempt.plan.missing.length === 0) return nothingToChange();

    const answer = NextResponse.json({ plan: attempt.plan, dropped: attempt.dropped });
    // Nothing re-worded, only a list of what the ad also asks for: the page
    // calls that "nothing to change", so nobody pays for it (gated() reads this).
    if (KARAK_CREDITS_ON && !planChangesCv(attempt.plan, req)) answer.headers.set(NOT_CHARGED_HEADER, "1");
    return answer;
  } catch (err) {
    if (isTimeoutError(err)) {
      logAiFailure(ROUTE, "timeout");
      return NextResponse.json(UPSTREAM_TIMEOUT_BODY, { status: UPSTREAM_TIMEOUT_STATUS });
    }
    logAiFailure(ROUTE, "internal", err);
    return NextResponse.json(
      { error: "Something went wrong on our side. Nothing was lost — please try again." },
      { status: 500 },
    );
  }
}
