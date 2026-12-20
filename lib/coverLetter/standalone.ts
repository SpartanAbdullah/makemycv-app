/**
 * A cover letter with no CV in the browser (6C, 2026-12-20).
 *
 * Someone who arrives at /cover-letter from a search or from www has no CV
 * here, and until now the page could only say "build your CV first". They
 * can now type a short summary of themselves and get the letter from that.
 *
 * What is sent is the SAME request as the CV path (lib/coverLetter/payload.ts),
 * filled from three boxes on this page instead of from the CV: a first name
 * (optional, for the sign-off), a current or latest job title (optional) and
 * the summary. No role, no bullets, no skills, no visa status: the person did
 * not give any, and nothing is made up to fill them. Email addresses, phone
 * numbers and links are taken out of the summary in the browser before it is
 * sent (`stripContact`, the describe feature's own function).
 *
 * The sentence above the button is STANDALONE_DISCLOSURE; standalone.test.ts
 * fails when the request holds something the sentence does not name.
 */
import type { CvData } from "../types/cv";
import { stripContact } from "../describe/shared";
import { COVER_LETTER_LIMITS, type CoverLetterRequest } from "./payload";

/** Shorter than this and there is nothing for a letter to be about. */
export const STANDALONE_MIN_CHARS = 80;

export type StandaloneInput = { firstName: string; currentTitle: string; about: string };

const clip = (v: string | undefined, max: number) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The summary as it will be sent: contact details removed, one line, clipped. */
export const cleanAbout = (about: string): string => clip(stripContact(about).text, COVER_LETTER_LIMITS.summaryChars);

export const aboutIsUsable = (about: string): boolean => cleanAbout(about).length >= STANDALONE_MIN_CHARS;

export function buildStandaloneRequest(
  who: StandaloneInput,
  input: { company: string; jobTitle: string; hiringManager?: string; jobText?: string },
): CoverLetterRequest {
  return {
    company: clip(input.company, COVER_LETTER_LIMITS.company),
    jobTitle: clip(input.jobTitle, COVER_LETTER_LIMITS.jobTitle),
    hiringManager: clip(input.hiringManager, COVER_LETTER_LIMITS.hiringManager),
    jobText: (input.jobText ?? "").trim().slice(0, COVER_LETTER_LIMITS.jobTextChars),
    cv: {
      firstName: clip(who.firstName, 60),
      headline: clip(who.currentTitle, 120),
      summary: cleanAbout(who.about),
      latestRole: null,
      skills: [],
      visaStatus: "",
      availability: "",
    },
  };
}

export const STANDALONE_DISCLOSURE =
  "What leaves your browser: the first name, the job title and the summary you typed here, and the job details above, are sent to our server and on to Anthropic (Claude) to write the letter, then discarded. Email addresses, phone numbers and links are removed from your summary before it is sent.";

/**
 * "Build my CV with this": the three boxes go into the builder's EMPTY
 * fields only (first name, headline, summary). Nothing a person already has
 * is replaced. Returns what was added, in words, for the toast.
 */
export function applyStandaloneStart(cv: CvData, who: StandaloneInput): { personal: CvData["personal"]; added: string[] } {
  const personal = { ...cv.personal };
  const added: string[] = [];
  const put = (key: "firstName" | "headline" | "summary", value: string, word: string) => {
    if (!value || (personal[key] ?? "").trim()) return;
    personal[key] = value;
    added.push(word);
  };
  put("firstName", clip(who.firstName, 60), "first name");
  put("headline", clip(who.currentTitle, 120), "headline");
  put("summary", cleanAbout(who.about), "summary");
  return { personal, added };
}
