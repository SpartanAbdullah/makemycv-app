"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AccountEntry } from "../account/AccountEntry";
import { Logo } from "../Logo";
import { useCredits } from "../../hooks/useCredits";
import { EXPIRY_REMINDER_DAYS } from "../../lib/credits/ledger";
import { deletionCreditsWarning } from "../../lib/credits/policy";
import { fetchTracking, saveTracking } from "../../lib/dashboard/client";
import { APPLICATION_STATUSES, COMPANY_MAX, STATUS_LABEL, type ApplicationStatus, type Tracking } from "../../lib/dashboard/tracking";
import { trackDashboard } from "../../lib/analyticsEvents";
import type { SavedApplication } from "../../lib/applications";

/**
 * The dashboard: one screen (Karak Credits, held; 404 while the switch is
 * off). Balance and top-up, "Tailor for a new job", and a card per saved
 * application with what happened to it.
 *
 * THE MAIN CV IS NEVER WRITTEN FROM HERE. This file imports nothing that can
 * write `makemycv:data` (no CV store, no export, no builder code), and the
 * browser check compares the stored CV before and after every tap. A card
 * shows the copy that was saved with the application; a status or a company
 * name is kept on the server beside it and changes neither.
 *
 * Phone first: one column, every control at least 44px tall.
 */
const n = (v: number) => v.toLocaleString("en-US");
const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: 16, padding: 16, boxShadow: "var(--shadow-float)" };
const quiet: React.CSSProperties = { fontSize: 13, lineHeight: 1.5, color: "var(--ff-muted)", margin: 0 };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const EMPTY: Omit<Tracking, "id"> = { status: null, company: "", scoreBefore: null, scoreAfter: null };

function ApplicationCard({
  application,
  tracking,
  onChange,
}: {
  application: SavedApplication;
  tracking: Omit<Tracking, "id">;
  onChange: (patch: Partial<Omit<Tracking, "id">>) => Promise<boolean>;
}) {
  const [company, setCompany] = useState(tracking.company);
  const [saving, setSaving] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const save = async (what: string, patch: Partial<Omit<Tracking, "id">>) => {
    setSaving(what);
    setFailed(false);
    const ok = await onChange(patch);
    setFailed(!ok);
    setSaving(null);
  };
  const scored = tracking.scoreBefore !== null && tracking.scoreAfter !== null;

  return (
    <li data-application={application.id} style={{ ...card, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
      <div>
        <h3 style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 700, color: "var(--ff-ink)", margin: 0, overflowWrap: "anywhere" }}>{application.title}</h3>
        <p style={quiet}>
          Saved {day(application.createdAt)} · tailored copy, {application.changes} {application.changes === 1 ? "change" : "changes"}
          {scored && (
            <span data-score>
              {" "}
              · match {tracking.scoreBefore} → {tracking.scoreAfter}
            </span>
          )}
        </p>
      </div>

      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, fontWeight: 600, color: "var(--ff-ink-2)" }}>
        Company (optional)
        <input
          type="text"
          value={company}
          maxLength={COMPANY_MAX}
          autoComplete="off"
          onChange={(e) => setCompany(e.target.value)}
          onBlur={() => {
            if (company.trim() !== tracking.company) {
              trackDashboard("company");
              void save("company", { company });
            }
          }}
          style={{ minHeight: 44, borderRadius: 10, border: "1px solid var(--ff-line)", padding: "0 12px", fontSize: 16, fontWeight: 400, background: "var(--ff-paper)", color: "var(--ff-ink)" }}
        />
      </label>

      <div role="group" aria-label={`Status of ${application.title}`} style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6 }}>
        {APPLICATION_STATUSES.map((s: ApplicationStatus) => {
          const on = tracking.status === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              data-status={s}
              disabled={saving !== null}
              onClick={() => {
                trackDashboard("status", on ? "cleared" : s);
                void save("status", { status: on ? null : s });
              }}
              style={{
                minHeight: 44,
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                border: on ? "2px solid var(--ff-accent)" : "1px solid var(--ff-line)",
                background: on ? "var(--ff-accent-soft)" : "var(--ff-card)",
                color: on ? "var(--ff-accent-dark)" : "var(--ff-ink-2)",
              }}
            >
              {on ? "✓ " : ""}
              {STATUS_LABEL[s]}
            </button>
          );
        })}
      </div>

      {/* Always rendered, so a save never moves the card. */}
      <p role="status" style={{ ...quiet, minHeight: 20, color: failed ? "var(--ff-red)" : "var(--ff-muted)" }}>
        {failed ? "That was not saved. Check your connection and tap again." : saving ? "Saving…" : ""}
      </p>

      <Link
        href="/jd-match#applications-heading"
        onClick={() => trackDashboard("open_application")}
        className="cv-btn-secondary"
        style={{ textDecoration: "none", minHeight: 44, width: "auto", alignSelf: "flex-start" }}
      >
        Open or download this CV
      </Link>
    </li>
  );
}

export default function Dashboard() {
  const { info, account, signedIn, balance, refundableCredits } = useCredits();
  const [tracking, setTracking] = useState<Record<string, Omit<Tracking, "id">>>({});
  const applications = account.applications;

  useEffect(() => {
    trackDashboard("view");
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    void fetchTracking().then((rows) => {
      if (alive && rows) setTracking(Object.fromEntries(rows.map(({ id, ...rest }) => [id, rest])));
    });
    return () => {
      alive = false;
    };
  }, [signedIn, applications.length]);

  const change = async (id: string, patch: Partial<Omit<Tracking, "id">>) => {
    const saved = await saveTracking(id, patch);
    if (!saved) return false;
    const { id: _id, ...rest } = saved;
    void _id;
    setTracking((prev) => ({ ...prev, [id]: rest }));
    return true;
  };

  const expiring = info?.nextExpiry && info.nextExpiry.days !== null && info.nextExpiry.days <= EXPIRY_REMINDER_DAYS ? info.nextExpiry : null;

  return (
    <div data-testid="dashboard" style={{ margin: "0 auto", width: "100%", maxWidth: 640, padding: "16px 16px 48px", display: "flex", flexDirection: "column", gap: 14 }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Logo variant="horizontal" height={30} href="/builder" />
        <Link href="/builder" onClick={() => trackDashboard("open_master")} className="cv-btn-secondary" style={{ width: "auto", textDecoration: "none", minHeight: 44 }}>
          My main CV
        </Link>
      </header>

      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 700, color: "var(--ff-ink)", margin: 0 }}>My applications</h1>

      <Link
        href="/jd-match"
        onClick={() => trackDashboard("tailor_new")}
        className="cv-btn-primary"
        data-testid="dashboard-tailor"
        style={{ textDecoration: "none", minHeight: 52, fontSize: 16 }}
      >
        Tailor for a new job
      </Link>

      <section style={{ ...card, display: "flex", flexDirection: "column", gap: 8 }} data-testid="dashboard-balance">
        {signedIn ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <p style={{ margin: 0, fontSize: 15, color: "var(--ff-ink)" }}>
              <strong data-balance>{balance === null ? "…" : n(balance)}</strong> credits
            </p>
            <Link href="/credits" onClick={() => trackDashboard("top_up")} className="cv-btn-secondary" style={{ width: "auto", textDecoration: "none", minHeight: 44 }}>
              Top up
            </Link>
          </div>
        ) : (
          <p style={{ ...quiet, color: "var(--ff-ink-2)" }}>Sign in to see the applications and credits in your account.</p>
        )}
        {signedIn && expiring && (
          <p style={{ ...quiet, color: "var(--ff-warn)" }} data-testid="dashboard-expiry">
            {n(expiring.credits)} of them expire in {expiring.days} {expiring.days === 1 ? "day" : "days"}.
          </p>
        )}
        {signedIn && info?.tailorTrial && <p style={quiet}>Your first tailored CV is free.</p>}
        <AccountEntry deviceCount={0} totalCount={applications.length} deleteWarning={deletionCreditsWarning(balance ?? 0, refundableCredits)} />
      </section>

      {signedIn && applications.length === 0 && (
        <p style={{ ...quiet, color: "var(--ff-ink-2)" }} data-testid="dashboard-empty">
          No applications yet. When you tailor your CV to a job ad and keep the changes, the copy you sent is saved here.
        </p>
      )}

      {signedIn && applications.length > 0 && (
        <ul aria-label="Your applications" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          {applications.map((a) => (
            <ApplicationCard key={`${a.id}:${(tracking[a.id] ?? EMPTY).company}`} application={a} tracking={tracking[a.id] ?? EMPTY} onChange={(patch) => change(a.id, patch)} />
          ))}
        </ul>
      )}

      <p style={quiet} data-testid="dashboard-master-note">
        Your main CV lives in the builder and nothing on this page changes it. Each card is the copy saved with that application.
      </p>
    </div>
  );
}
