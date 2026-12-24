/**
 * The voluntary tip, in one place. Byte-identical in makemycv-app and
 * makemycv-site: edit both.
 *
 * Tips are for the free builder and have nothing to do with MakeMyCV Pro
 * (owner, 24 Dec 2026). The link is drawn in TIP_PLACES and nowhere else:
 * never on a Pro page, at a checkout, on the dashboard, or on a message that
 * says an AI limit was reached. A tip buys nothing, and nothing says it does.
 * The words claim no number of supporters and quote nobody.
 */
export const KOFI_URL = `https://ko-fi.com/${process.env.NEXT_PUBLIC_KOFI_USERNAME || "makemycv_ae"}`;

export const SUPPORT_LABEL = "Support the free builder";
export const SUPPORT_NOTE = "Tips help cover hosting and AI. Free stays free.";

/** `context` on tip_click for this link. The /support page itself sends `support-page`. */
export const TIP_PLACES = ["post_export", "footer", "about"] as const;
export type TipPlace = (typeof TIP_PLACES)[number];

/** Site-wide furniture (a footer) leaves the link out where something is sold or paid for. */
const PAID_PAGES = ["/pro", "/terms", "/refunds", "/human-cv-review", "/credits", "/dashboard"];
export const isPaidPage = (pathname: string | null | undefined): boolean =>
  PAID_PAGES.some((p) => pathname === p || !!pathname?.startsWith(`${p}/`));
