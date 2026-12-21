"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trackQueueAction, trackReportCarried } from "@/lib/analyticsEvents";
import { setFixStart } from "@/lib/fixQueueState";
import type { CheckId } from "@/lib/resumeChecker/checks";
import type { IssueCategory } from "@/lib/resumeChecker/issueCategories";

/**
 * The hand-off from a report to the builder. With `fix` (checker 3A) the
 * press names one fix of the queue: the builder imports the CV as before and
 * then opens the queue on that fix, at its field. Which fix was pressed is
 * carried in sessionStorage, not in the address, so nothing new reaches the
 * address bar or analytics' page address.
 */
export default function FixInBuilderButton({
  reportId,
  total,
  fix,
  label = "Fix in Builder",
  variant = "primary",
}: {
  reportId: string;
  total: number;
  fix?: { id: CheckId; category: IssueCategory };
  label?: string;
  variant?: "primary" | "small" | "row";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleClick = () => {
    setLoading(true);
    if (fix) {
      setFixStart(fix.id);
      trackQueueAction("opened", fix.category, "checker_report");
    }
    // The hand-off from report to builder, with the score as a band. The id
    // stays in the address only: lib/pageLocation.ts keeps `importedFrom`
    // out of everything analytics is sent.
    trackReportCarried(total);
    router.push(`/builder?importedFrom=${reportId}`);
  };

  if (variant === "row") {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        data-fix={fix?.id}
        className="group flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm font-medium text-slate-800 transition hover:bg-paper-2 disabled:opacity-70"
      >
        <span className="min-w-0">{loading ? "Opening builder…" : label}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className="h-4 w-4 flex-shrink-0 text-ff-accent-dark transition group-hover:translate-x-0.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
        </svg>
      </button>
    );
  }

  const size = variant === "small" ? "px-4 py-2.5 text-sm min-h-[44px]" : "w-full px-6 py-3.5 text-sm";
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      data-fix={fix?.id}
      className={`group flex items-center justify-center gap-2 rounded-full font-semibold text-white shadow-cta transition hover:-translate-y-0.5 hover:brightness-[1.08] hover:shadow-cta-hover disabled:translate-y-0 disabled:opacity-75 ${size}`}
      style={{
        backgroundImage: "linear-gradient(135deg, var(--ff-accent) 0%, var(--ff-accent-dark) 100%)",
      }}
    >
      {loading ? (
        "Opening builder…"
      ) : (
        <>
          {label}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className="h-4 w-4 transition group-hover:translate-x-0.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
          </svg>
        </>
      )}
    </button>
  );
}
