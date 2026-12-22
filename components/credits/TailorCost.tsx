"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCredits } from "../../hooks/useCredits";
import { setTailorPay, type TailorPay } from "../../lib/credits/client";
import { JOB_PACK_SEPARATE, SPEND } from "../../lib/credits/pricing";

/**
 * What tailoring will cost, shown above "Tailor my CV" (Karak Credits, held;
 * only rendered while the switch is on).
 *
 * It never disables the button and never hides the CV: the server decides,
 * and a "no" comes back as a plain message with nothing charged. Its job is
 * that nobody presses the button without having read the price.
 */
const n = (v: number) => v.toLocaleString("en-US");
const quiet: React.CSSProperties = { fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-muted)", margin: 0 };
const link: React.CSSProperties = { color: "var(--ff-accent-dark)", fontWeight: 600, textDecoration: "underline" };

export function TailorCost() {
  const { info, signedIn, balance } = useCredits();
  const [pay, setPay] = useState<Exclude<TailorPay, "auto">>("tailor");
  const trial = info?.tailorTrial === true;

  // The hook reads this when the button is pressed.
  useEffect(() => {
    setTailorPay(trial || !signedIn ? "auto" : pay);
    return () => setTailorPay("auto");
  }, [trial, signedIn, pay]);

  if (!info) return <p style={{ ...quiet, minHeight: 20 }} data-tailor-cost="loading" />;

  if (trial) {
    return (
      <p style={quiet} data-tailor-cost="trial">
        <strong style={{ color: "var(--ff-ink)" }}>Your first tailored CV is free.</strong> After that, tailoring costs {n(SPEND.tailor)} credits. Building and
        downloading your CV is always free.
      </p>
    );
  }

  // Nothing is on sale to this person: the server tailors free inside the
  // daily allowance (lib/server/gateHttp.ts), so no price is named here.
  if (info.providers.length === 0 && (balance ?? 0) < SPEND.tailor) {
    return (
      <p style={quiet} data-tailor-cost="free">
        Credits are not on sale right now, so tailoring is free inside a daily limit. Building and downloading your CV is always free.
      </p>
    );
  }

  if (!signedIn) {
    return (
      <p style={quiet} data-tailor-cost="signed-out">
        Tailoring costs {n(SPEND.tailor)} credits (your free one is used).{" "}
        <Link href="/credits" style={link}>
          See credits and sign in
        </Link>
        . Building and downloading your CV is always free.
      </p>
    );
  }

  const have = balance ?? 0;
  const options: Array<{ id: Exclude<TailorPay, "auto">; label: string; note: string; cost: number }> = [
    { id: "tailor", label: "Tailored CV", note: "", cost: SPEND.tailor },
    { id: "job_pack", label: "Full job pack", note: `adds a cover letter and a recruiter message (${n(JOB_PACK_SEPARATE)} if bought one by one)`, cost: SPEND.job_pack },
  ];
  const short = have < SPEND[pay];
  return (
    <fieldset data-tailor-cost={short ? "short" : "choice"} style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
      <legend style={{ ...quiet, padding: 0, marginBottom: 4 }}>
        You have <strong style={{ color: "var(--ff-ink)" }}>{n(have)}</strong> credits.
      </legend>
      {options.map((o) => (
        <label key={o.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, color: "var(--ff-ink-2)", minHeight: 32, cursor: "pointer" }}>
          <input type="radio" name="tailor-pay" value={o.id} checked={pay === o.id} onChange={() => setPay(o.id)} style={{ marginTop: 3 }} />
          <span>
            <strong style={{ color: "var(--ff-ink)" }}>
              {o.label}: {n(o.cost)} credits
            </strong>
            {o.note ? `, ${o.note}` : ""}
          </span>
        </label>
      ))}
      {short && (
        <p style={{ ...quiet, color: "var(--ff-ink-2)" }} data-tailor-short>
          That is {n(SPEND[pay] - have)} more than you have.{" "}
          <Link href="/credits" style={link}>
            Top up
          </Link>
          . Your CV and its downloads stay free either way.
        </p>
      )}
    </fieldset>
  );
}
