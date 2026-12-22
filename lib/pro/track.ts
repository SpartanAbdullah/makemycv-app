/**
 * The two events of the MakeMyCV Pro campaign (22 Dec 2026).
 *
 *   pro_view       { surface }   a Pro place came into view (once per tab)
 *   pro_cta_click  { surface }   a link in that place was pressed
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 * `surface` is one word from the list below and it is the ONLY parameter:
 * never a pack, a price, a page address, a job title or anything typed.
 * Both names need a trigger and a tag published in GTM
 * (docs/analytics-events.md in the app repo has the steps).
 */
import { track } from "../analytics";

export const PRO_SURFACES = [
  // both
  "nav",
  "pro_hero",
  "pro_packs",
  "pro_end",
  // www
  "nav_mobile",
  "footer",
  "home_strip",
  "home_section",
  "tool_end",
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
  track("pro_view", { surface });
}

export function trackProCta(surface: ProSurface): void {
  if (known(surface)) track("pro_cta_click", { surface });
}
