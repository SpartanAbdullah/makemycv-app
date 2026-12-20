/**
 * Checker 3C (2026-12-21): sharing a report without the CV, and a report
 * PDF. Both off unless the variable is "1"; inlined at build time.
 *
 * NEXT_PUBLIC_CHECKER_SHARE: the report gains "Share my score, not my CV"
 * and "Download report (PDF)", and /resume-checker/shared exists. Off, the
 * report keeps today's "Share report" button and the page answers 404.
 * Nothing new is sent or stored by either: the shared summary travels in the
 * link itself, and the PDF is made in the browser.
 *
 * NEXT_PUBLIC_REPORT_EMAIL: shows "Email me this report". There is NO
 * sending behind it. On, the box only records interest as one anonymous
 * count and says plainly that nothing was sent. It must not be switched on
 * to look like a working feature: it is here so the screen can be judged
 * before anything that receives an address is built (that is a new place
 * personal data goes, and the owner's decision).
 */
export const CHECKER_SHARE_ON = process.env.NEXT_PUBLIC_CHECKER_SHARE === "1";
export const REPORT_EMAIL_ON = process.env.NEXT_PUBLIC_REPORT_EMAIL === "1";
