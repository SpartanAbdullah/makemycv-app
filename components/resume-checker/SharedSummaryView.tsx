"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { trackReportShare } from "@/lib/analyticsEvents";
import { CHECK_DEFS, CHECK_GROUP_LABELS, type CheckGroupId, type CheckStatus } from "@/lib/resumeChecker/checks";
import { readSharedHash, sharedCounts, type SharedSummary } from "@/lib/resumeChecker/sharedSummary";
import { GRADE_CHIP_LABELS, gradeFromTotal } from "@/lib/scoreEngine";

/**
 * What someone sees when they open a shared score (checker 3C). Everything
 * on this page comes from the link's fragment: a score and one letter per
 * check. No report is fetched and none can be: the link holds no report id.
 */
const WORD: Record<CheckStatus, string> = { pass: "Passes", partial: "Partly", fail: "Not met", na: "Not scored", waiting: "Not scored yet" };
const TONE: Record<CheckStatus, string> = {
  pass: "bg-severity-good-bg text-severity-good-text",
  partial: "bg-severity-review-bg text-severity-review-text",
  fail: "bg-severity-review-bg text-severity-review-text",
  na: "bg-paper-2 text-slate-600",
  waiting: "bg-paper-2 text-slate-600",
};
const GROUPS: CheckGroupId[] = ["gulf", "content", "sections", "atsEssentials", "design"];

export default function SharedSummaryView() {
  const [state, setState] = useState<{ ready: boolean; summary: SharedSummary | null }>({ ready: false, summary: null });

  useEffect(() => {
    const summary = readSharedHash(window.location.hash);
    trackReportShare(summary ? "shared_page_viewed" : "shared_page_invalid");
    // The address is read once, after the page is in the browser: the server never sees a fragment.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ ready: true, summary });
  }, []);

  if (!state.ready) return <p className="text-sm text-slate-600">Reading the link…</p>;

  const cta = (
    <Link
      href="/resume-checker#resume-checker-dropzone"
      className="cv-btn-primary"
      style={{ minHeight: 48, padding: "0 22px", fontSize: 15, textDecoration: "none", width: "auto", display: "inline-flex" }}
      onClick={() => trackReportShare("shared_page_check_cta")}
    >
      See what ATS sees in my CV — free
    </Link>
  );

  if (!state.summary) {
    return (
      <div data-testid="shared-invalid" className="rounded-2xl border border-line bg-paper p-6">
        <h1 className="text-xl font-semibold text-slate-900">This link does not hold a score</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">It may have been cut short when it was copied. Ask for it again, or check your own CV.</p>
        <div className="mt-4">{cta}</div>
      </div>
    );
  }

  const { summary } = state;
  const counts = sharedCounts(summary);
  return (
    <div data-testid="shared-summary" className="space-y-4">
      <div className="rounded-2xl border border-line bg-paper p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600" data-self-reported-label>Self-reported ATS score</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">
          <span data-shared-total className="tabular-nums">{summary.total}</span> out of 100 · {GRADE_CHIP_LABELS[gradeFromTotal(summary.total)]}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600" data-shared-counts>
          {counts.pass} checks pass, {counts.toFix} to fix{counts.notScored ? `, ${counts.notScored} not scored` : ""}. This page shows a score and which checks pass. It does not
          show the CV, and it cannot open it.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600" data-self-reported>
          Self-reported: everything here comes from the link itself, a score and one letter for each check. MakeMyCV stores nothing about it and cannot
          confirm it. Anyone can make a link like this with any score.
        </p>
      </div>
      {GROUPS.map((g) => (
        <section key={g} className="rounded-2xl border border-line bg-paper p-5">
          <h2 className="text-sm font-semibold text-slate-900">{CHECK_GROUP_LABELS[g]}</h2>
          <ul className="mt-2 space-y-1.5">
            {CHECK_DEFS.filter((d) => d.group === g).map((d) => (
              <li key={d.id} data-shared-check={d.id} data-status={summary.statuses[d.id]} className="flex items-center justify-between gap-3 text-sm text-slate-800">
                <span className="min-w-0">{d.label}</span>
                <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[summary.statuses[d.id]]}`}>{WORD[summary.statuses[d.id]]}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="rounded-2xl border border-[var(--ff-accent-ring)] bg-[var(--ff-accent-soft)] p-5">
        <p className="text-sm font-semibold text-slate-900">Want to know how your own CV reads?</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">Free, no sign-up, about a minute. Your report is yours: nobody sees it unless you share it.</p>
        <div className="mt-3">{cta}</div>
      </div>
    </div>
  );
}
