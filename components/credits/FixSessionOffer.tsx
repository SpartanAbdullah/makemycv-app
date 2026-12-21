"use client";

import Link from "next/link";
import { useCredits } from "../../hooks/useCredits";
import { newSpendRef } from "../../lib/credits/client";
import { BULLET_FIX_SESSION, SPEND } from "../../lib/credits/pricing";
import { beginFixSession } from "../../lib/fixRewrite/session";

/**
 * Under "you've used your AI rewrites for now" in the builder's fix queue and
 * bullet coach (2026-12-21, held; drawn only when the AI fixes AND Karak
 * Credits are both on, and only in that state): the option to carry on with
 * a paid session. An extra, never a wall: the free rewrites come back by
 * themselves, every line can still be edited by hand, and nothing here is
 * near a download.
 *
 * THE ONLY credits code a builder file may import (spendGate.test.ts names
 * the two files and this one import). It shows no balance.
 */
export function FixSessionOffer({ busy, onStarted }: { busy: boolean; onStarted: () => void }) {
  const { info, signedIn, balance } = useCredits();
  const cost = SPEND.bullet_fix_session;
  const n = BULLET_FIX_SESSION.rewrites;
  // Until it is known whether there are credits, say nothing: "See credits" must not flash at someone who has them.
  if (!info) return <div data-fix-session-loading style={{ minHeight: 36 }} />;
  const enough = signedIn && (balance ?? 0) >= cost;
  return (
    <div data-fix-session-offer style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6, fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-ink-2)" }}>
      {enough ? (
        <button
          type="button"
          className="cv-btn-secondary cv-btn--sm"
          style={{ minHeight: 44, width: "auto" }}
          disabled={busy}
          onClick={() => {
            beginFixSession(newSpendRef());
            onStarted();
          }}
        >
          Carry on: {n} more rewrites for {cost.toLocaleString("en-US")} credits
        </button>
      ) : (
        <span>
          Or carry on now: {n} more rewrites for {cost.toLocaleString("en-US")} credits.{" "}
          <Link href="/credits" style={{ color: "var(--ff-accent-dark)", fontWeight: 600, textDecoration: "underline" }}>
            {signedIn ? "Top up" : "See credits"}
          </Link>
        </span>
      )}
      <span style={{ color: "var(--ff-muted)" }}>Your free rewrites come back by themselves, and you can always edit the line yourself.</span>
    </div>
  );
}
