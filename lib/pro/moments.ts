/**
 * What the small MakeMyCV Pro cards say, outside the /pro page (22 Dec 2026,
 * rewritten 23 Dec 2026: one benefit for each place, and the gold thread).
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
 * Match, "pro" is the /pro page. `thread` is the example drawn beside the
 * words (./threads.ts). `surface` is the word sent with a view or a press
 * (./track.ts); left out, it is the moment's own name. The words of the link
 * differ from page to page on purpose: they say what THIS reader gets.
 */
import type { ProThreadId } from "./threads";

export type ProMomentCopy = { title: string; body: string; cta: string; go: "tailor" | "pro"; thread: ProThreadId; surface?: "blog" | "tool_end" };

export const PRO_MOMENTS = {
  // ── The app ──
  checker_report: {
    title: "You found the gaps. Now fit this CV to a job.",
    body: "Open JD Match, add this CV and paste the ad. Pro rewords your lines for that job, using only what the CV already says. Your first one is free.",
    cta: "Fit my CV to a job ad",
    go: "tailor",
    thread: "office",
  },
  jd_match_intro: {
    title: "The match is free.",
    body: "Pro then rewords your CV to fit the ad, and your first one is free too.",
    cta: "See what Pro does",
    go: "pro",
    thread: "service",
  },
  jd_match_result: {
    title: "The next ad will ask for something else.",
    body: "Pro fits your CV to each ad and writes the cover letter and recruiter message to match.",
    cta: "See the full job pack",
    go: "pro",
    thread: "stock",
  },
  post_download: {
    // One line on a 390px phone: the card has a height limit (smoke:share).
    title: "Fit it to one job,",
    body: "first one free:",
    cta: "MakeMyCV Pro",
    go: "pro",
    thread: "office",
  },
  cover_letter_end: {
    title: "The letter fits the job. Does the CV?",
    body: "Pro rewords your CV for the same ad, using only what it already says. Your first one is free.",
    cta: "Fit my CV to this ad",
    go: "tailor",
    thread: "sales",
  },
  linkedin_message_end: {
    title: "If they open your CV, does it say the same?",
    body: "Pro rewords your CV for the job you just wrote about, using only what it already says. Your first one is free.",
    cta: "Fit my CV to this job",
    go: "tailor",
    thread: "logistics",
  },
  review_step: {
    title: "Applying for a specific job?",
    body: "Pro rewords this CV for one job ad, and you keep or skip each change. Your first one is free.",
    cta: "How Pro works",
    go: "pro",
    thread: "office",
  },
  // ── www: pages ──
  templates: {
    title: "Template picked. Now fit the words to the job.",
    body: "Every template is free. Pro takes the CV you build in it and rewords your lines for one job ad. Your first one is free.",
    cta: "See a CV fitted to an ad",
    go: "pro",
    thread: "sales",
  },
  examples: {
    title: "These lines are examples. Pro works on yours.",
    body: "Paste an ad and Pro rewords your own bullets for it, using only what your CV already says. Your first one is free.",
    cta: "Reword my own CV lines",
    go: "tailor",
    thread: "service",
  },
  example_role: {
    title: "Same role, a different ad every time.",
    body: "Build your CV from this page, then let Pro reword your own lines for each ad you answer. Your first one is free.",
    cta: "Fit my CV to a job ad",
    go: "tailor",
    thread: "office",
  },
  jd_match_page: {
    title: "The match shows the gaps. Pro rewords the lines.",
    body: "Where your CV already backs what the ad asks for, Pro says it in the ad's words, then writes the cover letter and recruiter message. Your first tailored CV is free.",
    cta: "What Pro adds to JD Match",
    go: "pro",
    thread: "stock",
  },
  checker_page: {
    title: "The checker is free. So is the first fitted CV.",
    body: "Fix what the report finds, then paste a job ad. Pro rewords your CV for that job. It is built not to add anything your CV does not say.",
    cta: "From ATS check to fitted CV",
    go: "pro",
    thread: "logistics",
  },
  cv_maker: {
    title: "Build one CV free. Fit it to the jobs you choose.",
    body: "The builder and the downloads stay free. When you find a job you want, Pro rewords your CV for that ad. Your first one is free.",
    cta: "How Pro fits a CV to a job",
    go: "pro",
    thread: "hotel",
  },
  study: {
    title: "Every ad asks for something different. Answer each one.",
    body: "Paste an ad you like and Pro shows your own experience in its words. Your first one is free.",
    cta: "Fit my CV to one ad",
    go: "tailor",
    thread: "accountant",
  },
  blog_index: {
    title: "Read the guide, then send a CV made for the job.",
    body: "Pro rewords your CV for the ad in front of you and writes the cover letter and recruiter message to match. Your first tailored CV is free.",
    cta: "See MakeMyCV Pro",
    go: "pro",
    thread: "stock",
  },
  // ── www: the free tools ──
  tool_end: {
    title: "Leaving a job? Fit your CV to the next one.",
    body: "Pro rewords your CV for each ad you answer, using only what it already says. Your first one is free.",
    cta: "See a CV fitted to a job",
    go: "pro",
    thread: "stock",
  },
  tool_notice: {
    title: "Use the notice period to apply well.",
    body: "Pro rewords your CV job by job, so you are not sending the same one everywhere. Your first one is free.",
    cta: "How Pro fits each application",
    go: "pro",
    thread: "logistics",
    surface: "tool_end",
  },
  tool_leave: {
    title: "Using your leave to look around?",
    body: "Paste an ad you like and Pro rewords your CV for it, using only what it already says. Your first one is free.",
    cta: "See a CV fitted to one ad",
    go: "pro",
    thread: "hotel",
    surface: "tool_end",
  },
  tool_resignation: {
    title: "The letter is done. Now the CV for the next job.",
    body: "Pro rewords your CV for each ad and writes the cover letter and recruiter message to match. Your first tailored CV is free.",
    cta: "See what a job pack holds",
    go: "pro",
    thread: "sales",
    surface: "tool_end",
  },
  // ── www: articles, by what the reader came for (lib/pro-placement.ts in the site repo) ──
  blog: {
    title: "The format is right. Now fit it to the ad.",
    body: "Pro rewords your CV for the job in front of you and writes the cover letter and recruiter message to match. It is built not to add anything your CV does not say. Your first tailored CV is free.",
    cta: "How to fit your CV to one job",
    go: "pro",
    thread: "office",
  },
  blog_ats: {
    title: "The ad has its own words. Say yours the same way.",
    body: "Pro finds what the ad asks for and rewords the lines of your CV that already show it. What is not there, it tells you. Your first one is free.",
    cta: "See CV lines matched to an ad",
    go: "pro",
    thread: "service",
    surface: "blog",
  },
  blog_letter: {
    title: "A letter, a message and a CV for the same job.",
    body: "Pro's job pack rewords your CV for one ad and writes the cover letter and recruiter message to match. Your first tailored CV is free.",
    cta: "See the CV, letter and message pack",
    go: "pro",
    thread: "sales",
    surface: "blog",
  },
  blog_abroad: {
    title: "Your CV is ready for the UAE. Is it ready for this job?",
    body: "Pro rewords it for each ad you answer, using only what it already says. It is built not to add a skill or a licence. Your first one is free.",
    cta: "See a UAE CV fitted to an ad",
    go: "pro",
    thread: "logistics",
    surface: "blog",
  },
  blog_search: {
    title: "Applying to many jobs? Send each one its own CV.",
    body: "Pro rewords your CV for each ad and puts the skills it asks for first, using only what your CV already says. Your first one is free.",
    cta: "One CV, fitted for each application",
    go: "pro",
    thread: "stock",
    surface: "blog",
  },
  blog_ai: {
    title: "AI that starts from your CV and shows every change.",
    body: "Pro rewords your own lines for one job ad. You see each line before and after, and keep or skip it. Your first one is free.",
    cta: "See what Pro changes on a CV",
    go: "pro",
    thread: "accountant",
    surface: "blog",
  },
  blog_nurse: {
    title: "One ward asks for triage, the next for something else.",
    body: "Pro rewords your nursing CV for each ad, using only what it already says. It is built not to add a licence or a skill. Your first one is free.",
    cta: "Fit my nursing CV to an ad",
    go: "tailor",
    thread: "nurse",
    surface: "blog",
  },
  blog_hotel: {
    title: "Every hotel words the job its own way.",
    body: "Pro rewords your hospitality CV for each ad, using only what it already says. Your first one is free.",
    cta: "Fit my hospitality CV to an ad",
    go: "tailor",
    thread: "hotel",
    surface: "blog",
  },
} as const satisfies Record<string, ProMomentCopy>;
export type ProMomentId = keyof typeof PRO_MOMENTS;

/** Said on a card while packs are not on sale. */
export const PRO_MOMENT_SOON = "Packs are not on sale yet. Until they are, every fitted CV is free within a daily limit.";
