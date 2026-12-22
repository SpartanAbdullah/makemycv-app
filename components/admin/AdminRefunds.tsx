"use client";

import { useCallback, useEffect, useState } from "react";
import type { RefundRow } from "../../lib/server/adminRefunds";
import AdminPayments from "./AdminPayments";

/**
 * The owner's list of refunds owed after account deletions (Karak Credits,
 * held). The route decides who may see it; to anyone else this page says
 * "Not found" and nothing more. No analytics event is sent from here, and
 * the reference is never put in the address bar.
 *
 * A row carries no email address, name or CV: the account it belonged to is
 * gone. The refund is made in the provider's own dashboard, against the
 * reference shown; "Mark as paid" only records that it was done.
 */
type Data = { open: RefundRow[]; done: RefundRow[] };
const money = (minor: number, currency: string) => `${currency} ${(minor / 100).toFixed(2)}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "unknown");
const PROVIDER: Record<string, string> = { ziina: "Ziina", paypal: "PayPal" };
const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: 14, padding: 16, boxShadow: "var(--shadow-float)", listStyle: "none", display: "flex", flexDirection: "column", gap: 8 };
const quiet: React.CSSProperties = { fontSize: 13, lineHeight: 1.5, color: "var(--ff-muted)", margin: 0 };
const cell: React.CSSProperties = { fontSize: 14, color: "var(--ff-ink-2)", margin: 0 };

function daysLeft(refundBy: string | null, now: number): number | null {
  return refundBy ? Math.floor((Date.parse(refundBy) - now) / 86_400_000) : null;
}

export default function AdminRefunds() {
  const [state, setState] = useState<"loading" | "denied" | "error" | "ready">("loading");
  const [data, setData] = useState<Data>({ open: [], done: [] });
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState("");
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/refunds", { cache: "no-store" });
      if (res.status === 404) return setState("denied");
      if (!res.ok) return setState("error");
      setData((await res.json()) as Data);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    void load();
  }, [load]);

  const setPaid = async (id: string, paid: boolean) => {
    setBusy(id);
    setFailed("");
    try {
      const res = await fetch("/api/admin/refunds", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, paid }) });
      if (res.ok) setData((await res.json()) as Data);
      else {
        const { error } = (await res.json().catch(() => ({}))) as { error?: string };
        setFailed(
          error === "unfinished"
            ? "Not saved: this refund was cut off before it was finished. Find the payment below by its reference, press Refund it again, then mark it paid here."
            : error === "disputed"
              ? "Not saved: this payment is under dispute. Do not send a refund for it. Reload the page."
              : "That was not saved. Reload the page and try again.",
        );
      }
    } catch {
      setFailed("That was not saved. Check your connection and try again.");
    }
    setConfirming(null);
    setBusy(null);
  };

  const wrap: React.CSSProperties = { margin: "0 auto", width: "100%", maxWidth: 720, padding: "20px 16px 48px", display: "flex", flexDirection: "column", gap: 14 };

  if (state === "loading") return <div style={wrap} data-testid="admin-refunds" data-state="loading" />;
  if (state === "denied") {
    return (
      <div style={wrap} data-testid="admin-refunds" data-state="denied">
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, margin: 0, color: "var(--ff-ink)" }}>Not found</h1>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div style={wrap} data-testid="admin-refunds" data-state="error">
        <p style={cell}>The list could not be loaded. Reload the page.</p>
      </div>
    );
  }

  return (
    <div style={wrap} data-testid="admin-refunds" data-state="ready">
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 700, margin: 0, color: "var(--ff-ink)" }}>Refunds owed</h1>
      <p style={quiet}>
        Unused credits of deleted accounts, and refunds you started below. Refund each one in the provider&apos;s own dashboard, against the reference shown, then mark it paid. Marking it
        paid sends no money. A refund has to be made within 60 days of the payment.
      </p>
      <p role="status" style={{ ...quiet, minHeight: 20, color: "var(--ff-red)" }}>
        {failed}
      </p>

      {data.open.length === 0 ? (
        <p style={cell} data-testid="admin-refunds-empty">
          Nothing is owed.
        </p>
      ) : (
        <ul aria-label="Refunds owed" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          {data.open.map((r) => {
            const left = daysLeft(r.refundBy, now);
            const late = left !== null && left < 0;
            const soon = left !== null && left >= 0 && left <= 7;
            return (
              <li key={r.id} data-refund={r.id} style={card}>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "var(--ff-ink)" }} data-due>
                  {money(r.dueMinor, r.currency)}
                  <span style={{ fontSize: 13, fontWeight: 400, color: "var(--ff-muted)" }}> of {money(r.paidMinor, r.currency)} paid</span>
                </p>
                {r.test && (
                  <p style={{ ...quiet, color: "var(--ff-warn)" }} data-test-payment>
                    Test payment: no real money was taken, so there is nothing to send. Mark it paid to clear it.
                  </p>
                )}
                <p style={cell}>
                  {PROVIDER[r.provider] ?? r.provider} reference:{" "}
                  <code data-reference style={{ fontSize: 13, overflowWrap: "anywhere", background: "var(--ff-paper)", padding: "2px 6px", borderRadius: 6 }}>
                    {r.reference ?? "none recorded"}
                  </code>
                </p>
                <p style={quiet}>
                  Paid {day(r.paidAt)} · {r.accountDeletedAt ? `account deleted ${day(r.accountDeletedAt)}` : "asked for by the customer"} ·{" "}
                  <span data-deadline style={{ color: late ? "var(--ff-red)" : soon ? "var(--ff-warn)" : "var(--ff-muted)", fontWeight: late || soon ? 600 : 400 }}>
                    {left === null
                      ? "no payment date"
                      : late
                        ? `refund deadline passed on ${day(r.refundBy)}: the provider may refuse it`
                        : `refund by ${day(r.refundBy)} (${left} ${left === 1 ? "day" : "days"} left)`}
                  </span>
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {r.reference && (
                    <button
                      type="button"
                      className="cv-btn-secondary cv-btn--sm"
                      style={{ minHeight: 44, width: "auto" }}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(r.reference ?? "");
                          setCopied(r.id);
                          window.setTimeout(() => setCopied(null), 2000);
                        } catch {
                          /* the reference is on screen to copy by hand */
                        }
                      }}
                    >
                      {copied === r.id ? "Copied" : "Copy reference"}
                    </button>
                  )}
                  {confirming === r.id ? (
                    <>
                      <button type="button" className="cv-btn-primary cv-btn--sm" style={{ minHeight: 44, width: "auto" }} disabled={busy !== null} data-confirm-paid onClick={() => void setPaid(r.id, true)}>
                        {busy === r.id ? "Saving…" : `Yes, I refunded ${money(r.dueMinor, r.currency)}`}
                      </button>
                      <button type="button" className="cv-btn-secondary cv-btn--sm" style={{ minHeight: 44, width: "auto" }} disabled={busy !== null} onClick={() => setConfirming(null)}>
                        Not yet
                      </button>
                    </>
                  ) : (
                    <button type="button" className="cv-btn-secondary cv-btn--sm" style={{ minHeight: 44, width: "auto" }} disabled={busy !== null} data-mark-paid onClick={() => setConfirming(r.id)}>
                      Mark as paid
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {data.done.length > 0 && (
        <section aria-label="Marked as paid" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 700, margin: "8px 0 0", color: "var(--ff-ink)" }}>Marked as paid</h2>
          <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
            {data.done.map((r) => (
              <li key={r.id} data-refund-done={r.id} style={{ ...card, boxShadow: "none", border: "1px solid var(--ff-line)", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
                <p style={cell}>
                  {money(r.dueMinor, r.currency)} · {PROVIDER[r.provider] ?? r.provider} <code style={{ fontSize: 12, overflowWrap: "anywhere" }}>{r.reference ?? ""}</code> · marked {day(r.doneAt)}
                </p>
                <button type="button" className="cv-btn-secondary cv-btn--sm" style={{ minHeight: 44, width: "auto" }} disabled={busy !== null} data-undo onClick={() => void setPaid(r.id, false)}>
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AdminPayments onRefundStarted={() => void load()} />
    </div>
  );
}
