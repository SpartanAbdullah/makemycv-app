/**
 * One anonymous event per request to an AI route (analytics audit 2026-12,
 * row 7: no AI helper fired anything, so nobody could say which ones are
 * used or how often they come back empty).
 *
 * A hook wraps its own fetch: `countAiCall("tailor", fetch("/api/tailor", …))`.
 * The fetch stays in the hook, where the source tests that pin "one request,
 * to this route only" can see it.
 *
 * `ai_helper_used { helper, outcome }` is read off the HTTP status alone:
 *   200 → ok, 422 → nothing (the route's honest decline), 429 → rate_limited,
 *   anything else, or no answer → error.
 * The response is handed back untouched and its body is never read here, so
 * nothing of the request or the reply can reach the event. A route that
 * answers 200 with an empty list still counts as ok: that is the price of
 * not reading the body.
 */
import { trackAiHelper, type AiHelper, type AiOutcome } from "./analyticsEvents";

export const aiOutcomeOf = (status: number): AiOutcome => {
  if (status === 429) return "rate_limited";
  if (status === 422) return "nothing";
  return status >= 200 && status < 300 ? "ok" : "error";
};

export async function countAiCall(helper: AiHelper, request: Promise<Response>): Promise<Response> {
  let res: Response;
  try {
    res = await request;
  } catch (err) {
    trackAiHelper(helper, "error");
    throw err;
  }
  trackAiHelper(helper, aiOutcomeOf(res.status));
  return res;
}
