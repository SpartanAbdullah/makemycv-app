"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AccountEntry } from "../account/AccountEntry";
import { Logo } from "../Logo";
import { FeedbackCard } from "../feedback/FeedbackCard";
import { AppNav } from "../nav/AppNav";
import { MemberChip } from "../credits/MemberMark";
import { useCredits } from "../../hooks/useCredits";
import { CREDITS_CHANGED } from "../../lib/credits/client";
import { EXPIRY_REMINDER_DAYS } from "../../lib/credits/ledger";
import { SPEND } from "../../lib/credits/pricing";
import { activityLine, fetchActivity, fetchTracking, saveTracking, type ActivityItem } from "../../lib/dashboard/client";
import { APPLICATION_STATUSES, COMPANY_MAX, STATUS_LABEL, type ApplicationStatus, type Tracking } from "../../lib/dashboard/tracking";
import { trackDashboard } from "../../lib/analyticsEvents";
import type { SavedApplication } from "../../lib/applications";

/**
 * The dashboard: one screen (Karak Credits, held; 404 while the switch is
 * off; made richer on 2026-12-22). A welcome with the balance, four quick
 * actions, a card per saved application with what happened to it, and the
 * recent credit activity.
 *
 * THE MAIN CV IS NEVER WRITTEN FROM HERE. This file imports nothing that can
 * write the CV in the builder (no CV store, no export, no builder code) and
 * touches no browser storage (the feedback card at the end keeps its own
 * "asked already" mark, which says nothing about the person or the CV); the
 * browser check compares the stored CV before and after every tap. The first
 * name in the welcome comes from the newest saved application in the account, not from the builder.
 *
 * EVERY NUMBER IS A REAL ONE. The line of encouragement counts this
 * account's own applications and statuses and is not drawn when there is
 * nothing to count. Nothing here promises a job.
 *
 * Phone first: one column, every control at least 44px tall.
 */
const n = (v: number) => v.toLocaleString("en-US");
const NAVY = "var(--brand-navy)";
const GOLD = "var(--brand-gold-lt)";
const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: 16, padding: 16, boxShadow: "var(--shadow-float)" };
const quiet: React.CSSProperties = { fontSize: 13, lineHeight: 1.5, color: "var(--ff-muted)", margin: 0 };
const display: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 700, margin: 0 };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/** How many saved applications before the dashboard asks how it is going. */
const FEEDBACK_AFTER = 3;
const EMPTY: Omit<Tracking, "id"> = { status: null, company: "", scoreBefore: null, scoreAfter: null };

/** A colour per status: ink on a tint, each at reading contrast. Rejected is grey on purpose, never red. */
const STATUS_TONE: Record<ApplicationStatus, { edge: string; tint: string; ink: string }> = {
  applied: { edge: "var(--brand-navy)", tint: "#E9EDF5", ink: "var(--brand-navy)" },
  interview: { edge: "var(--ff-warn)", tint: "var(--ff-warn-soft)", ink: "var(--ff-warn)" },
  offer: { edge: "var(--ff-accent)", tint: "var(--ff-accent-soft)", ink: "var(--ff-accent-dark)" },
  rejected: { edge: "var(--ff-line-strong)", tint: "#F1F0EC", ink: "var(--ff-ink-2)" },
};

const ScoreBars = ({ before, after }: { before: number; after: number }) => {
  const bar = (value: number, colour: string) => (
    <span aria-hidden="true" style={{ display: "block", height: 8, borderRadius: 999, background: "var(--ff-line)", overflow: "hidden" }}>
      <span style={{ display: "block", height: "100%", width: `${Math.max(2, Math.min(100, value))}%`, background: colour, borderRadius: 999 }} />
    </span>
  );
  const gain = after - before;
  return (
    <div data-score style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "4px 10px", alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {bar(before, "var(--ff-line-strong)")}
        {bar(after, "var(--ff-accent)")}
      </div>
      <p style={{ margin: 0, fontSize: 13, color: "var(--ff-ink-2)", whiteSpace: "nowrap" }}>
        match {before} → {after}
        {gain > 0 && (
          <strong data-score-gain style={{ marginLeft: 6, color: "var(--ff-accent-dark)" }}>
            +{gain}
          </strong>
        )}
      </p>
    </div>
  );
};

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
  const tone = tracking.status ? STATUS_TONE[tracking.status] : null;

  return (
    <li
      data-application={application.id}
      data-application-status={tracking.status ?? "none"}
      style={{ ...card, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, borderLeft: `5px solid ${tone ? tone.edge : "var(--ff-line)"}` }}
    >
      <div>
        <h3 style={{ ...display, fontSize: 16, color: "var(--ff-ink)", overflowWrap: "anywhere" }}>{application.title}</h3>
        <p style={quiet}>
          Saved {day(application.createdAt)} · tailored copy, {application.changes} {application.changes === 1 ? "change" : "changes"}
        </p>
      </div>
      {scored && <ScoreBars before={tracking.scoreBefore as number} after={tracking.scoreAfter as number} />}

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
          const t = STATUS_TONE[s];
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
                border: on ? `2px solid ${t.edge}` : "1px solid var(--ff-line)",
                background: on ? t.tint : "var(--ff-card)",
                color: on ? t.ink : "var(--ff-ink-2)",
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

const QuickAction = ({ href, label, note, onClick }: { href: string; label: string; note: string; onClick: () => void }) => (
  <Link
    href={href}
    onClick={onClick}
    data-quick={href}
    aria-label={label}
    style={{ ...card, textDecoration: "none", minHeight: 64, padding: "10px 14px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 2, border: "1px solid var(--ff-line)", boxShadow: "none" }}
  >
    <span style={{ fontSize: 15, fontWeight: 700, color: "var(--ff-ink)" }}>{label}</span>
    <span style={{ fontSize: 12.5, color: "var(--ff-muted)" }}>{note}</span>
  </Link>
);

export default function Dashboard() {
  const { info, account, signedIn, balance } = useCredits();
  const [tracking, setTracking] = useState<Record<string, Omit<Tracking, "id">>>({});
  const [activity, setActivity] = useState<ActivityItem[] | null>(null);
  // Read once in the browser, so "this week" means the same thing all the way down the page.
  const [now, setNow] = useState(0);
  const applications = account.applications;
  /** Whose page this is. Somebody else may sign in in another tab, and then nothing of the first person stays on it. */
  const who = signedIn ? account.email : null;
  const [shownFor, setShownFor] = useState(who);
  if (shownFor !== who) {
    setShownFor(who);
    setActivity(null);
    setTracking({});
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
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
  }, [signedIn, who, applications.length]);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const read = () =>
      void fetchActivity().then((rows) => {
        if (alive) setActivity(rows);
      });
    read();
    window.addEventListener(CREDITS_CHANGED, read);
    return () => {
      alive = false;
      window.removeEventListener(CREDITS_CHANGED, read);
    };
  }, [signedIn, who]);

  const change = async (id: string, patch: Partial<Omit<Tracking, "id">>) => {
    const saved = await saveTracking(id, patch);
    if (!saved) return false;
    const { id: _id, ...rest } = saved;
    void _id;
    setTracking((prev) => ({ ...prev, [id]: rest }));
    return true;
  };

  const expiring = info?.nextExpiry && info.nextExpiry.days !== null && info.nextExpiry.days <= EXPIRY_REMINDER_DAYS ? info.nextExpiry : null;
  const later = info?.nextExpiry && info.nextExpiry.days !== null && info.nextExpiry.days > EXPIRY_REMINDER_DAYS ? info.nextExpiry : null;
  // The name the person typed on the CV they last saved to this account. Never read from the builder.
  const firstName = (applications[0]?.cv?.personal?.firstName ?? "").trim().split(/\s+/)[0] ?? "";

  // Encouragement, only from what is really there.
  const WEEK = 7 * 86_400_000;
  const thisWeek = now ? applications.filter((a) => now - Date.parse(a.createdAt) <= WEEK && now >= Date.parse(a.createdAt)).length : 0;
  const count = (s: ApplicationStatus) => applications.filter((a) => tracking[a.id]?.status === s).length;
  const interviews = count("interview");
  const offers = count("offer");
  const cheer: string[] = [];
  if (thisWeek > 0) cheer.push(`${n(thisWeek)} ${thisWeek === 1 ? "application" : "applications"} tailored this week.`);
  if (interviews > 0) cheer.push(`${n(interviews)} at interview stage.`);
  if (offers > 0) cheer.push(`${n(offers)} ${offers === 1 ? "offer" : "offers"}. Well done.`);
  const isMember = signedIn && (info?.member === "active" || info?.member === "empty");
  const tailors = balance === null ? 0 : Math.floor(balance / SPEND.tailor);
  const jobPacks = balance === null ? 0 : Math.floor(balance / SPEND.job_pack);

  return (
    <div data-testid="dashboard" style={{ margin: "0 auto", width: "100%", maxWidth: 680, padding: "16px 16px 56px", display: "flex", flexDirection: "column", gap: 14 }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Logo variant="horizontal" height={30} href="/builder" />
      </header>
      <AppNav
        current="dashboard"
        onGo={(place) => trackDashboard(place === "builder" ? "open_master" : place === "checker" ? "check_cv" : place === "tailor" ? "tailor_new" : "top_up")}
      />

      {/* Welcome, balance, badge. */}
      <section data-testid="dashboard-balance" style={{ background: NAVY, color: "#fff", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 10, boxShadow: "var(--shadow-float)" }}>
        {isMember ? (
          <MemberChip state={info?.member} />
        ) : (
          // Its room is kept until the server has answered, so a member never sees one badge turn into the other.
          <span data-karak-badge style={{ visibility: account.status === "unknown" || (signedIn && info === null) ? "hidden" : "visible", display: "inline-flex", alignItems: "center", gap: 6, alignSelf: "flex-start", fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "var(--brand-gold)", color: NAVY }}>
            <span aria-hidden="true">◆</span>
            Karak Credits
          </span>
        )}
        <h1 style={{ ...display, fontSize: 24, lineHeight: 1.2, color: "#fff", overflowWrap: "anywhere" }} data-testid="dashboard-welcome">
          {signedIn ? (firstName ? `Welcome back, ${firstName}` : "Welcome back") : "My applications"}
        </h1>
        {signedIn ? (
          <>
            <p style={{ margin: 0, color: "rgba(255,255,255,0.86)", fontSize: 14 }}>
              <span style={{ ...display, fontSize: 36, color: GOLD, lineHeight: 1.1 }} data-balance>
                {balance === null ? "…" : n(balance)}
              </span>{" "}
              credits
            </p>
            {info?.member === "empty" && (
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "rgba(255,255,255,0.86)" }} data-testid="dashboard-empty-balance">
                You have no credits left. Everything you saved stays here.
                {info.providers.length > 0 && (
                  <>
                    {" "}
                    <Link href="/credits" onClick={() => trackDashboard("top_up")} style={{ color: GOLD, fontWeight: 700, display: "inline-block", padding: "12px 0", margin: "-12px 0" }}>
                      Top up
                    </Link>
                  </>
                )}
              </p>
            )}
            {expiring && (
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: GOLD }} data-testid="dashboard-expiry">
                {n(expiring.credits)} of them expire in {expiring.days} {expiring.days === 1 ? "day" : "days"}.
              </p>
            )}
            {later && (
              <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.8)" }} data-testid="dashboard-valid">
                {later.credits === balance ? "They" : `${n(later.credits)} of them`} expire in {n(later.days as number)} days.
              </p>
            )}
            {tailors > 0 && (
              <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.8)" }} data-testid="dashboard-enough">
                Enough for {n(tailors)} tailored {tailors === 1 ? "CV" : "CVs"}
                {jobPacks > 0 ? `, or ${n(jobPacks)} full job ${jobPacks === 1 ? "pack" : "packs"}` : ""}.
              </p>
            )}
            {info?.tailorTrial && <p style={{ margin: 0, fontSize: 13, color: "#fff" }}>Your first tailored CV is free.</p>}
            {cheer.length > 0 && (
              <p style={{ margin: "4px 0 0", fontSize: 14, fontWeight: 600, color: "#fff" }} data-testid="dashboard-cheer">
                {cheer.join(" ")}
              </p>
            )}
          </>
        ) : (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "rgba(255,255,255,0.86)" }}>Sign in to see the applications and credits in your account.</p>
        )}
      </section>

      {/* Quick actions. One primary. */}
      <nav aria-label="Quick actions" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Link href="/jd-match" onClick={() => trackDashboard("tailor_new")} className="cv-btn-primary" data-testid="dashboard-tailor" style={{ textDecoration: "none", minHeight: 56, fontSize: 16 }}>
          Tailor for a new job
        </Link>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
          <QuickAction href="/resume-checker" label="Check my CV" note="Free ATS check" onClick={() => trackDashboard("check_cv")} />
          <QuickAction href="/builder" label="Build my CV" note="Free, as always" onClick={() => trackDashboard("build_cv")} />
          {signedIn && info && info.providers.length > 0 && <QuickAction href="/credits" label="Top up" note="Add credits" onClick={() => trackDashboard("top_up")} />}
        </div>
      </nav>

      {signedIn && applications.length === 0 && (
        <section data-testid="dashboard-empty" style={{ ...card, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ ...display, fontSize: 18, color: "var(--ff-ink)" }}>Your first application starts with one job ad</h2>
          <p style={{ ...quiet, color: "var(--ff-ink-2)", fontSize: 14 }}>
            No applications yet. When you tailor your CV to a job ad and keep the changes, the copy you sent is saved here, so you always know what each
            employer saw.
          </p>
          <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 14, lineHeight: 1.5, color: "var(--ff-ink-2)", listStyle: "decimal" }}>
            <li>Paste the ad for a job you want.</li>
            <li>See where your CV already matches it, and what it is missing.</li>
            <li>Keep only the changes that are true of you. Nothing is added that you did not do.</li>
          </ol>
        </section>
      )}

      {signedIn && applications.length > 0 && (
        <section aria-labelledby="apps-heading" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 id="apps-heading" style={{ ...display, fontSize: 18, color: "var(--ff-ink)" }}>
            Your applications
          </h2>
          <ul aria-label="Your applications" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
            {applications.map((a) => (
              <ApplicationCard key={`${a.id}:${(tracking[a.id] ?? EMPTY).company}`} application={a} tracking={tracking[a.id] ?? EMPTY} onChange={(patch) => change(a.id, patch)} />
            ))}
          </ul>
          {/* After three applications, whatever became of them: never tied to an interview or an offer. */}
          {applications.length >= FEEDBACK_AFTER && (
            <div style={{ marginTop: 8 }}>
              <FeedbackCard surface="dashboard" />
            </div>
          )}
        </section>
      )}

      {signedIn && activity !== null && activity.length > 0 && (
        <section data-testid="dashboard-activity" aria-labelledby="activity-heading" style={{ ...card, display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 id="activity-heading" style={{ ...display, fontSize: 16, color: "var(--ff-ink)" }}>
            Recent credits
          </h2>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
            {activity.map((item, i) => (
              <li key={`${item.at}:${i}`} data-activity={item.kind} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderTop: i === 0 ? "none" : "1px solid var(--ff-line)", fontSize: 14, color: "var(--ff-ink-2)" }}>
                <span>
                  {activityLine(item)}
                  <span style={{ display: "block", fontSize: 12.5, color: "var(--ff-muted)" }}>{day(item.at)}</span>
                </span>
                <strong style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: item.credits > 0 ? "var(--ff-accent-dark)" : "var(--ff-ink)" }}>
                  {item.credits > 0 ? "+" : "−"}
                  {n(Math.abs(item.credits))}
                </strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section style={{ ...card, display: "flex", flexDirection: "column", gap: 8 }} data-testid="dashboard-account">
        <AccountEntry deviceCount={0} totalCount={applications.length} />
      </section>

      <p style={quiet} data-testid="dashboard-master-note">
        Your main CV lives in the builder and nothing on this page changes it. Each card is the copy saved with that application.
      </p>
    </div>
  );
}
