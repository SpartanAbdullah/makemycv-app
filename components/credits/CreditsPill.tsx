"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { signOutPending } from "../../lib/account/pendingSignOut";
import { getAccountView, getServerAccountView, subscribeAccount } from "../../lib/account/store";
import { CREDITS_CHANGED, fetchCredits } from "../../lib/credits/client";

/**
 * The balance in a header (Karak Credits, held; only ever rendered behind
 * KARAK_CREDITS_ON). Drawn for a signed-in person and for nobody else: a
 * visitor's header is exactly what it was, with no gap left where the pill
 * would be.
 *
 * One request (/api/credits) when the page opens. It reads itself again
 * when anything on the page says credits changed (a spend, a purchase, a
 * refund), when the person signs in or out, and when the tab comes back to
 * the front, so the number is right without a reload. It starts no sign-in
 * check of its own and stores nothing.
 */
export function CreditsPill({ href = "/dashboard", pushRight = false }: { href?: "/dashboard" | "/credits"; /** In a header that is not spaced apart: sit at the far end. */ pushRight?: boolean }) {
  const status = useSyncExternalStore(subscribeAccount, () => getAccountView().status, () => getServerAccountView().status);
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const read = () =>
      void fetchCredits().then((info) => {
        if (alive) setBalance(info?.signedIn && !signOutPending() ? (info.balance ?? 0) : null);
      });
    const onShow = () => {
      if (document.visibilityState === "visible") read();
    };
    read();
    window.addEventListener(CREDITS_CHANGED, read);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      alive = false;
      window.removeEventListener(CREDITS_CHANGED, read);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [status]);

  if (balance === null) return null;
  const shown = balance.toLocaleString("en-US");
  return (
    <Link
      href={href}
      data-testid="credits-pill"
      aria-label={`Karak Credits: ${shown}. Open ${href === "/credits" ? "the credits page" : "my dashboard"}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        minHeight: 44,
        padding: "0 14px",
        borderRadius: 999,
        background: "var(--brand-navy)",
        color: "#fff",
        border: "1px solid var(--brand-gold)",
        fontSize: 14,
        fontWeight: 700,
        textDecoration: "none",
        whiteSpace: "nowrap",
        flexShrink: 0,
        marginLeft: pushRight ? "auto" : undefined,
      }}
    >
      <span aria-hidden="true" style={{ color: "var(--brand-gold-lt)" }}>
        ◆
      </span>
      <span data-pill-balance style={{ fontVariantNumeric: "tabular-nums" }}>
        {shown}
      </span>
      <span style={{ fontWeight: 500, color: "rgba(255,255,255,0.86)" }}>credits</span>
    </Link>
  );
}
