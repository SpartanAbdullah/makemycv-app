"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AccountEntry } from "../account/AccountEntry";
import { Logo } from "../Logo";
import { useAccount } from "../../hooks/useAccount";
import { EXPIRY_REMINDER_DAYS } from "../../lib/credits/ledger";
import { CREDIT_VALIDITY_DAYS, FREE_LIST, HERO_PACK, SPEND_ON_SALE, JOB_PACK_SEPARATE, PACKS, SPEND, affordable, formatAed, quote, type PackId } from "../../lib/credits/pricing";
import { deletionCreditsWarning, refundSentence } from "../../lib/credits/policy";
import { CREDITS_CHANGED } from "../../lib/credits/client";
import { usdFor } from "../../lib/payments/fees";
import type { ProviderId } from "../../lib/payments/provider";
import { trackCredits, type CheckoutBack } from "../../lib/analyticsEvents";

/**
 * Karak Credits on one screen (2026-12-21, behind NEXT_PUBLIC_KARAK_CREDITS):
 * what is free, the three packs, the balance, and two ways to pay.
 *
 * Every price, credit amount and offer date on this page comes from
 * lib/credits/pricing.ts. A crossed-out price is drawn only when `quote()`
 * returns a live, dated offer, and it is the pack's own full price.
 *
 * Nothing here blocks anything that is free: the builder, the downloads and
 * the checker never ask for credits.
 */
type Info = { signedIn: boolean; justPaid?: boolean; balance?: number; refundableCredits?: number; nextExpiry?: { credits: number; days: number | null } | null; providers: ProviderId[] };

const BACK: Record<CheckoutBack, { tone: "good" | "plain" | "warn"; text: string }> = {
  paid: { tone: "good", text: "Payment received. Your credits are in your balance." },
  pending: { tone: "plain", text: "Your payment is still being confirmed. No credits have been added yet. This page checks again each time it opens, or you can check now." },
  failed: { tone: "warn", text: "The payment did not go through and you were not charged. You can try again." },
  cancelled: { tone: "plain", text: "You left the payment page. Nothing was charged." },
  signed_out: { tone: "warn", text: "Sign in again to see your balance. If you paid, your credits are safe in your account." },
  unknown: { tone: "plain", text: "We could not match that payment to this account. If you were charged, email us and we will sort it out." },
};

const LABEL: Record<keyof typeof SPEND, string> = {
  tailor: "Tailor my CV to a job ad (after your free one)",
  cover_letter: "An extra cover letter, beyond the free daily ones",
  linkedin_message: "An extra LinkedIn or recruiter message, beyond the free daily ones",
  job_pack: "Full job pack (tailored CV, cover letter and message)",
  bullet_fix_session: "AI bullet-fix session",
  premium_template: "Premium template",
};

const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: 16, padding: 18, boxShadow: "var(--shadow-float)" };

export default function CreditsPage() {
  const account = useAccount();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [back, setBack] = useState<CheckoutBack | null>(null);
  // One clock for the whole page, read once in the browser, so the server
  // and the first client render agree and a price cannot change mid-page.
  const [now, setNow] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const word = new URLSearchParams(window.location.search).get("back");
    if (word && word in BACK) {
      setBack(word as CheckoutBack);
      trackCredits(word === "paid" ? "checkout_completed" : word === "pending" ? "checkout_pending" : "checkout_failed", { outcome: word as CheckoutBack });
      // The word has done its job: a reload should not say it again.
      window.history.replaceState(null, "", window.location.pathname);
    }
    trackCredits("pricing_view");
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/credits", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Info | null) => {
        if (!alive || !d) return;
        setInfo(d);
        setChecking(false);
        // The server asked the provider again and the payment had gone through.
        if (d.justPaid) setBack((b) => (b === "pending" || b === null ? "paid" : b));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [account.status, tick]);

  useEffect(() => {
    const again = () => setTick((t) => t + 1);
    window.addEventListener(CREDITS_CHANGED, again);
    return () => window.removeEventListener(CREDITS_CHANGED, again);
  }, []);

  const pay = async (packId: PackId, provider: ProviderId) => {
    if (busy) return;
    setBusy(`${packId}:${provider}`);
    setError("");
    trackCredits("checkout_started", { variant: packId, rail: provider });
    try {
      const res = await fetch("/api/credits/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ packId, provider }) });
      const data = (await res.json().catch(() => null)) as { redirectUrl?: string } | null;
      if (res.ok && data?.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      trackCredits("checkout_failed", { rail: provider, outcome: res.status === 401 ? "signed_out" : "failed" });
      setError(res.status === 401 ? "Sign in first: credits belong to an account." : res.status === 429 ? "Too many tries. Wait a minute and try again." : "The payment page could not be opened. You were not charged. Try again, or use the other way to pay.");
    } catch {
      trackCredits("checkout_failed", { rail: provider, outcome: "failed" });
      setError("The payment page could not be opened. You were not charged.");
    }
    setBusy(null);
  };

  const signedIn = account.status === "in";
  const providers = info?.providers ?? [];
  const balance = info?.signedIn ? (info.balance ?? 0) : null;
  const expiring = info?.nextExpiry && info.nextExpiry.days !== null && info.nextExpiry.days <= EXPIRY_REMINDER_DAYS ? info.nextExpiry : null;

  return (
    <div style={{ margin: "0 auto", width: "100%", maxWidth: 720, padding: "16px 16px 48px", display: "flex", flexDirection: "column", gap: 16 }} data-testid="credits-page">
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Logo variant="horizontal" height={30} href="/builder" />
        <Link href="/builder" className="cv-btn-secondary" style={{ width: "auto", textDecoration: "none" }}>
          Back to my CV
        </Link>
      </header>

      <div data-testid="credits-test-banner" role="note" style={{ ...card, background: "var(--ff-warn-soft)", color: "var(--ff-warn)", fontSize: 13, lineHeight: 1.5, boxShadow: "none" }}>
        <strong>Test mode.</strong> Payments on this page are test payments: no real money is taken and no real card is charged.
      </div>

      {back && (
        <div role="status" data-testid="credits-back" data-back={back} style={{ ...card, boxShadow: "none", border: "1px solid var(--ff-line)", fontSize: 14, lineHeight: 1.5, color: BACK[back].tone === "warn" ? "var(--ff-warn)" : "var(--ff-ink)", background: BACK[back].tone === "good" ? "var(--ff-accent-soft)" : "var(--ff-card)" }}>
          {BACK[back].text}
          {back === "pending" && (
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="cv-btn-secondary cv-btn--sm"
                style={{ minHeight: 44, width: "auto" }}
                disabled={checking}
                data-testid="credits-check-again"
                onClick={() => {
                  setChecking(true);
                  setTick((t) => t + 1);
                }}
              >
                {checking ? "Checking…" : "Check again"}
              </button>
            </div>
          )}
        </div>
      )}

      <section style={card}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 700, color: "var(--ff-ink)", margin: 0 }}>Karak Credits</h1>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--ff-ink-2)", margin: "6px 0 0" }} data-testid="credits-free-line">
          Credits pay for the extra AI work on a job application. You buy them once: there is no subscription and nothing renews.
        </p>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700, color: "var(--ff-ink)", margin: "12px 0 6px" }}>Free, and staying free</h2>
        <ul data-testid="credits-free-list" style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4 }}>
          {FREE_LIST.map((line) => (
            <li key={line} style={{ display: "flex", gap: 8, fontSize: 14, lineHeight: 1.45, color: "var(--ff-ink-2)" }}>
              <span aria-hidden="true" style={{ color: "var(--ff-accent)", fontWeight: 700 }}>
                ✓
              </span>
              {line}
            </li>
          ))}
        </ul>
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--ff-line)" }} data-testid="credits-balance">
          {balance !== null ? (
            <>
              <p style={{ margin: 0, fontSize: 15, color: "var(--ff-ink)" }}>
                Your balance: <strong data-balance>{balance.toLocaleString("en-US")}</strong> credits
              </p>
              {expiring && (
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--ff-warn)" }} data-testid="credits-expiry">
                  {expiring.credits.toLocaleString("en-US")} of them expire in {expiring.days} {expiring.days === 1 ? "day" : "days"}.
                </p>
              )}
            </>
          ) : (
            <p style={{ margin: "0 0 8px", fontSize: 14, color: "var(--ff-ink-2)" }}>Sign in to buy credits or see your balance. Credits live in your account, so they follow you to any device.</p>
          )}
          <AccountEntry deviceCount={0} totalCount={account.applications.length} deleteWarning={deletionCreditsWarning(balance ?? 0, info?.refundableCredits ?? 0)} />
          {signedIn && (
            <p style={{ margin: "8px 0 0", fontSize: 13 }}>
              <Link href="/dashboard" style={{ color: "var(--ff-accent-dark)", fontWeight: 600 }}>
                My applications
              </Link>
            </p>
          )}
        </div>
      </section>

      <section aria-label="Credit packs" style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
        {[...PACKS].sort((a, b) => Number(b.id === HERO_PACK) - Number(a.id === HERO_PACK)).map((pack) => {
          const q = now ? quote(pack.id, now) : null;
          const hero = pack.id === HERO_PACK;
          return (
            <div
              key={pack.id}
              data-pack={pack.id}
              data-hero={hero ? "" : undefined}
              style={{
                ...card,
                // The hero leads: first in the page and the full width of the row.
                gridColumn: hero ? "1 / -1" : undefined,
                padding: hero ? 22 : 18,
                border: hero ? "2px solid var(--ff-accent)" : "1px solid var(--ff-line)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: hero ? 22 : 18, fontWeight: 700, margin: 0, color: "var(--ff-ink)" }}>{pack.name}</h2>
                {"popular" in pack && <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "var(--ff-accent-soft)", color: "var(--ff-accent-dark)" }}>Most popular</span>}
              </div>
              <p style={{ margin: 0, fontSize: 14, color: "var(--ff-ink-2)" }}>{pack.credits.toLocaleString("en-US")} credits</p>
              <p style={{ margin: 0, fontSize: hero ? 28 : 22, fontWeight: 700, color: "var(--ff-ink)" }} data-price>
                {q ? formatAed(q.amountMinor) : "\u00a0"}
                {q && q.offer && (
                  <s style={{ marginLeft: 8, fontSize: 14, fontWeight: 400, color: "var(--ff-muted)" }} data-full-price>
                    {formatAed(q.fullMinor)}
                  </s>
                )}
              </p>
              {q && q.offer && (
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--ff-accent-dark)" }} data-offer>
                  Launch offer: {q.offer.percentOff}% off until {new Date(`${q.offer.endsOn}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Then {formatAed(q.fullMinor)}.
                </p>
              )}
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--ff-muted)" }}>
                Enough for {affordable(pack.credits, "tailor")} tailored CVs, or {affordable(pack.credits, "job_pack")} full job packs.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: "auto" }}>
                {providers.includes("ziina") && (
                  <button type="button" className={hero ? "cv-btn-primary" : "cv-btn-secondary"} style={{ minHeight: hero ? 52 : 44 }} disabled={!signedIn || !q || busy !== null} data-pay="ziina" onClick={() => pay(pack.id, "ziina")}>
                    {busy === `${pack.id}:ziina` ? "Opening…" : "Pay by card"}
                  </button>
                )}
                {providers.includes("paypal") && q && (
                  <button type="button" className="cv-btn-secondary" disabled={!signedIn || busy !== null} data-pay="paypal" onClick={() => pay(pack.id, "paypal")}>
                    {busy === `${pack.id}:paypal` ? "Opening…" : `PayPal (USD ${usdFor(q.amountMinor)})`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <p role="status" style={{ minHeight: 20, margin: 0, fontSize: 13, color: "var(--ff-warn)" }} data-testid="credits-error">
        {error || (info && providers.length === 0 ? "Payments are not switched on yet. Nothing can be bought on this page today." : !signedIn && providers.length > 0 ? "Sign in above to use the pay buttons." : "")}
      </p>
      {providers.includes("paypal") && (
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-muted)" }} data-testid="credits-paypal-note">
          PayPal cannot charge in dirhams, so it charges the same price in US dollars at the fixed rate of AED 3.6725 to the dollar. Your bank may add its own fee.
        </p>
      )}

      <section style={card}>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 700, margin: "0 0 8px", color: "var(--ff-ink)" }}>What credits pay for</h2>
        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }} data-testid="credits-spend-list">
          {SPEND_ON_SALE.map((a) => (
            <li key={a} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, color: "var(--ff-ink-2)" }}>
              <span>{LABEL[a]}</span>
              <span style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{SPEND[a].toLocaleString("en-US")}</span>
            </li>
          ))}
        </ul>
        <p style={{ margin: "10px 0 0", fontSize: 13, lineHeight: 1.55, color: "var(--ff-muted)" }}>
          The full job pack costs {SPEND.job_pack.toLocaleString("en-US")} credits; its three parts bought one by one cost {JOB_PACK_SEPARATE.toLocaleString("en-US")}. Credits are valid for{" "}
          {Math.round(CREDIT_VALIDITY_DAYS / 30.4)} months from the day you buy them. If something you paid for fails to generate, its credits go back to your balance by themselves.
        </p>
        <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.55, color: "var(--ff-muted)" }} data-testid="credits-refund">
          {refundSentence()} Not having credits never stops you building or downloading your CV.
        </p>
      </section>
    </div>
  );
}
