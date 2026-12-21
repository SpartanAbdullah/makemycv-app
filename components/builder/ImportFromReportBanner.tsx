"use client";

import { buildChecks, buildFixQueue } from "@/lib/resumeChecker/checks";
import { clearFixQueue, requestFieldFocus, startFixQueue, takeFixStart } from "@/lib/fixQueueState";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useCvStore, type ImportUndo } from "@/lib/store/cvStore";
import { hasJdCarry, takeJdCarry } from "@/lib/jdMatch/carry";
import { hasUserEnteredData } from "@/lib/utils/cvContent";
import {
  countSectionsFilled,
  mapCvToParsed,
} from "@/lib/importers/fieldMapper";
import type { CvData } from "@/lib/types/cv";
import type { ParseSignals } from "@/lib/resumeChecker/types";
import { track } from "@/lib/analytics";
import {
  importErrorMessage,
  type ImportErrorReason,
} from "@/lib/importers/importErrors";

// Same dynamic split as BuilderShell — the review screen loads only when an
// import is actually in flight.
const MappingReview = dynamic(
  () => import("../import/MappingReview").then((m) => m.MappingReview),
  { ssr: false },
);

type Phase =
  | { kind: "idle" }
  | { kind: "fetching" }
  | {
      kind: "confirm";
      imported: CvData;
      importedSignals: ParseSignals | null;
    }
  | {
      kind: "imported";
      // Four outcomes, each with its own sentence. This used to be a boolean
      // "replaced", so a successful Merge was reported as "Kept your existing
      // CV. Nothing imported." (audit 2026-11 O10) — harmless while Replace
      // was the default, wrong for most people now that Merge is.
      outcome: "replaced" | "merged" | "cancelled" | "undone";
      missingUae: boolean;
      /** This import's undo record; null when there was no CV to restore. */
      undoRecord: ImportUndo | null;
    }
  | { kind: "error"; message: string };

export default function ImportFromReportBanner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reportId = searchParams.get("importedFrom");
  const hydrated = useCvStore((s) => s.hydrated);
  const importCvVersion = useCvStore((s) => s.importCvVersion);
  const setParseSignals = useCvStore((s) => s.setParseSignals);
  const captureScoreBaseline = useCvStore((s) => s.captureScoreBaseline);
  const undoImport = useCvStore((s) => s.undoImport);
  const currentUndo = useCvStore((s) => s.importUndo);

  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const hasRunRef = useRef(false);

  // ParsedDocument view of the imported CV for MappingReview (audit UX-8).
  const parsedForReview = useMemo(
    () => (phase.kind === "confirm" ? mapCvToParsed(phase.imported) : null),
    [phase],
  );

  // Strip the query param once we've taken action.
  const stripParam = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("importedFrom");
    window.history.replaceState(null, "", url.toString());
  };

  useEffect(() => {
    if (!reportId || hasRunRef.current || !hydrated) return;
    hasRunRef.current = true;

    let cancelled = false;
    const run = async () => {
      setPhase({ kind: "fetching" });
      try {
        const res = await fetch(`/api/resume-checker/import/${reportId}`, {
          method: "POST",
        });
        if (!res.ok) {
          if (cancelled) return;
          // Reasons come from the closed set in lib/importers/importErrors.ts
          // (snake_case since 2026-10-31; before: report-expired,
          // fetch-failed, no-cv-data, network).
          const reason: ImportErrorReason =
            res.status === 404 ? "report_expired" : "report_fetch_failed";
          track("cv_import_failed", {
            file_type: "ats_report",
            error_reason: reason,
          });
          setPhase({ kind: "error", message: importErrorMessage(reason) });
          stripParam();
          return;
        }
        const payload = (await res.json()) as {
          cv?: CvData;
          parseSignals?: ParseSignals;
        };
        if (!payload.cv) {
          if (cancelled) return;
          track("cv_import_failed", {
            file_type: "ats_report",
            error_reason: "report_no_cv" satisfies ImportErrorReason,
          });
          setPhase({ kind: "error", message: importErrorMessage("report_no_cv") });
          stripParam();
          return;
        }
        if (cancelled) return;

        const importedSignals: ParseSignals | null =
          payload.parseSignals ?? null;
        // ALWAYS review (audit UX-8): the AI parser misassigns fields just
        // like the heuristic one (it falls back to the same textParser), so
        // its output goes through the same MappingReview screen instead of
        // landing in the store unreviewed.
        setPhase({
          kind: "confirm",
          imported: payload.cv,
          importedSignals,
        });
      } catch {
        if (cancelled) return;
        track("cv_import_failed", {
          file_type: "ats_report",
          error_reason: "report_network" satisfies ImportErrorReason,
        });
        setPhase({ kind: "error", message: importErrorMessage("report_network") });
        stripParam();
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // Intentionally only depends on reportId + hydrated — currentData snapshot taken once.
  }, [reportId, hydrated]);

  if (phase.kind === "idle" && !reportId) return null;

  if (phase.kind === "fetching") {
    return (
      <Banner tone="info">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-[var(--ff-accent-ring)] border-t-[var(--ff-accent)]" />
          Importing your CV from the ATS report…
        </span>
      </Banner>
    );
  }

  if (phase.kind === "confirm" && parsedForReview) {
    // The AI-parsed CV flows through the SAME field-review screen as the
    // heuristic import — per-field edit, role↔company swaps, Replace/Merge
    // choice — instead of the old blind Replace/Keep modal (audit UX-8).
    return (
      <MappingReview
        source="ATS report"
        parsed={parsedForReview}
        onConfirm={(partial, mode) => {
          // Was there a CV to lose? Only then is Undo worth offering.
          const hadCv = hasUserEnteredData(useCvStore.getState().data);
          importCvVersion(partial, mode);
          // This import's own undo record (see BuilderShell.handleImportConfirm).
          const undoRecord = hadCv ? useCvStore.getState().importUndo : null;
          setParseSignals(phase.importedSignals);
          // MUST stay after setParseSignals: the baseline has to be scored with
          // the same signals the live score uses, or the delta measures the
          // signals arriving rather than the user improving anything.
          captureScoreBaseline();
          // Checker 3A: the report's fix queue starts here, on the CV as it
          // now is in the builder (a merge can differ from the report's CV),
          // scored with the same signals. A fix pressed on the report goes
          // first and the builder opens at its field.
          const after = useCvStore.getState();
          const checks = buildChecks(after.data, { mode: "builder", parseSignals: after.parseSignals });
          const queue = buildFixQueue(checks);
          const pressed = takeFixStart();
          startFixQueue(queue.map((q) => q.id), checks.total, pressed);
          const first = pressed ? queue.find((q) => q.id === pressed) : undefined;
          // Same event and params as the file import in BuilderShell, so
          // both entry points land in one GA4 report. No CV content.
          track("cv_import", {
            file_type: "ats_report",
            merge_mode: mode,
            sections_filled: countSectionsFilled(partial),
          });
          // Say what is true of the CV now. The report's parser does read visa
          // status and notice period when the file states them, so the nudge
          // is shown only when the imported CV still lacks both.
          const personal = useCvStore.getState().data.personal;
          setPhase({
            kind: "imported",
            outcome: mode === "replace" ? "replaced" : "merged",
            missingUae: !personal.visaStatus?.trim() && !personal.availability?.trim(),
            undoRecord,
          });
          stripParam();
          // 3B: the person pasted a job ad on the report and asked to tailor
          // the CV to it. The CV is in the store now, so JD Match can open
          // with the ad in its box (it takes the ad out of sessionStorage).
          if (hasJdCarry()) {
            router.push("/jd-match");
            return;
          }
          if (first) {
            if (first.target.field) requestFieldFocus(first.target.field);
            router.push(`/builder?step=${first.target.step}`);
          }
        }}
        onCancel={() => {
          takeFixStart();
          takeJdCarry();
          setPhase({ kind: "imported", outcome: "cancelled", missingUae: false, undoRecord: null });
          stripParam();
        }}
      />
    );
  }

  if (phase.kind === "imported") {
    const { outcome, undoRecord } = phase;
    // Offered only while this import is still the latest one: a later import
    // owns the undo slot, and undoing "the last import" from here would then
    // undo the wrong thing.
    const canUndo = undoRecord !== null && currentUndo === undoRecord;
    return (
      <Banner tone="success" dismissible onDismiss={() => setPhase({ kind: "idle" })}>
        <span>
          {outcome === "cancelled" && "Kept your existing CV. Nothing imported."}
          {outcome === "undone" && "Import undone. Your CV is back as it was."}
          {outcome === "replaced" && "Imported from your ATS report."}
          {outcome === "merged" && "Added your ATS report to your current CV."}
          {(outcome === "replaced" || outcome === "merged") && phase.missingUae && (
            <>
              {" "}
              It did not state a visa status or notice period —{" "}
              <button
                type="button"
                onClick={() => router.push("/builder?step=uaeEssentials")}
                className="font-semibold underline underline-offset-2"
              >
                add them now →
              </button>
            </>
          )}
          {canUndo && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => {
                  if (undoImport()) {
                    // The queue was made from the imported CV: it goes with it.
                    clearFixQueue();
                    setPhase({ kind: "imported", outcome: "undone", missingUae: false, undoRecord: null });
                  }
                }}
                className="font-semibold underline underline-offset-2"
              >
                Undo import
              </button>
            </>
          )}
        </span>
      </Banner>
    );
  }

  if (phase.kind === "error") {
    return (
      <Banner tone="error" dismissible onDismiss={() => setPhase({ kind: "idle" })}>
        {phase.message}
      </Banner>
    );
  }

  return null;
}

function Banner({
  tone,
  children,
  dismissible,
  onDismiss,
}: {
  tone: "info" | "success" | "error";
  children: React.ReactNode;
  dismissible?: boolean;
  onDismiss?: () => void;
}) {
  // Success shares the ff-accent tokens with info — one green, not two.
  // The states never coexist and stay distinguished by spinner vs
  // dismissible content.
  const toneClass =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-900"
      : "border-[var(--ff-accent-ring)] bg-[var(--ff-accent-soft)] text-[var(--ff-accent-dark)]";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-center justify-between gap-3 border ${toneClass} px-4 py-2.5 text-sm`}
    >
      <div>{children}</div>
      {dismissible && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-my-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-current opacity-60 hover:bg-black/5 hover:opacity-100"
        >
          ✕
        </button>
      )}
    </div>
  );
}

// (The old blind Replace/Keep Modal was removed in the 2026-06 wave-3 work —
// the confirm phase now renders MappingReview instead.)
