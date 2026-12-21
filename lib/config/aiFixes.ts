/**
 * AI rewrites in the fix queue (checker 3B, 2026-12-20): one bullet or the
 * summary reworded for one finding. Off unless the variable is "1".
 *
 * Inlined at build time, so the screen and its route switch together: off,
 * the fix queue shows no "Rewrite with AI" and /api/fix-rewrite answers 404.
 *
 * It is the fifth feature that sends a person's CV text to a server
 * (CLAUDE.md, "AI rewrites in the fix queue"). Do not switch it on before the
 * owner has said yes and the privacy policy on www names it. The site cannot
 * see this switch, so switching it off removes the variable and the policy's
 * sentence in one release. Nothing is stored, so there is no data to clear.
 *
 * The report's job panel, "Not mine" on JD Match and the Undo after "Accept
 * all" are not behind this switch: they send nothing new.
 */
export const AI_FIXES_ON = process.env.NEXT_PUBLIC_AI_FIXES === "1";
