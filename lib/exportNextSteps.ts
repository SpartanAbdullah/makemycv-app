/**
 * The links on the first download's "next step" row in the builder
 * (components/builder/DownloadSupportCard.tsx).
 *
 * With the application pack on (2026-12-05) the first link leads to it: the
 * moment after a download is when a person is about to apply, and the pack
 * lives on JD Match, which few people reach by themselves (about six a day
 * when this was written). The cover letter link goes, because the pack
 * includes the letter and two offers of the same thing split the click.
 *
 * Pure, so both versions of the row are pinned by a unit test: the browser
 * smoke only ever sees the build it was given.
 */

export type NextStepLinkSpec = { id: string; href: string; label: string };

const JD_MATCH: NextStepLinkSpec = {
  id: "post_export_jd_match",
  href: "/jd-match",
  label: "Match this CV to the job ad",
};
const COVER_LETTER: NextStepLinkSpec = {
  id: "post_export_cover_letter",
  href: "/cover-letter",
  label: "Write the cover letter",
};
const PACK: NextStepLinkSpec = {
  id: "post_export_pack",
  href: "/jd-match",
  label: "Tailor it to the job ad, with a cover letter and recruiter message",
};

export function builderNextLinks(packOn: boolean): NextStepLinkSpec[] {
  return packOn ? [PACK] : [JD_MATCH, COVER_LETTER];
}
