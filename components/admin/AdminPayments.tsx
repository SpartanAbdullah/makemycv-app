"use client";

import { useState } from "react";
import type { PaymentView } from "../../lib/server/adminPayments";

/**
 * Under the refunds list: look a customer's payments up, start a refund, say
 * a payment is disputed, run the daily check, connect Ziina's webhook
 * (22 Dec 2026, held). The route decides who may do any of it
 * (app/api/admin/payments/route.ts). No analytics event is sent from here
 * and the address typed is never put in the address bar or kept.
 */
const money = (minor: number, currency: string) => `${currency} ${(minor / 100).toFixed(2)}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "unknown");
const PROVIDER: Record<string, string> = { ziina: "Ziina", paypal: "PayPal" };
const STATUS: Record<string, string> = { paid: "Paid", refunded: "Refunded", disputed: "Disputed" };
const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: 14, padding: 16, boxShadow: "var(--shadow-float)", listStyle: "none", display: "flex", flexDirection: "column", gap: 8 };
const quiet: React.CSSProperties = { fontSize: 13, lineHeight: 1.5, color: "var(--ff-muted)", margin: 0 };
const cell: React.CSSProperties = { fontSize: 14, color: "var(--ff-ink-2)", margin: 0 };
const button: React.CSSProperties = { minHeight: 44, width: "auto" };
const h2: React.CSSProperties = { fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, margin: "10px 0 0", color: "var(--ff-ink)" };

type Answer = { payments?: PaymentView[]; dueMinor?: number; error?: string; ran?: boolean; mailed?: boolean; problems?: string[]; ok?: boolean };

async function ask(body: Record<string, unknown>): Promise<{ ok: boolean; data: Answer }> {
  try {
    const res = await fetch("/api/admin/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, data: ((await res.json().catch(() => null)) as Answer | null) ?? {} };
  } catch {
    return { ok: false, data: {} };
  }
}

export default function AdminPayments({ onRefundStarted }: { onRefundStarted: () => void }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<PaymentView[] | null>(null);
  const [confirming, setConfirming] = useState<{ id: string; what: "refund" | "dispute" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState("");
  const [checked, setChecked] = useState<string[] | null>(null);

  const find = async () => {
    setBusy(true);
    setSay("");
    setConfirming(null);
    const { ok, data } = await ask({ action: "find", query });
    setFound(ok ? (data.payments ?? []) : null);
    if (!ok) setSay(data.error === "bad_request" ? "Type the email address the customer signs in with, or a payment reference." : "The search did not work. Try again.");
    setBusy(false);
  };

  const act = async (what: "refund" | "dispute", p: PaymentView) => {
    setBusy(true);
    const { ok, data } = await ask({ action: what, id: p.id });
    setConfirming(null);
    await find();
    setSay(
      !ok
        ? "Nothing was changed. Search again: the payment may have changed in the meantime."
        : what === "refund"
          ? `Now send ${money(data.dueMinor ?? 0, p.currency)} in ${PROVIDER[p.provider]}. It is on the list above until you mark it paid.`
          : "Marked as disputed. The unused credits were taken back. Answer the dispute with the provider and do not refund it as well.",
    );
    if (ok) onRefundStarted();
    setBusy(false);
  };

  return (
    <>
      <section aria-labelledby="find-payment" style={{ display: "flex", flexDirection: "column", gap: 10 }} data-testid="admin-payments">
        <h2 id="find-payment" style={h2}>
          Find a payment
        </h2>
        <p style={quiet}>
          For a customer who asks for a refund, or a dispute you see in the Ziina app. Search by the email they sign in with or by the payment reference.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void find();
          }}
          style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
        >
          <label htmlFor="payment-query" className="sr-only">
            Email address or payment reference
          </label>
          <input id="payment-query" type="text" autoComplete="off" spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)} className="cv-input" style={{ flex: "1 1 240px", minHeight: 44 }} placeholder="Email address or payment reference" />
          <button type="submit" className="cv-btn-secondary cv-btn--sm" style={button} disabled={busy || query.trim() === ""}>
            Find
          </button>
        </form>
        <p role="status" style={{ ...cell, minHeight: 20 }} data-admin-say>
          {say}
        </p>
        {found?.length === 0 && (
          <p style={cell} data-testid="admin-payments-none">
            No payment found.
          </p>
        )}
        {found && found.length > 0 && (
          <ul aria-label="Payments found" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
            {found.map((p) => {
              const open = confirming?.id === p.id ? confirming.what : null;
              return (
                <li key={p.id} style={card} data-payment={p.id}>
                  <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--ff-ink)" }}>
                    {money(p.paidMinor, p.currency)} <span style={{ fontSize: 13, fontWeight: 400, color: "var(--ff-muted)" }}>{STATUS[p.status] ?? p.status}</span>
                  </p>
                  {p.test && <p style={{ ...quiet, color: "var(--ff-warn)" }}>Test payment: no real money.</p>}
                  <p style={cell}>
                    {PROVIDER[p.provider] ?? p.provider} reference: <code style={{ fontSize: 13, overflowWrap: "anywhere" }}>{p.reference ?? "none recorded"}</code>
                  </p>
                  <p style={quiet}>
                    Paid {day(p.paidAt)}
                    {p.status === "paid" ? ` · ${p.unused.toLocaleString("en-US")} credits unused · ${p.dueMinor > 0 ? `refund due today: ${money(p.dueMinor, p.currency)}, possible until ${day(p.refundBy)}` : "no refund due under the refund rules"}` : ""}
                  </p>
                  {p.status === "paid" && !open && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {p.dueMinor > 0 && (
                        <button type="button" className="cv-btn-secondary cv-btn--sm" style={button} disabled={busy} data-start-refund onClick={() => setConfirming({ id: p.id, what: "refund" })}>
                          Refund it
                        </button>
                      )}
                      <button type="button" className="cv-btn-secondary cv-btn--sm" style={button} disabled={busy} data-start-dispute onClick={() => setConfirming({ id: p.id, what: "dispute" })}>
                        It is disputed
                      </button>
                    </div>
                  )}
                  {open && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <p style={cell}>
                        {open === "refund"
                          ? `This takes back the ${p.unused.toLocaleString("en-US")} unused credits now and puts ${money(p.dueMinor, p.currency)} on your list. You then send the money yourself in ${PROVIDER[p.provider]}. First check that this payment is not under dispute there.`
                          : "This takes back the unused credits. No money is sent."}{" "}
                        It cannot be undone here.
                      </p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <button type="button" className="cv-btn-primary cv-btn--sm" style={button} disabled={busy} data-confirm-action onClick={() => void act(open, p)}>
                          {open === "refund" ? "Take the credits back" : "Mark as disputed"}
                        </button>
                        <button type="button" className="cv-btn-secondary cv-btn--sm" style={button} disabled={busy} onClick={() => setConfirming(null)}>
                          Not now
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="payment-check" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 id="payment-check" style={h2}>
          Payment check
        </h2>
        <p style={quiet}>
          Runs by itself every morning and emails you, also when all is well. No email means it did not run: press the button. Ziina does not report disputes,
          so also look at &quot;On hold&quot; in the Ziina app once a day.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={button}
            disabled={busy}
            data-run-check
            onClick={async () => {
              setBusy(true);
              setChecked(["Checking…"]);
              const { ok, data } = await ask({ action: "check" });
              const lines = !ok ? ["The check did not finish. Try again."] : !data.ran ? ["Payments are off, so there is nothing to check."] : data.problems?.length ? data.problems : ["All fine. Nothing needs you."];
              setChecked(ok && data.ran && !data.mailed ? [...lines, "The email could not be sent. Check ADMIN_EMAILS and Resend."] : lines);
              setBusy(false);
            }}
          >
            Check payments now
          </button>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={button}
            disabled={busy}
            data-connect-webhook
            onClick={async () => {
              setBusy(true);
              const { ok, data } = await ask({ action: "webhook" });
              setChecked([
                ok && data.ok
                  ? "Connected. Ziina now tells this website when a payment changes."
                  : data.error === "live_refused"
                    ? "Only the real-money server connects to Ziina's events. Nothing was changed."
                    : data.error === "not_configured"
                      ? "The Ziina key or its webhook secret is not set in Vercel. Nothing was changed."
                      : "Ziina did not confirm it. Try again.",
              ]);
              setBusy(false);
            }}
          >
            Connect Ziina events
          </button>
        </div>
        <div role="status" data-check-result>
          {checked?.map((line) => (
            <p key={line} style={{ ...cell, margin: "0 0 6px" }}>
              {line}
            </p>
          ))}
        </div>
      </section>
    </>
  );
}
