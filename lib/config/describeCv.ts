/**
 * "Describe yourself in plain words" (2026-12-08): free text in, a draft CV
 * out, through the import review screen. Off unless the variable is "1".
 *
 * Inlined at build time, so the button and its route switch together: off,
 * the Personal step draws no second button and /api/describe answers 404.
 *
 * Do not switch it on before the privacy policy on www names it and the
 * owner has said yes: it is the fourth feature that sends CV text to a
 * server (CLAUDE.md, "Privacy posture").
 */
export const DESCRIBE_CV_ON = process.env.NEXT_PUBLIC_DESCRIBE_CV === "1";
