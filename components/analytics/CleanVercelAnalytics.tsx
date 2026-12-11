"use client";

import { Analytics } from "@vercel/analytics/next";
import { cleanPageUrl } from "@/lib/pageLocation";

/**
 * Vercel Analytics with the address cleaned first (2026-12-11) — shared,
 * byte-identical, between makemycv-app and makemycv-site.
 *
 * Vercel Analytics reports the address of each page view. Until now that was
 * the address bar as it stood, so a checker report id went with it. Every
 * address passes through cleanPageUrl() (lib/pageLocation.ts): the id becomes
 * "[id]" and an unknown query string is dropped. An address that cannot be
 * read is not sent at all.
 *
 * A client component because `beforeSend` is a function and the layout is a
 * server component.
 */
export function CleanVercelAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = cleanPageUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
