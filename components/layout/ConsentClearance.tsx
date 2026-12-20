"use client";

import { useEffect } from "react";
import { CONSENT_BANNER_SELECTOR, CONSENT_CLEAR_VAR, consentClearance } from "@/lib/consentClearance";

/**
 * Keeps `--mmcv-consent-clear` on <html> equal to the room the cookie banner
 * takes at the bottom of the window (0, and the property removed, when the
 * banner is not showing). Why, and who reads it: lib/consentClearance.ts.
 *
 * It only measures. It does not touch the banner, the consent cookie or any
 * tag, and it is not part of the files shared with makemycv-site.
 *
 * The banner is a direct child of <body> (app/layout.tsx), so one observer on
 * <body>'s own children is enough to see it leave after a choice and come
 * back from a "Cookie settings" link; a ResizeObserver on the banner follows
 * its text wrapping as the window changes width.
 */
export const ConsentClearance = () => {
  useEffect(() => {
    const root = document.documentElement;
    let watched: Element | null = null;
    let sizes: ResizeObserver | null = null;

    const measure = () => {
      const banner = document.querySelector<HTMLElement>(CONSENT_BANNER_SELECTOR);
      if (banner !== watched) {
        sizes?.disconnect();
        watched = banner;
        if (banner && sizes) sizes.observe(banner);
      }
      const clear = consentClearance(banner?.getBoundingClientRect(), root.clientHeight);
      if (clear > 0) root.style.setProperty(CONSENT_CLEAR_VAR, `${clear}px`);
      else root.style.removeProperty(CONSENT_CLEAR_VAR);
    };

    sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const children = new MutationObserver(measure);
    children.observe(document.body, { childList: true });
    window.addEventListener("resize", measure);
    measure();

    return () => {
      children.disconnect();
      sizes?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty(CONSENT_CLEAR_VAR);
    };
  }, []);

  return null;
};
