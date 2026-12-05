/**
 * What the page says is sent when someone tailors their CV to a job ad
 * (2026-12-05, the application pack). The sentence sits directly above the
 * button, and it is built from the same list of fields the request is built
 * from: `TAILOR_DISCLOSED_FIELDS` has one entry per field of the excerpt in
 * payload.ts, in words a person can read. The type makes a missing entry a
 * compile error, and disclosure.test.ts fails when the two drift apart at
 * run time or the component stops printing this sentence.
 *
 * Widening the excerpt means changing payload.ts, this list, the privacy
 * policy on www and CLAUDE.md's privacy section together.
 *
 * Pure and client-safe.
 */

import type { TailorCvExcerpt } from "./payload";

export const TAILOR_DISCLOSED_FIELDS: Record<keyof TailorCvExcerpt, string> = {
  headline: "headline",
  summary: "summary",
  roles: "job history",
  skills: "skills",
  certifications: "certifications",
  visaStatus: "visa status",
  availability: "availability",
};

const listInWords = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

export const TAILOR_DISCLOSURE =
  `This sends your ${listInWords(Object.values(TAILOR_DISCLOSED_FIELDS))}, plus the job ad, to our AI service. ` +
  // "We keep none of it" and not "nothing is stored": an accepted pack is saved
  // on the person's own device (lib/applications.ts), so only the server-side
  // half of the old sentence is still true.
  "Your name, contact details and photo are not sent, and we keep none of it.";
