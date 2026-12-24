// Static mockup that previews the upcoming ATS report on the upload page.
// Pure JSX, no interactivity, no real data. "Aisha K." is a placeholder.

import { Logo } from "../Logo";

import { SAMPLE_GROUPS, SAMPLE_LABEL, SAMPLE_SCORE } from "@/lib/resumeChecker/sample";

const EXAMPLE_SCORE = SAMPLE_SCORE;
const RADIUS = 40;
const STROKE = 8;
const CIRC = 2 * Math.PI * RADIUS;
const DASH = (EXAMPLE_SCORE / 100) * CIRC;

const PASSING = SAMPLE_GROUPS.reduce((n, g) => n + g.pass, 0);
const TO_FIX = SAMPLE_GROUPS.reduce((n, g) => n + (g.of - g.pass), 0);

export default function ExampleReportPreview() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-paper shadow-float">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-line bg-paper-2 px-5 py-3 max-[359px]:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex min-w-0 items-center gap-2">
            <Logo variant="mark" height={22} href={null} />
            <span className="text-xs font-semibold text-slate-900 max-[359px]:text-[11px]">makemycv.ae · ATS Checker</span>
          </span>
          <span className="whitespace-nowrap rounded-full border border-severity-review/40 bg-severity-review/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-severity-review-text">
            Example report
          </span>
        </div>
        <div className="shrink-0 rounded-md border border-line bg-paper px-2 py-1 text-[10px] font-medium text-slate-500">
          Share
        </div>
      </div>

      {/* Body */}
      <div className="px-6 py-6">
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Example: Marketing Manager CV
        </div>

        <div className="mt-4 flex items-center gap-5">
          {/* Score ring */}
          <div className="relative h-[100px] w-[100px] flex-shrink-0" aria-hidden>
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke="var(--line)"
                strokeWidth={STROKE}
              />
              {/* Grade hues are semantic (green/amber/red), matching the real
                  report's ScoreRing — an 82 is "good", so the ring is green. */}
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke="var(--severity-good)"
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={`${DASH} ${CIRC}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-2xl font-bold tabular-nums text-slate-900 leading-none">
                {EXAMPLE_SCORE}
              </div>
              <div className="text-[10px] text-slate-500">/100</div>
            </div>
          </div>

          <div className="min-w-0">
            {/* Mirrors ScoreRing's real grade pill exactly (geometry + 12%
                color-mix tint) so the preview matches what the report shows. */}
            <div
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider"
              style={{
                color: "var(--severity-good-text)",
                background: "color-mix(in oklab, var(--severity-good) 12%, transparent)",
              }}
            >
              {SAMPLE_LABEL}
            </div>
            <div className="mt-2 text-sm text-slate-600">
              Five fixes in the queue, in order, each with what it is worth.
            </div>
          </div>
        </div>

        {/* Count chips: the report's own two words */}
        <div className="mt-5 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-severity-review-bg px-2.5 py-1 text-xs font-medium text-severity-review-text">
            {TO_FIX} to fix
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-severity-good-bg px-2.5 py-1 text-xs font-medium text-severity-good-text">
            {PASSING} pass
          </span>
        </div>

        {/* Group rows, as the report lists them */}
        <div className="mt-5 space-y-2.5">
          {SAMPLE_GROUPS.map((g) => (
            <div key={g.name} className="flex items-center gap-3">
              <div className="w-36 flex-shrink-0 text-xs font-medium text-slate-700">
                {g.name}
              </div>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                <div
                  className={`h-full rounded-full ${g.pass === g.of ? "bg-severity-good" : "bg-severity-review"}`}
                  style={{ width: `${Math.round((g.pass / g.of) * 100)}%` }}
                />
              </div>
              <div className="w-14 flex-shrink-0 text-right text-xs font-semibold tabular-nums text-slate-900">
                {g.pass} of {g.of}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fade overlay teaser */}
      <div className="relative h-20">
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-paper/85 to-paper" aria-hidden />
        <div className="absolute inset-x-0 bottom-3 text-balance px-5 text-center text-xs font-medium text-slate-500">
          + every check with what was found, and a fix queue
        </div>
      </div>
    </div>
  );
}
