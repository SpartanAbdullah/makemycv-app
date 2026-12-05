/**
 * Words shared by /api/tailor and the screen that shows its answer
 * (2026-12-05, the application pack). Client-safe: no server imports.
 */

/**
 * `error` value of the 422 the route answers when there is nothing to change:
 * the model declined, proposed nothing, or every proposal failed the checks
 * in reply.ts and nothing was left to show. An honest answer, not a fault —
 * the screen says it in plain ink, never in red.
 */
export const NOTHING_TO_CHANGE = "nothing_to_change";

export const NOTHING_TO_CHANGE_MESSAGE =
  "Nothing to change for this ad. Your CV already says what it can in your own words, " +
  "and we will not add anything that is not in it.";
