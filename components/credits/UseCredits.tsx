"use client";

import Link from "next/link";
import { useCredits } from "../../hooks/useCredits";
import { SPEND } from "../../lib/credits/pricing";

/**
 * Under the "free allowance used" message of the cover letter and message
 * tools (Karak Credits, held; only rendered while the switch is on): the
 * option to write one now with credits. The free allowance itself is
 * unchanged and comes back by itself; this is an extra, never a wall.
 */
export function UseCredits({ action, busy, onUse }: { action: "cover_letter" | "linkedin_message"; busy: boolean; onUse: () => void }) {
  const { info, signedIn, balance } = useCredits();
  const cost = SPEND[action];
  const what = action === "cover_letter" ? "letter" : "message";
  const enough = signedIn && (balance ?? 0) >= cost;
  // Until the balance is known, say nothing: "Top up" must not flash at someone who has credits.
  if (!info) return <div data-use-credits-loading style={{ minHeight: 44 }} />;
  return (
    <div data-use-credits={action} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 13, color: "var(--ff-ink-2)" }}>
      {enough ? (
        <button type="button" className="cv-btn-secondary cv-btn--sm" style={{ minHeight: 44, width: "auto" }} disabled={busy} onClick={onUse}>
          Write this {what} now for {cost.toLocaleString("en-US")} credits
        </button>
      ) : (
        <span>
          Or write one now for {cost.toLocaleString("en-US")} credits.{" "}
          <Link href="/credits" style={{ color: "var(--ff-accent-dark)", fontWeight: 600, textDecoration: "underline" }}>
            {signedIn ? "Top up" : "See credits"}
          </Link>
        </span>
      )}
      <span style={{ color: "var(--ff-muted)" }}>Your free ones come back by themselves.</span>
    </div>
  );
}
