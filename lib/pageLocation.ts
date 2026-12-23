/**
 * The page address analytics is allowed to see (2026-12-11) — shared,
 * byte-identical, between makemycv-app and makemycv-site (same rule as
 * consent.ts: edit both).
 *
 * Why this exists: a checker report lives at /resume-checker/report/<id>, and
 * the id is the key to someone's CV text for 24 hours. GA4 reads the address
 * bar by itself, so for seven weeks every report page view stored that id
 * (440 addresses in 30 days, analytics audit 2026-12). The "Fix in builder"
 * button also carried it as /builder?importedFrom=<id>, and the email
 * confirmation link carries a one-time token as ?t=.
 *
 * The rule: analytics gets the route, never the key.
 *   - a path segment that is an id becomes "[id]" (ID_ROUTES below);
 *   - a query string keeps only the names in KEPT_QUERY_KEYS (campaign tags,
 *     Google click ids and this app's own enum-valued switches);
 *   - the #fragment is dropped.
 *
 * Three readers use it:
 *   1. PAGE_LOCATION_SCRIPT, inline in each layout before GTM, puts the clean
 *      address on the dataLayer (`mmcv_page_location`, `mmcv_page_referrer`).
 *      GTM sends those as page_location / page_referrer on every GA4 hit.
 *   2. RouteTracker pushes the new clean address on each client-side route
 *      change (GA4's own history listener is switched off in the stream).
 *   3. Vercel Analytics (`beforeSend`) and Sentry (`beforeSend`,
 *      `beforeBreadcrumb`) pass every address through cleanPageUrl().
 *
 * A NEW ROUTE WITH AN ID OR A TOKEN IN IT goes into ID_ROUTES (and into the
 * inline script below, which cannot import). pageLocation.test.ts runs the
 * inline script against the same cases as the function and fails when the two
 * disagree, and fails when a dynamic route folder under app/ is not covered.
 */

/** Path prefixes whose NEXT segment is an id: "/resume-checker/report/abc" → ".../[id]". */
export const ID_ROUTES = ["/resume-checker/report/"] as const;

/** Query names that may stay. Everything else is removed, value and name. */
export const KEPT_QUERY_KEYS = [
  // campaign tags and Google click ids (GA4 reads attribution from these)
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "utm_source_platform", "utm_creative_format", "utm_marketing_tactic",
  "gclid", "gbraid", "wbraid", "dclid", "srsltid",
  // this product's own switches: fixed words, never an id
  "step", "template", "import", "persona", "density",
] as const;

/** Hosts whose addresses we clean when they show up as a referrer. */
const OWN_HOST = /(^|\.)makemycv\.ae$|^localhost$|^127\.0\.0\.1$/;

/** dataLayer keys. GTM reads them as Data Layer Variables of the same name. */
export const PAGE_LOCATION_KEY = "mmcv_page_location";
export const PAGE_REFERRER_KEY = "mmcv_page_referrer";
/** Custom event pushed on a client-side route change (GTM re-fires the Google tag on it). */
export const ROUTE_CHANGE_EVENT = "mmcv_route_change";

/** The path with every id segment replaced. Pure string work, no URL parsing. */
export function cleanPath(pathname: string): string {
  let path = pathname;
  for (const prefix of ID_ROUTES) {
    const at = path.indexOf(prefix);
    if (at !== 0) continue;
    const rest = path.slice(prefix.length);
    if (!rest) continue;
    const slash = rest.indexOf("/");
    path = prefix + "[id]" + (slash === -1 ? "" : rest.slice(slash));
  }
  return path;
}

/**
 * The address as analytics may see it, or undefined when it cannot be read
 * (the caller then sends nothing rather than the raw string).
 */
export function cleanPageUrl(href: string): string | undefined {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return undefined;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
  const kept: string[] = [];
  for (const key of KEPT_QUERY_KEYS) {
    for (const value of url.searchParams.getAll(key)) {
      kept.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
    }
  }
  return url.origin + cleanPath(url.pathname) + (kept.length ? "?" + kept.join("&") : "");
}

/**
 * A referrer as analytics may see it. One of our own addresses is cleaned;
 * anyone else's is not ours to rewrite, so undefined is returned and GA4
 * reads document.referrer as it always did.
 */
export function cleanReferrer(referrer: string): string | undefined {
  if (!referrer) return undefined;
  try {
    if (!OWN_HOST.test(new URL(referrer).hostname)) return undefined;
  } catch {
    return undefined;
  }
  return cleanPageUrl(referrer);
}

/**
 * For error reports (Sentry), where an address can be relative, sit inside a
 * header or be an API path: the same keys, wherever they are in a string.
 * Covers the page (/resume-checker/report/<id>), the two API paths that carry
 * the id (/api/resume-checker/report|import/<id>) and the two query names
 * that carry a key (importedFrom, t).
 */
export function scrubIds(text: string): string {
  return text
    .replace(/(\/resume-checker\/(?:report|import)\/)[^/?#\s"'<>]+/g, "$1[id]")
    .replace(/([?&](?:importedFrom|t)=)[^&#\s"'<>]+/g, "$1[id]");
}

/**
 * Inline bootstrap, as a string so both layouts can render it before GTM.
 * Dependency-free and ES5, like CONSENT_DEFAULT_SCRIPT. It repeats
 * cleanPageUrl() and cleanReferrer() because an inline script cannot import;
 * the test evaluates this string and compares it with the functions.
 */
export const PAGE_LOCATION_SCRIPT = `(function(){
  var ID=${JSON.stringify(ID_ROUTES)},KEEP=${JSON.stringify(KEPT_QUERY_KEYS)};
  var OWN=/(^|\\.)makemycv\\.ae$|^localhost$|^127\\.0\\.0\\.1$/;
  function clean(h){
    var u;try{u=new URL(h);}catch(e){return undefined;}
    if(u.protocol!=='http:'&&u.protocol!=='https:')return undefined;
    var p=u.pathname,i,j,r,s,v,q=[];
    for(i=0;i<ID.length;i++){
      if(p.indexOf(ID[i])!==0)continue;
      r=p.slice(ID[i].length);if(!r)continue;
      s=r.indexOf('/');p=ID[i]+'[id]'+(s===-1?'':r.slice(s));
    }
    for(i=0;i<KEEP.length;i++){
      v=u.searchParams.getAll(KEEP[i]);
      for(j=0;j<v.length;j++)q.push(encodeURIComponent(KEEP[i])+'='+encodeURIComponent(v[j]));
    }
    return u.origin+p+(q.length?'?'+q.join('&'):'');
  }
  function ref(h){
    if(!h)return undefined;
    try{if(!OWN.test(new URL(h).hostname))return undefined;}catch(e){return undefined;}
    return clean(h);
  }
  window.dataLayer=window.dataLayer||[];
  window.dataLayer.push({${JSON.stringify(PAGE_LOCATION_KEY)}:clean(location.href),${JSON.stringify(PAGE_REFERRER_KEY)}:ref(document.referrer)});
})();`;

/**
 * The text of a "press" note in an error report (Sentry breadcrumb): it copies
 * a control's title and label, and those can hold a balance ("11,000 credits").
 */
export function scrubLabels(message: string): string {
  return message.replace(/\[(title|aria-label)="[^"]*"\]/g, "");
}
