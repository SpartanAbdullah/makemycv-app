/**
 * The links on the first download's "next step" row in the builder
 * (components/builder/DownloadSupportCard.tsx).
 *
 * With the application pack on (2026-12-05) the first link leads to it: the
 * moment after a download is when a person is about to apply, and the pack
 * lives on JD Match, which few people reach by themselves (about six a day
 * when this was written). The cover letter link goes, because the pack
 * includes the letter and two offers of the same thing split the click.
 * The pack row also comes round more often than the pair did: every other
 * download, not every fourth (`askForExport` in lib/exportAsks.ts).
 *
 * Pure, so both versions of the row are pinned by a unit test: the browser
 * smoke only ever sees the build it was given.
 */

export type NextStepLinkSpec = {
  id: string;
  href: string;
  label: string;
  /** One sentence shown beside a featured link: what the person gets. */
  detail?: string;
  /** Drawn as the row's one button instead of a text link. */
  featured?: boolean;
};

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
// Featured since 2026-12-07: as an underlined text link it drew no clicks
// from the first 50 people who downloaded a CV (5 and 6 Dec, GA4 `cta_click`
// with `cta_id=post_export_pack`). The label is the button, so it stays
// short; `detail` carries what the pack contains.
const PACK: NextStepLinkSpec = {
  id: "post_export_pack",
  href: "/jd-match",
  label: "Tailor it to the job ad",
  detail: "Paste the ad and get this CV matched to it, with a cover letter and a recruiter message.",
  featured: true,
};

export function builderNextLinks(packOn: boolean): NextStepLinkSpec[] {
  return packOn ? [PACK] : [JD_MATCH, COVER_LETTER];
}
