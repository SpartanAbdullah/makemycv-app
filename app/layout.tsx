import "./globals.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import {
  bricolage,
  instrumentSerif,
  inter,
  jetbrainsMono,
  outfit,
} from "./fonts/app";
import { CleanVercelAnalytics } from "@/components/analytics/CleanVercelAnalytics";
import { Clarity } from "@/components/analytics/Clarity";
import { RouteTracker } from "@/components/analytics/RouteTracker";
import { SITE_NAME } from "@/lib/seo/schema";
import { CONSENT_DEFAULT_SCRIPT } from "@/lib/consent";
import { CLARITY_ID_PATTERN } from "@/lib/clarity";
import { PAGE_LOCATION_SCRIPT } from "@/lib/pageLocation";
import { ConsentBanner } from "@/components/consent/ConsentBanner";
import { ConsentClearance } from "@/components/layout/ConsentClearance";

/* GTM container ID — the SAME container the marketing site loads (GA4 audit,
   10 Aug 2026). Deliberately one container and one data stream, not two:
   app.makemycv.ae and www.makemycv.ae share the root domain makemycv.ae, so
   gtag sets the _ga cookie on .makemycv.ae and sessions stitch across the
   www → app hop automatically. A second property or stream would break that
   into two sessions and turn the handoff into a self-referral. Cross-domain
   linking is for different ROOT domains and is not needed here.

   This is the GTM CONTAINER id (GTM-…), not the GA4 measurement id
   (G-8MWPD87FJH) — that lives inside the container, never in this codebase.

   Set ONLY in Vercel's Production environment, so localhost and preview
   deployments load no Google tag and cannot pollute the production property.
   Format-guarded because the value is interpolated into an inline <script>. */
const RAW_GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
const GTM_ID =
  RAW_GTM_ID && /^GTM-[A-Z0-9]+$/.test(RAW_GTM_ID) ? RAW_GTM_ID : null;

/* Microsoft Clarity project id (2026-12-11, analytics audit row 11). Set ONLY
   in Vercel's Production environment, like the GTM id, so localhost and
   previews record nothing. The id is not a secret. Everything Clarity may and
   may not see is decided in lib/clarity.ts: read its header before touching
   this, the <body> attribute below or the security policy. Removing the
   variable switches Clarity off at the next deploy. */
const RAW_CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const CLARITY_ID =
  RAW_CLARITY_ID && CLARITY_ID_PATTERN.test(RAW_CLARITY_ID) ? RAW_CLARITY_ID : null;

/* Focus Flow font pipeline (audit PERF-2, reworked for the 2026-08 premium
   reskin). Five families, all self-hosted via next/font/local in
   `app/fonts/app.ts` — Outfit for the UI, Inter/Bricolage/Instrument for the
   user's on-screen CV (decoupled through the --cv-font-* tokens), JetBrains
   Mono for numeric readouts. Self-hosted because next/font/google resolves
   gstatic URLs at build time and Google rotates them — the exact failure
   that killed a site deploy on 2026-08-11. See app/fonts/app.ts. */

export const metadata: Metadata = {
  metadataBase: new URL("https://app.makemycv.ae"),
  title: {
    // Entity name, not the logotype: title case with the .ae, matching the
    // marketing site, LinkedIn and the manifest verbatim. See SITE_NAME.
    default: `${SITE_NAME} - Free CV Builder for UAE Jobs`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Build a professional, ATS-friendly CV in minutes. " +
    "Designed for the UAE job market. Free templates, " +
    "instant PDF export, no sign-up required.",
  keywords: [
    "CV builder UAE",
    "resume builder Dubai",
    "free CV maker",
    "ATS CV template",
    "professional resume UAE",
    "job application UAE",
    "CV template Dubai",
    "makemycv",
  ],
  authors: [{ name: SITE_NAME, url: "https://www.makemycv.ae" }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "en_AE",
    url: "https://app.makemycv.ae",
    siteName: SITE_NAME,
    title: `${SITE_NAME} - Free CV Builder for UAE Jobs`,
    description:
      "Build a professional, ATS-friendly CV in minutes. " +
      "Designed for the UAE job market. Free, instant PDF export.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} - CV Builder for UAE Job Seekers`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} - Free CV Builder for UAE Jobs`,
    description:
      "ATS-friendly CVs built for the UAE job market. " +
      "Free, fast, no sign-up needed.",
    images: ["/og-image.png"],
    creator: "@makemycv",
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/site.webmanifest",
  appleWebApp: {
    // iOS home-screen label. Must agree with the manifest short_name, or the
    // same install shows two different brand strings across platforms.
    title: SITE_NAME,
    capable: true,
    statusBarStyle: "default",
  },
  category: "productivity",
};

// Next.js 14+ recommends a separate viewport export for themeColor.
export const viewport: Viewport = {
  themeColor: "#1B2A4A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${inter.variable} ${bricolage.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      {/* data-clarity-mask (2026-12-11): every text node and image under
          <body> is replaced in the browser before Clarity sends anything,
          whatever the Clarity project's masking mode is. Every screen of this
          app can show CV text, so the mask is on the whole page and stays
          there. lib/clarity.test.ts fails without it. */}
      <body className="antialiased" data-clarity-mask="true">
        {/* No Organization node here, deliberately. www.makemycv.ae owns the
            entity: it emits Organization, WebSite and the WebApplication that
            describes THIS host, all cross-linked by @id. This subdomain used
            to emit a second, thinner Organization on the same @id, which is
            the entity split that work exists to prevent. Pages here reference
            those nodes by @id instead — see lib/seo/schema.ts. */}
        {/* Ahead of {children} on purpose: see the note in RouteTracker. */}
        {GTM_ID && <RouteTracker />}
        {children}
        {/* Analytics (2026-08-02, audit A-W8-003 / A-W4-017 / A-W5-036).
            app.makemycv.ae previously ran NO analytics of any kind, so not one
            CV export could be attributed to the traffic that produced it and
            the entire SEO/link-building spend was unmeasurable.

            This gives RUM for THIS host only — Vercel
            Analytics is per-project and does NOT follow a session across the
            www -> app domain hop. Cross-domain attribution needs the GA4
            cross-domain config, which lands separately; do not assume this
            covers it.

            Speed Insights was removed on 2026-11-07: the team was at its 10,000
            event limit, and GA4 and PageSpeed cover what it reported.

            Vercel Analytics sends no CV content: it reports route and referrer
            only. Since 2026-12-11 the address goes through cleanPageUrl() first
            (CleanVercelAnalytics): a checker report id is the key to a CV's
            text and was part of the address it reported. */}
        <CleanVercelAnalytics />
        {/* Google Tag Manager (2026-08-10, GA4 audit). This host appeared in ZERO
            hostname rows across 28 days of GA4 data — the actual product was
            entirely unmeasured while the marketing site was fully tagged.

            This is the piece the 2026-08-02 note above called "the GA4
            cross-domain config, which lands separately". It is now here, and it
            is NOT cross-domain config: same container, same stream, shared root
            domain. See the GTM_ID comment at the top of this file.

            Loading the tag is only half of it: the hits go to
            analytics.google.com, www.google.com and stats.g.doubleclick.net,
            and every one of those must be listed in the connect-src of the
            CSP in next.config.ts. Until 2026-10-24 they were not (a wildcard
            does not match an apex host), so this script loaded fine and
            nothing was ever collected. Check GA4 Realtime from production
            after any CSP change — Tag Assistant cannot see a blocked POST.

            No <noscript> iframe counterpart, unlike the marketing site: this app
            is a client-rendered CV builder that does nothing without JavaScript,
            so a noscript pixel would measure users who cannot use the product —
            and it would need a CSP frame-src exemption to load at all. */}
        {/* Consent Mode v2 default (2026-10-24) — MUST run before GTM. EU/UK/CH
            visitors start with analytics denied, everyone else granted, a
            stored choice wins; ad_* is denied for all. See lib/consent.ts. */}
        {GTM_ID && (
          <Script id="consent-default" strategy="beforeInteractive">
            {CONSENT_DEFAULT_SCRIPT}
          </Script>
        )}
        {/* The address analytics may see (2026-12-11, lib/pageLocation.ts): the
            checker report id and any unknown query string are taken out HERE,
            before GTM loads, and GTM sends this value as page_location on
            every hit. It must stay ahead of the GTM script, like the consent
            default. */}
        {GTM_ID && (
          <Script id="page-location" strategy="beforeInteractive">
            {PAGE_LOCATION_SCRIPT}
          </Script>
        )}
        {GTM_ID && <ConsentBanner />}
        {/* Layout only (2026-12-20): measures the banner so the Continue bar
            and the other controls pinned to the bottom of the window sit
            above it. It reads and writes nothing about consent. See
            lib/consentClearance.ts. */}
        {GTM_ID && <ConsentClearance />}
        {/* Microsoft Clarity. Under the same condition as the banner: with no
            banner there is no way to say no, so there is no recording. */}
        {GTM_ID && CLARITY_ID && <Clarity projectId={CLARITY_ID} />}
        {GTM_ID && (
          <Script id="google-tag-manager" strategy="lazyOnload">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
          </Script>
        )}
      </body>
    </html>
  );
}
