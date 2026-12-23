import type { Metadata } from "next";
import Link from "next/link";
import { getReport } from "@/lib/resumeChecker/storage";
import ScoreSidebar from "@/components/resume-checker/ScoreSidebar";
import ChecksCard from "@/components/resume-checker/ChecksCard";
import FixQueue from "@/components/resume-checker/FixQueue";
import ReportJobTarget from "@/components/resume-checker/ReportJobTarget";
import ShareWithoutCv from "@/components/resume-checker/ShareWithoutCv";
import { CHECKER_SHARE_ON } from "@/lib/config/checkerShare";
import { encodeShared } from "@/lib/resumeChecker/sharedSummary";
import { buildChecks, buildFixQueue, CHECK_GROUP_LABELS, type CheckGroupId } from "@/lib/resumeChecker/checks";
import { GRADE_CHIP_LABELS } from "@/lib/scoreEngine";
import ShareButton from "@/components/resume-checker/ShareButton";
import FixInBuilderButton from "@/components/resume-checker/FixInBuilderButton";
import HumanReviewLine from "@/components/resume-checker/HumanReviewLine";
import PostReportTipJar from "@/components/resume-checker/PostReportTipJar";
import ReportAtsTextPreview from "@/components/resume-checker/ReportAtsTextPreview";
import ReportViewed from "@/components/resume-checker/ReportViewed";
import { RatingStrip } from "@/components/feedback/RatingStrip";
import { Logo } from "@/components/Logo";
import { DashboardLink } from "@/components/nav/DashboardLink";
import { FeedbackCard } from "@/components/feedback/FeedbackCard";
import { ProCard } from "@/components/pro/ProCard";
import { ProNavLink } from "@/components/pro/ProNavLink";
import { APPLICATION_PACK_ON } from "@/lib/config/applicationPack";
import { SUPPORT_URL } from "@/lib/config/support";

export const runtime = "nodejs";

export const metadata: Metadata = {
  // Bare title: the layout's template appends the brand suffix. Hardcoding it
  // here rendered "Your ATS Report | MakeMyCV | MakeMyCV" (same doubling as
  // audit ENG-19 on /resume-checker).
  title: "Your ATS Report",
  robots: { index: false, follow: false },
};

function getFirstName(first: string, last: string, fallback: string): string {
  const f = first.trim();
  if (f) return f;
  const l = last.trim();
  if (l) return l.split(/\s+/)[0];
  return fallback;
}

function shortReportId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const stored = await getReport(reportId);

  if (!stored) {
    return (
      <main className="flex min-h-screen items-center bg-paper-2 px-6">
        <div className="mx-auto max-w-md rounded-2xl border border-line bg-paper p-8 text-center shadow-sm-soft">
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-paper-2 text-slate-500"
            aria-hidden
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-6 w-6"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Report not found or expired
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Reports are stored for 24 hours. Upload your CV again to get a
            fresh one.
          </p>
          <Link
            href="/resume-checker"
            className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white shadow-cta transition hover:-translate-y-0.5 hover:brightness-[1.08] hover:shadow-cta-hover"
            style={{
              backgroundImage:
                "linear-gradient(135deg, var(--ff-accent) 0%, var(--ff-accent-dark) 100%)",
            }}
          >
            Upload a new CV
          </Link>
        </div>
      </main>
    );
  }

  const { cv, score } = stored;
  // Checker 3A: the page is drawn from the checks, worked out here from the
  // stored CV with today's rules, so the score, its label, the list and the
  // queue are one calculation. `score` (stored at upload) is read only for
  // the category FAQs.
  const report = buildChecks(cv, { mode: "checker", parseSignals: stored.parseSignals });
  const queue = buildFixQueue(report);
  const groups: CheckGroupId[] = ["gulf", "content", "sections", "atsEssentials", "design"];
  const faqsFor = (g: CheckGroupId) => score.categories.find((c) => c.id === g)?.faqs ?? [];
  const firstName = getFirstName(cv.personal.firstName, cv.personal.lastName, "your");

  return (
    <main className="min-h-screen bg-paper-2 pb-[calc(6rem+var(--mmcv-consent-clear,0px))] lg:pb-[calc(4rem+var(--mmcv-consent-clear,0px))]">
      {/* ats_report_viewed, with the score as a band. Only for a report
          that exists: the "not found or expired" page above returns first. */}
      <ReportViewed reportId={reportId} total={report.total} />
      {/* Sticky top bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <Logo variant="horizontal" height={32} href="/resume-checker" />
            <span className="hidden text-xs text-slate-500 sm:inline">· ATS Checker</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">
              Report <span className="font-mono text-slate-700">{shortReportId(reportId)}</span> · available 24h
            </span>
            <ProNavLink />
            <DashboardLink />
            {/* 3C: one way to share. With the score-only share on, the old
                button (it shares the report, CV included) is not drawn. */}
            {!CHECKER_SHARE_ON && <ShareButton />}
          </div>
        </div>
      </header>

      {/* Hero strip */}
      <section className="border-b border-line bg-paper">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Here&apos;s what we{" "}
            <span
              style={{
                backgroundImage:
                  "linear-gradient(90deg, #0e7c4a 0%, #10b981 50%, #34d399 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              found
            </span>{" "}
            in {firstName === "your" ? "your" : `${firstName}'s`} CV.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Save this URL if you want to return. Not linked to any account —
            anyone with this link can view it until it auto-deletes in 24
            hours.
          </p>
        </div>
      </section>

      {/* Main two-column */}
      <section className="mx-auto max-w-6xl px-6 pt-8">
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <ScoreSidebar report={report} queue={queue} reportId={reportId} />
          <div className="space-y-4">
            {/* "What the ATS sees" (B3) — client-only; renders only in the
                tab that uploaded the file (sessionStorage carry-over). */}
            <ReportAtsTextPreview reportId={reportId} />
            <FixQueue items={queue} total={report.total} reportId={reportId} />
            {/* 3B: the job the person is aiming for. Optional, closed until asked. */}
            <ReportJobTarget reportId={reportId} total={report.total} />
            {APPLICATION_PACK_ON && <ProCard id="checker_report" />}
            {/* 3C: a share that shows the score and not the CV, and the
                report as a PDF. Behind NEXT_PUBLIC_CHECKER_SHARE. */}
            {CHECKER_SHARE_ON && (
              <ShareWithoutCv
                encoded={encodeShared(report)}
                pdf={{
                  total: report.total,
                  gradeLabel: GRADE_CHIP_LABELS[report.grade],
                  madeOn: new Date().toISOString().slice(0, 10),
                  counts: {
                    pass: report.checks.filter((c) => c.status === "pass").length,
                    toFix: report.checks.filter((c) => c.status === "fail" || c.status === "partial").length,
                  },
                  groups: groups.map((g) => ({
                    title: CHECK_GROUP_LABELS[g],
                    checks: report.checks
                      .filter((c) => c.group === g)
                      .map((c) => ({ label: c.label, status: c.status, evidence: c.evidence, fix: c.fix, group: g })),
                  })),
                }}
              />
            )}
            {groups.map((g) => (
              <ChecksCard
                key={g}
                group={g}
                checks={report.checks.filter((c) => c.group === g)}
                faqs={faqsFor(g)}
              />
            ))}
            {/* Sentinel for PostReportTipJar — the tip prompt waits until
                the reader actually reaches the end of the report. */}
            <div data-report-end aria-hidden />
          </div>
        </div>
      </section>

      <HumanReviewLine />

      {/* One-tap rating + optional email, after the report has been read
          (2026-10-24). Renders nothing when switched off or already answered. */}
      <section aria-label="Rate this report" className="mx-auto max-w-6xl px-6 pt-8">
        <RatingStrip surface="post_checker" source="post_checker" variant="card" />
      </section>
      {/* The same ask for every score: it is not given the report. */}
      <div className="mx-auto max-w-6xl px-6 pt-4 empty:hidden">
        <FeedbackCard surface="checker_report" />
      </div>

      {/* Footer — subtle support link, NOT a CTA */}
      <footer className="mx-auto max-w-6xl px-6 pt-10 pb-12 text-center text-xs text-slate-500">
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-slate-700"
        >
          Built by a solo developer in Dubai
        </a>
      </footer>

      {/* Mobile sticky Fix CTA (hidden on lg+ where sidebar is visible) */}
      {/* The bottom padding makes room for the cookie banner while it shows
          (lib/consentClearance.ts); 0.75rem is p-3. */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 p-3 backdrop-blur lg:hidden"
        style={{ paddingBottom: "calc(0.75rem + var(--mmcv-consent-clear, 0px))" }}
      >
        <FixInBuilderButton reportId={reportId} total={report.total} />
      </div>

      {/* Tip jar — opens when the reader reaches the end of the report (or
          after 45s dwell). Suppressed for 90 days after a tip or dismissal,
          and once per session. NOT a blocker. */}
      <PostReportTipJar />
    </main>
  );
}
