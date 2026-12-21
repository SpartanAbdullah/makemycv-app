"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useJdMatch } from "@/hooks/useJdMatch";
import { buildHeatmap } from "@/lib/jdMatch/heatmap";
import { matchRequirementsToCv } from "@/lib/jdMatch/match";
import { roleWords } from "@/lib/jdMatch/roleWords";
import { stashJdCarry } from "@/lib/jdMatch/carry";
import { JD_MIN_TEXT } from "@/lib/jdMatch/types";
import { track } from "@/lib/analytics";
import { trackReportCarried } from "@/lib/analyticsEvents";
import type { CvData } from "@/lib/types/cv";

/**
 * The job the person is aiming for, on their report (checker 3B, 2026-12-20).
 *
 * Two optional boxes. A job title: which of its words the CV's headline and
 * job titles show (worked out in the browser, nothing sent). A job ad: the ad
 * comes back with the words the CV shows and the words it does not, marked in
 * the ad's own text. Only the ad is sent to be read, as on JD Match; the CV is
 * compared in the browser.
 *
 * It never promises a higher score or a number, never lists a place as a skill
 * (lib/jdMatch/locations.ts) and never tells the person to add anything: a
 * word the CV does not show may simply not be true of them. "Tailor my CV to
 * this job" carries the ad to JD Match, where each change is reviewed.
 */
export default function ReportJobTarget({ reportId, total }: { reportId: string; total: number }) {
  const router = useRouter();
  const jd = useJdMatch();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("");
  const [jobText, setJobText] = useState("");
  const [analysed, setAnalysed] = useState("");
  const [cv, setCv] = useState<CvData | null>(null);
  const [cvFailed, setCvFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // The report's own CV, fetched the way the builder's import fetches it, the
  // first time it is needed. It is the person's own report, read back to them.
  const loadCv = async (): Promise<CvData | null> => {
    if (cv) return cv;
    try {
      const res = await fetch(`/api/resume-checker/import/${reportId}`, { method: "POST" });
      const data = res.ok ? ((await res.json().catch(() => null)) as { cv?: CvData } | null) : null;
      if (data?.cv) {
        setCv(data.cv);
        return data.cv;
      }
    } catch {
      /* said below */
    }
    setCvFailed(true);
    return null;
  };

  const result = useMemo(() => (cv && jd.requirements ? matchRequirementsToCv(jd.requirements, cv) : null), [cv, jd.requirements]);
  const heat = useMemo(() => (result ? buildHeatmap(analysed, result.terms) : null), [result, analysed]);
  const words = useMemo(() => (cv && role.trim() ? roleWords(role, cv) : []), [cv, role]);
  const tooShort = jobText.trim().length > 0 && jobText.trim().length < JD_MIN_TEXT;

  const check = async () => {
    const ready = await loadCv();
    if (!ready) return;
    const text = jobText.trim();
    if (text.length >= JD_MIN_TEXT) {
      setAnalysed(text);
      await jd.run(text);
    }
  };

  const tailor = () => {
    setLeaving(true);
    stashJdCarry(analysed || jobText.trim());
    track("cta_click", { cta_id: "report_tailor_to_job", cta_location: "checker_report" });
    trackReportCarried(total);
    router.push(`/builder?importedFrom=${reportId}`);
  };

  const missing = result ? result.terms.filter((t) => !t.matched) : [];
  const matched = result ? result.terms.filter((t) => t.matched) : [];

  return (
    <section data-testid="report-job-target" className="rounded-2xl border border-line bg-paper p-5 shadow-sm">
      <button
        type="button"
        onClick={() => {
          if (!open) track("cta_click", { cta_id: "report_job_target_open", cta_location: "checker_report" });
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block text-base font-semibold text-slate-900">Applying for a particular job?</span>
          <span className="block text-sm text-slate-600">See which of the job&apos;s words your CV shows. Optional.</span>
        </span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={`h-5 w-5 flex-shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="target-role" className="block text-sm font-medium text-slate-800">
              Job title you are aiming for <span className="font-normal text-slate-500">optional</span>
            </label>
            <input
              id="target-role"
              className="cv-input mt-1"
              placeholder="e.g. Site Engineer"
              maxLength={80}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="target-jd" className="block text-sm font-medium text-slate-800">
              The job ad <span className="font-normal text-slate-500">optional</span>
            </label>
            <textarea
              id="target-jd"
              className="cv-input cv-textarea mt-1"
              rows={5}
              placeholder="Paste the text of the job ad here"
              maxLength={12000}
              value={jobText}
              onChange={(e) => setJobText(e.target.value)}
              aria-describedby="target-jd-note"
            />
            <p id="target-jd-note" className="mt-1 min-h-[1.25rem] text-xs leading-5 text-slate-600">
              {tooShort
                ? "That is too short to read as a job ad. Paste the whole ad."
                : "Only the ad's text is sent to be read by AI, and it is not kept. Your CV is compared here, on this page."}
            </p>
          </div>
          <button
            type="button"
            onClick={check}
            disabled={jd.isLoading || (!role.trim() && jobText.trim().length < JD_MIN_TEXT)}
            className="cv-btn-primary"
            data-target-check
            style={{ minHeight: 44, padding: "0 18px", fontSize: 14 }}
          >
            {jd.isLoading ? "Reading the ad…" : "Compare with my CV"}
          </button>

          <div role="status" className="text-sm leading-relaxed">
            {cvFailed && <p className="text-severity-review-text">This report&apos;s CV could not be read back. The report may have expired: check your CV again to compare it with a job.</p>}
            {jd.error && (
              <p className="text-severity-review-text" data-target-error={jd.error.code}>
                {jd.error.message} Your report is unchanged.
              </p>
            )}
          </div>

          {words.length > 0 && (
            <div data-testid="target-role-words" className="rounded-xl border border-line bg-paper-2 p-3 text-sm leading-relaxed text-slate-700">
              <p className="font-semibold text-slate-900">The job title in your CV</p>
              {words.some((w) => w.where === "title") && (
                <p>In your headline or job titles: {words.filter((w) => w.where === "title").map((w) => w.word).join(", ")}.</p>
              )}
              {words.some((w) => w.where === "elsewhere") && (
                <p>In your CV, but not in the headline or a job title: {words.filter((w) => w.where === "elsewhere").map((w) => w.word).join(", ")}.</p>
              )}
              {words.some((w) => w.where === "nowhere") && (
                <p>Not found anywhere in your CV: {words.filter((w) => w.where === "nowhere").map((w) => w.word).join(", ")}.</p>
              )}
              <p className="mt-1 text-xs text-slate-500">Recruiters search by job title. Use a title only if it is a true description of your work.</p>
            </div>
          )}

          {result && heat && (
            <div data-testid="target-heatmap" className="rounded-xl border border-line bg-paper-2 p-3">
              <p className="text-sm font-semibold text-slate-900">
                Your CV shows {matched.length} of the {result.terms.length} things this ad asks for
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                <span className="rounded bg-[var(--ff-accent-soft)] px-1 font-medium text-[var(--ff-accent-dark)]">Shown in your CV</span>{" "}
                <span className="rounded bg-severity-review-bg px-1 font-medium text-severity-review-text underline decoration-dotted">Not found in your CV</span>{" "}
                A word that is not found may simply not be true for you: add only what is. Places are not counted.
              </p>
              <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper p-3 text-sm leading-relaxed text-slate-800" data-testid="target-heatmap-text">
                {heat.segments.map((s, i) =>
                  s.status ? (
                    <mark
                      key={i}
                      data-heat={s.status}
                      className={
                        s.status === "matched"
                          ? "rounded bg-[var(--ff-accent-soft)] px-0.5 text-[var(--ff-accent-dark)]"
                          : "rounded bg-severity-review-bg px-0.5 text-severity-review-text underline decoration-dotted"
                      }
                    >
                      {s.text}
                      <span className="sr-only">{s.status === "matched" ? " (shown in your CV)" : " (not found in your CV)"}</span>
                    </mark>
                  ) : (
                    <span key={i}>{s.text}</span>
                  ),
                )}
              </p>
              {missing.length > 0 && (
                <p className="mt-2 text-sm leading-relaxed text-slate-700" data-testid="target-missing">
                  <span className="font-semibold">Not found in your CV:</span> {missing.map((t) => t.term).join(", ")}.
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={tailor} disabled={leaving} className="cv-btn-primary" data-target-tailor style={{ minHeight: 44, padding: "0 18px", fontSize: 14 }}>
                  {leaving ? "Opening…" : "Tailor my CV to this job"}
                </button>
                <p className="min-w-0 flex-1 text-xs leading-relaxed text-slate-600">
                  Your CV opens in the builder for you to review, then the ad is waiting in JD Match. Every change is shown before it is kept, and Undo puts your CV back
                  exactly.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
