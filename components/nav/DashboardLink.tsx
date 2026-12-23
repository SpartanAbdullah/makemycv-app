"use client";

import Link from "next/link";
import { useAccount } from "../../hooks/useAccount";
import { DASHBOARD_ON } from "../../lib/config/dashboardNav";

/**
 * A plain "My dashboard" link for a signed-in person (2026-12-22).
 *
 * WHAT IT IS NOT. It shows no balance and no word about credits, it calls
 * no credits route, and it imports nothing from the credits or payments
 * code: only the account's signed-in state and one boolean. That is what
 * lets it sit in the builder's and the ATS checker's headers, which stay
 * free of credits code by the owner's standing decision
 * (lib/server/spendGate.test.ts checks this file's imports too).
 *
 * WHO SEES IT. Nobody while the dashboard does not exist (the switch off:
 * the inner component is not even mounted, so no request is made and the
 * header is exactly what it was). With it on: a signed-in person. A visitor
 * sees nothing and no gap is left.
 *
 * It is a link to another page of this app. The CV in the builder is saved
 * in the browser as it is typed, and the sign-in is a cookie, so going
 * there and coming back loses neither.
 */
type Variant = "topbar" | "plain" | "onDark" | "row";
/** `short`: the house alone on a phone, for the checker's headers, where the words ran over the logo (and nothing below 380px, where there is no room for it beside "Share report"). */

// A house, on purpose: the builder's "All templates" button beside it is a
// grid of four squares, and two grids side by side could not be told apart.
const HomeIcon = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    <path d="M2.5 7.6 8 2.8l5.5 4.8V13a.6.6 0 0 1-.6.6H9.6V10H6.4v3.6H3.1a.6.6 0 0 1-.6-.6Z" />
  </svg>
);

function Inner({ variant, short }: { variant: Variant; short: boolean }) {
  const account = useAccount();
  if (account.status !== "in") return null;

  if (variant === "topbar") {
    // The builder's top bar: the same button as its neighbours, icon-only
    // where they are icon-only.
    return (
      <Link href="/dashboard" aria-label="My dashboard" title="My dashboard" data-testid="dashboard-link" className="inline-flex cv-top-btn cv-top-btn-secondary">
        <HomeIcon />
        <span className="cv-top-btn-label hidden lg:inline">My dashboard</span>
      </Link>
    );
  }
  if (variant === "row") {
    // A line of the card shown after a download: the same shape as that
    // card's own "next step" line. It is a way on, not an ask, and it never
    // stands between a person and the file: the file is already downloaded.
    return (
      // One line of text on a phone (2026-12-21): the question and the link
      // run on like a sentence instead of taking a row each. The link keeps
      // a 44px tap area: 12px of padding above and below, taken back by the
      // margin so the line stays the height of its text.
      <div data-dashboard-row className="text-[13px] leading-5 sm:text-sm">
        <span className="font-medium">Keeping track of where you applied?</span>{" "}
        <Link href="/dashboard" data-testid="dashboard-row-link" className="-my-3 inline-block py-3 font-semibold underline decoration-1 underline-offset-2 hover:decoration-2">
          Go to my dashboard
        </Link>
      </div>
    );
  }
  const dark = variant === "onDark";
  return (
    <Link
      href="/dashboard"
      data-testid="dashboard-link"
      className={short ? "hidden min-[380px]:inline-flex px-3.5 sm:px-4" : "inline-flex px-4"}
      style={{
        alignItems: "center",
        gap: 8,
        minHeight: 44,
        borderRadius: 999,
        fontSize: 14,
        fontWeight: 600,
        textDecoration: "none",
        whiteSpace: "nowrap",
        flexShrink: 0,
        color: dark ? "#fff" : "var(--ff-ink)",
        background: dark ? "rgba(255,255,255,0.10)" : "var(--ff-card)",
        border: dark ? "1px solid rgba(255,255,255,0.45)" : "1px solid var(--ff-line-strong)",
      }}
    >
      <HomeIcon />
      <span className={short ? "sr-only sm:not-sr-only" : undefined}>My dashboard</span>
    </Link>
  );
}

export function DashboardLink({ variant = "plain", short = false }: { variant?: Variant; short?: boolean }) {
  if (!DASHBOARD_ON) return null;
  return <Inner variant={variant} short={short} />;
}
