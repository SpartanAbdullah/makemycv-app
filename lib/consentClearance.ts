/**
 * Room for the cookie banner (2026-12-20).
 *
 * The consent banner is fixed at the bottom of the window, above everything
 * else. So was the builder's Continue bar: on a first visit the banner sat on
 * top of it and only "Con…" of Continue could be read until the banner was
 * answered (seen on production, 18 Dec 2026).
 *
 * The banner is not moved and not changed (components/consent/* is shared,
 * byte-identical, with makemycv-site). Instead this app measures how much of
 * the bottom of the window the banner takes and publishes it as a CSS custom
 * property on <html>. Anything pinned to the bottom of the window adds it to
 * its own bottom padding or offset, so its buttons sit above the banner:
 *
 *   .cv-nav-bar              the Continue bar on every builder step
 *   SegmentedViewToggle      the Edit | Preview and Fix gaps | Your CV pill
 *   the checker report       the "Fix in builder" bar on a phone
 *
 * A page whose LAST button can end at the bottom of the window needs the same
 * room, or that button cannot be scrolled clear of the banner (seen on
 * production on 21 Dec 2026: "Write my cover letter" on a first visit with
 * no CV). Its <main> pads its bottom by the property:
 *
 *   /cover-letter, /linkedin-message, /jd-match, /resume-checker
 *
 * A column PINNED to the window and scrolling inside itself ends above the
 * banner the same way: the Review step's two pinned columns take the
 * property off their max-height ("Start a new CV" at the foot of the left
 * one was covered on a desktop first visit, 21 Dec 2026).
 *
 * A NEW control pinned to the bottom of the window must use
 * `var(--mmcv-consent-clear, 0px)` too. scripts/banner-overlap-smoke.mjs
 * checks the three above in a browser.
 *
 * Layout only: nothing here reads or writes the consent choice.
 */

/** The custom property, set on <html> while the banner shows, removed otherwise. */
export const CONSENT_CLEAR_VAR = "--mmcv-consent-clear";

/**
 * How the banner is found. It must match the banner's own attributes in
 * components/consent/ConsentBanner.tsx; consentClearance.test.ts fails if the
 * two drift apart.
 */
export const CONSENT_BANNER_ROLE = "region";
export const CONSENT_BANNER_LABEL = "Cookie settings";
export const CONSENT_BANNER_SELECTOR = `[role="${CONSENT_BANNER_ROLE}"][aria-label="${CONSENT_BANNER_LABEL}"]`;

/** Space left between the banner and whatever sits above it. */
export const CONSENT_CLEAR_GAP = 8;

/**
 * Pixels to keep free at the bottom of the window: from the banner's top edge
 * down, plus the gap. 0 when there is no banner, or it is hidden (a hidden
 * element measures 0 × 0), or it is somehow off the bottom of the window.
 */
export function consentClearance(
  banner: { top: number; height: number } | null | undefined,
  viewportHeight: number,
): number {
  if (!banner || !(banner.height > 0) || !(viewportHeight > 0)) return 0;
  const covered = Math.ceil(viewportHeight - banner.top);
  if (!(covered > 0)) return 0;
  // Never ask for more than the window: a banner taller than the window
  // (it cannot be, today) must not push every bar off the top.
  return Math.min(covered + CONSENT_CLEAR_GAP, Math.floor(viewportHeight));
}
