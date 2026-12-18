import type { ChecksReport, CheckGroupId, QueueItem } from "@/lib/resumeChecker/checks";
import { CHECK_GROUP_LABELS } from "@/lib/resumeChecker/checks";
import FixInBuilderButton from "./FixInBuilderButton";
import ScoreRing from "./ScoreRing";

const GROUPS: CheckGroupId[] = ["gulf", "content", "sections", "atsEssentials", "design"];

/**
 * The report's side panel (rebuilt for checker 3A). The three counts are
 * counts of the checks listed on the page, so each "passes" has a name
 * beside it; the top fixes are buttons that open the builder on that fix.
 */
export default function ScoreSidebar({
  report,
  queue,
  reportId,
}: {
  report: ChecksReport;
  queue: QueueItem[];
  reportId: string;
}) {
  const { pass, improve, waiting, na } = report.counts;
  const top = queue.slice(0, 3);
  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <div className="rounded-2xl bg-paper p-6 shadow-float">
        <div className="flex flex-col items-center">
          <ScoreRing score={report.total} grade={report.grade} />
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2" data-testid="check-counts">
          <Chip count={improve} tone="review" label="to fix" />
          <Chip count={pass} tone="good" label={pass === 1 ? "passes" : "pass"} />
          {waiting + na > 0 && <Chip count={waiting + na} tone="none" label="not scored yet" />}
        </div>
        <p className="mt-2 text-center text-[11px] leading-relaxed text-slate-500">
          {report.checks.length} checks, each listed on this page with what was found.
        </p>

        {top.length > 0 && (
          <div className="mt-5 border-t border-line pt-4" data-testid="top-fixes">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {top.length === 1 ? "Top fix" : `Top ${top.length} fixes`}
            </div>
            {top.map((item, i) => (
              <FixInBuilderButton
                key={item.id}
                reportId={reportId}
                total={report.total}
                fix={{ id: item.id, category: item.category }}
                label={`${i + 1}. ${item.label}${item.points > 0 ? ` (about +${item.points})` : ""}`}
                variant="row"
              />
            ))}
            {queue.length > top.length && (
              <a href="#fix-queue" className="mt-1 block px-2 text-xs font-medium text-ff-accent-dark underline underline-offset-2">
                See all {queue.length} fixes in order
              </a>
            )}
          </div>
        )}

        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Breakdown</div>
          <ul className="space-y-0.5">
            {GROUPS.map((g) => {
              const rows = report.checks.filter((c) => c.group === g);
              const scored = rows.filter((c) => c.status !== "na");
              const passing = rows.filter((c) => c.status === "pass").length;
              return (
                <li key={g}>
                  <a href={`#group-${g}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm transition hover:bg-paper-2">
                    <span className="font-medium text-slate-800">{CHECK_GROUP_LABELS[g]}</span>
                    <span className="tabular-nums text-slate-600">{passing} of {scored.length} pass</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-5 border-t border-line pt-5">
          <FixInBuilderButton reportId={reportId} total={report.total} />
          <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">
            Report and builder are both free. No sign-up.
          </p>
        </div>
      </div>
    </aside>
  );
}

function Chip({ count, tone, label }: { count: number; tone: "good" | "review" | "none"; label: string }) {
  const toneClass =
    count === 0 || tone === "none"
      ? "bg-paper-2 text-slate-600"
      : tone === "review"
        ? "bg-severity-review-bg text-severity-review-text"
        : "bg-severity-good-bg text-severity-good-text";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${toneClass}`}>
      <span className="tabular-nums">{count}</span> {label}
    </span>
  );
}
