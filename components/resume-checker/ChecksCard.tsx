import type { Check, CheckGroupId } from "@/lib/resumeChecker/checks";
import { CHECK_GROUP_LABELS } from "@/lib/resumeChecker/checks";
import CheckRow from "./CheckRow";

const INTRO: Partial<Record<CheckGroupId, string>> = {
  gulf:
    "Three details a Gulf recruiter looks for before reading the rest. They are quick to add, and a CV without them is often set aside rather than asked.",
};

/**
 * One group of checks, all of them listed: what passes, what does not, and
 * what was not checked (checker 3A). The heading counts the same rows that
 * are drawn under it.
 */
export default function ChecksCard({
  group,
  checks,
  faqs = [],
}: {
  group: CheckGroupId;
  checks: Check[];
  faqs?: { q: string; a: string }[];
}) {
  if (checks.length === 0) return null;
  const scored = checks.filter((c) => c.status !== "na");
  const passing = checks.filter((c) => c.status === "pass").length;
  const earned = checks.reduce((s, c) => s + c.earned, 0);
  const max = checks.reduce((s, c) => s + c.max, 0);
  return (
    <section id={`group-${group}`} className="overflow-hidden rounded-2xl bg-paper shadow-float" aria-labelledby={`group-${group}-title`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-paper-2 px-5 py-4">
        <h2 id={`group-${group}-title`} className="font-display text-lg font-semibold text-slate-900">
          {CHECK_GROUP_LABELS[group]}
        </h2>
        <p className="text-xs font-medium text-slate-600">
          {passing} of {scored.length} {scored.length === 1 ? "check passes" : "checks pass"}
          {max > 0 && <span className="tabular-nums"> · {earned} of {max} points</span>}
        </p>
      </div>
      <div className="border-t border-line p-5">
        {INTRO[group] && <p className="mb-4 text-sm leading-relaxed text-slate-600">{INTRO[group]}</p>}
        <div className="space-y-3">
          {checks.map((c) => (
            <CheckRow key={c.id} check={c} />
          ))}
        </div>
        {faqs.length > 0 && (
          <div className="mt-6 rounded-xl border border-line bg-paper-2 p-4">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Frequently asked</h3>
            <div className="space-y-2">
              {faqs.map((faq) => (
                <details key={faq.q} className="group rounded-lg border border-line bg-paper p-3 open:border-ff-accent/40">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-medium text-slate-900 marker:hidden">
                    {faq.q}
                    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mi-cross mt-0.5 h-4 w-4 shrink-0 text-slate-400">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
