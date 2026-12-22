import { NextResponse } from "next/server";

/**
 * "Too many at once", said apart from "today's free ones are used"
 * (2026-12-22, only while Karak Credits are on). Both are a 429, and the page
 * offers credits for the second. Offering them for the first would sell
 * somebody what they still have for free a minute later. `wait` is what the
 * browser reads.
 */
export const BURST_MESSAGE = "That was too many at once. Wait a minute, then try again.";

export function burstWait(retryAfterSeconds: number) {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    { error: "rate_limited", wait: true, message: BURST_MESSAGE, retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
