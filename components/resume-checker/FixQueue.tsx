"use client";

import { useEffect, useRef } from "react";
import { trackQueueViewed } from "@/lib/analyticsEvents";
import type { QueueItem } from "@/lib/resumeChecker/checks";
import FixInBuilderButton from "./FixInBuilderButton";

/**
 * The report's fix queue (checker 3A): the checks that do not pass, in the
 * order to fix them, each with what it is worth and the score after it. A
 * card's button opens the builder on that fix. Done / Skip and the re-score
 * happen there, where the CV can be edited (components/builder/FixQueuePanel).
 */
export default function FixQueue({
  items,
  total,
  reportId,
}: {
  items: QueueItem[];
  total: number;
  reportId: string;
}) {
  const ref = useRef<HTMLElement>(null);

  // `fix_queue_viewed` when the list is actually on screen, once per tab.
  useEffect(() => {
    const el = ref.current;
    if (!el || items.length === 0) return;
    if (typeof IntersectionObserver === "undefined") {
      trackQueueViewed("checker_report", items.length);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        trackQueueViewed("checker_report", items.length);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [items.length]);

  if (items.length === 0) {
    return (
      <section ref={ref} id="fix-queue" className="rounded-2xl bg-paper p-5 shadow-float">
        <h2 className="font-display text-lg font-semibold text-slate-900">Nothing to fix</h2>
        <p className="mt-1 text-sm text-slate-600">Every check that applies to this CV passes. The full list is below.</p>
      </section>
    );
  }

  const last = items[items.length - 1].projected;
  return (
    <section ref={ref} id="fix-queue" data-testid="fix-queue" className="overflow-hidden rounded-2xl bg-paper shadow-float" aria-labelledby="fix-queue-title">
      <div className="bg-paper-2 px-5 py-4">
        <h2 id="fix-queue-title" className="font-display text-lg font-semibold text-slate-900">
          Your fix queue: {items.length} {items.length === 1 ? "fix" : "fixes"}, in order
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Gulf blockers first, then the fixes worth the most points. The score is now{" "}
          <span className="font-semibold tabular-nums text-slate-900">{total}</span> and would be about{" "}
          <span className="font-semibold tabular-nums text-slate-900">{last}</span> with every fix done. Points are
          estimates from the scoring rules; the builder reads the score again after each fix.
        </p>
      </div>
      <ol className="divide-y divide-line border-t border-line">
        {items.map((item, i) => (
          <li key={item.id} data-queue-item={item.id} className="p-5">
            <div className="flex gap-3">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-ff-accent-soft text-xs font-bold tabular-nums text-ff-accent-dark" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    <span className="sr-only">Fix {i + 1} of {items.length}: </span>
                    {item.label}
                  </h3>
                  {item.group === "gulf" && <span className="rounded-full bg-severity-review-bg px-2 py-0.5 text-[11px] font-semibold text-severity-review-text">Gulf blocker</span>}
                  {item.optional && <span className="text-xs text-slate-500">optional</span>}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{item.evidence}</p>
                {item.why && <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.why}</p>}
                {item.fix && <p className="mt-1.5 text-sm leading-relaxed text-slate-700"><span className="font-semibold text-ff-accent-dark">How to fix: </span>{item.fix}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <FixInBuilderButton
                    reportId={reportId}
                    total={total}
                    fix={{ id: item.id, category: item.category }}
                    label="Fix this in the builder"
                    variant="small"
                  />
                  <p className="text-xs tabular-nums text-slate-600" data-queue-points>
                    {item.points > 0 ? `About +${item.points} ${item.points === 1 ? "point" : "points"}` : "No points: a screening detail"}
                    {" · "}score after this fix: about {item.projected}
                  </p>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
