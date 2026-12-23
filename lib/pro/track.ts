/**
 * The two events of the MakeMyCV Pro campaign (22 Dec 2026).
 *
 *   pro_view       { surface, page_type }   a Pro place came into view (once per tab)
 *   pro_cta_click  { surface, page_type }   a link in that place was pressed
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 * `surface` is the place and `page_type` the kind of page it is on. Both are
 * one word from the lists below and they are the ONLY parameters: never a
 * pack, a price, a page address, a job title or anything typed. A page the
 * list does not know is "other".
 * Both names need a trigger and a tag published in GTM, and `page_type` a
 * Data Layer Variable (docs/analytics-events.md in the app repo has the steps).
 */
import { track } from "../analytics";

export const PRO_SURFACES = [
  // both
  "nav",
  "pro_hero",
  "pro_packs",
  "pro_sticky",
  "pro_end",
  // www
  "nav_mobile",
  "footer",
  "home_hero",
  "home_section",
  "templates",
  "examples",
  "example_role",
  "jd_match_page",
  "checker_page",
  "cv_maker",
  "study",
  "tool_end",
  "blog_index",
  "blog",
  // app
  "checker_report",
  "jd_match_intro",
  "jd_match_result",
  "post_download",
  "cover_letter_end",
  "linkedin_message_end",
  "review_step",
] as const;
export type ProSurface = (typeof PRO_SURFACES)[number];

/** First match wins. The path is read here and never sent. */
const PAGE_TYPES = [
  ["home", /^\/$/],
  ["pro", /^\/pro$/],
  ["templates", /^\/templates$/],
  ["examples", /^\/cv-examples-uae$/],
  ["example_role", /^\/cv-examples-uae\/[^/]+$/],
  ["jd_match", /^\/jd-match$/],
  ["checker_report", /^\/resume-checker\/report\//],
  ["checker", /^\/resume-checker$/],
  ["cv_maker", /^\/free-cv-maker-dubai$/],
  ["study", /^\/uae-job-ads-study$/],
  ["tool", /^\/(gratuity-calculator|notice-period-calculator|annual-leave-calculator|resignation-letter-generator)$/],
  ["blog_index", /^\/blog$/],
  ["blog", /^\/blog\/[^/]+$/],
  ["cover_letter", /^\/cover-letter$/],
  ["linkedin_message", /^\/linkedin-message$/],
  ["builder", /^\/builder$/],
] as const;
export type ProPageType = (typeof PAGE_TYPES)[number][0] | "other";
export const PRO_PAGE_TYPES: readonly ProPageType[] = [...PAGE_TYPES.map(([type]) => type), "other"];

export const proPageType = (path: string): ProPageType => {
  const clean = path.length > 1 ? path.replace(/\/+$/, "") || "/" : path;
  return PAGE_TYPES.find(([, re]) => re.test(clean))?.[0] ?? "other";
};
const here = (): ProPageType => proPageType(window.location?.pathname ?? "");

const known = (surface: string): boolean => (PRO_SURFACES as readonly string[]).includes(surface);

const seenThisPage = new Set<string>();

/** Once per surface and tab. The mark is the surface's own name and a "1". */
export function trackProView(surface: ProSurface): void {
  if (typeof window === "undefined" || !known(surface) || seenThisPage.has(surface)) return;
  seenThisPage.add(surface);
  const key = `mmcv_pro_view_${surface}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    /* no sessionStorage: the Set still counts it once per page */
  }
  track("pro_view", { surface, page_type: here() });
}

export function trackProCta(surface: ProSurface): void {
  if (typeof window !== "undefined" && known(surface)) track("pro_cta_click", { surface, page_type: here() });
}
