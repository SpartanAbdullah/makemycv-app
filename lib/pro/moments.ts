/**
 * What the small MakeMyCV Pro cards say, outside the /pro page (22 Dec 2026).
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 *
 * NO NUMBERS HERE: no price, no credit amount, no "AED". These lines are
 * drawn in the builder's Review step, on the ATS checker's report and under a
 * download, which stay free of credits code by the owner's standing decision;
 * a number would need the price list. The prices are on /pro.
 *
 * Every card is a line in the page. None opens by itself, covers anything or
 * stands before a download. `go` is where the link leads: "tailor" is JD
 * Match, "pro" is the /pro page.
 */
export type ProMomentCopy = { title: string; body: string; cta: string; go: "tailor" | "pro" };

export const PRO_MOMENTS = {
  checker_report: {
    title: "Tailor this CV for a job. First one free, then Pro",
    body: "In JD Match, add this CV and paste the ad of the job. We reword the CV for it, using only what it already says. You keep or skip each change.",
    cta: "Tailor for a job",
    go: "tailor",
  },
  jd_match_intro: {
    title: "Tailoring is part of MakeMyCV Pro.",
    body: "Matching your CV to the ad is free. Your first tailored CV is free too.",
    cta: "See MakeMyCV Pro",
    go: "pro",
  },
  jd_match_result: {
    title: "Applying for more than one job?",
    body: "MakeMyCV Pro tailors your CV to each ad and writes the cover letter and recruiter message to match.",
    cta: "See MakeMyCV Pro",
    go: "pro",
  },
  post_download: {
    // One line on a 390px phone: the card has a height limit (smoke:share).
    title: "Reword it for one job,",
    body: "first one free:",
    cta: "MakeMyCV Pro",
    go: "pro",
  },
  cover_letter_end: {
    title: "The letter fits the job. Does the CV?",
    body: "MakeMyCV Pro rewords your CV for the same ad, using only what it already says. Your first one is free.",
    cta: "Tailor my CV to the ad",
    go: "tailor",
  },
  linkedin_message_end: {
    title: "Is your CV written for this job too?",
    body: "MakeMyCV Pro rewords it for the job you are writing about, using only what it already says. Your first one is free.",
    cta: "Tailor my CV to the ad",
    go: "tailor",
  },
  review_step: {
    title: "Applying for a specific job?",
    body: "MakeMyCV Pro rewords this CV for one job ad, and you keep or skip each change. Your first one is free.",
    cta: "How Pro works",
    go: "pro",
  },
  tool_end: {
    title: "Applying for your next job?",
    body: "MakeMyCV Pro rewords your CV for each job ad, using only what your CV already says. Your first one is free.",
    cta: "See MakeMyCV Pro",
    go: "pro",
  },
  blog: {
    title: "Send a CV written for the job, not the same one again",
    body: "MakeMyCV Pro rewords your CV for the ad in front of you and writes the cover letter and recruiter message to match. It adds nothing that is not already on your CV. Your first one is free.",
    cta: "See MakeMyCV Pro",
    go: "pro",
  },
} as const satisfies Record<string, ProMomentCopy>;
export type ProMomentId = keyof typeof PRO_MOMENTS;

/** Said on a card while packs are not on sale. */
export const PRO_MOMENT_SOON = "Launching soon. Packs are not on sale yet; until they are, tailoring is free within a daily limit.";
