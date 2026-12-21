/**
 * Checker 3C (2026-12-21): sharing a report without the CV, and a report
 * PDF. Both off unless the variable is "1"; inlined at build time.
 *
 * NEXT_PUBLIC_CHECKER_SHARE: the report gains "Share my score, not my CV"
 * and "Download report (PDF)", and /resume-checker/shared exists. On, the
 * header's old "Share report" button (which shares the report, CV included)
 * is not drawn: there is one way to share, the one that sends no CV. Off,
 * the report keeps today's "Share report" button and the page answers 404.
 * Nothing new is sent or stored: the shared summary travels in the link
 * itself, and the PDF is made in the browser.
 *
 * There is no "email me this report" (owner's decision, 21 Dec 2026): no
 * box, no switch, no sending and no backend. Do not add one here.
 */
export const CHECKER_SHARE_ON = process.env.NEXT_PUBLIC_CHECKER_SHARE === "1";
