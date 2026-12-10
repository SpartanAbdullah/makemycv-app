"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  PAGE_LOCATION_KEY,
  PAGE_REFERRER_KEY,
  ROUTE_CHANGE_EVENT,
  cleanPageUrl,
} from "@/lib/pageLocation";

/**
 * Page views for client-side route changes (2026-12-11) — shared,
 * byte-identical, between makemycv-app and makemycv-site.
 *
 * GA4's own history listener ("Page changes based on browser history
 * events") is switched OFF in the stream, for two reasons:
 *   - it reads the address bar, so it sent checker report ids; and
 *   - it counted every builder step (/builder?step=…) as a page view, which
 *     is why the app showed 20 events a session. builder_step is the step
 *     measure; a page view is a change of PATH.
 *
 * So this component says when the path changed and what the clean address
 * is. GTM re-fires the Google tag on `mmcv_route_change`, which sends the
 * page_view with that address and makes it the address of every later hit.
 *
 * The first page of a visit is not announced here: the inline script in the
 * layout has already put its address on the dataLayer and the Google tag
 * sends that page_view when the container loads. If the path changes BEFORE
 * the container has loaded (it loads lazily), only the keys are updated, so
 * the container's first page_view is for the page the visitor is on, once.
 *
 * It sits ahead of {children} in the layout on purpose: effects run in tree
 * order, so the new address is on the dataLayer before any event the new
 * page fires when it mounts.
 */
export function RouteTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  const lastClean = useRef<string | undefined>(undefined);

  useEffect(() => {
    const clean = cleanPageUrl(window.location.href);
    if (lastPath.current === null) {
      // First render: the inline script and the Google tag own this one.
      lastPath.current = pathname;
      lastClean.current = clean;
      return;
    }
    if (lastPath.current === pathname) return;
    const referrer = lastClean.current;
    lastPath.current = pathname;
    lastClean.current = clean;

    const w = window as unknown as {
      dataLayer?: Record<string, unknown>[];
      google_tag_manager?: unknown;
    };
    w.dataLayer = w.dataLayer || [];
    const keys = { [PAGE_LOCATION_KEY]: clean, [PAGE_REFERRER_KEY]: referrer };
    w.dataLayer.push(w.google_tag_manager ? { event: ROUTE_CHANGE_EVENT, ...keys } : keys);
  }, [pathname]);

  return null;
}
