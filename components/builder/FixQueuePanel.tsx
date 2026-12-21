"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useCvStore } from "@/lib/store/cvStore";
import { buildChecks, buildFixQueue, type Check, type CheckId } from "@/lib/resumeChecker/checks";
import { GRADE_CHIP_LABELS } from "@/lib/scoreEngine";
import {
  FIX_FOCUS_EVENT,
  clearFieldFocus,
  closeFixQueue,
  getFixQueue,
  getServerFixQueue,
  pendingFieldFocus,
  recordFixOutcome,
  reopenFix,
  requestFieldFocus,
  subscribeFixQueue,
} from "@/lib/fixQueueState";
import { trackQueueAction, trackQueueViewed } from "@/lib/analyticsEvents";
import { isFixKind } from "@/lib/fixRewrite/shared";
import FixRewrites from "./FixRewrites";
import { AI_FIXES_ON } from "@/lib/config/aiFixes";

/**
 * The fix queue in the builder (checker 3A, 2026-12-18). It appears after a
 * checker report's CV is imported and walks the report's fixes one at a time:
 * "Fix 2 of 7", the field to go to, Done / Skip, and the score read again
 * after each one, with the before and after of every fix kept in a list.
 *
 * What it never does: change the CV, write anything for the person, or mark
 * a fix done that the score does not see. "Done" reads the CV again and says
 * so when the check reads the same as before.
 *
 * The CV is read from the store, which the forms write to a moment after a
 * keystroke; "Done" therefore leaves the field and waits for that write
 * before it reads the score.
 */
const STORE_WRITE_MS = 700;

function findField(field: string): HTMLElement | null {
  const esc = field.replace(/"/g, "");
  return (
    document.querySelector<HTMLElement>(`[name="${esc}"]`) ??
    document.querySelector<HTMLElement>(`[data-fix-field="${esc}"]`) ??
    (esc.endsWith(".") ? document.querySelector<HTMLElement>(`[name^="${esc}"]`) : null)
  );
}

export default function FixQueuePanel({
  stepId,
  onStepChange,
}: {
  stepId: string;
  onStepChange: (id: string) => void;
}) {
  const queue = useSyncExternalStore(subscribeFixQueue, getFixQueue, getServerFixQueue);
  const data = useCvStore((s) => s.data);
  const parseSignals = useCvStore((s) => s.parseSignals);
  const hydrated = useCvStore((s) => s.hydrated);
  // Details (what was found, how to fix, the history) start open where there
  // is room and folded on a phone, where the form needs the screen. The
  // panel draws nothing on the server, so reading the window here is safe.
  const [open, setOpen] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches,
  );
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<{ id: CheckId; text: string } | null>(null);
  const timer = useRef<number>(0);

  const report = useMemo(() => buildChecks(data, { mode: "builder", parseSignals }), [data, parseSignals]);
  const live = useMemo(() => buildFixQueue(report), [report]);

  const active = Boolean(queue) && hydrated && !queue!.closed;
  const count = queue?.ids.length ?? 0;

  useEffect(() => {
    if (active) trackQueueViewed("builder", count);
  }, [active, count]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Bring the requested field into view once its step has drawn it.
  useEffect(() => {
    if (!active) return;
    let tries = 0;
    let handle = 0;
    const attempt = () => {
      const field = pendingFieldFocus();
      if (!field) return;
      const el = findField(field);
      if (el) {
        clearFieldFocus();
        el.scrollIntoView({ block: "center", behavior: "auto" });
        el.focus({ preventScroll: true });
        return;
      }
      if (++tries < 25) handle = window.setTimeout(attempt, 120);
      else clearFieldFocus();
    };
    const start = () => {
      tries = 0;
      window.clearTimeout(handle);
      handle = window.setTimeout(attempt, 60);
    };
    start();
    window.addEventListener(FIX_FOCUS_EVENT, start);
    return () => {
      window.clearTimeout(handle);
      window.removeEventListener(FIX_FOCUS_EVENT, start);
    };
  }, [active, stepId]);

  if (!active || !queue) return null;

  const outcomeOf = (id: CheckId) => queue.outcomes.find((o) => o.id === id);
  const currentId = queue.ids.find((id) => !outcomeOf(id)) ?? null;
  const position = currentId ? queue.ids.indexOf(currentId) + 1 : queue.ids.length;
  const check = (id: CheckId): Check => report.checks.find((c) => c.id === id)!;
  const current = currentId ? check(currentId) : null;
  const item = currentId ? live.find((q) => q.id === currentId) : undefined;
  const before = queue.outcomes.length ? queue.outcomes[queue.outcomes.length - 1].after : queue.startTotal;
  const done = queue.outcomes.filter((o) => o.state === "done");
  const skipped = queue.outcomes.filter((o) => o.state === "skipped");
  const passesNow = current ? current.status === "pass" || current.status === "na" : false;

  const goToField = () => {
    if (!current) return;
    trackQueueAction("opened", current.category, "builder");
    setNote(null);
    // On a phone the details would cover the field that is about to be shown.
    if (!window.matchMedia("(min-width: 1024px)").matches) setOpen(false);
    if (current.target.field) requestFieldFocus(current.target.field);
    if (current.target.step !== stepId) onStepChange(current.target.step);
  };

  const markDone = () => {
    if (!current || checking) return;
    const id = current.id;
    const earnedBefore = current.earned;
    // Leave the field so the form writes to the store, then read the score.
    (document.activeElement as HTMLElement | null)?.blur?.();
    setChecking(true);
    timer.current = window.setTimeout(() => {
      const s = useCvStore.getState();
      const fresh = buildChecks(s.data, { mode: "builder", parseSignals: s.parseSignals });
      const now = fresh.checks.find((c) => c.id === id)!;
      setChecking(false);
      if (now.status === "pass" || now.status === "na" || now.earned > earnedBefore) {
        recordFixOutcome({ id, state: "done", before, after: fresh.total });
        trackQueueAction("done", now.category, "builder");
        setNote(null);
      } else {
        trackQueueAction("not_yet", now.category, "builder");
        setNote({ id, text: `Not there yet. ${now.evidence}` });
      }
    }, STORE_WRITE_MS);
  };

  const skip = () => {
    if (!current || checking) return;
    recordFixOutcome({ id: current.id, state: "skipped", before, after: report.total });
    trackQueueAction("skipped", current.category, "builder");
    setNote(null);
  };

  const worth = passesNow
    ? "This check passes now"
    : item && item.points > 0
      ? `About +${item.points} ${item.points === 1 ? "point" : "points"}: ${report.total} → about ${Math.min(100, report.total + item.points)}`
      : "No points: a screening detail";

  return (
    <section
      data-testid="fix-queue-panel"
      aria-label="Fix queue from your ATS report"
      className="flex-shrink-0 border-b border-[var(--ff-accent-ring)] bg-[var(--ff-accent-soft)] px-3 py-2 text-sm text-slate-900 sm:px-4"
    >
      {/* Always on screen: where you are, the score, and the three actions.
          The builder below keeps its own height, so this row never scrolls
          away while a field is being edited. */}
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-h-[36px] items-center gap-1.5 font-semibold text-[var(--ff-accent-dark)]"
        >
          <span data-testid="fix-queue-progress">
            {current ? `Fix ${position} of ${queue.ids.length}` : `Fix queue finished: ${done.length} of ${queue.ids.length} done`}
          </span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
          </svg>
          <span className="sr-only">{open ? "Hide details" : "Show details"}</span>
        </button>
        <span className="tabular-nums text-slate-700" data-testid="fix-queue-score">
          Score {queue.startTotal} → <strong>{report.total}</strong> · {GRADE_CHIP_LABELS[report.grade]}
        </span>
        <button
          type="button"
          onClick={closeFixQueue}
          className="ml-auto min-h-[36px] px-1 text-xs font-medium text-slate-600 underline underline-offset-2"
        >
          Close queue
        </button>
      </div>

      {current ? (
        <div className="mx-auto max-w-5xl" data-queue-current={current.id}>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h2 className="text-sm font-semibold text-slate-900">{current.label}</h2>
            {current.group === "gulf" && (
              <span className="rounded-full bg-severity-review-bg px-2 py-0.5 text-[11px] font-semibold text-severity-review-text">Gulf blocker</span>
            )}
            {current.optional && <span className="text-xs text-slate-500">optional</span>}
            <span className="text-xs tabular-nums text-slate-600">{worth}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <button type="button" onClick={goToField} className="cv-btn-primary" data-queue-go style={{ minHeight: 40, padding: "0 16px", fontSize: 13 }}>
              Take me to it
            </button>
            <button type="button" onClick={markDone} disabled={checking} className="cv-btn-secondary" data-queue-done style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }}>
              {checking ? "Reading the score…" : "Done"}
            </button>
            <button type="button" onClick={skip} disabled={checking} className="cv-btn-secondary" data-queue-skip style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }}>
              Skip
            </button>
          </div>
          {/* Room kept for the line "Done" may add, so the buttons above and
              the form below do not move when it appears. */}
          <p className="mt-1 min-h-[1.25rem] text-xs leading-5 text-severity-review-text" role="status">
            {note && note.id === current.id ? note.text : ""}
          </p>
        </div>
      ) : (
        <p className="mx-auto max-w-5xl leading-relaxed text-slate-700" data-testid="fix-queue-finished">
          You went through all {queue.ids.length} fixes: {done.length} done, {skipped.length} skipped. The score went from{" "}
          <strong className="tabular-nums">{queue.startTotal}</strong> to <strong className="tabular-nums">{report.total}</strong>.
        </p>
      )}

      {/* 3B: for a finding about wording, the person's own lines with an
          offer to reword each. Its own scroller, so a long list never pushes
          the form off the screen. Hidden with the details on a phone. */}
      {AI_FIXES_ON && open && current && isFixKind(current.id) && (
        <div className="mx-auto max-h-[38vh] max-w-5xl overflow-y-auto" data-testid="fix-queue-rewrites">
          <FixRewrites key={current.id} kind={current.id} />
        </div>
      )}

      {open && (
        <div className="mx-auto mt-1 max-h-[24vh] max-w-5xl overflow-y-auto" data-testid="fix-queue-details">
          {current && (
            <div className="rounded-xl border border-[var(--ff-accent-ring)] bg-paper p-3">
              <p className="leading-relaxed text-slate-700" aria-live="polite">{current.evidence}</p>
              {current.why && !passesNow && <p className="mt-1 leading-relaxed text-slate-600">{current.why}</p>}
              {current.fix && (
                <p className="mt-1 leading-relaxed text-slate-700">
                  <span className="font-semibold text-[var(--ff-accent-dark)]">How to fix: </span>
                  {current.fix}
                </p>
              )}
            </div>
          )}
          {queue.outcomes.length > 0 && (
            <ol className="mt-2 space-y-1" data-testid="fix-queue-history" aria-label="Fixes so far">
              {queue.outcomes.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-2 rounded-lg bg-paper/70 px-3 py-1.5 text-xs text-slate-700">
                  <span className="font-semibold">{o.state === "done" ? "Done" : "Skipped"}</span>
                  <span>{check(o.id).label}</span>
                  <span className="tabular-nums text-slate-600">
                    {o.state === "done" ? `score ${o.before} → ${o.after}` : `score stays ${o.after}`}
                  </span>
                  {o.state === "skipped" && (
                    <button type="button" onClick={() => reopenFix(o.id)} className="ml-auto min-h-[32px] font-medium text-[var(--ff-accent-dark)] underline underline-offset-2">
                      Bring back
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
