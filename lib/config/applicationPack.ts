/**
 * The "application pack" on JD Match (2026-12-05): "Prepare my application
 * for this job" tailors the whole CV to the pasted ad through /api/tailor,
 * stages every change for review, and then offers the tailored download, the
 * cover letter and the recruiter message together.
 *
 * It sends more of the CV than any other feature (every role, not the latest
 * one — lib/tailor/payload.ts), so it stays OFF until the privacy policy on
 * www names it and the owner says yes. With the flag off the JD Match page is
 * exactly what it was.
 *
 * NEXT_PUBLIC_* is inlined at build time, so turning this on or off needs a
 * redeploy.
 */
export const APPLICATION_PACK_ON = process.env.NEXT_PUBLIC_APPLICATION_PACK === "1";
