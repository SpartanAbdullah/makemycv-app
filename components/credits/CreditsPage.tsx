"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AccountEntry } from "../account/AccountEntry";
import { Logo } from "../Logo";
import { CreditsPill } from "./CreditsPill";
import { useHop } from "../motion/useHop";
import { MemberChip } from "./MemberMark";
import { ProCrown } from "../pro/ProCrown";
import { AppNav } from "../nav/AppNav";
import { useAccount } from "../../hooks/useAccount";
import { recheckAccount } from "../../lib/account/store";
import { EXPIRY_REMINDER_DAYS } from "../../lib/credits/ledger";
import { CREDIT_VALIDITY_DAYS, FREE_LIST, HERO_PACK, SPEND_ON_SALE, PACKS, SPEND, affordable, formatAed, isPackId, packById, quote, type PackId } from "../../lib/credits/pricing";
import { REFUND_POLICY, refundSentence } from "../../lib/credits/policy";
import { CREDITS_CHANGED, creditsChanged, fetchCredits, type CreditsInfo } from "../../lib/credits/client";
import { usdFor } from "../../lib/payments/fees";
import { PRO_CREDITS_ARE } from "../../lib/pro/content";
import type { ProviderId } from "../../lib/payments/provider";
import { trackCredits, type CheckoutBack } from "../../lib/analyticsEvents";

/**
 * Karak Credits: the pricing page and what a person sees when they come
 * back from paying (redesigned 2026-12-22, behind NEXT_PUBLIC_KARAK_CREDITS).
 *
 * Every price, credit amount, "how many" and offer date on this page is
 * worked out from lib/credits/pricing.ts and lib/credits/policy.ts. Nothing
 * of that kind is typed here (spendGate.test.ts fails if it is). A
 * crossed-out price is drawn only when `quote()` returns a live, dated
 * offer, and it is the pack's own full price.
 *
 * The three packs differ in ONE thing, how many credits they hold. The
 * comparison says so: the rows that differ are numbers, the rows that are
 * the same are ticked on all three. No row pretends a cheaper pack lacks a
 * feature.
 *
 * Coming back from the payment page is its own screen, not a line: a
 * payment that went through says what was bought, what was added and how
 * long it lasts, and never thanks anybody for "backing" or "supporting" us:
 * a pack is a purchase, a tip is something else (owner, 24 Dec 2026;
 * lib/support/tip.test.ts). One that is
 * still being confirmed says no credits were added yet and offers "Check
 * again"; one that failed says nothing was charged. Someone who pressed Back
 * on the payment page may still have paid, so that one does not.
 *
 * What the page says about a payment also comes from the server's own list
 * (`lastPayment`), not only from the word in the address: a reload, a closed
 * tab or another screen that read the balance first must not lose it.
 * The confetti is CSS only, runs once, and is not drawn at all for someone
 * who asked their device for less motion.
 *
 * Nothing here blocks anything that is free.
 */
/** The pages a buyer should be able to read before paying. They are on www. */
const TERMS = [
  ["Terms", "https://www.makemycv.ae/terms"],
  ["Refunds", "https://www.makemycv.ae/refunds"],
  ["Privacy", "https://www.makemycv.ae/privacy"],
] as const;

const n = (v: number) => v.toLocaleString("en-US");

const BEST_FOR: Record<PackId, string> = {
  starter: "Trying it on your next application or two",
  job_hunter: "An active job hunt",
  pro: "Applying widely, over several months",
};

const LABEL: Record<keyof typeof SPEND, string> = {
  tailor: "Tailor my CV to a job ad (after your free one)",
  cover_letter: "An extra cover letter, beyond the free daily ones",
  linkedin_message: "An extra LinkedIn or recruiter message, beyond the free daily ones",
  job_pack: "Full job pack (tailored CV, cover letter and message)",
  bullet_fix_session: "AI bullet-fix session",
  premium_template: "Premium template",
};

/** The short words of the free strip; the full sentences are FREE_LIST's. Same order, same count. */
const FREE_SHORT = ["CV builder, every template", "PDF and Word, no watermark", "No sign-up", "ATS checker", "First tailored CV", "Free tools, daily allowance"] as const;

const NOTICE: Record<Exclude<CheckoutBack, "paid" | "pending">, { title: string; text: string; tone: "plain" | "warn"; retry: boolean }> = {
  failed: { title: "That payment did not go through", text: "The payment did not go through and you were not charged. Nothing was added to your balance. You can try again whenever you like.", tone: "warn", retry: true },
  cancelled: { title: "You left the payment page", text: "You came back without finishing the payment. If you did pay, your credits appear here by themselves; do not pay again. If you did not, the packs are below.", tone: "plain", retry: true },
  signed_out: { title: "Sign in to see your balance", text: "Sign in again to see your balance. If you paid, your credits are safe in your account.", tone: "warn", retry: false },
  refunded: { title: "This payment was refunded", text: "The payment provider says this payment was refunded or is under dispute, so its unused credits are no longer in your account. If that is not what you expect, email hello@makemycv.ae.", tone: "plain", retry: false },
  checking: { title: "We are checking this payment", text: "The payment provider's answer does not match what we asked for, so no credits were added. We have been told and will check it by hand. Please do not pay again. Email hello@makemycv.ae with the time of the payment and we will credit it or refund it.", tone: "warn", retry: false },
  unknown: { title: "We could not match that payment", text: "We could not match that payment to this account. If you were charged, email us and we will sort it out.", tone: "plain", retry: false },
};

const CSS = `
.kc-packs { display: grid; gap: 14px; grid-template-columns: 1fr; align-items: stretch; }
.kc-free { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
@media (min-width: 860px) {
  .kc-packs { grid-template-columns: 1fr 1.14fr 1fr; }
  .kc-pack[data-pack="pro"] { order: 1; }
  .kc-pack[data-pack="job_hunter"] { order: 2; }
  .kc-pack[data-pack="starter"] { order: 3; }
  .kc-pack:not([data-hero]) { margin-top: 18px; }
}
.kc-gold { background: var(--brand-gold); color: var(--brand-navy); border: 0; border-radius: 999px; font-weight: 700; font-size: 15px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 20px; text-decoration: none; }
.kc-gold:hover:not(:disabled) { background: var(--brand-gold-lt); }
.kc-gold:disabled { opacity: 0.55; cursor: not-allowed; }
.kc-gold:focus-visible, .kc-ghost:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.kc-ghost { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,0.55); border-radius: 999px; font-weight: 600; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; padding: 0 18px; text-decoration: none; }
.kc-ghost:hover:not(:disabled) { background: rgba(255,255,255,0.10); }
.kc-ghost:disabled { opacity: 0.55; cursor: not-allowed; }
.kc-confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.kc-confetti i { position: absolute; top: -12px; width: 8px; height: 14px; border-radius: 2px; opacity: 0; }
@keyframes kc-fall { 0% { transform: translateY(0) rotate(0deg); opacity: 0; } 12% { opacity: 1; } 100% { transform: translateY(340px) rotate(300deg); opacity: 0; } }
@keyframes kc-rise { from { transform: translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes kc-crown { 0% { transform: translateY(14px) scale(0.5) rotate(-10deg); opacity: 0; } 60% { transform: translateY(-4px) scale(1.08) rotate(3deg); opacity: 1; } 100% { transform: none; opacity: 1; } }
@keyframes kc-ring { 0% { transform: scale(0.7); opacity: 0.9; } 100% { transform: scale(1.7); opacity: 0; } }
.kc-mark { min-height: 104px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 10px; }
.kc-crown { position: relative; width: 68px; height: 68px; border-radius: 999px; background: var(--brand-gold-lt); color: var(--brand-navy); display: inline-flex; align-items: center; justify-content: center; }
.kc-crown::after { content: ""; position: absolute; inset: 0; border-radius: 999px; border: 2px solid var(--brand-gold-lt); opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .kc-crown svg { animation: kc-crown 0.7s var(--mi-glide) 0.15s 1 both; }
  .kc-crown::after { animation: kc-ring 0.9s ease-out 0.45s 1 both; }
  .kc-confetti i { animation: kc-fall 2.6s ease-out 1 both; }
  .kc-rise { animation: kc-rise 0.45s ease-out 1 both; }
}
@media (prefers-reduced-motion: reduce) {
  .kc-confetti { display: none; }
}
`;

const NAVY = "var(--brand-navy)";
const GOLD = "var(--brand-gold-lt)";
const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: 16, padding: 18, boxShadow: "var(--shadow-float)" };
const display: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 700, margin: 0 };

const Badge = ({ children }: { children: React.ReactNode }) => (
  <span data-karak-badge style={{ display: "inline-flex", alignItems: "center", gap: 6, alignSelf: "flex-start", fontSize: 12, fontWeight: 700, letterSpacing: 0.2, padding: "4px 10px", borderRadius: 999, background: "var(--brand-gold)", color: NAVY }}>
    <span aria-hidden="true">◆</span>
    {children}
  </span>
);

const Tick = ({ light }: { light: boolean }) => (
  <span aria-hidden="true" style={{ color: light ? GOLD : "var(--ff-accent)", fontWeight: 700, flexShrink: 0 }}>
    ✓
  </span>
);

/** Fourteen pieces, placed by index so the server and the browser draw the same thing. */
const Confetti = () => (
  <div className="kc-confetti" aria-hidden="true" data-confetti>
    {Array.from({ length: 14 }, (_, i) => (
      <i key={i} style={{ left: `${4 + i * 7}%`, background: i % 3 === 0 ? "var(--brand-gold)" : i % 3 === 1 ? "#fff" : "var(--ff-accent)", animationDelay: `${(i % 5) * 0.12}s` }} />
    ))}
  </div>
);

export default function CreditsPage() {
  const account = useAccount();
  const [info, setInfo] = useState<CreditsInfo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** Said under the pack it happened on, where the person is looking. */
  const [error, setError] = useState<{ pack: PackId; text: string } | null>(null);
  const [back, setBack] = useState<CheckoutBack | null>(null);
  /** Credits the payment just added, when that is known: from the pack named on the way back, or from the re-check. */
  const [added, setAdded] = useState<number | null>(null);
  // One clock for the whole page: the browser's until the server has said
  // what time it is, then the server's. Every price on the page is drawn
  // from it, and the price drawn is sent along with "pay" (see pay()).
  const [now, setNow] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const stateHeading = useRef<HTMLHeadingElement>(null);
  /** `back` for the read that is already under way when it changes. */
  const backRef = useRef<CheckoutBack | null>(null);
  useEffect(() => {
    backRef.current = back;
  }, [back]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const params = new URLSearchParams(window.location.search);
    const word = params.get("back");
    if (word === "paid" || word === "pending" || (word !== null && word in NOTICE)) {
      setBack(word as CheckoutBack);
      const pack = params.get("pack");
      if (word === "paid" && isPackId(pack)) setAdded(packById(pack).credits);
      trackCredits(word === "paid" ? "checkout_completed" : word === "pending" ? "checkout_pending" : "checkout_failed", { outcome: word as CheckoutBack });
      // The words have done their job: a reload should not say it again.
      window.history.replaceState(null, "", window.location.pathname);
      // Every balance on the page (the header's too) reads itself again.
      creditsChanged();
    }
    trackCredits("pricing_view");
  }, []);

  useEffect(() => {
    let alive = true;
    void fetchCredits(true).then((d) => {
      if (!alive) return;
      setChecking(false);
      setCheckFailed(d === null);
      if (!d) return;
      setInfo(d);
      // Signed in, out, or in as somebody else in another tab: this page asks
      // again who it is, so the name on it is the account that pays and is paid for.
      if (d.signedIn || account.status === "in") void recheckAccount();
      if (d.serverTime) setNow(new Date(d.serverTime));
      const last = d.lastPayment ?? null;
      // Paid: found by this very read, or by another one a moment ago (the
      // balance in the header asks the server too, and may have been first).
      // For somebody who came back to a pending payment, a paid one is that
      // payment, however long ago the provider said yes: ask by state alone.
      const paidLast = last?.state === "paid" ? last : null;
      if (d.justPaid || paidLast?.fresh || (paidLast && backRef.current === "pending")) {
        if (d.justPaidCredits && d.justPaidCredits > 0) setAdded(d.justPaidCredits);
        else if (last) setAdded((a) => a ?? last.credits);
        setBack((b) => (d.justPaid || (b !== null && b !== "failed" && b !== "refunded") ? "paid" : b));
        return;
      }
      // Not paid: say what it became. The address knows less than the server
      // does: a declined card comes back by the same address as "I changed my
      // mind", and somebody who was signed out was told nothing at all.
      const ended = last && last.state !== "pending" && last.state !== "paid" ? last.state : null;
      setBack((b) => ((b === "pending" || b === "cancelled") && ended ? ended : b === "signed_out" && d.signedIn ? ended : b));
    });
    return () => {
      alive = false;
    };
  }, [account.status, tick]);

  useEffect(() => {
    const again = () => setTick((t) => t + 1);
    // The payment may have been finished in another tab, or in the bank's app.
    const onShow = () => {
      if (document.visibilityState === "visible") again();
    };
    window.addEventListener(CREDITS_CHANGED, again);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      window.removeEventListener(CREDITS_CHANGED, again);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);

  // Coming back with the browser's Back button can bring the page exactly as
  // it was left, "Opening the payment page…" and an old price included.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setBusy(null);
      setError(null);
      setTick((t) => t + 1);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // A new state is announced and takes the keyboard, so it is not missed.
  useEffect(() => {
    if (back) stateHeading.current?.focus({ preventScroll: false });
  }, [back]);

  // The pack being paid for hops once; what happens next is said in words.
  const [hopClass, hop] = useHop();
  const pay = async (packId: PackId, provider: ProviderId) => {
    if (busy || !now) return;
    const say = (text: string) => setError({ pack: packId, text });
    setBusy(`${packId}:${provider}`);
    setError(null);
    trackCredits("checkout_started", { variant: packId, rail: provider });
    try {
      const res = await fetch("/api/credits/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ packId, provider, amountMinor: quote(packId, now).amountMinor }) });
      const data = (await res.json().catch(() => null)) as { redirectUrl?: string; error?: string; amountMinor?: number } | null;
      if (res.ok && data?.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      trackCredits("checkout_failed", { rail: provider, outcome: res.status === 401 ? "signed_out" : "failed" });
      if (data?.error === "price_changed" && typeof data.amountMinor === "number") {
        say(`The price has changed. It is now ${formatAed(data.amountMinor)}. You were not charged. Reload the page before you pay.`);
        setTick((t) => t + 1);
      } else {
        say(
          res.status === 401
            ? "Sign in first: credits belong to an account."
            : res.status === 429
              ? "Too many tries. Wait a minute and try again."
              : `The payment page could not be opened. You were not charged. Try again${(info?.providers.length ?? 0) > 1 ? ", or use the other way to pay" : ""}.`,
        );
      }
    } catch {
      trackCredits("checkout_failed", { rail: provider, outcome: "failed" });
      say("The payment page could not be opened. You were not charged.");
    }
    setBusy(null);
  };

  const signedIn = account.status === "in";
  const providers = info?.providers ?? [];
  const balance = info?.signedIn && account.status !== "out" ? (info.balance ?? 0) : null;
  const expiring = info?.nextExpiry && info.nextExpiry.days !== null && info.nextExpiry.days <= EXPIRY_REMINDER_DAYS ? info.nextExpiry : null;
  const later = info?.nextExpiry && info.nextExpiry.days !== null && info.nextExpiry.days > EXPIRY_REMINDER_DAYS ? info.nextExpiry : null;
  const last = info?.lastPayment ?? null;
  const checkAgain = (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
      <button
        type="button"
        className="cv-btn-primary"
        style={{ minHeight: 48, width: "auto", padding: "0 22px" }}
        disabled={checking}
        data-testid="credits-check-again"
        onClick={() => {
          setChecking(true);
          setCheckFailed(false);
          setTick((t) => t + 1);
        }}
      >
        {checking ? "Checking…" : "Check again"}
      </button>
      <span role="status" style={{ fontSize: 14, color: "var(--ff-ink-2)" }} data-testid="credits-check-failed">
        {checkFailed && !checking ? "We could not check. Try again." : ""}
      </span>
    </div>
  );
  const months = Math.round(CREDIT_VALIDITY_DAYS / 30.4);

  const shell: React.CSSProperties = { margin: "0 auto", width: "100%", maxWidth: 1040, padding: "16px 16px 56px", display: "flex", flexDirection: "column", gap: 16 };
  const header = (
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", rowGap: 8 }}>
      <Logo variant="horizontal" height={30} href="/builder" />
      <CreditsPill />
    </header>
  );
  const nav = <AppNav current="credits" />;
  const isMember = signedIn && (info?.member === "active" || info?.member === "empty");
  // Both answers are in, or the balance could not be read. Until then the mark over the heading is left empty, so that one badge never turns into the other.
  const markKnown = checkFailed || (info !== null && account.status !== "unknown");
  const testBanner = info?.test === true && (
    <div data-testid="credits-test-banner" role="note" style={{ ...card, background: "var(--ff-warn-soft)", color: "var(--ff-warn)", fontSize: 13, lineHeight: 1.5, boxShadow: "none" }}>
      <strong>Test mode.</strong> Payments on this page are test payments: no real money is taken and no real card is charged.
    </div>
  );

  // ── A payment that went through ───────────────────────────────────────
  if (back === "paid") {
    // The pack as the server knows it; the address only says how it got here.
    const bought = last?.state === "paid" && last.credits === added ? packById(last.packId).name : null;
    const fitted = balance === null ? 0 : affordable(balance, "tailor");
    // Until the balance is read, the two lines under the heading keep their room and say nothing.
    const waiting = !markKnown;
    const packName = bought ?? (waiting ? PACKS.find((p) => p.credits === added)?.name : undefined);
    return (
      <div style={shell} data-testid="credits-page" data-view="success">
        <style>{CSS}</style>
        {header}
        {nav}
        {testBanner}
        <section
          role="status"
          data-testid="credits-back"
          data-back="paid"
          style={{ position: "relative", overflow: "hidden", background: NAVY, color: "#fff", borderRadius: 20, padding: "32px 22px 28px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 14, boxShadow: "var(--shadow-float)" }}
        >
          {markKnown && <Confetti />}
          {/* The crown is the server's word, not the address's: "?back=paid" typed by hand shows the badge. The room is kept, so nothing below moves. */}
          <div className="kc-mark" data-testid="credits-mark">
            {!markKnown ? null : isMember ? (
              <>
                <span className="kc-crown" data-crown-reveal>
                  <ProCrown size={40} />
                </span>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: GOLD }}>You&apos;re a MakeMyCV Pro member</p>
              </>
            ) : (
              <Badge>Karak Credits</Badge>
            )}
          </div>
          <h1 ref={stateHeading} tabIndex={-1} className="kc-rise" style={{ ...display, fontSize: 28, lineHeight: 1.2, color: "#fff", outline: "none" }}>
            {/* "You're Pro" is the server's word, like the crown above it. */}
            {markKnown && isMember ? "You're Pro." : "Payment received."}
          </h1>
          {/* Said only of credits that are really there. */}
          {(waiting || (balance !== null && balance > 0)) && (
            <p style={{ margin: 0, fontSize: 17, lineHeight: 1.45, fontWeight: 600, color: "#fff", maxWidth: 520, visibility: waiting ? "hidden" : "visible" }} data-testid="credits-ready">
              {"Your credits are ready \u2014 fit your CV to the next job."}
            </p>
          )}
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: "rgba(255,255,255,0.86)", maxWidth: 520, visibility: waiting ? "hidden" : "visible" }} data-testid="credits-receipt">
            {isMember ? "Payment received" : "One payment"}
            {packName ? ` for your ${packName} pack` : ""}. No subscription, nothing renews.
          </p>
          <div className="kc-rise" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12, width: "100%", maxWidth: 520 }}>
            {added !== null && (
              <div data-testid="credits-added" style={{ flex: "1 1 200px", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 16, padding: "14px 12px" }}>
                <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.8)" }}>Just added</p>
                <p style={{ ...display, fontSize: 30, color: GOLD }}>+{n(added)}</p>
                <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.8)" }}>credits, valid for {months} months</p>
              </div>
            )}
            <div data-testid="credits-balance" style={{ flex: "1 1 200px", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 16, padding: "14px 12px" }}>
              <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.8)" }}>Your balance</p>
              <p style={{ ...display, fontSize: 30, color: "#fff" }} data-balance>
                {balance !== null ? n(balance) : checkFailed ? "?" : "…"}
              </p>
              <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.8)" }}>{balance === null && checkFailed ? "We could not read it. Your credits are safe: reload the page in a moment." : fitted > 0 ? `credits, enough for ${n(fitted)} fitted ${fitted === 1 ? "CV" : "CVs"}` : "credits"}</p>
            </div>
          </div>
          {expiring && (
            <p style={{ margin: 0, fontSize: 13, color: GOLD }} data-testid="credits-expiry">
              {n(expiring.credits)} of your credits expire in {expiring.days} {expiring.days === 1 ? "day" : "days"}.
            </p>
          )}
          <p style={{ margin: "4px 0 0", fontSize: 15, lineHeight: 1.55, color: "#fff", maxWidth: 520 }}>
            Pick a job you actually want. We can&apos;t promise the job. We can make sure the person reading sees why it should be you.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: 360 }}>
            <Link href="/jd-match" className="kc-gold" style={{ minHeight: 52 }} data-next="tailor">
              Tailor my CV for a job
            </Link>
            <Link href="/dashboard" className="kc-ghost" style={{ minHeight: 44 }} data-next="dashboard">
              Go to my dashboard
            </Link>
            <Link href="/builder" className="kc-ghost" style={{ minHeight: 44 }} data-next="build">
              Build my CV
            </Link>
          </div>
        </section>
        <button type="button" className="cv-btn-secondary" style={{ minHeight: 44, width: "auto", alignSelf: "center" }} data-testid="credits-buy-more" onClick={() => setBack(null)}>
          See the packs again
        </button>
      </div>
    );
  }

  return (
    <div style={shell} data-testid="credits-page" data-view="pricing">
      <style>{CSS}</style>
      {header}
      {nav}
      {testBanner}

      {/* Still being confirmed: its own screen-sized card, and the way to look again. */}
      {back === "pending" && (
        <section role="status" data-testid="credits-back" data-back="pending" style={{ ...card, border: "2px solid var(--brand-gold)", display: "flex", flexDirection: "column", gap: 10, padding: 22 }}>
          <Badge>Karak Credits</Badge>
          <h1 ref={stateHeading} tabIndex={-1} style={{ ...display, fontSize: 22, color: "var(--ff-ink)", outline: "none" }}>
            Almost there: your payment is being confirmed
          </h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "var(--ff-ink-2)" }}>
            Your payment is still being confirmed by the payment provider. <strong>No credits have been added yet.</strong> This usually takes a few seconds.
            This page checks again each time it opens, or you can check now. You do not need to pay again.
          </p>
          {checkAgain}
        </section>
      )}

      {/* Nobody came back from the payment page just now, but the server has a payment with no answer (a closed tab, a reload). */}
      {back === null && last?.state === "pending" && last.fresh && (
        <section data-testid="credits-open-payment" style={{ ...card, border: "1px solid var(--ff-line-strong)", display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "var(--ff-ink-2)" }}>
            <strong style={{ color: "var(--ff-ink)" }}>You opened a payment for {n(last.credits)} credits and it has no result yet.</strong> If you paid, do not pay
            again: your credits are added as soon as the payment provider confirms it. If you did not pay, nothing is owed.
          </p>
          {checkAgain}
        </section>
      )}
      {back === null && last?.state === "checking" && (
        <section data-testid="credits-open-payment" style={{ ...card, border: "2px solid var(--ff-warn)" }}>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "var(--ff-ink-2)" }}>
            <strong style={{ color: "var(--ff-ink)" }}>{NOTICE.checking.title}.</strong> {NOTICE.checking.text}
          </p>
        </section>
      )}

      {/* Failed, abandoned, or not ours to show. */}
      {back !== null && back !== "pending" && (
        <section
          role="status"
          data-testid="credits-back"
          data-back={back}
          style={{ ...card, border: `2px solid ${NOTICE[back].tone === "warn" ? "var(--ff-warn)" : "var(--ff-line-strong)"}`, display: "flex", flexDirection: "column", gap: 10, padding: 22 }}
        >
          <h1 ref={stateHeading} tabIndex={-1} style={{ ...display, fontSize: 22, color: "var(--ff-ink)", outline: "none" }}>
            {NOTICE[back].title}
          </h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "var(--ff-ink-2)" }}>{NOTICE[back].text}</p>
          {NOTICE[back].retry && (
            <div>
              <a href="#packs" className="cv-btn-primary" style={{ minHeight: 48, width: "auto", padding: "0 22px", textDecoration: "none", display: "inline-flex" }} data-testid="credits-try-again">
                Choose a pack
              </a>
            </div>
          )}
        </section>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {back === null ? (
          <h1 style={{ ...display, fontSize: 30, lineHeight: 1.15, color: "var(--ff-ink)" }}>Make every application count</h1>
        ) : (
          <h2 style={{ ...display, fontSize: 26, lineHeight: 1.15, color: "var(--ff-ink)" }}>Make every application count</h2>
        )}
        <p style={{ fontSize: 15, lineHeight: 1.6, color: "var(--ff-ink-2)", margin: 0, maxWidth: 680 }} data-testid="credits-free-line">
          Karak Credits pay for the extra AI work on a job application: a CV re-worded for one ad, with a cover letter and a recruiter message to match. You
          buy them once: there is no subscription and nothing renews.
        </p>
        <div style={{ ...card, padding: 14, boxShadow: "none", border: "1px solid var(--ff-line)" }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700, color: "var(--ff-ink)" }}>Free, and staying free</p>
          <ul className="kc-free" data-testid="credits-free-list">
            {FREE_LIST.map((line, i) => (
              <li key={line} title={line} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, lineHeight: 1.3, color: "var(--ff-accent-dark)", background: "var(--ff-accent-soft)", borderRadius: 999, padding: "5px 10px" }}>
                <Tick light={false} />
                {FREE_SHORT[i]}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* "Top up" in the menu leads here: a member with none left is known, and right above the packs. */}
      <section id="balance" style={{ ...card, display: "flex", flexDirection: "column", gap: 8, scrollMarginTop: 16 }} data-testid="credits-balance">
        {balance !== null ? (
          <>
            {isMember && <MemberChip state={info?.member} />}
            {back === null && isMember && info?.member === "empty" && (
              <div data-testid="credits-member" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <p style={{ ...display, fontSize: 20, lineHeight: 1.25, color: "var(--ff-ink)" }}>Good to see you again</p>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: "var(--ff-ink-2)" }}>
                  You have no credits left. {providers.length > 0 ? "Add a pack when the next job comes along. " : ""}The CV builder and your downloads never need credits.
                </p>
                {providers.length > 0 && (
                  <a href="#packs" className="kc-gold" style={{ minHeight: 44, alignSelf: "flex-start", margin: "4px 0", padding: "0 22px" }} data-testid="credits-member-topup">
                    Top up
                  </a>
                )}
              </div>
            )}
            <p style={{ margin: 0, fontSize: 15, color: "var(--ff-ink)" }}>
              Your balance: <strong data-balance>{n(balance)}</strong> credits
            </p>
            {back === null && last?.state === "paid" && last.fresh && (
              <p style={{ margin: 0, fontSize: 13, color: "var(--ff-ink-2)" }} data-testid="credits-last-paid">
                Your last payment went through: {packById(last.packId).name}, {n(last.credits)} credits added.
              </p>
            )}
            {expiring && (
              <p style={{ margin: 0, fontSize: 13, color: "var(--ff-warn)" }} data-testid="credits-expiry">
                {n(expiring.credits)} of them expire in {expiring.days} {expiring.days === 1 ? "day" : "days"}.
              </p>
            )}
            {later && (
              <p style={{ margin: 0, fontSize: 13, color: "var(--ff-ink-2)" }} data-testid="credits-valid">
                {later.credits === balance ? "They" : `${n(later.credits)} of them`} expire in {n(later.days as number)} days.
              </p>
            )}
          </>
        ) : info === null && signedIn ? (
          checkFailed ? (
            <>
              <p style={{ margin: 0, fontSize: 14, color: "var(--ff-ink-2)" }} data-testid="credits-balance-failed">
                We could not read your balance. Your credits are safe in your account.
              </p>
              {back !== "pending" && checkAgain}
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 14, color: "var(--ff-ink-2)" }} data-testid="credits-balance-reading">
              Reading your balance…
            </p>
          )
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: "var(--ff-ink-2)" }}>{info?.paused ? "Sign in to see your balance." : "Sign in to buy credits or see your balance."} Credits live in your account, so they follow you to any device.</p>
        )}
        <AccountEntry deviceCount={0} totalCount={account.applications.length} />
        {signedIn && (
          <p style={{ margin: 0, fontSize: 13 }}>
            <Link href="/dashboard" style={{ color: "var(--ff-accent-dark)", fontWeight: 600, display: "inline-flex", alignItems: "center", minHeight: 44 }}>
              My applications
            </Link>
          </p>
        )}
      </section>

      {/* Above the packs, so that it is read before a price or a greyed button. */}
      <p role="status" style={{ minHeight: 20, margin: 0, fontSize: 14, color: "var(--ff-warn)" }} data-testid="credits-error">
        {info?.paused ? "Sales are paused for now. Credits you already have still work." : info && providers.length === 0 ? "Payments are not switched on yet. Nothing can be bought on this page today." : info && !signedIn && providers.length > 0 ? "Sign in above to use the pay buttons." : ""}
      </p>

      <section id="packs" aria-label="Credit packs" className="kc-packs" style={{ scrollMarginTop: 16 }}>
        {[...PACKS].reverse().sort((a, b) => Number(b.id === HERO_PACK) - Number(a.id === HERO_PACK)).map((pack) => {
          const q = now ? quote(pack.id, now) : null;
          const hero = pack.id === HERO_PACK;
          const tailors = affordable(pack.credits, "tailor");
          const jobPacks = affordable(pack.credits, "job_pack");
          const ink = hero ? "#fff" : "var(--ff-ink)";
          const soft = hero ? "rgba(255,255,255,0.84)" : "var(--ff-ink-2)";
          const quiet = hero ? "rgba(255,255,255,0.74)" : "var(--ff-muted)";
          const rows: Array<[string, React.ReactNode]> = [
            ["packs", <>Or <strong>{n(jobPacks)}</strong> full job packs (CV, cover letter and message)</>],
            ["credits", <>Paid as <strong>{n(pack.credits)}</strong> credits</>],
            ["extras", <>Extra cover letters and messages when your free daily ones run out</>],
            ["dashboard", <>Your applications dashboard, with a status for each</>],
            ["expiry", <>Valid for {months} months</>],
            ["refund", <>Refund within {REFUND_POLICY.lastDay} days; in full in the first {REFUND_POLICY.fullWindowDays} if unused</>],
          ];
          return (
            <div
              key={pack.id}
              className={`kc-pack ${hopClass(pack.id)}`}
              data-pack={pack.id}
              data-hero={hero ? "" : undefined}
              style={{
                borderRadius: 20,
                padding: hero ? 24 : 20,
                background: hero ? NAVY : "var(--ff-card)",
                color: ink,
                border: hero ? "2px solid var(--brand-gold)" : "1px solid var(--ff-line)",
                boxShadow: "var(--shadow-float)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              {hero && <Badge>Recommended</Badge>}
              <div>
                <h2 style={{ ...display, fontSize: hero ? 22 : 19, color: ink }}>{pack.name}</h2>
                <p style={{ margin: "2px 0 0", fontSize: 13.5, color: soft }} data-best-for>
                  Best for: {BEST_FOR[pack.id].charAt(0).toLowerCase() + BEST_FOR[pack.id].slice(1)}
                </p>
              </div>
              <p style={{ margin: 0, color: hero ? GOLD : "var(--ff-accent-dark)" }} data-tailors>
                <span style={{ ...display, fontSize: hero ? 44 : 36, lineHeight: 1 }}>{n(tailors)}</span>{" "}
                <span style={{ fontSize: 15, fontWeight: 600 }}>fitted CVs</span>
              </p>
              <p style={{ margin: 0, fontSize: hero ? 28 : 22, fontWeight: 700, color: ink }} data-price>
                {q ? formatAed(q.amountMinor) : "\u00a0"}
                {q && q.offer && (
                  <s style={{ marginLeft: 8, fontSize: 14, fontWeight: 400, color: quiet }} data-full-price>
                    {formatAed(q.fullMinor)}
                  </s>
                )}
              </p>
              {q && q.offer && (
                <p style={{ margin: 0, fontSize: 12.5, color: hero ? GOLD : "var(--ff-accent-dark)" }} data-offer>
                  Launch offer: {q.offer.percentOff}% off until {new Date(`${q.offer.endsOn}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Then {formatAed(q.fullMinor)}.
                </p>
              )}
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: soft, minHeight: 20 }} data-maths>
                {q && tailors > 0 ? `That works out at ${formatAed(Math.round(q.amountMinor / tailors))} for each fitted CV.` : "\u00a0"}
              </p>
              <ul data-rows style={{ margin: "2px 0 6px", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 7 }}>
                {rows.map(([key, text]) => (
                  <li key={key} data-row={key} style={{ display: "flex", gap: 8, fontSize: 13.5, lineHeight: 1.45, color: soft }}>
                    <Tick light={hero} />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto" }}>
                {providers.includes("ziina") && (
                  <button
                    type="button"
                    className={hero ? "kc-gold" : "cv-btn-secondary"}
                    style={{ minHeight: hero ? 52 : 46 }}
                    disabled={!signedIn || !q || busy !== null}
                    data-pay="ziina"
                    onClick={() => { hop(pack.id); void pay(pack.id, "ziina"); }}
                  >
                    {busy === `${pack.id}:ziina` ? "Opening the payment page…" : `Get ${n(pack.credits)} credits`}
                  </button>
                )}
                {providers.includes("paypal") && q && (
                  <button type="button" className={hero ? "kc-ghost" : "cv-btn-secondary"} style={{ minHeight: 44 }} disabled={!signedIn || busy !== null} data-pay="paypal" onClick={() => { hop(pack.id); void pay(pack.id, "paypal"); }}>
                    {busy === `${pack.id}:paypal` ? "Opening…" : `Pay with PayPal (USD ${usdFor(q.amountMinor)})`}
                  </button>
                )}
                {error?.pack === pack.id && (
                  <p role="alert" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: hero ? GOLD : "var(--ff-warn)" }} data-testid="credits-pay-error">
                    {error.text}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {providers.includes("ziina") && (
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-muted)" }} data-testid="credits-pay-note">
          You pay by card on our payment provider&apos;s page. We never see or store your card details. One payment, no subscription.
        </p>
      )}
      {providers.includes("paypal") && (
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-muted)" }} data-testid="credits-paypal-note">
          PayPal cannot charge in dirhams, so it charges the same price in US dollars at the fixed rate of AED 3.6725 to the dollar. Your bank may add its own fee.
        </p>
      )}

      <section style={card}>
        <h2 style={{ ...display, fontSize: 17, margin: "0 0 8px", color: "var(--ff-ink)" }}>What credits pay for</h2>
        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }} data-testid="credits-spend-list">
          {SPEND_ON_SALE.map((a) => (
            <li key={a} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, color: "var(--ff-ink-2)" }}>
              <span>{LABEL[a]}</span>
              <span style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{n(SPEND[a])}</span>
            </li>
          ))}
        </ul>
        <p style={{ margin: "10px 0 0", fontSize: 13, lineHeight: 1.55, color: "var(--ff-muted)" }}>
          The full job pack is a tailored CV with a cover letter and a recruiter message that do not count against your free daily ones. A letter and a message
          are free each day within a limit, so choose the job pack when those are used up. Credits are valid for {months} months from
          the day you buy them. If something you paid for fails to generate, its credits go back to your balance by themselves.
        </p>
        <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.55, color: "var(--ff-muted)" }} data-testid="credits-refund">
          {refundSentence()} Not having credits never stops you building or downloading your CV.
        </p>
        <div style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.55, color: "var(--ff-muted)" }} data-testid="credits-terms">
          <p style={{ margin: 0 }}>{PRO_CREDITS_ARE} Buying a pack means you accept our terms.</p>
          {TERMS.map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" style={{ color: "var(--ff-accent-dark)", fontWeight: 600, textDecoration: "underline", display: "inline-flex", alignItems: "center", minHeight: 44, marginRight: 14 }}>
              {label}
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
