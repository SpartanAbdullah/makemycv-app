import type { Check, CheckStatus } from "@/lib/resumeChecker/checks";

/**
 * One check of the report (checker 3A): its name, whether it passes, what
 * was found in the document and, when it does not pass, what to change.
 * Every check is drawn, passing ones included, so the count in the sidebar
 * is the list on the page.
 */
const TONE: Record<CheckStatus, { border: string; tint: string; iconBg: string; iconText: string; word: string; wordText: string }> = {
  pass: { border: "border-l-severity-good", tint: "bg-severity-good-bg/40", iconBg: "bg-severity-good-bg", iconText: "text-severity-good", word: "Passes", wordText: "text-severity-good-text" },
  partial: { border: "border-l-severity-review", tint: "bg-severity-review-bg/50", iconBg: "bg-severity-review-bg", iconText: "text-severity-review", word: "Partly", wordText: "text-severity-review-text" },
  fail: { border: "border-l-severity-error", tint: "bg-severity-error-bg/50", iconBg: "bg-severity-error-bg", iconText: "text-severity-error", word: "To fix", wordText: "text-severity-error-text" },
  waiting: { border: "border-l-slate-300", tint: "bg-paper-2", iconBg: "bg-paper-2", iconText: "text-slate-500", word: "Waiting", wordText: "text-slate-600" },
  na: { border: "border-l-slate-300", tint: "bg-paper-2", iconBg: "bg-paper-2", iconText: "text-slate-500", word: "Not checked", wordText: "text-slate-600" },
};

function StatusIcon({ status }: { status: CheckStatus }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.5, className: "h-4 w-4" } as const;
  if (status === "pass") return <svg {...common}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>;
  if (status === "fail") return <svg {...common}><path strokeLinecap="round" strokeLinejoin="round" d="M15 9l-6 6M9 9l6 6" /></svg>;
  if (status === "partial") return <svg {...common}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v5m0 3.5h.01" /></svg>;
  return <svg {...common}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12h12" /></svg>;
}

export function pointsLine(c: Pick<Check, "earned" | "max" | "status">): string {
  if (c.status === "na") return "Not scored";
  if (c.max === 0) return "No points";
  return `${c.earned} of ${c.max} ${c.max === 1 ? "point" : "points"}`;
}

export default function CheckRow({ check }: { check: Check }) {
  const tone = TONE[check.status];
  return (
    <div
      id={`check-${check.id}`}
      data-check={check.id}
      data-status={check.status}
      className={`flex gap-3 rounded-lg border border-l-4 border-line ${tone.border} ${tone.tint} px-4 py-3`}
    >
      <div className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${tone.iconBg} ${tone.iconText}`} aria-hidden>
        <StatusIcon status={check.status} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 className="text-sm font-semibold text-slate-900">{check.label}</h3>
          <span className={`text-xs font-semibold ${tone.wordText}`}>{tone.word}</span>
          {check.optional && <span className="text-xs text-slate-500">· optional</span>}
          <span className="ml-auto text-xs tabular-nums text-slate-500">{pointsLine(check)}</span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">{check.evidence}</p>
        {check.why && check.status !== "pass" && (
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{check.why}</p>
        )}
        {check.fix && (
          <p className="mt-2 rounded-md bg-paper px-3 py-2 text-sm text-slate-700">
            <span className="font-semibold text-ff-accent-dark">How to fix: </span>
            {check.fix}
          </p>
        )}
      </div>
    </div>
  );
}
