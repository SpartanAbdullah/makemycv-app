import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  // The app's root is only an entrance to the builder. The redirect lives
  // here, not in app/page.tsx: a config redirect is answered at the routing
  // layer (no function runs) and carries the query string through. The page
  // version was prerendered as a constant "/builder", so every campaign tag
  // and every intent the site sent (`?template=`, `?import=1`) was dropped
  // before the builder loaded (audit 2026-11 O2). app/page.tsx stays as the
  // fallback for anything that reaches the page itself.
  //
  // Temporary (307), like the page's own redirect() was: browsers keep a
  // permanent redirect for good, and the root may one day be a page of its
  // own.
  async redirects() {
    return [{ source: "/", destination: "/builder", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-DNS-Prefetch-Control", value: "on" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // www.googletagmanager.com serves BOTH gtm.js and the gtag.js
              // that GTM's GA4 tag injects, so this one entry covers the whole
              // chain (2026-08-10, GA4 audit). Without it the browser blocks
              // the tag and this host stays unmeasured — which is the exact
              // state the audit found: zero GA4 hostname rows in 28 days.
              // *.clarity.ms (2026-12-11): Microsoft Clarity's tag comes
              // from www.clarity.ms and its library from scripts.clarity.ms;
              // the same wildcard in connect-src is where it uploads (one
              // letter per region). c.bing.com is deliberately NOT listed:
              // Clarity only calls it to sync an advertising id, which needs
              // ad consent, and lib/clarity.ts always passes "denied".
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://www.googletagmanager.com https://*.clarity.ms",
              // worker-src (2026-10-31, import investigation): without it the
              // browser falls back to script-src, which has no `blob:` — and
              // pdf.js loads a cross-origin (CDN fallback) worker through a
              // blob: wrapper module. The self-hosted worker is 'self'.
              "worker-src 'self' blob:",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' blob: data: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              // *.ingest.de.sentry.io — the Sentry org is on the EU region, so
              // the ingest host is .de. and NOT the .us. host most docs show.
              // Getting this wrong fails silently: the browser blocks the
              // request and errors simply never arrive.
              //
              // GA4 collection hosts (2026-10-24, audit F23). A CSP wildcard
              // such as https://*.analytics.google.com matches ONLY subdomains
              // — never the apex host. GA4 posts its hits to the APEX
              // https://analytics.google.com/g/collect (plus regional
              // region1.google-analytics.com and similar), and with Google
              // signals on it also calls https://www.google.com/g/collect and
              // https://stats.g.doubleclick.net/g/collect. From 10 Aug to
              // 24 Oct 2026 every one of those was refused by this header, so
              // gtm.js and gtag.js loaded (Tag Assistant looked healthy) while
              // not a single collect request left the app: cv_export,
              // builder_start and builder_step never reached GA4. Both the
              // apex hosts and the wildcards are listed on purpose; removing
              // either reintroduces a silent, data-looks-present failure.
              // `data:` in connect-src: @react-pdf's layout engine (yoga-layout)
              // loads its WebAssembly from an inline data: URL via fetch. Without
              // this every PDF export logged a CSP violation and took the slower
              // JS fallback (audit F08). A data: URL cannot reach a network host,
              // so it widens nothing.
              // No frame-src entry is needed: unlike the marketing site, this
              // app deliberately ships no GTM <noscript> iframe.
              "connect-src 'self' data: https://cdnjs.cloudflare.com https://*.clarity.ms https://api.anthropic.com https://vitals.vercel-insights.com https://*.ingest.de.sentry.io https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.google.com https://*.google.com https://www.google.ae https://stats.g.doubleclick.net https://*.doubleclick.net",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
      {
        // Self-hosted OCR assets (scanned-PDF import, 2026-11-21). Both
        // folders carry their version in the path (tesseract-7.0.0,
        // lang/4.0.0_fast), so a browser that has them never asks again:
        // about 3.3 MB per device once, not per import. Without this, files
        // under public/ are revalidated on every use.
        source: "/ocr/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

// withSentryConfig WRAPS the config above — it does not replace it. Everything
// in `nextConfig` (notably the headers() block, which is this app's entire
// security-header set including the CSP) is preserved. If you ever refactor
// this line, verify the headers still ship: `curl -sI https://app.makemycv.ae
// | grep -i content-security-policy`.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  // Source-map upload needs SENTRY_AUTH_TOKEN at BUILD time only; it is never
  // bundled. Without it the build still succeeds — you just get minified stack
  // traces instead of your real code.
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Keep the build log readable; real failures still surface.
  silent: !process.env.CI,

  // Strip source maps from the client bundle after uploading them to Sentry.
  // Without this the .map files are served publicly, which would hand anyone
  // the app's original source.
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },

  // Do NOT proxy Sentry through our own domain. tunnelRoute would dodge
  // ad-blockers, but it also routes browser traffic through a Vercel function
  // (invocation cost) and, more importantly, would make requests carrying
  // error data appear same-origin — which is exactly the kind of thing the
  // CSP above exists to make visible. Explicit connect-src entry instead.
  tunnelRoute: undefined,

  // The React component-name annotation adds a data attribute to every element.
  // Off: it bloats the DOM and the builder already has large render trees.
  // Moved under `webpack` (the un-namespaced keys are deprecated in
  // @sentry/nextjs 10 and only apply to webpack builds; Turbopack ignores
  // them either way).
  webpack: {
    reactComponentAnnotation: { enabled: false },
    treeshake: { removeDebugLogging: true },
  },

});
