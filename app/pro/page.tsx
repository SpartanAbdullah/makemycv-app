import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "../../components/Logo";
import { FeedbackLine } from "../../components/feedback/FeedbackLine";
import { ProPage } from "../../components/pro/ProPage";
import { PRO_NAME } from "../../lib/pro/content";

// MakeMyCV Pro inside the app (22 Dec 2026). The same page as
// www.makemycv.ae/pro, which is the one search engines index; this one is for
// someone already here. It sells nothing by itself: see ProPage.
export const metadata: Metadata = {
  title: PRO_NAME,
  description: "What MakeMyCV Pro does, what stays free and what the packs cost. One payment, no subscription.",
  robots: { index: false, follow: false },
};

// The launch offer has a first and a last day, so the page is made again every hour.
export const revalidate = 3600;

const LINKS = [
  { href: "/builder", label: "CV builder" },
  { href: "/resume-checker", label: "ATS checker" },
  { href: "/jd-match", label: "JD Match" },
];

export default function Page() {
  return (
    <main style={{ minHeight: "100dvh", background: "var(--ff-paper)", fontFamily: "var(--font-body)" }}>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-6 px-5 py-2">
          <Logo variant="horizontal" height={32} href="/builder" />
          <nav aria-label="MakeMyCV" className="flex flex-wrap items-center gap-x-5">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-2 hover:text-ink">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {/* The room for the cookie banner is under the last line of the page, not in ProPage's own end. */}
      <div style={{ "--mmcv-consent-clear": "0px" } as React.CSSProperties}>
        <ProPage now={new Date()} />
      </div>
      <FeedbackLine
        surface="pro_page"
        className="mx-auto max-w-2xl px-5 pt-8 pb-[calc(2rem+var(--mmcv-consent-clear,0px))] text-center text-sm leading-relaxed text-ink-2"
        linkClassName="inline-flex min-h-11 items-center font-semibold text-ff-accent-dark underline underline-offset-2 hover:decoration-2"
      />
    </main>
  );
}
