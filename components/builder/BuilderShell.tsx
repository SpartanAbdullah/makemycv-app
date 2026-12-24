"use client";

import {
  createContext,
  useContext,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import type { StepStatus } from "./Stepper";
import { StepBeads } from "./StepBeads";
import { UAEDot } from "./UAEDot";
import { Icon } from "./Icon";
import { builderSteps } from "../../lib/utils/steps";
import { getStepCompletion } from "../../lib/utils/stepValidation";
import {
  getFirstIncompleteSection,
  getMissingItems,
  getSectionMissing,
  getUnfilledBlanks,
  sectionHasContent,
} from "../../lib/validation/cvRequirements";
import { Toaster } from "../ui/Toaster";
import { CarryIntake } from "./CarryIntake";
import { ProcessSteps } from "../ui/ProcessSteps";
import { ExportGateDialog } from "./ExportGateDialog";
import { bindCvStorage, useCvStore } from "../../lib/store/cvStore";
import { useUiStore } from "../../lib/store/uiStore";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { takeJdReturn } from "../../lib/jdMatch/returnToMatch";
import { PreviewPanel } from "../preview/PreviewPanel";
import {
  DOCX_TIMEOUT_COPY,
  DOCX_TIMEOUT_MS,
  MAPPING_EMPTY_LETTER_COPY,
  PDF_TIMEOUT_MS,
  SLOW_READ_HINT_MS,
  gateImportFile,
  importFileType,
  toImportParseError,
  withDeadline,
  type ImportErrorReason,
} from "../../lib/importers/importErrors";
import {
  countSectionsFilled,
  hasUsableContent,
  mapParsedToCv,
  mappingEmptyMessage,
} from "../../lib/importers/fieldMapper";
import type { ParsedDocument } from "../../lib/importers/adapter";

// Code-split the rare paths out of /builder's first paint (audit PERF-6):
// MappingReview (743 lines) renders only mid-import, and the adapters pull
// the 816-line heuristic textParser eagerly when imported statically.
const MappingReview = dynamic(
  () => import("../import/MappingReview").then((m) => m.MappingReview),
  { ssr: false },
);
import type { CvData } from "../../lib/types/cv";
import { templates, getTemplateById, settingsForTemplate } from "../../lib/templates";
import { downloadCV } from "../../hooks/useDownloadCV";
import { SegmentedViewToggle } from "../ui/SegmentedViewToggle";
import { BuilderViewContext } from "./BuilderViewContext";
import { exportToDocx } from "../../lib/utils/docxExport";
import { track, trackOncePerSession } from "../../lib/analytics";
import { trackBuilderStart, trackFix, trackStep1Action } from "../../lib/analyticsEvents";
import { captureArrival, readEntryPath, resolveEntryPath } from "../../lib/entryPath";
import {
  emailPromptSeen,
  exportGatePlan,
  markEmailPromptSeen,
  withoutEmailEmpty,
} from "../../lib/emailPrompt";
import { downloadCvBackup } from "../../lib/utils/download";
import { hasUserEnteredData } from "../../lib/utils/cvContent";
import { computeScore } from "../../lib/scoreEngine";
import type { ScoreReport } from "../../lib/resumeChecker/types";
import { ScoreChip } from "./ScoreChip";
import { scoreReadiness, type ScoreReadiness } from "../../lib/scoreReadiness";
import { Logo } from "../Logo";
import { BuilderMemberLink } from "../nav/BuilderMemberLink";
import { DownloadSupportCard } from "./DownloadSupportCard";
import { canAskAfterExport } from "../feedback/RatingStrip";
import type { ExportAsk, ExportSentence } from "../../lib/exportAsks";
import { recordCvExport, recordCvExportStarted } from "../../lib/exportRecord";
import { CookieSettingsLink } from "../consent/CookieSettingsLink";
import { SUPPORT_URL } from "../../lib/config/support";
import { PRO_ACCOUNTS_ON } from "../../lib/config/proAccounts";
import { DESCRIBE_CV_ON } from "../../lib/config/describeCv";
type ImportContextValue = {
  /** Opens a PDF/DOCX picker; format is routed by file extension. */
  handleImport: () => void;
  /** Opens "Describe yourself in your own words" (NEXT_PUBLIC_DESCRIBE_CV). */
  handleDescribe: () => void;
};

// The description dialog loads on first use, like MappingReview.
const DescribeDialog = dynamic(
  () => import("./DescribeDialog").then((m) => m.DescribeDialog),
  { ssr: false },
);

/** What the review screen calls a draft made from typed text: "Import from your description". */
const DESCRIBE_SOURCE = "your description";

const ImportContext = createContext<ImportContextValue | null>(null);

export const useImport = () => {
  const ctx = useContext(ImportContext);
  if (!ctx) throw new Error("useImport must be used inside BuilderShell");
  return ctx;
};

// Shared score report (audit PERF-3): BuilderShell computes the engine
// report once per (deferred) data commit for the TopBar chip; ReviewStep
// consumes the same report instead of running the 1,200-line engine a
// second time per commit.
const ScoreReportContext = createContext<ScoreReport | null>(null);

export const useSharedScoreReport = () => useContext(ScoreReportContext);
// Whether the score's number is drawn yet (guided start, lib/scoreReadiness.ts):
// the top bar and the Review step must agree, so they read one value.
const ScoreReadinessContext = createContext<ScoreReadiness | null>(null);
export const useSharedScoreReadiness = () => useContext(ScoreReadinessContext);

// Guarded download (founder feedback round, B6): every export — TopBar,
// ReviewStep actions, TemplatePreviewModal, PDF or DOCX — must flow through
// the ExportGateDialog check. ReviewStep previously called downloadCV
// directly and bypassed the gate.
export type ExportKind = "pdf" | "docx" | "json";

const EXPORT_COPY: Record<ExportKind, { success: string; error: string }> = {
  pdf: {
    success: "Your PDF downloaded — check your Downloads folder.",
    error: "Couldn't make the PDF. Try again or download the Word file.",
  },
  docx: {
    // The Word file has one plain layout whatever template is chosen
    // (detail sweep F01): say so when it lands, not only beside the button.
    success:
      "Your Word file is in your Downloads folder. It is a plain, editable layout, not the template's design.",
    error: "Couldn't make the Word file. Try again or download the PDF.",
  },
  json: {
    success: "Backup saved — keep the .json file to restore this CV later.",
    error: "Couldn't save the backup file. Try again.",
  },
};
type DownloadContextValue = {
  requestDownload: (kind: ExportKind) => void | Promise<void>;
  isDownloading: boolean;
  /** The last try failed and its error bar is up: nothing asks how it went. */
  failed: boolean;
};
const DownloadContext = createContext<DownloadContextValue | null>(null);

/** Null outside BuilderShell (e.g. isolated component tests) — callers
 *  should fall back to a direct export in that case. */
export const useGuardedDownload = () => useContext(DownloadContext);

type ImportState =
  | { phase: "idle" }
  | {
      phase: "parsing";
      source: string;
      startedAt: number;
      /** The PDF has no text layer and is being read by OCR (flag
       *  NEXT_PUBLIC_OCR_IMPORT). `page` is set once a page is being read. */
      scan?: { page?: number; pages?: number };
    }
  | { phase: "review"; source: string; parsed: ParsedDocument };

/* ─── Fullscreen preview overlay (mobile + below xl) ───────── */
const PreviewOverlay = ({ onClose }: { onClose: () => void }) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  // Keep the latest onClose without re-running the mount effect (the parent
  // re-renders on every keystroke; the inline closure changes each time).
  // Assigned in an effect, not during render: mutating a ref while rendering
  // is unsafe under concurrent rendering, where React may render a component
  // without committing it — the ref would then hold a callback from a render
  // that never happened.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    // Dialog semantics: focus moves in on open, Escape closes, and focus
    // returns to the opener on close (the overlay previously trapped
    // keyboard users with a mouse-only Close button).
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CV preview"
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(11,15,12,0.78)",
        zIndex: 60,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        overflowY: "auto",
        padding: "32px 16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 794,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
          color: "white",
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 600, fontFamily: "var(--font-display)" }}>
          Live preview
        </span>
        <button
          type="button"
          ref={closeBtnRef}
          onClick={onClose}
          style={{
            background: "rgba(255,255,255,0.10)",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: 999,
            padding: "12px 18px",
            color: "white",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Close
        </button>
      </div>
      <div
        style={{
          width: 794,
          maxWidth: "100%",
          minHeight: 1123,
          backgroundColor: "white",
          boxShadow: "0 25px 60px rgba(0,0,0,0.5)",
          borderRadius: 6,
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <PreviewPanel sticky={false} />
      </div>
    </div>
  );
};

/* ─── TopBar — 64px, logo + score chip + actions ───────────── */
const TopBar = ({
  saveError,
  scoreReport,
  scoreReadiness: readiness,
  scoreDelta,
  onTemplates,
  onDownload,
  isDownloading,
}: {
  saveError: boolean;
  scoreReport: ScoreReport;
  /** Whether the number is drawn yet (lib/scoreReadiness.ts). */
  scoreReadiness: ScoreReadiness;
  /** Points gained/lost since import. undefined = no baseline, pill hidden. */
  scoreDelta?: number;
  onTemplates: () => void;
  onDownload: () => void;
  isDownloading: boolean;
}) => {
  return (
    <div
      style={{
        height: "var(--topbar-h)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 28px",
        background: "var(--ff-card)",
        borderBottom: "1px solid var(--ff-line)",
        flexShrink: 0,
        position: "relative",
        zIndex: 10,
      }}
    >
      {/* Left — logo + auto-save chip */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
        <Logo variant="horizontal" height={32} />
        {saveError && (
          // Save failures must be loud on EVERY viewport. (The happy-path
          // "<name> · saved on this device" label that used to sit here was
          // dropped 2026-10-24 — founder: it was noise, and the room is
          // better spent on the score chip and actions. The privacy promise
          // still appears in the form footer.)
          <span
            role="status"
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 11,
              fontWeight: 600,
              color: "var(--ff-red)",
              background: "var(--ff-red-soft)",
              border: "1px solid var(--ff-red-line)",
              borderRadius: 999,
              padding: "4px 10px",
              letterSpacing: "0.04em",
              whiteSpace: "nowrap",
            }}
          >
            Not saved — storage full
          </span>
        )}
      </div>

      {/* Right — score chip + JD match + templates + download */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
        <ScoreChip report={scoreReport} delta={scoreDelta} readiness={readiness} />
        {/* The way to the dashboard, for a signed-in person, when there is a
            dashboard (2026-12-22). A plain link: no balance, no credits
            wording, and no credits code behind it. A MakeMyCV Pro member has
            their crown in its place. Nothing is drawn for a visitor or while
            the dashboard is switched off. */}
        <BuilderMemberLink />
        {/* Free CV-vs-job diagnosis. Icon-only on phones from 400px
            (2026-11-21): it used to be hidden below lg, so a phone user met
            it only on the last step. Below 400px there is no room beside the
            score chip and Download, and the Review step still carries it. */}
        <Link
          href="/jd-match"
          aria-label="Match to a job"
          className="hidden min-[400px]:inline-flex cv-top-btn cv-top-btn-secondary"
        >
          <Icon name="lightbulb" size={13} />
          {/* Label spans collapse to icon-only when the left column is
              narrow (see the @container rule in the shell's style block). */}
          <span className="cv-top-btn-label hidden lg:inline">Match to a job</span>
        </Link>
        <button
          type="button"
          onClick={onTemplates}
          aria-label="All templates"
          className="hidden min-[360px]:inline-flex cv-top-btn cv-top-btn-secondary"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <span className="cv-top-btn-label hidden sm:inline">All templates</span>
        </button>
        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          className="inline-flex cv-top-btn cv-top-btn-primary"
        >
          {isDownloading ? (
            <>
              <span
                style={{
                  width: 13,
                  height: 13,
                  border: "2px solid rgba(255,255,255,0.4)",
                  borderTopColor: "white",
                  borderRadius: "50%",
                  display: "inline-block",
                  animation: "spin 1s linear infinite",
                }}
              />
              Preparing…
            </>
          ) : (
            <>
              <Icon name="download" size={13} />
              Download
            </>
          )}
        </button>
      </div>
    </div>
  );
};

/* ─── Right preview column (xl+ only) ─────────────────────── */
/* Founder request 2026-10-24: the CV owns the whole right-hand column —
 * from the top of the window to the bottom and out to the right edge —
 * and the full page is visible at once. The column is sized to A4's
 * aspect from the viewport height (--preview-col-w in the shell's style
 * block), so a one-page CV fills it exactly with no gutter on any side;
 * longer CVs scroll inside it. The template cycler and Fullscreen sit in a
 * toolbar that slides down from the top on hover / keyboard focus, so
 * nothing covers the sheet while the user is reading it. The old drawer
 * (absolute inside MAIN AREA, 24px insets, fixed footer, fit toggle) is
 * gone: with an A4-shaped column "fit width" and "fit page" are the same
 * scale, so there is nothing left to toggle. */
const A4_W = 794;
const A4_H = 1123;

const PreviewColumn = ({
  templateId,
  onPrevTemplate,
  onNextTemplate,
  onFullscreen,
}: {
  templateId: string;
  onPrevTemplate: () => void;
  onNextTemplate: () => void;
  onFullscreen: () => void;
}) => {
  const template = getTemplateById(templateId);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.8);
  const [contentHeight, setContentHeight] = useState(A4_H);

  useEffect(() => {
    const wrap = wrapRef.current;
    const content = contentRef.current;
    if (!wrap || !content) return;

    const update = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w <= 0 || h <= 0) return;
      // Fit exactly one A4 page. Width-bound in practice (the column is
      // A4-shaped); height-bound only when the column is clamped wider
      // than the viewport height allows. The scrollbar is hidden (CSS), so
      // clientWidth never changes with content height and the scale cannot
      // oscillate with a scrollbar that appears and disappears.
      setScale(Math.min(w / A4_W, h / A4_H));
      // minHeight on the sheet keeps this >= A4_H, so a short CV still
      // reads as a full white page rather than a strip on a grey canvas.
      setContentHeight(Math.max(content.scrollHeight, A4_H));
    };

    update();
    const wrapObs = new ResizeObserver(update);
    const contentObs = new ResizeObserver(update);
    wrapObs.observe(wrap);
    contentObs.observe(content);
    return () => {
      wrapObs.disconnect();
      contentObs.disconnect();
    };
  }, []);

  return (
    <aside className="cv-preview-col hidden xl:flex" aria-label="Live CV preview">
      {/* Slide-down toolbar — hidden until the pointer is over the column
          or something inside it has focus (see .cv-preview-tools in the
          style block). */}
      <div
        className="cv-preview-tools"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 12px",
          background: "var(--ff-card)",
          borderBottom: "1px solid var(--ff-line)",
          boxShadow: "var(--shadow-float)",
        }}
      >
        {/* Template cycler */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            // 36px is the toolbar's shared control height — the cycler
            // already computes to exactly 36, pinning it keeps siblings flush.
            height: 36,
            padding: "3px 4px 3px 10px",
            background: "var(--ff-paper)",
            border: "1px solid var(--ff-line)",
            borderRadius: 999,
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 10,
              color: "var(--ff-muted)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginRight: 4,
              whiteSpace: "nowrap",
            }}
          >
            {template.name}
          </span>
          <button
            type="button"
            onClick={onPrevTemplate}
            aria-label="Previous template"
            className="ff-hit-target cv-drawer-ctl"
            style={drawerChevronBtn}
          >
            <Icon name="chevron-left" size={12} color="var(--ff-muted)" />
          </button>
          <button
            type="button"
            onClick={onNextTemplate}
            aria-label="Next template"
            className="ff-hit-target cv-drawer-ctl"
            style={drawerChevronBtn}
          >
            <Icon name="chevron-right" size={12} color="var(--ff-muted)" />
          </button>
        </div>
        <button
          type="button"
          onClick={onFullscreen}
          // Surface + border + hover come from .cv-drawer-ctl (globals.css) —
          // keeping them off the inline style lets the :hover rule apply.
          className="cv-drawer-ctl"
          style={{
            flex: 1,
            fontFamily: "var(--font-body)",
            fontSize: 12.5,
            color: "var(--ff-ink)",
            height: 36,
            padding: "0 9px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 999,
            cursor: "pointer",
            fontWeight: 500,
          }}
        >
          Fullscreen
        </button>
      </div>

      {/* The sheet. Scrollable for multi-page CVs, so keyboard users must be
          able to reach it (axe scrollable-region-focusable, 2026-10); focus
          also reveals the toolbar above. */}
      <div
        ref={wrapRef}
        tabIndex={0}
        role="region"
        aria-label="CV preview"
        className="cv-preview-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          position: "relative",
        }}
      >
        {/* Spacer carries the scaled height so the wrap can scroll; the
            sheet stays A4_W wide so scrollHeight is scale-independent. */}
        <div style={{ position: "relative", height: contentHeight * scale }}>
          <div
            ref={contentRef}
            style={{
              position: "absolute",
              top: 0,
              left: "50%",
              width: A4_W,
              minHeight: A4_H,
              transformOrigin: "top center",
              transform: `translateX(-50%) scale(${scale})`,
              background: "white",
            }}
          >
            <PreviewPanel sticky={false} />
          </div>
        </div>
      </div>
    </aside>
  );
};

/* ─── Mobile preview view (xl-) ─────────────────────────────
 *
 * Used when the mobile Edit | Preview toggle is set to "preview".
 * Renders the SAME A4 template as the desktop drawer, scaled via CSS
 * `transform: scale()` to fit the viewport width — so the preview matches
 * what the printed PDF will look like (NOT a reflowed mobile layout).
 *
 * Sizing is measured client-side in useEffect (ResizeObserver), with a
 * safe SSR default of scale=0.45 so the first paint never mismatches the
 * server-rendered HTML. */
const MobilePreviewView = ({
  templateId,
  onPrevTemplate,
  onNextTemplate,
  onDownload,
  isDownloading,
}: {
  templateId: string;
  onPrevTemplate: () => void;
  onNextTemplate: () => void;
  onDownload: () => void;
  isDownloading: boolean;
}) => {
  const template = getTemplateById(templateId);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.45);
  const [contentHeight, setContentHeight] = useState(1123);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / A4_W);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const update = () => {
      const h = el.scrollHeight;
      if (h > 0) setContentHeight(h);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        overflowY: "auto",
        overflowX: "hidden",
        background: "var(--ff-sunken, #F1F2F0)",
        // Leave room at the bottom for the floating Edit|Preview toggle.
        padding: "16px 16px 96px",
      }}
    >
      {/* Mobile preview chrome — the preview was a dead end on phones: no
          template switching, no download (the drawer's controls are xl+
          only and the TopBar "All templates" button is hidden below sm). */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 12,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            padding: "3px 4px 3px 10px",
            // Paper, not card — matches the desktop drawer's cycler pill so
            // the shared drawerChevronBtn circles sit flush on both.
            background: "var(--ff-paper)",
            border: "1px solid var(--ff-line)",
            borderRadius: 999,
            flexShrink: 0,
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 10,
              color: "var(--ff-muted)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginRight: 4,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {template.name}
          </span>
          <button
            type="button"
            onClick={onPrevTemplate}
            aria-label="Previous template"
            className="ff-hit-target cv-drawer-ctl"
            style={drawerChevronBtn}
          >
            <Icon name="chevron-left" size={12} color="var(--ff-muted)" />
          </button>
          <button
            type="button"
            onClick={onNextTemplate}
            aria-label="Next template"
            className="ff-hit-target cv-drawer-ctl"
            style={drawerChevronBtn}
          >
            <Icon name="chevron-right" size={12} color="var(--ff-muted)" />
          </button>
        </div>
        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          className="inline-flex cv-top-btn cv-top-btn-primary"
          // minHeight 44 keeps the primary mobile download action on the
          // audit UI-5 touch-target floor.
          style={{ flex: 1, justifyContent: "center", minHeight: 44 }}
        >
          {isDownloading ? "Preparing…" : "Download PDF"}
        </button>
      </div>
      <div
        ref={wrapRef}
        style={{
          width: "100%",
          background: "white",
          boxShadow: "0 10px 30px rgba(11,15,12,0.10)",
          borderRadius: 6,
          overflow: "hidden",
          position: "relative",
          height: contentHeight * scale,
          flexShrink: 0,
        }}
      >
        <div
          ref={contentRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: A4_W,
            transformOrigin: "top left",
            transform: `scale(${scale})`,
            background: "white",
          }}
        >
          <PreviewPanel sticky={false} />
        </div>
      </div>
    </div>
  );
};

/* Mobile Edit | Preview toggle — now the shared SegmentedViewToggle
 * (components/ui/SegmentedViewToggle.tsx), which carries the floating
 * dark-pill presentation, the 44px touch floor, and the CRITICAL
 * visibility-on-className rule. Builder passes `inline-flex xl:hidden`
 * so the toggle drops out at the same xl line where the side-by-side
 * preview turns on. */

const drawerChevronBtn: React.CSSProperties = {
  width: 28,
  height: 28,
  // 28px circle — nested-pill idiom (999 inside 999), same as the fit
  // toggle's inner segments; both cycler containers that use this are pills.
  // Surface + border live on the .cv-drawer-ctl class (globals.css) so its
  // :hover rule can restyle them — inline declarations would override it.
  borderRadius: 999,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  padding: 0,
};

/* ─── BuilderShell ─────────────────────────────────────────── */
export const BuilderShell = ({
  stepId,
  children,
  onStepChange,
}: {
  stepId: string;
  children: React.ReactNode;
  onStepChange: (stepId: string) => void;
}) => {
  const router = useRouter();
  const data = useCvStore((state) => state.data);
  const hydrated = useCvStore((state) => state.hydrated);
  const saveError = useCvStore((state) => state.saveError);
  const staleTab = useCvStore((state) => state.staleTab);
  const importCvVersion = useCvStore((state) => state.importCvVersion);
  const captureScoreBaseline = useCvStore(
    (state) => state.captureScoreBaseline,
  );
  const parseSignals = useCvStore((state) => state.parseSignals);
  const updateSection = useCvStore((state) => state.updateSection);
  const previewOpen = useUiStore((s) => s.previewDrawerOpen);
  const setPreviewOpen = useUiStore((s) => s.setPreviewDrawerOpen);
  const visitedSections = useUiStore((s) => s.visitedSections);
  const markSectionVisited = useUiStore((s) => s.markSectionVisited);
  const pushToast = useUiStore((s) => s.pushToast);
  const [importState, setImportState] = useState<ImportState>({ phase: "idle" });
  // "Describe yourself in your own words". The typed text lives here, in
  // memory only, so closing the dialog or cancelling the review to add a
  // detail does not lose it. It is dropped once a draft is imported.
  const [describeOpen, setDescribeOpen] = useState(false);
  const [describeText, setDescribeText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // D10 (session 6): after SLOW_READ_HINT_MS on "Reading your PDF" the
  // overlay says it is still working. Keyed by the read's start time, so a
  // new read never inherits the previous one's hint and nothing resets it.
  const parsingStartedAt =
    importState.phase === "parsing" ? importState.startedAt : null;
  const [slowReadFor, setSlowReadFor] = useState<number | null>(null);
  useEffect(() => {
    if (parsingStartedAt === null) return;
    const t = setTimeout(() => setSlowReadFor(parsingStartedAt), SLOW_READ_HINT_MS);
    return () => clearTimeout(t);
  }, [parsingStartedAt]);
  const slowRead = parsingStartedAt !== null && slowReadFor === parsingStartedAt;
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [supportCardOpen, setSupportCardOpen] = useState(false);
  const [supportAsk, setSupportAsk] = useState<ExportAsk>("next");
  const [supportSentence, setSupportSentence] = useState<ExportSentence>("karak");
  // What the card says about the file that was just made ("Your PDF
  // downloaded…"). The card carries it; see runDownload for why.
  const [supportConfirmation, setSupportConfirmation] = useState<string | undefined>(undefined);
  const [downloadGuardOpen, setDownloadGuardOpen] = useState(false);
  // The export dialog is asking for the email address this time (1B).
  const [emailAsk, setEmailAsk] = useState(false);

  // Mobile-only Edit | Preview view switch. Defaults to "edit" on every load,
  // which is also what the server renders — keeps SSR hydration safe.
  // Desktop (xl+) ignores this state entirely: the side-by-side layout is
  // applied via CSS (Tailwind responsive utilities) so this never affects
  // the desktop UI even if the value is "preview".
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  // The Continue bar's Preview button (NavigationButtons) opens the same
  // view. Since Step 1 experiment 1A (2026-12-11) that button is the way in
  // and the floating pill is drawn only while the preview is up, as the way
  // back: the bar sits where the pill used to float.
  const builderView = useMemo(() => ({ openPreview: () => setMobileView("preview") }), []);

  // Desktop detection (audit PERF-1): the xl-only preview drawer used to be
  // CSS-hidden but ALWAYS MOUNTED, so every phone paid a full A4 template
  // reconciliation per keystroke commit for a drawer it could never see.
  // Server/mobile first paint renders no drawer (matching what CSS showed);
  // the drawer mounts only once the viewport is confirmed xl+.
  const [isDesktop, setIsDesktop] = useState(false);

  // If the viewport grows to xl+ (e.g. user rotates a tablet), reset to
  // "edit" so the mobile-only preview view is not left dangling in memory.
  // Client-only via useEffect — no window access at render time.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1280px)");
    const onChange = () => {
      setIsDesktop(mq.matches);
      if (mq.matches) setMobileView("edit");
    };
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    bindCvStorage();
  }, []);

  // Step navigation lands at the top of the new step with focus on its h1.
  // The scroll container (<main>) persists across step swaps, so without
  // this a user who clicked Continue at the bottom of a long step opened
  // the next one mid-scroll, and keyboard/SR focus fell back to <body>.
  const mainRef = useRef<HTMLElement | null>(null);
  const prevStepIdRef = useRef(stepId);
  useEffect(() => {
    if (prevStepIdRef.current === stepId) return;
    prevStepIdRef.current = stepId;
    const main = mainRef.current;
    if (!main) return;
    main.scrollTo({ top: 0 });
    // A new step starts at its top: nothing is owed back to the old one.
    heldStillRef.current = [];
    const heading = main.querySelector("h1");
    if (heading instanceof HTMLElement && heading.tabIndex === -1) {
      heading.focus({ preventScroll: true });
    }
  }, [stepId]);

  // ---- The field being typed in is not under the Continue bar ----
  // The bar is sticky at the bottom of the form (and below 1280px the
  // Edit | Preview pill floats there while the preview is up). A field that
  // took the keyboard there (Tab, or a tap on the part of it that showed)
  // sat under it: the person typed into a box they could not read (detail
  // sweep F16). So when a control takes the keyboard under one of them, the
  // form scrolls it clear. Only for `:focus-visible`, which is every text
  // field and, for a button or a list, keyboard focus alone: a button
  // pressed with the pointer must not move under it mid-click (the
  // lost-click rule in CLAUDE.md), and the keyboard has no click to lose.
  // The bar is found by `data-sticky-nav`, the pill by `data-view-toggle`.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const clearOfCover = (target: EventTarget | null) => {
      const el = target;
      if (!(el instanceof HTMLElement) || !el.matches(":focus-visible")) return;
      requestAnimationFrame(() => {
        if (!el.isConnected) return;
        const covers = document.querySelectorAll<HTMLElement>("[data-sticky-nav], [data-view-toggle]");
        for (const cover of covers) {
          // The bar's own buttons are not under the bar.
          if (cover.contains(el) || getComputedStyle(cover).display === "none") continue;
          const field = el.getBoundingClientRect();
          const over = cover.getBoundingClientRect();
          if (over.height === 0) continue;
          const gap = 12;
          // Under the cover, or past it: with the keyboard up the window
          // ends where the bar ends, and the field can be wholly below both
          // (until 4A a field there was left where it was).
          const under =
            field.bottom > over.top - gap &&
            field.right > over.left &&
            field.left < over.right;
          if (!under) continue;
          const by = field.bottom - (over.top - gap);
          // A box taller than the room above the cover cannot be cleared:
          // leave it rather than push its first line off the top.
          if (field.top - by < main.getBoundingClientRect().top) return;
          main.scrollBy({ top: by });
          return;
        }
      });
    };
    const onFocus = (e: FocusEvent) => clearOfCover(e.target);
    // The on-screen keyboard (4A, 2026-12-20). On a phone the field takes
    // the keyboard FIRST and the window gets shorter a moment later: the bar
    // moves up with the bottom of the window and lands on the field that was
    // clear of it when it was focused. So when the window changes height,
    // the field that has the keyboard is checked again. Only a field inside
    // the form, and only while it has the keyboard: nothing moves otherwise.
    const onResize = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && main.contains(active)) clearOfCover(active);
    };
    main.addEventListener("focusin", onFocus);
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      main.removeEventListener("focusin", onFocus);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);

  // ---- The button just pressed stays where it is (detail sweep F13) ----
  // The support card opens in the header stack, above the scrolling form, so
  // the form's box gets shorter from the top and everything in it drops by
  // the card's height. On the Review step that is the Download button the
  // person has just pressed: 131px on a laptop, 205px on a phone, where it
  // left the screen. So when the card opens after a download that was
  // started inside the form, the form is scrolled by what the button moved,
  // before the browser paints: the button stays under the pointer and the
  // card takes the strip at the top of the view instead. On a laptop the
  // Review step's left column is pinned and scrolls on its own, so that
  // column is scrolled for what is left. If the button cannot be brought
  // back exactly, nothing is scrolled and the page drops as it used to: a
  // half-kept page is worse than a moved one. Closing the card gives the
  // same amounts back. A download from the top bar, or from a dialog, has
  // no button in the form to keep, and nothing is scrolled.
  const lastPressRef = useRef<Element | null>(null);
  useEffect(() => {
    // Pointer AND key: Safari does not focus a button on click, so
    // document.activeElement would not name it.
    const note = (e: Event) => {
      if (e.target instanceof Element) lastPressRef.current = e.target;
    };
    document.addEventListener("pointerdown", note, true);
    document.addEventListener("keydown", note, true);
    return () => {
      document.removeEventListener("pointerdown", note, true);
      document.removeEventListener("keydown", note, true);
    };
  }, []);
  /** The control that asked for the export (set in handleDownload). */
  const exportPressRef = useRef<Element | null>(null);
  /** That control and where it sat just before the card opened. */
  const keepStillRef = useRef<{ el: Element; top: number } | null>(null);
  /** What was scrolled to keep it there: given back when the card closes. */
  const heldStillRef = useRef<{ el: HTMLElement; by: number }[]>([]);
  useLayoutEffect(() => {
    if (!supportCardOpen) {
      for (const { el, by } of heldStillRef.current) {
        if (el.isConnected) el.scrollTop -= by;
      }
      heldStillRef.current = [];
      return;
    }
    const keep = keepStillRef.current;
    keepStillRef.current = null;
    const main = mainRef.current;
    if (!keep || !main || !keep.el.isConnected) return;
    const moved = () => keep.el.getBoundingClientRect().top - keep.top;
    const done: { el: HTMLElement; by: number }[] = [];
    const scroll = (el: HTMLElement, by: number) => {
      const before = el.scrollTop;
      el.scrollTop = before + by;
      done.push({ el, by: el.scrollTop - before });
    };
    if (Math.abs(moved()) >= 1) scroll(main, moved());
    if (Math.abs(moved()) >= 1) {
      for (let p = keep.el.parentElement; p && p !== main; p = p.parentElement) {
        if (
          p.scrollHeight > p.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(p).overflowY)
        ) {
          scroll(p, moved());
          break;
        }
      }
    }
    if (Math.abs(moved()) >= 2) {
      for (const { el, by } of done) el.scrollTop -= by;
      return;
    }
    heldStillRef.current = done;
  }, [supportCardOpen]);

  // Funnel analytics. builder_step is furthest-reached: each step fires at
  // most once per session. Keyed on stepId, NOT onStepChange — the step is
  // URL state, and browser Back/Forward changes it without calling
  // goToStep. Re-entering a visited step fires nothing, so the funnel stays
  // monotonic. Step 1 fires on mount and is the funnel's denominator.
  useEffect(() => {
    const index = builderSteps.findIndex((s) => s.id === stepId);
    if (index === -1) return;
    trackOncePerSession(`mmcv_evt_builder_step_${stepId}`, "builder_step", {
      step_number: index + 1,
      step_id: stepId,
    });
  }, [stepId]);

  // builder_start: the first real change to the CV after hydration, once
  // per session. Opening the builder and leaving is a bounce, not a start.
  // Zustand hands back a new `data` object only on a genuine store update,
  // so reference inequality against the first post-hydration value is an
  // O(1) "something changed" test — nothing is serialised per keystroke.
  //
  // entry_path (analytics audit 2026-12): how this tab arrived, one of eight
  // fixed words (lib/entryPath.ts). The address is captured at first render,
  // before `?template=` and `?import=1` are taken out of it below and in the
  // Personal step; whether a CV was already saved here is known only once the
  // store has loaded, so the path is settled at the baseline.
  const startBaselineRef = useRef<CvData | null>(null);
  const [arrival] = useState(captureArrival);
  useEffect(() => {
    if (!hydrated) return;
    if (startBaselineRef.current === null) {
      startBaselineRef.current = data;
      resolveEntryPath(arrival, hasUserEnteredData(data));
      return;
    }
    if (data === startBaselineRef.current) return;
    trackBuilderStart(resolveEntryPath(arrival, false));
  }, [data, hydrated, arrival]);

  // template_selected: every change of template after hydration, whichever
  // surface made it (Review gallery, preview modal, drawer chevrons, import).
  // The first post-hydration value is the baseline, not a selection.
  const templateBaselineRef = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const id = data.settings.templateId ?? "classic";
    if (templateBaselineRef.current === null) {
      templateBaselineRef.current = id;
      return;
    }
    if (id === templateBaselineRef.current) return;
    templateBaselineRef.current = id;
    track("template_selected", { template: id });
  }, [data.settings.templateId, hydrated]);

  // Template deep link: `/builder?template=<id>`, sent by "Use This Template"
  // on www. Until 2026-11 those links opened the bare builder, which starts on
  // Classic, so the template the visitor had just chosen was thrown away and
  // they had to find the gallery again on the last step (audit O1).
  //
  // Applied once, after the saved CV has loaded (applying it earlier would be
  // overwritten by hydration), and then removed from the address bar: a
  // reload must not re-apply it over a template the user picked later.
  // Declared AFTER the template_selected effect on purpose — that effect has
  // already taken its baseline, so this change is counted as a selection.
  useEffect(() => {
    if (!hydrated) return;
    const url = new URL(window.location.href);
    const wanted = url.searchParams.get("template");
    if (wanted === null) return;
    url.searchParams.delete("template");
    window.history.replaceState(null, "", url.toString());
    // An id this build does not know is ignored, not guessed at.
    if (!templates.some((t) => t.id === wanted)) return;
    const settings = useCvStore.getState().data.settings;
    if ((settings.templateId ?? "classic") === wanted) return;
    useCvStore
      .getState()
      .updateSection("settings", settingsForTemplate(settings, wanted));
  }, [hydrated]);

  // cv_preview_viewed: once per session per surface — the fullscreen overlay
  // on desktop, the Preview toggle on mobile. The always-visible desktop
  // column is not a deliberate view and is not counted.
  useEffect(() => {
    if (previewOpen) {
      trackOncePerSession("mmcv_evt_preview_fullscreen", "cv_preview_viewed", { surface: "fullscreen" });
    }
  }, [previewOpen]);
  useEffect(() => {
    if (mobileView === "preview") {
      trackOncePerSession("mmcv_evt_preview_mobile", "cv_preview_viewed", { surface: "mobile" });
    }
  }, [mobileView]);

  // No step is ever "locked" any more (audit UX-1/UX-2): the old gating made
  // skipped steps unreachable except by walking Back N times. Beads show
  // honest state and navigate freely. Guided-feedback layering (2026-06):
  // a REQUIRED section the user has visited and left incomplete gets the
  // amber "attention" state; untouched sections stay neutral so a fresh
  // user isn't greeted by four warnings. Completion comes from the shared
  // cvRequirements module (via getStepCompletion) — the same definition the
  // field badges and the export dialog read.
  const completionMap = useMemo(() => {
    const m: Record<string, boolean> = {};
    builderSteps.forEach((step) => {
      m[step.id] = getStepCompletion(step, data);
    });
    return m;
  }, [data]);

  const statuses = useMemo(() => {
    const result: Record<string, StepStatus> = {};
    builderSteps.forEach((step) => {
      if (step.id === stepId) {
        result[step.id] = "active";
      } else if (completionMap[step.id]) {
        result[step.id] = "done";
      } else if (step.required && (visitedSections[step.id] || sectionHasContent(step.id, data))) {
        // Visited and left incomplete, or filled by an import and never
        // opened: either way it is not "not started" (Describe addendum).
        result[step.id] = "attention";
      } else {
        result[step.id] = "incomplete";
      }
    });
    return result;
  }, [completionMap, stepId, visitedSections, data]);

  // Section-leave feedback: when the user navigates away from a required
  // section that's still incomplete, mark it visited (amber bead) and show
  // a dismissible, NON-blocking toast naming the first missing thing.
  // Never a modal — movement is always free.
  const prevStepRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevStepRef.current;
    prevStepRef.current = stepId;
    if (!prev || prev === stepId) return;
    markSectionVisited(prev);
    const prevStep = builderSteps.find((s) => s.id === prev);
    if (prevStep?.required && !getStepCompletion(prevStep, data)) {
      const first = getSectionMissing(prevStep.id, data)[0];
      if (first) {
        pushToast(
          `${first.sectionTitle}: ${first.label.charAt(0).toLowerCase()}${first.label.slice(1)}. You can come back anytime.`,
          { tone: "notice" },
        );
      }
    }
    // `data` is read at navigation time; re-runs on data change exit early
    // because prev === stepId.
  }, [stepId, data, markSectionVisited, pushToast]);

  // Section-done celebration: fires when a section flips incomplete →
  // complete, once per section per browser session (sessionStorage flag —
  // revisits and reload-then-recomplete stay quiet). Skips until the store
  // has hydrated so a returning user's already-complete sections don't
  // toast on load.
  const prevCompletionRef = useRef<Record<string, boolean> | null>(null);
  // D6 (session 5): set by handleImportConfirm. Sections completed BY an
  // import are still tracked and marked as toasted, but do not toast — with
  // replace-not-stack toasts they used to wipe the "Imported N sections"
  // message within ~300 ms on the first import of a session.
  const importConfirmedAtRef = useRef(0);
  useEffect(() => {
    if (!hydrated) return;
    const prev = prevCompletionRef.current;
    prevCompletionRef.current = completionMap;
    if (!prev) return;
    const fromImport = Date.now() - importConfirmedAtRef.current < 2000;
    for (const step of builderSteps) {
      if (step.id === "review") continue; // derived — would be noise
      if (!prev[step.id] && completionMap[step.id]) {
        // Funnel: the section flipped to complete in this session. Same
        // once-per-session rule as builder_step so a reload cannot recount.
        trackOncePerSession(`mmcv_evt_section_${step.id}`, "cv_section_completed", {
          step_id: step.id,
        });
        try {
          const key = `mmcv_done_toast_${step.id}`;
          if (window.sessionStorage.getItem(key)) continue;
          window.sessionStorage.setItem(key, "1");
        } catch {
          /* sessionStorage unavailable — still toast, once per mount */
        }
        if (fromImport) continue;
        pushToast(`${step.title} section done ✓`, {
          tone: "success",
          duration: 3000,
        });
      }
    }
  }, [completionMap, hydrated, pushToast]);

  // Score report — shown in the TopBar (number + popover) and shared with
  // ReviewStep via ScoreReportContext. Computed on DEFERRED data (audit
  // PERF-3) so the regex-heavy engine runs after urgent typing renders,
  // off the keystroke path on low-end devices.
  // The first render with the saved CV is the exception: there the deferred
  // copy is still the empty CV, and Review opened with "your score appears
  // when the basics are in (0 of 4)" and then jumped to the real score.
  const laggedData = useDeferredValue(data);
  const laggedHydrated = useDeferredValue(hydrated);
  const deferredData = laggedHydrated ? laggedData : data;
  const scoreReport: ScoreReport = useMemo(
    () =>
      computeScore(deferredData, {
        mode: "builder",
        parseSignals: parseSignals ?? undefined,
      }),
    [deferredData, parseSignals],
  );

  // Delta vs the score at import time. undefined (pill hidden) when there is
  // no baseline — i.e. the CV was typed from scratch — or while the CV is still
  // empty, where a large negative would punish someone for arriving.
  const scoreBaseline = useCvStore((state) => state.scoreBaseline);
  const scoreDelta =
    scoreBaseline && scoreReport.total > 0
      ? scoreReport.total - scoreBaseline.total
      : undefined;
  // The number is drawn once four basics are in, or at once for someone who
  // arrived with a score (an import, a checker report). Same deferred data
  // as the report, so the two never disagree for a frame.
  const readiness = useMemo(
    () => scoreReadiness(deferredData, { hasBaseline: Boolean(scoreBaseline) }),
    [deferredData, scoreBaseline],
  );

  // ---- Template cycling (drawer chevrons) ----
  const handleCycleTemplate = (direction: 1 | -1) => {
    const idx = templates.findIndex((t) => t.id === data.settings.templateId);
    const nextIdx =
      (((idx >= 0 ? idx : 0) + direction) % templates.length + templates.length) %
      templates.length;
    updateSection("settings", settingsForTemplate(data.settings, templates[nextIdx].id));
  };

  // ---- Download (TopBar + ReviewStep + TemplatePreviewModal) ----
  // The download runs IMMEDIATELY on click — nothing in the way. On
  // success, the inline support card opens in the header stack below.
  // Errors do NOT open it; the existing downloadError bar handles them.
  const runDownload = async (kind: ExportKind = "pdf") => {
    // The CV is read from the store at call time, never from this render's
    // `data`. The template preview's "Download PDF" selects a template and
    // asks for the download in the same tick; the render that would carry the
    // new template has not happened yet, so the closure still named the
    // PREVIOUS template and that is the file the user got (audit 2026-11 E1).
    const cv = useCvStore.getState().data;
    const templateId = cv.settings.templateId ?? "classic";
    setIsDownloading(true);
    setDownloadError(null);
    // Re-arm: a card dismissed after the last export must come back for
    // this one. "Every successful export" is the agreed frequency.
    setSupportCardOpen(false);
    // Attempt counter for the export funnel: cv_export_started → cv_export.
    // The gap between the two is the render-failure rate. Backups excluded
    // for the same reason as below.
    if (kind !== "json") recordCvExportStarted(kind, templateId);
    try {
      if (kind === "json") {
        downloadCvBackup(cv);
      } else if (kind === "docx") {
        await exportToDocx(cv);
      } else {
        await downloadCV(cv, "pro", templateId);
      }
      // Where "it downloaded" is said (detail sweep F13). A CV download
      // opens the support card in the header stack, and the card says it,
      // in flow. The toast said it too and landed on the Review step's own
      // buttons and template cards. Two cases keep the toast: a backup,
      // which opens no card, and a download that ends while a dialog is
      // still open over the card. (The full-page preview closes itself when
      // its Download is pressed, so the card is what the person sees.)
      const cardIsCovered = document.querySelector('[aria-modal="true"]') !== null;
      if (kind === "json" || cardIsCovered) {
        // The Word message is two sentences: give it time to be read.
        pushToast(EXPORT_COPY[kind].success, { tone: "success", duration: kind === "docx" ? 7000 : 4000 });
      }

      /* North-star metric (`cv_export`), recorded through lib/exportRecord.ts
         — the one function every download path calls (this gate for the
         TopBar, ReviewStep and the template preview; JD Match for its
         per-job copy). It sits after the await, so it only counts exports
         that actually produced a file — not clicks, and not attempts that
         threw.

         `json` is excluded deliberately. A backup is housekeeping, not a
         finished CV, and not a moment to ask for anything. Counting backups
         would inflate the one number the product gets judged on.

         The card opens immediately rather than on a timer: it is in-flow, so
         there is nothing to wait for it to stop covering. The row it shows is
         decided once, in recordCvExport (lib/exportAsks.ts has the order). */
      if (kind !== "json") {
        const { ask, sentence } = recordCvExport(kind, templateId, canAskAfterExport, cv.personal.email);
        setSupportSentence(sentence);
        setSupportAsk(ask);
        setSupportConfirmation(EXPORT_COPY[kind].success);
        // Where the pressed button sits now, for the layout effect above.
        const pressed = exportPressRef.current;
        const main = mainRef.current;
        keepStillRef.current =
          pressed && main && pressed.isConnected && main.contains(pressed)
            ? { el: pressed, top: pressed.getBoundingClientRect().top }
            : null;
        setSupportCardOpen(true);
      }
    } catch {
      setDownloadError(EXPORT_COPY[kind].error);
    } finally {
      setIsDownloading(false);
    }
  };

  // Export gate (guided feedback, 2026-06) — supersedes the wave-2
  // near-empty guard. If ANY required content is missing (per the shared
  // cvRequirements module), the export dialog lists it with "Go back and
  // fix" / "Export anyway". The only blocking interaction in the system,
  // and even it never hard-blocks. ALL exports (PDF + DOCX, every button)
  // flow through here via the DownloadContext.
  const [pendingExportKind, setPendingExportKind] = useState<ExportKind>("pdf");
  const handleDownload = async (kind: ExportKind = "pdf") => {
    // The completeness gate exists to stop a half-finished CV reaching an
    // employer. A backup of a half-finished CV is precisely what a user wants,
    // so JSON bypasses it — gating the recovery path on completeness would
    // withhold it exactly when work is most likely to be lost.
    // Same call-time read as runDownload: the gate must judge the CV that is
    // about to be exported, not the one this render saw. It opens for missing
    // required content and for unfilled blanks ("__", "[your industry]") left
    // by a ready-made bullet or summary starter — those are printed as they
    // stand, so the user is told before the file exists (audit 2026-11 A1).
    const cv = useCvStore.getState().data;
    // Remembered here, not in runDownload: "Export anyway" in the gate
    // dialog is pressed later, and the button to keep still is this one.
    exportPressRef.current = lastPressRef.current;
    // The email (Step 1 experiment 1B, 2026-12-18): the first screen no
    // longer insists on one, so an empty email is asked about here, once per
    // CV in this browser, with "Download anyway" beside it. After that one
    // ask it never opens the dialog by itself (lib/emailPrompt.ts).
    const plan = exportGatePlan(cv, emailPromptSeen());
    if (
      kind !== "json" &&
      (plan.askEmail || plan.missing.length > 0 || getUnfilledBlanks(cv).length > 0)
    ) {
      setPendingExportKind(kind);
      setEmailAsk(plan.askEmail);
      if (plan.askEmail) {
        markEmailPromptSeen();
        trackStep1Action("email_prompt_shown", readEntryPath());
      }
      setDownloadGuardOpen(true);
      return;
    }
    await runDownload(kind);
  };

  // ---- Import flow ----

  const triggerFileInput = (accept: string, onFile: (file: File) => void) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) onFile(file);
    };
    input.click();
  };

  // One picker for both formats, routed by extension — the DOCX adapter was
  // fully implemented but unreachable because the only caller hardcoded
  // "pdf" (audit UX-4). Word CVs are the most common format among UAE job
  // seekers.
  const handleImport = async () => {
    const accept =
      ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    triggerFileInput(accept, async (file) => {
      // D5 (session 5): a new pick starts clean. The previous failure's bar
      // used to stay up behind the next file's review, and after Cancel.
      setErrorMsg(null);
      // Extension bucket only (never the name) — this is the `file_type`
      // analytics param and the routing key. Anything not pdf/docx stops at
      // the gate below, so a mislabelled pick can no longer report as a
      // corrupt PDF (it did until 2026-10-31: the PDF branch was the
      // fallback for every other type).
      const fileType = importFileType(file.name);
      const source = fileType === "docx" ? "DOCX" : "PDF";

      // The one place a failed file import is recorded. Every failure path
      // below ends here exactly once, with a reason from the closed set in
      // lib/importers/importErrors.ts and nothing else about the file.
      // `ocr` is passed only when the OCR fallback ran for this pick (flag
      // NEXT_PUBLIC_OCR_IMPORT), so without the flag the event is unchanged.
      // Enums only: `import_path: "ocr"`, and how the read ended when it failed.
      const failImport = (
        reason: ImportErrorReason,
        message: string,
        ocr?: { outcome?: string },
      ) => {
        setImportState({ phase: "idle" });
        track("cv_import_failed", {
          file_type: fileType,
          error_reason: reason,
          ...(ocr ? { import_path: "ocr" } : {}),
          ...(ocr?.outcome ? { ocr_outcome: ocr.outcome } : {}),
        });
        setErrorMsg(message);
      };

      const gate = gateImportFile(file);
      if (gate) {
        failImport(gate.kind, gate.message);
        return;
      }

      const startedAt = Date.now();
      // D10 (session 6): the PDF budget starts at the pick, so loading the
      // adapter chunk, pdf.js and the worker probe count against it too.
      // Session 7: a Word file gets the same budget (it had none), with its
      // own timeout copy.
      const deadlineAt =
        startedAt + (fileType === "docx" ? DOCX_TIMEOUT_MS : PDF_TIMEOUT_MS);
      setImportState({ phase: "parsing", source, startedAt });
      try {
        // Adapters (and the textParser they pull in) load on first import,
        // not at builder first paint (audit PERF-6).
        const adapter =
          fileType === "docx"
            ? (
                await withDeadline(
                  import("../../lib/importers/docxAdapter"),
                  deadlineAt,
                  undefined,
                  DOCX_TIMEOUT_COPY,
                )
              ).docxAdapter
            : (
                await withDeadline(
                  import("../../lib/importers/pdfAdapter"),
                  deadlineAt,
                )
              ).pdfAdapter;
        const parsed = await adapter.parse(file, {
          deadlineAt,
          // The file is a scan: say so, and that it takes longer.
          onOcr: (progress) =>
            setImportState((s) =>
              s.phase === "parsing" ? { ...s, scan: progress ?? {} } : s,
            ),
        });
        // Partial-import guard: a parse with nothing usable used to open
        // MappingReview in its "No fields could be extracted" state with the
        // Import button disabled (or, worse, with a "1 section" that was only
        // the document's first line taken for a name) — a dead end that
        // recorded nothing. Say so here instead, with a next step, and count it.
        if (!hasUsableContent(mapParsedToCv(parsed))) {
          // Session 7: a cover letter (matrix case 10b) gets its own copy
          // and a link; the reason stays mapping_empty.
          failImport(
            "mapping_empty",
            mappingEmptyMessage(parsed),
            parsed.viaOcr ? {} : undefined,
          );
          return;
        }
        setImportState({ phase: "review", source, parsed });
      } catch (err) {
        // Typed failures route to specific guidance (audit UX-18); the file
        // is untouched and the user stays in the builder — never a dead end.
        const e = toImportParseError(err);
        failImport(
          e.kind,
          e.message,
          e.ocrOutcome ? { outcome: e.ocrOutcome } : undefined,
        );
      }
    });
  };

  const handleDescribe = () => {
    setErrorMsg(null);
    track("cta_click", { cta_id: "describe_open", cta_location: "builder_personal" });
    setDescribeOpen(true);
  };

  // The draft goes to the same review screen as a file import: nothing is
  // written to the CV until the person confirms it there.
  const handleDescribeDraft = (parsed: ParsedDocument) => {
    setDescribeOpen(false);
    setImportState({ phase: "review", source: DESCRIBE_SOURCE, parsed });
  };

  const handleImportConfirm = (
    partial: Partial<CvData>,
    mode: "replace" | "merge",
  ) => {
    // Before the store write: the section-done effect it triggers reads this.
    importConfirmedAtRef.current = Date.now();
    // Was there a CV to lose? Decides whether the toast below offers Undo —
    // undoing an import into an empty builder would just empty it again.
    const hadCv = hasUserEnteredData(useCvStore.getState().data);
    importCvVersion(partial, mode);
    // This import's own undo record. A later import replaces it, and an
    // older toast's Undo must then do nothing instead of undoing the wrong one.
    const undoRecord = useCvStore.getState().importUndo;
    // Snapshot the "before" for the TopBar delta. Zustand set() is synchronous,
    // so this reads the CV that importCvVersion just wrote. This path sets no
    // parseSignals, so both baseline and live score run without them — the
    // comparison stays like-for-like, which is the only thing that matters.
    captureScoreBaseline();
    setImportState({ phase: "idle" });
    // A draft that was imported has done its job: the typed text is let go.
    if (importState.phase === "review" && importState.parsed.viaDescription) setDescribeText("");
    const n = countSectionsFilled(partial);
    // Confirmed imports only — a parse the user cancels in MappingReview
    // never mutated the CV. Counts, not content: never CV fields here.
    if (importState.phase === "review") {
      track("cv_import", {
        file_type: importState.parsed.viaDescription
          ? "description"
          : importState.source.toLowerCase(),
        merge_mode: mode,
        sections_filled: n,
        ...(importState.parsed.viaOcr ? { import_path: "ocr" } : {}),
      });
    }
    pushToast(
      `${mode === "merge" ? "Merged" : "Imported"} ${n} section${n === 1 ? "" : "s"} — review the steps below and tweak anything.`,
      hadCv
        ? {
            tone: "success",
            // An import can replace a whole CV, so the way back stays on
            // screen longer than a routine toast (audit 2026-11 O3).
            duration: 15000,
            // One slot: a second import's toast replaces the first, so there
            // is only ever one Undo and it is the one that works.
            key: "import",
            actionLabel: "Undo",
            onAction: () => {
              const store = useCvStore.getState();
              if (store.importUndo === undoRecord && store.undoImport()) {
                pushToast("Import undone. Your CV is back as it was.", { tone: "notice" });
              } else {
                // The record is gone: the CV was edited after the import (the
                // store ends the Undo then, so the edit is not thrown away).
                // Say so — a button that silently does nothing reads as broken.
                pushToast("Not undone: your CV has changed since that import.", { tone: "notice" });
              }
            },
          }
        : { tone: "success", key: "import" },
    );
    // 6C: the import was started from the JD Match landing, which is waiting
    // for this CV. A client-side move, so the pending save is not lost.
    if (takeJdReturn()) router.push("/jd-match");
  };

  const stepIsReview = stepId === "review";

  return (
    <ImportContext.Provider value={{ handleImport, handleDescribe }}>
      <ScoreReportContext.Provider value={scoreReport}>
      <ScoreReadinessContext.Provider value={readiness}>
      <DownloadContext.Provider
        value={{ requestDownload: handleDownload, isDownloading, failed: downloadError !== null }}
      >
      <div
        // Column below xl, row (left column | preview column) at xl+ —
        // flex-direction lives in the style block (.cv-shell).
        className="cv-shell"
        style={{
          display: "flex",
          // The full screen, less whatever app/builder/BuilderClient.tsx
          // draws above the builder (the report banner, the fix queue): it
          // sets --builder-h to the room that is left. Until checker 3A this
          // was 100dvh under the banner, so the page scrolled as a whole.
          height: "var(--builder-h, 100dvh)",
          width: "100%",
          overflow: "hidden",
          fontFamily: "var(--font-body)",
          background: "var(--ff-paper)",
        }}
      >
        {/* Keyboard users used to need ~15 Tab presses (logo, score, three
            top-bar actions, ten step beads) before reaching the first field
            (audit F06). First focusable element on the page; visible only
            while focused (globals.css .ff-skip-link). */}
        <a href="#builder-form" className="ff-skip-link">
          Skip to the form
        </a>
        {/* Left column: chrome + form. Below xl it is display:contents (no
            box of its own, so its children stay direct flex items of the
            shell exactly as before); at xl+ it is a flex column beside the
            full-height preview column. */}
        <div className="cv-shell-left">
        <TopBar
          saveError={saveError}
          scoreReport={scoreReport}
          scoreReadiness={readiness}
          scoreDelta={scoreDelta}
          onTemplates={() => onStepChange("review")}
          onDownload={() => handleDownload("pdf")}
          isDownloading={isDownloading}
        />

        {/* Progress bar — segmented step focus + UAE-optimised pill */}
        <div
          style={{
            padding: "8px 28px",
            background: "var(--ff-card)",
            borderBottom: "1px solid var(--ff-line)",
            flexShrink: 0,
          }}
        >
          <StepBeads
            steps={builderSteps}
            statuses={statuses}
            currentId={stepId}
            onStepClick={(id) => onStepChange(id)}
            rightSlot={
              <span
                className="hidden md:inline-flex"
                style={{
                  alignItems: "center",
                  gap: 8,
                  fontFamily: "var(--font-body)",
                  fontSize: 10,
                  color: "var(--ff-muted)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                <UAEDot size={11} />
                UAE-Optimised
              </span>
            }
          />
        </div>

        {/* Stale-tab bar (audit A-W3-003). Another tab has saved a newer CV,
            so autosave in THIS tab is now stopped to stop it overwriting the
            newer copy. Not dismissible: dismissing would leave the user typing
            into a tab that silently no longer saves, which is worse than the
            bug this replaced. Sits above the error bar because it invalidates
            everything below it. */}
        {staleTab && (
          <div
            role="alert"
            style={{
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              background: "#FFF7E6",
              borderBottom: "1px solid #F5D9A0",
              padding: "10px 24px",
            }}
          >
            <p style={{ fontSize: 13, color: "#7A4B00", fontWeight: 500 }}>
              You edited this CV in another tab. Changes here are no longer
              being saved, so they can&rsquo;t overwrite the newer version.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cv-btn-secondary"
              style={{ flexShrink: 0 }}
            >
              Reload this tab
            </button>
          </div>
        )}

        {/* Error bar */}
        {(errorMsg || downloadError) && (
          <div
            style={{
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#FBEFED",
              borderBottom: "1px solid #F2D2CE",
              padding: "10px 24px",
            }}
          >
            <p
              data-testid={errorMsg ? "import-error" : "download-error"}
              style={{ fontSize: 13, color: "var(--ff-red)", fontWeight: 500 }}
            >
              {errorMsg ?? downloadError}
              {errorMsg === MAPPING_EMPTY_LETTER_COPY && (
                <>
                  {" "}
                  <Link
                    href="/cover-letter"
                    data-testid="import-error-cover-letter"
                    className="underline underline-offset-2"
                    style={{ fontWeight: 600 }}
                  >
                    Open the cover letter tool
                  </Link>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setDownloadError(null);
              }}
              style={{
                background: "none",
                border: "none",
                color: "var(--ff-red)",
                fontSize: 12,
                cursor: "pointer",
                textDecoration: "underline",
                marginLeft: 4,
                // Padded hit area — the bare text link was ~15px tall
                // (audit UI-5 touch-target floor).
                padding: "14px 12px",
              }}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Post-export support ask. Sits here, with the other full-width
            flexShrink:0 strips, so it covers nothing. It says the file
            downloaded, and the form below is held still while it opens
            (see "The button just pressed stays where it is" above). */}
        <DownloadSupportCard
          open={supportCardOpen}
          ask={supportAsk}
          sentence={supportSentence}
          confirmation={supportConfirmation}
          onDismiss={() => setSupportCardOpen(false)}
        />

        {/* ── MAIN AREA ─────────────────────────────────────── */}
        <div
          style={{
            flex: 1,
            position: "relative",
            display: "flex",
            overflow: "hidden",
          }}
        >
          {/*
            On mobile, when the Edit | Preview toggle is set to "preview" we
            hide the form so the scaled preview can take the full viewport.
            On xl+ the form is always visible (desktop side-by-side layout).
            `display: contents` keeps <main> a direct flex child of MAIN AREA
            for layout purposes — the wrapper has no box of its own.
          */}
          <div
            className={
              mobileView === "preview" && !stepIsReview
                ? "hidden xl:contents"
                : "contents"
            }
          >
            <main
              ref={mainRef}
              id="builder-form"
              tabIndex={-1}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                overflowY: "auto",
                overflowX: "hidden",
              }}
            >
              {!hydrated && (
                <div
                  style={{
                    padding: "28px 36px",
                    fontSize: 14,
                    color: "var(--ff-faint)",
                  }}
                >
                  Loading your saved CV...
                </div>
              )}

              {/* Form column — anchored left on xl+, full-width on smaller */}
              <div
                className={
                  stepIsReview
                    ? "ff-form-column ff-form-column-review"
                    : "ff-form-column"
                }
                // Review is about the saved CV: until it is read there is only
                // an empty one to show ("0 of 4 so far"), and the page jumped
                // when the real one arrived. The line above says it is loading.
                style={{ visibility: stepIsReview && !hydrated ? "hidden" : undefined }}
              >
                <BuilderViewContext.Provider value={builderView}>
                  {children}
                </BuilderViewContext.Provider>
              </div>

              {/* Subtle support link — never a CTA, never a banner. Sits at the
                  bottom of the scrollable column so it appears below content
                  when the form is short and below the fold when it's long. */}
              <div
                className="ff-support-footer"
                style={{
                  marginTop: "auto",
                  fontFamily: "var(--font-body)",
                  fontSize: 11,
                  color: "var(--ff-faint)",
                  letterSpacing: "0.06em",
                  textAlign: "center",
                }}
              >
                {/* Accuracy over reassurance (product audit 2026-11, P2). The
                    old line called AI suggestions "the one exception" — but
                    the cover letter and LinkedIn message send an excerpt, and
                    the CV checker keeps its report for 24 hours. Each of those
                    says so where it is used; this line must not contradict
                    them. */}
                <p style={{ marginBottom: 6, letterSpacing: "0.02em" }}>
                  {/* With accounts on, "there is no account" would be untrue:
                      an account exists, and it holds saved applications, not
                      this CV (lib/config/proAccounts.ts). */}
                  The CV you build here is saved in this browser only
                  {PRO_ACCOUNTS_ON ? ", not in any account" : " — there is no account"}
                  . The AI tools and the CV checker send the text
                  they need to our server, and each one says what it sends.{" "}
                  <a
                    href="https://www.makemycv.ae/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "var(--ff-muted)", textDecoration: "underline", textUnderlineOffset: 3 }}
                  >
                    Privacy
                  </a>
                </p>
                <a
                  href={SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: "var(--ff-muted)",
                    textDecoration: "underline",
                    textUnderlineOffset: 3,
                  }}
                >
                  Built by a solo developer in Dubai
                </a>
                <span aria-hidden="true"> · </span>
                <CookieSettingsLink style={{ color: "var(--ff-muted)", minHeight: 24 }} />
              </div>
            </main>
          </div>

          {/* Mobile preview view (xl-) — scaled A4 CV that matches the export.
              Only mounted when toggled on, AND only on steps that have a
              preview at all (not review, which has its own layout).
              `xl:hidden` ensures desktop never shows it. */}
          {mobileView === "preview" && !stepIsReview && (
            <div className="contents xl:hidden">
              <MobilePreviewView
                templateId={data.settings.templateId}
                onPrevTemplate={() => handleCycleTemplate(-1)}
                onNextTemplate={() => handleCycleTemplate(1)}
                onDownload={() => handleDownload("pdf")}
                isDownloading={isDownloading}
              />
            </div>
          )}

        </div>
        </div>

        {/* Preview column — mounted ONLY on confirmed xl+ viewports
            (audit PERF-1); its hidden/xl:flex classes stay as a CSS
            belt-and-braces. Hidden on the review step. A sibling of
            .cv-shell-left, so it spans the full window height. */}
        {!stepIsReview && isDesktop && (
          <PreviewColumn
            templateId={data.settings.templateId}
            onPrevTemplate={() => handleCycleTemplate(-1)}
            onNextTemplate={() => handleCycleTemplate(1)}
            onFullscreen={() => setPreviewOpen(true)}
          />
        )}

        {/* Mobile Edit | Preview pill. Drawn only while the preview is up, as
            the way back to the form: in the form, the Continue bar's Preview
            button opens it (experiment 1A, 2026-12-11). Hidden on xl+ via
            Tailwind (side-by-side handles desktop). */}
        {!stepIsReview && mobileView === "preview" && (
          <SegmentedViewToggle
            className="inline-flex xl:hidden"
            ariaLabel="Switch between editing and previewing your CV"
            options={[
              { value: "edit", label: "Edit", icon: "edit" },
              { value: "preview", label: "Preview", icon: "eye" },
            ]}
            value={mobileView}
            onChange={setMobileView}
          />
        )}

        {/* Mobile preview overlay */}
        {previewOpen && <PreviewOverlay onClose={() => setPreviewOpen(false)} />}

        {/* Import overlays */}
        {importState.phase === "parsing" && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 100,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--surface-overlay)",
            }}
          >
            <div
              style={{
                background: "var(--ff-card)",
                borderRadius: "var(--radius-2xl)",
                border: "1px solid var(--ff-line)",
                padding: "26px 28px",
                width: "min(360px, calc(100vw - 32px))",
                boxShadow: "var(--shadow-xl)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 17,
                  fontWeight: 700,
                  color: "var(--ff-ink)",
                  marginBottom: 14,
                }}
              >
                {importState.scan
                  ? "Reading your scanned PDF"
                  : `Reading your ${importState.source}`}
              </div>
              {importState.scan ? (
                // OCR fallback: real progress (the page being read), not the
                // timed checklist, because this can run for a minute.
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="import-ocr-notice"
                  style={{ fontSize: 14, color: "var(--ff-ink)", lineHeight: 1.5 }}
                >
                  <p style={{ margin: 0 }}>
                    This PDF is a scan, so the text is being read from the page
                    images. That takes longer: up to a minute, and a little
                    more the first time. It is read on this device: the file
                    is not uploaded.
                  </p>
                  <p
                    style={{
                      margin: "12px 0 0",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontWeight: 600,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 15,
                        height: 15,
                        flexShrink: 0,
                        border: "2px solid var(--ff-line)",
                        borderTopColor: "var(--ff-accent)",
                        borderRadius: "50%",
                        animation: "spin 0.8s linear infinite",
                      }}
                    />
                    {importState.scan.page
                      ? `Reading page ${importState.scan.page} of ${importState.scan.pages}…`
                      : "Getting the text reader ready…"}
                  </p>
                </div>
              ) : (
                <ProcessSteps
                  steps={[
                    "Reading the file",
                    "Extracting the text",
                    "Detecting sections",
                    "Mapping to your CV",
                  ]}
                />
              )}
              <p
                role="status"
                data-testid="import-slow-hint"
                style={{
                  fontSize: 13,
                  color: "var(--ff-ink)",
                  lineHeight: 1.5,
                  margin: slowRead && !importState.scan ? "14px 0 0" : 0,
                }}
              >
                {slowRead && !importState.scan
                  ? "Still reading your file… A slow connection can make this take longer. You'll see the result, or what to try instead, as soon as it's done."
                  : null}
              </p>
              <p
                style={{
                  fontSize: 12,
                  color: "var(--ff-faint)",
                  lineHeight: 1.5,
                  margin: "16px 0 0",
                  paddingTop: 12,
                  borderTop: "1px solid var(--ff-line)",
                }}
              >
                This happens in your browser — your file is never uploaded. You&apos;ll
                review everything before it&apos;s added.
              </p>
            </div>
          </div>
        )}

        {importState.phase === "review" && (
          <MappingReview
            source={importState.source}
            parsed={importState.parsed}
            onConfirm={handleImportConfirm}
            onCancel={() => {
              // Cancelling a draft goes back to the text it was made from,
              // so a missing detail can be added and the draft made again.
              const backToText = Boolean(importState.parsed.viaDescription);
              setImportState({ phase: "idle" });
              if (backToText) setDescribeOpen(true);
            }}
          />
        )}

        {DESCRIBE_CV_ON && describeOpen && (
          <DescribeDialog
            text={describeText}
            onText={setDescribeText}
            onCancel={() => setDescribeOpen(false)}
            onDraft={handleDescribeDraft}
            onNothing={() =>
              // Counted like a file with nothing usable in it. A reason from
              // the closed set, never the text.
              track("cv_import_failed", { file_type: "description", error_reason: "mapping_empty" })
            }
          />
        )}

        {/* Guided-feedback toasts (section leave/done) — aria-live polite. */}
        <Toaster />
        {/* What a page of www handed over (6B): lib/carry.ts. */}
        <CarryIntake />

        {/* Export gate (guided feedback) — the only blocking dialog. */}
        <ExportGateDialog
          open={downloadGuardOpen}
          missing={downloadGuardOpen ? withoutEmailEmpty(getMissingItems(data)) : []}
          emailPrompt={
            emailAsk
              ? {
                  onSave: async (email) => {
                    const now = useCvStore.getState().data.personal;
                    updateSection("personal", { ...now, email });
                    trackStep1Action("email_prompt_accepted", readEntryPath());
                    setDownloadGuardOpen(false);
                    await runDownload(pendingExportKind);
                  },
                }
              : undefined
          }
          blanks={downloadGuardOpen ? getUnfilledBlanks(data) : []}
          onClose={() => setDownloadGuardOpen(false)}
          onGoFix={() => {
            setDownloadGuardOpen(false);
            // Missing required content first; with none, the first line that
            // still has a blank.
            const incomplete = getFirstIncompleteSection(data);
            const target = incomplete ?? getUnfilledBlanks(data)[0]?.sectionId ?? null;
            if (target) {
              // "Go and fix" from the export dialog, by kind of gap only.
              trackFix(
                "fix_started",
                !incomplete
                  ? "missing_metric"
                  : incomplete === "uaeEssentials"
                    ? "missing_gulf_field"
                    : "missing_detail",
                "export_gate",
              );
              onStepChange(target);
            }
          }}
          onExportAnyway={async () => {
            if (emailAsk) trackStep1Action("email_prompt_skipped", readEntryPath());
            setDownloadGuardOpen(false);
            await runDownload(pendingExportKind);
          }}
        />

        {/* Inline style block — keeps the responsive form-column rules close
            to the layout that uses them. */}
        <style>{`
          .ff-form-column {
            width: 100%;
            max-width: 100%;
            /* No clearance for the Edit|Preview pill any more: since 1A
               (2026-12-11) it is drawn only over the preview, which keeps
               its own 96px. --ff-col-pad-* tell the sticky Continue bar
               (.cv-nav-bar, globals.css) how far the column's edges are:
               they change with the side paddings below. */
            padding: 32px 24px 28px;
            --ff-col-pad-l: 24px;
            --ff-col-pad-r: 24px;
          }
          @media (min-width: 768px) {
            .ff-form-column { padding: 32px 36px 28px; --ff-col-pad-l: 36px; --ff-col-pad-r: 36px; }
          }
          @media (min-width: 1024px) {
            .ff-form-column { padding: 36px 40px 28px; max-width: 860px; --ff-col-pad-l: 40px; --ff-col-pad-r: 40px; }
          }
          .ff-support-footer {
            padding: 16px 24px 20px;
          }
          @media (min-width: 1280px) {
            .ff-form-column {
              padding: 28px 24px 28px 40px;
              --ff-col-pad-l: 40px;
              --ff-col-pad-r: 24px;
              /* The preview is a flex sibling column now, not an absolute
                 drawer laid over this one, so the form only needs the
                 --form-max readability cap. */
              max-width: var(--form-max);
            }
            .ff-form-column-review {
              /* Review step has no preview drawer, so it can use the whole
                 page width — capped so the 3-column grid (hero | templates |
                 customize) has enough room on wide displays. */
              max-width: clamp(1180px, 96vw, 1640px);
              margin-right: 0;
              padding: 28px 40px 28px 40px;
              --ff-col-pad-l: 40px;
              --ff-col-pad-r: 40px;
            }
          }
          /* ── Split shell ──────────────────────────────────────────
             Founder request 2026-10-24: the CV owns the whole right-hand
             column — top of the window to the bottom, out to the right
             edge — with the full page visible. The column is A4-shaped from
             the viewport height, so one page fills it with no gutter on any
             side. Below xl nothing here applies: .cv-shell-left has no box
             and the shell is the same flex column it always was. */
          .cv-shell { flex-direction: column; }
          .cv-shell-left { display: contents; }
          @media (min-width: 1280px) {
            .cv-shell { flex-direction: row; }
            .cv-shell-left {
              display: flex;
              flex-direction: column;
              flex: 1 1 0;
              min-width: 0;
              height: 100%;
              container-type: inline-size;
            }
            .cv-preview-col {
              --preview-col-w: clamp(460px, calc(100dvh * 0.7071), 48vw);
              position: relative;
              display: flex;
              flex-direction: column;
              flex-shrink: 0;
              width: var(--preview-col-w);
              height: 100%;
              background: var(--ff-sunken);
              border-left: 1px solid var(--ff-line);
              overflow: hidden;
            }
            /* Toolbar slides in from above on hover or keyboard focus. */
            .cv-preview-tools {
              transform: translateY(-100%);
              opacity: 0;
              transition: transform 180ms ease, opacity 180ms ease;
            }
            .cv-preview-col:hover .cv-preview-tools,
            .cv-preview-col:focus-within .cv-preview-tools {
              transform: none;
              opacity: 1;
            }
            /* No visible scrollbar: the sheet's scale derives from the
               column's clientWidth, and a scrollbar that came and went would
               re-scale the page. Wheel, touch and keyboard scrolling still
               work (the region is focusable). */
            .cv-preview-scroll { scrollbar-width: none; }
            .cv-preview-scroll::-webkit-scrollbar { display: none; }
            /* Narrow left column (about 1280-1500px windows): the secondary
               top-bar buttons drop their labels so the score chip and
               Download still fit on one row. */
            @container (max-width: 1040px) {
              .cv-top-btn-label { display: none; }
              .cv-top-btn-secondary { padding: 0 12px; }
            }
          }
          @media (prefers-reduced-motion: reduce) {
            .cv-preview-tools { transition: none; }
          }
          .cv-bead-strip::-webkit-scrollbar { display: none; }
        `}</style>
      </div>
      </DownloadContext.Provider>
      </ScoreReadinessContext.Provider>
      </ScoreReportContext.Provider>
    </ImportContext.Provider>
  );
};
