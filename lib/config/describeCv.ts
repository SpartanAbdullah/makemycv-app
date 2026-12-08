/**
 * "Describe yourself in plain words" (2026-12-08): free text in, a draft CV
 * out, through the import review screen. Off unless the variable is "1".
 *
 * Inlined at build time, so the button and its route switch together: off,
 * the Personal step draws no second button and /api/describe answers 404.
 *
 * Switched on in production on 2026-12-08, with the owner's yes and the
 * privacy policy on www naming it: it is the fourth feature that sends a
 * person's text to a server (CLAUDE.md, "Privacy posture"). The site
 * cannot see this switch, so switching it off removes the variable and the
 * policy's sentence in one release.
 */
export const DESCRIBE_CV_ON = process.env.NEXT_PUBLIC_DESCRIBE_CV === "1";
