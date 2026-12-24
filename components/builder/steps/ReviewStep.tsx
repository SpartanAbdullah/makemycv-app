"use client";

import { useHop } from "../../motion/useHop";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { track } from "../../../lib/analytics";
import { trackFix } from "../../../lib/analyticsEvents";
import { builderSteps } from "../../../lib/utils/steps";
import { getStepCompletion } from "../../../lib/utils/stepValidation";
import { getMissingItems } from "../../../lib/validation/cvRequirements";
import { useCvStore } from "../../../lib/store/cvStore";
import { exportToDocx } from "../../../lib/utils/docxExport";
import { downloadCV, renderCvPdf } from "../../../hooks/useDownloadCV";
import { useRouter } from "next/navigation";
import { handToChecker, lastExport, subscribeExport } from "../../../lib/lastExport";
import { buildCvFilename } from "../../../lib/utils/download";
import { downloadCvBackup } from "../../../lib/utils/download";
import { containsArabic, unjoinedArabicLetters } from "../../../lib/pdf/arabicText";
import { readCvBackup } from "../../../lib/utils/localStorage";
import { settingsForTemplate, templates, type TemplateBadge } from "../../../lib/templates";
import { TEMPLATE_TAG_CSS, TemplateTag } from "../../templates/TemplateBadges";
import { TemplateOmissionNote } from "../../templates/TemplateOmissionNote";
import {
  computeScore,
  computeDerivedStats,
  GRADE_LABELS,
} from "../../../lib/scoreEngine";
import { Icon } from "../Icon";
import { LENGTH_GUIDANCE, SENIORITY_LABELS, SUGGESTED_TEMPLATES } from "../../../lib/seniority";
import { useSeniority } from "../../../hooks/useSeniority";
import { CustomizePanel } from "../CustomizePanel";
import { StartOverDialog } from "../StartOverDialog";
import { useUiStore } from "../../../lib/store/uiStore";
import { TemplatePreviewModal } from "../../preview/TemplatePreviewModal";
import { ShareScoreCard } from "../../ShareScoreCard";
import { ProCard } from "../../pro/ProCard";
import { FeedbackCard } from "../../feedback/FeedbackCard";
import { APPLICATION_PACK_ON } from "../../../lib/config/applicationPack";
import { ScoreBasics } from "../ScoreBasics";
import { formatBasics, scoreReadiness } from "../../../lib/scoreReadiness";
import { useSharedScoreReport, useSharedScoreReadiness, useGuardedDownload } from "../BuilderShell";
import type { ExportKind } from "../BuilderShell";
import type { CvData } from "../../../lib/types/cv";
import { PRO_ACCOUNTS_ON } from "../../../lib/config/proAccounts";

const A4_W = 794;
const A4_H = 1123;

/**
 * Template thumbnail — A4-aspect mini-render using scale(width / 794).
 * Mirrors the production template renderer so the thumbnail looks like the
 * actual output, not a hand-drawn approximation.
 */
function TemplateThumb({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.22);

  useEffect(() => {
    const el = ref.current;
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

  return (
    <div
      ref={ref}
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "1 / 1.414",
        overflow: "hidden",
        borderRadius: 8,
        background: "white",
        border: "1px solid var(--ff-line)",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: A4_W,
          height: A4_H,
          transformOrigin: "top left",
          transform: `scale(${scale})`,
          pointerEvents: "none",
        }}
      >
        {children}
      </div>
    </div>
  );
}


/* ─── Review step ───────────────────────────────────────── */
// Two buttons side by side (Word / Share, Download / Restore backup). On a
// narrow phone they used to break their words onto two lines (detail sweep
// F15); now the words stay on one line and the second button drops below.
const PAIR_ROW: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8 };
const PAIR_BUTTON: React.CSSProperties = { flex: "1 1 auto", whiteSpace: "nowrap" };

export const ReviewStep = ({
  onBack,
  onJump,
}: {
  onBack: () => void;
  onJump: (stepId: string) => void;
}) => {
  const data = useCvStore((state) => state.data);
  // Arabic-script letters the PDF shaper has no forms for (E8.4) — named in the Arabic note.
  const unjoinedLetters = useMemo(() => unjoinedArabicLetters(JSON.stringify(data)), [data]);
  const parseSignals = useCvStore((state) => state.parseSignals);
  const updateSection = useCvStore((state) => state.updateSection);
  // Career stage (lib/seniority.ts): which templates to point at, and how long.
  const stage = useSeniority();
  const suggestedTemplateNames = SUGGESTED_TEMPLATES[stage.seniority]
    .map((id) => templates.find((t) => t.id === id)?.name)
    .filter((n): n is string => Boolean(n));

  const [shareCopied, setShareCopied] = useState(false);
  // A CV file was made since this page was opened (memory only, lib/lastExport.ts).
  const hasDownloaded = useSyncExternalStore(subscribeExport, () => lastExport() !== null, () => false);
  const [startOverOpen, setStartOverOpen] = useState(false);
  const pushToast = useUiStore((s) => s.pushToast);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);

  // Reuse BuilderShell's report instead of running the engine a second
  // time per commit (audit PERF-3). The local fallback only exists for
  // any future mount outside the shell.
  // "Check this CV": make the PDF (or reuse the one just downloaded, if the
  // CV has not changed since) and take it to the checker page.
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const checkThisCv = async () => {
    if (checking) return;
    setChecking(true);
    track("cta_click", { cta_id: "post_export_check_cv", cta_location: "review" });
    try {
      const cv = useCvStore.getState().data;
      const filename = buildCvFilename(cv, "pdf");
      // Always made fresh: a remembered download may be older than the CV.
      const blob = await renderCvPdf(cv, "pro", cv.settings.templateId ?? "classic");
      handToChecker(new File([blob], filename, { type: "application/pdf" }));
      router.push("/resume-checker");
    } catch {
      setChecking(false);
    }
  };
  const sharedReport = useSharedScoreReport();
  const fallbackReport = useMemo(
    () =>
      sharedReport
        ? null
        : computeScore(data, {
            mode: "builder",
            parseSignals: parseSignals ?? undefined,
          }),
    [sharedReport, data, parseSignals],
  );
  const score = sharedReport ?? fallbackReport!;

  const firstName =
    data.personal.firstName?.trim() ||
    data.personal.lastName?.trim() ||
    "friend";

  // Exports delegate to BuilderShell's DownloadContext — ONE export gate,
  // ONE downloading state, ONE error bar, ONE tip-jar trigger for the whole
  // builder (this step used to duplicate all four, which drifted from the
  // shell's behaviour). The un-gated fallback only exists for any future
  // mount outside the shell.
  const guarded = useGuardedDownload();
  const [fallbackDownloading, setFallbackDownloading] = useState(false);
  const fallbackExport = async (kind: ExportKind) => {
    setFallbackDownloading(true);
    try {
      // Call-time read, for the same reason as BuilderShell.runDownload: the
      // preview modal changes the template and downloads in one tick.
      const cv = useCvStore.getState().data;
      if (kind === "json") downloadCvBackup(cv);
      else if (kind === "docx") await exportToDocx(cv);
      else await downloadCV(cv, "pro", cv.settings.templateId ?? "classic");
    } finally {
      setFallbackDownloading(false);
    }
  };
  const isDownloading = guarded?.isDownloading ?? fallbackDownloading;
  const requestExport = (kind: ExportKind) => {
    if (guarded) void guarded.requestDownload(kind);
    else void fallbackExport(kind);
  };

  const handleExportDocx = () => requestExport("docx");
  const handleDownloadPdf = () => requestExport("pdf");
  const handleDownloadBackup = () => requestExport("json");

  // ---- Backup / restore ----
  // The CV exists only in this browser's localStorage. Clearing site data,
  // switching device, or a corrupted store loses it with no recovery path and
  // no server-side copy to fall back on. These two controls are that path.
  const importJson = useCvStore((s) => s.importJson);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [restoreNotice, setRestoreNotice] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  const handleRestoreFile = async (file: File) => {
    setRestoreNotice(null);
    let text: string;
    try {
      text = await file.text();
    } catch {
      setRestoreNotice({ tone: "error", text: "Couldn't read that file." });
      return;
    }
    const result = readCvBackup(text);
    if (!result.ok) {
      setRestoreNotice({
        tone: "error",
        text:
          result.reason === "unreadable"
            ? "That file isn't valid JSON. Pick the .json backup you downloaded here."
            : "That doesn't look like a MakeMyCV backup. Pick the .json file you downloaded here.",
      });
      return;
    }
    // Restoring replaces everything — confirm before destroying current work.
    const confirmed = window.confirm(
      "Restore this backup?\n\nThis replaces the CV currently in the builder. " +
        "If you want to keep it, cancel and download a backup first.",
    );
    if (!confirmed) return;
    importJson(result.data);
    setRestoreNotice({
      tone: "ok",
      text:
        result.migratedFrom !== null
          ? `Backup restored, and upgraded from an older version (v${result.migratedFrom}).`
          : "Backup restored.",
    });
  };

  // The CV lives only in this browser's localStorage — sharing the builder
  // URL would hand the recipient an EMPTY builder (audit UX-5). We share
  // the product link instead, native share sheet first (WhatsApp-first UAE
  // audience), clipboard as fallback.
  const handleShareLink = async () => {
    if (typeof navigator === "undefined") return;
    // UTM-tagged so a friend who arrives from a share shows up as its own
    // source in GA4 instead of "direct" (2026-10-24).
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "MakeMyCV — free UAE CV builder",
          url: "https://makemycv.ae/?utm_source=user_share&utm_medium=share_sheet&utm_campaign=review_step",
        });
        track("share_click", { method: "share_sheet", surface: "review" });
      } catch {
        /* share sheet dismissed */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText("https://makemycv.ae/?utm_source=user_share&utm_medium=copy_link&utm_campaign=review_step");
      track("share_click", { method: "copy_link", surface: "review" });
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      /* clipboard blocked — silently ignore */
    }
  };

  // The card just chosen hops once; the border and the word "Selected" say the same.
  const [hopClass, hop] = useHop();
  const handleTemplateChange = (id: string) => {
    if (id !== data.settings.templateId) hop(id);
    updateSection("settings", settingsForTemplate(data.settings, id));
  };

  // Only REQUIRED sections may warn (house rule in lib/validation/
  // cvRequirements.ts). Until 2026-10 this list included Certifications and
  // Projects, so a CV scored "Strong" still carried an amber "MISSING SECTIONS"
  // box pointing at optional steps (audit F05). Optional empties are now a
  // neutral "you could also add" row, never a warning.
  //
  // The box names the missing DETAIL, not the whole section (detail sweep
  // F21): with only an email and a school name empty it used to read "2
  // sections recruiters expect are still empty: Personal Info, Education".
  // getMissingItems() is the same list the export dialog shows, so the two
  // can no longer disagree; it covers exactly the required sections.
  const missingItems = useMemo(() => getMissingItems(data), [data]);
  const missingBySection = useMemo(() => {
    const groups: Array<{ id: (typeof missingItems)[number]["sectionId"]; title: string; labels: string[] }> = [];
    for (const m of missingItems) {
      const last = groups[groups.length - 1];
      if (last && last.id === m.sectionId) last.labels.push(m.label);
      else groups.push({ id: m.sectionId, title: m.sectionTitle, labels: [m.label] });
    }
    return groups;
  }, [missingItems]);
  const optionalEmpty = builderSteps.filter(
    (step) => step.id !== "review" && !step.required && !getStepCompletion(step, data),
  );

  /* ── Stats + label come from the engine — never recomputed locally.
        The old local copies used different rules (untrimmed bullets, a
        second threshold table), which is how "0 of 9 measurable bullets"
        could sit beside "Strong CV" (audit §4 symptom b). ── */
  const stats = useMemo(() => computeDerivedStats(data), [data]);
  const scoreCategoryLabel = GRADE_LABELS[score.grade];
  // The number is drawn only once the basics are in (guided start); the top
  // bar reads the same value, so the two never show different things.
  const sharedReadiness = useSharedScoreReadiness();
  const readiness = useMemo(() => sharedReadiness ?? scoreReadiness(data), [sharedReadiness, data]);
  const scoreReady = readiness.ready;

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: 24 }}
      className="ff-review-root"
    >
      {/* Responsive grid (1 / 2 / 3 columns) — see <style> at the bottom of
          this component. Areas: hero | templates | customize. */}
      <div className="ff-review-grid">
        {/* ── Left: hero + score + actions ───────────────── */}
        <div
          className="ff-review-hero"
          style={{ display: "flex", flexDirection: "column", gap: 22 }}
        >
          <div>
            <h1
              className="cv-step-heading cv-step-heading-hero"
              tabIndex={-1}
              style={{ outline: "none" }}
            >
              {/* "Looking good" above an amber "Missing sections" box read as
                  two verdicts at once (2026-11-21). The score and its
                  thresholds are unchanged; only this greeting defers to the
                  required-section check. */}
              {/* A CV that is still mostly empty is not "nearly there": an
                  empty one read "Nearly there, friend." beside 0/100 and a
                  card saying "Getting started" (detail sweep F54). Below 40
                  the greeting is the building one whatever is missing. */}
              {score.total < 40
                ? "Let's build this out,"
                : missingItems.length > 0
                  ? "Nearly there,"
                  : "Looking good,"}
              <br />
              <span className="accent">{firstName}.</span>
            </h1>
            <p className="cv-step-subtitle" style={{ maxWidth: 380 }}>
              {scoreReady ? (
                <>Your CV scores {score.total}/100 on our UAE hiring rubric.</>
              ) : (
                <>Your CV score appears when the basics are in ({formatBasics(readiness)} so far).</>
              )}{" "}
              {missingItems.length > 0
                ? `${missingItems.length === 1 ? "One required detail is" : `${missingItems.length} required details are`} still missing. Fill ${missingItems.length === 1 ? "it" : "them"} in before you download.`
                : "Take a final look, pick a template, and download."}
            </p>
          </div>

          {/* Missing REQUIRED details — the only amber surface here */}
          {missingItems.length > 0 && (
            <div
              style={{
                borderRadius: 12,
                border: "1px solid #F7E2A3",
                background: "var(--ff-warn-soft)",
                padding: 16,
              }}
            >
              <p
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--ff-warn)",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  fontFamily: "var(--font-body)",
                }}
              >
                Still to fill in
              </p>
              <ul
                style={{
                  marginTop: 10,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  listStyle: "none",
                  padding: 0,
                }}
              >
                {missingBySection.map((group) => (
                  <li
                    key={group.id}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      columnGap: 10,
                      rowGap: 4,
                    }}
                  >
                  <button
                    type="button"
                    onClick={() => {
                      // Which KIND of gap was acted on; the step is the only input.
                      trackFix(
                        "fix_started",
                        group.id === "uaeEssentials" ? "missing_gulf_field" : "missing_detail",
                        "review",
                      );
                      onJump(group.id);
                    }}
                    aria-label={`Go to ${group.title}`}
                    style={{
                      flexShrink: 0,
                      borderRadius: 999,
                      border: "1px solid #F7E2A3",
                      background: "white",
                      padding: "5px 14px",
                      fontSize: 12.5,
                      fontWeight: 500,
                      color: "var(--ff-warn)",
                      cursor: "pointer",
                    }}
                  >
                    {group.title}
                  </button>
                  <span
                    style={{
                      fontSize: 12.5,
                      lineHeight: 1.45,
                      color: "var(--ff-ink)",
                      minWidth: 0,
                    }}
                  >
                    {group.labels.join(" · ")}
                  </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Optional sections still empty — neutral, never a warning */}
          {optionalEmpty.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  color: "var(--ff-muted)",
                  fontFamily: "var(--font-body)",
                }}
              >
                Optional — add if relevant:
              </span>
              {optionalEmpty.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onJump(step.id)}
                  style={{
                    borderRadius: 999,
                    border: "1px solid var(--ff-line)",
                    background: "var(--ff-card)",
                    padding: "4px 12px",
                    fontSize: 12.5,
                    fontWeight: 500,
                    color: "var(--ff-ink-2)",
                    cursor: "pointer",
                  }}
                >
                  {step.title}
                </button>
              ))}
            </div>
          )}

          {/* Score card */}
          <div
            style={{
              padding: 22,
              background: "var(--ff-card)",
              border: "1px solid var(--ff-line)",
              borderRadius: 16,
            }}
          >
            {scoreReady ? (
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <ScoreDonut total={score.total} />
              <div>
                <div
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 22,
                    color: "var(--ff-ink)",
                    fontWeight: 600,
                  }}
                >
                  {scoreCategoryLabel}
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body)",
                    fontSize: 13,
                    color: "var(--ff-muted)",
                    marginTop: 4,
                  }}
                >
                  {data.personal.headline?.trim() || "Your CV"} · UAE hiring
                  rubric
                </div>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    marginTop: 8,
                    fontFamily: "var(--font-body)",
                    fontSize: 10,
                    color: "var(--ff-accent)",
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: "var(--ff-accent)",
                    }}
                  />
                  Live score · {score.total}/100
                </div>
              </div>
            </div>
            ) : (
              <ScoreBasics readiness={readiness} />
            )}
            <div
              style={{
                height: 1,
                background: "var(--ff-line)",
                margin: "18px 0",
              }}
            />
            <div
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <StatRow
                label="Measurable bullets"
                value={
                  stats.totalBullets > 0
                    ? `${stats.measurableBullets} of ${stats.totalBullets}`
                    : "—"
                }
              />
              <StatRow
                label="UAE essentials filled"
                value={
                  stats.uaeFilledCount === 3
                    ? "All ✓"
                    : `${stats.uaeFilledCount} of 3`
                }
              />
              <StatRow
                label="Sections complete"
                value={`${builderSteps.filter((s) => s.id !== "review" && getStepCompletion(s, data)).length} of ${builderSteps.length - 1}`}
              />
              <StatRow
                label="Expected length"
                value={`${stats.expectedPages} page${stats.expectedPages > 1 ? "s" : ""}`}
              />
            </div>
          </div>

          {/* Action stack */}
          <div
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className="cv-btn-primary cv-btn--lg"
              style={{ width: "100%" }}
            >
              {isDownloading ? (
                <>
                  <span
                    style={{
                      width: 15,
                      height: 15,
                      border: "2px solid white",
                      borderTopColor: "transparent",
                      borderRadius: "50%",
                      display: "inline-block",
                      animation: "spin 1s linear infinite",
                    }}
                  />
                  Preparing PDF…
                </>
              ) : (
                <>
                  <Icon name="download" size={15} />
                  Download my CV — no watermark
                </>
              )}
            </button>
            <div style={PAIR_ROW}>
              <button
                type="button"
                onClick={handleExportDocx}
                className="cv-btn-secondary"
                style={PAIR_BUTTON}
              >
                Download as Word
              </button>
              <button
                type="button"
                onClick={handleShareLink}
                className="cv-btn-secondary"
                style={PAIR_BUTTON}
              >
                {shareCopied ? "Link copied ✓" : "Share MakeMyCV"}
              </button>
            </div>
            <p
              style={{
                fontSize: 12,
                color: "var(--ff-faint)",
                textAlign: "center",
                marginTop: 4,
              }}
            >
              PDF is best for applications. The Word file is a plain,
              editable layout: it does not follow the template.
            </p>
            {/* "Did MakeMyCV help?" (23 Dec 2026): only once a CV has really
                been downloaded, and under the buttons, so the one just pressed
                does not move. Not in the strip at the top: that one is as tall
                as a phone allows (smoke:share). */}
            {hasDownloaded && !guarded?.failed && (
              <div className="pt-2 empty:hidden">
                <FeedbackCard surface="post_download" />
              </div>
            )}
            {/* Arabic disclosure (session 4, 2026-10-31): the PDF path shapes
                Arabic itself and sets it in Vazirmatn as one run per line —
                docs/arabic-pdf.md lists what that costs. Say so where the
                download starts, not after the file is sent. */}
            {containsArabic(JSON.stringify(data)) && (
              <p
                role="note"
                style={{
                  fontSize: 12,
                  lineHeight: 1.5,
                  color: "var(--ff-faint)",
                  textAlign: "center",
                  marginTop: 0,
                }}
              >
                This CV contains Arabic. The PDF sets it in the same Arabic face
                as the preview; a line that mixes Arabic and English prints
                entirely in that face, and some applicant-tracking systems may
                not match Arabic keywords from a PDF. The Word file keeps the
                text exactly as typed.
                {/* E8.4 (session 6): the Arabic, Persian and Urdu letters the
                    shaper covers are rendered and checked; a letter it has no
                    forms for is named here, not silently printed unjoined. */}
                {unjoinedLetters.length > 0 &&
                  ` These letters print unjoined in the PDF: ${unjoinedLetters.join(" ")}.`}
              </p>
            )}
            {/* Free CV-vs-job diagnosis — a natural next step once the CV is
                built. Routes to the standalone JD Match page; the CV stays in
                this browser and only the pasted job text is sent. */}
            <Link
              href="/jd-match"
              className="cv-btn-secondary"
              style={{ width: "100%", textDecoration: "none" }}
            >
              <Icon name="lightbulb" size={14} />
              Tailor my CV to a job ad
            </Link>
            {/* "Check this CV" (share-first, 2026-12): the PDF is made here
                and walked to the checker, so there is nothing to upload
                again. Nothing is read or sent until the person presses
                "Check this CV" on the checker page, which says what it sends. */}
            <button
              type="button"
              className="cv-btn-secondary"
              style={{ width: "100%" }}
              disabled={checking}
              data-testid="review-check-cv"
              onClick={checkThisCv}
            >
              <Icon name="search" size={14} />
              {checking ? "Preparing…" : "Check this CV in the ATS checker"}
            </button>
            {/* Cover letter v1 (WP-9) — the second product, introduced
                in-flow as a peer offer. The page discloses what leaves the
                browser before anything is sent. */}
            <Link
              href="/cover-letter"
              className="cv-btn-secondary"
              style={{ width: "100%", textDecoration: "none" }}
            >
              <Icon name="edit" size={14} />
              Write my cover letter
            </Link>
            {/* LinkedIn recruiter message (product #3, 2026-10-31) — same
                peer offer, same disclosure-before-send pattern on its page. */}
            <Link
              href="/linkedin-message"
              className="cv-btn-secondary"
              style={{ width: "100%", textDecoration: "none" }}
            >
              <Icon name="linkedin" size={14} />
              Message the recruiter on LinkedIn
            </Link>
            <div style={{ textAlign: "center" }}>
              {scoreReady && <ShareScoreCard total={score.total} />}
            </div>
            {/* MakeMyCV Pro (22 Dec 2026): the only Pro line in the builder,
                under every download button and never before one. */}
            {APPLICATION_PACK_ON && <ProCard id="review_step" variant="quiet" />}

            {/* Backup / restore — deliberately separated from the export
                actions above. A .json backup is not something you send to an
                employer, and grouping it with "Download my CV — no watermark" would
                invite exactly that mistake. */}
            <div
              style={{
                marginTop: 4,
                padding: 12,
                border: "1px solid var(--ff-hairline, rgba(0,0,0,0.1))",
                borderRadius: 10,
              }}
            >
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  margin: 0,
                  color: "var(--ff-ink, inherit)",
                }}
              >
                Keep a backup
              </p>
              <p
                style={{
                  fontSize: 12,
                  color: "var(--ff-faint)",
                  margin: "4px 0 10px",
                  lineHeight: 1.5,
                }}
              >
                Your CV is saved in this browser only
                {PRO_ACCOUNTS_ON ? ", not in any account" : " — there is no account"}. A
                backup file lets you restore it on another device, or if this
                browser&rsquo;s data is cleared.
              </p>
              <div style={PAIR_ROW}>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="cv-btn-secondary"
                  style={PAIR_BUTTON}
                >
                  Download backup
                </button>
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="cv-btn-secondary"
                  style={PAIR_BUTTON}
                >
                  Restore backup
                </button>
              </div>
              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  // Reset first so picking the same file twice re-fires change.
                  e.target.value = "";
                  if (file) void handleRestoreFile(file);
                }}
              />
              {restoreNotice ? (
                <p
                  role="status"
                  style={{
                    fontSize: 12,
                    marginTop: 8,
                    marginBottom: 0,
                    lineHeight: 1.5,
                    color:
                      restoreNotice.tone === "error"
                        ? "var(--ff-danger, #b42318)"
                        : "var(--ff-success, #0E7C4A)",
                  }}
                >
                  {restoreNotice.text}
                </p>
              ) : null}

              {/* Start over (audit 2026-11, O7). Until this, nothing could
                  clear the CV: on a shared computer the next person opened
                  the builder onto someone else's details. A quiet text
                  control, well away from the downloads; the dialog offers the
                  backup before anything is cleared. */}
              <div
                style={{
                  marginTop: 12,
                  paddingTop: 10,
                  borderTop: "1px solid var(--ff-line)",
                  fontSize: 12,
                  lineHeight: 1.5,
                  color: "var(--ff-muted)",
                }}
              >
                Using a shared computer, or want a clean page?{" "}
                <button
                  type="button"
                  onClick={() => setStartOverOpen(true)}
                  data-testid="start-over"
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    font: "inherit",
                    fontWeight: 600,
                    color: "var(--ff-ink)",
                    textDecoration: "underline",
                    textUnderlineOffset: 2,
                    cursor: "pointer",
                  }}
                >
                  Start a new CV
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* ── Middle: choose a template ─────────────────────── */}
        <div
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
          className="ff-review-templates"
        >
          <div>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 22,
                color: "var(--ff-ink)",
                fontWeight: 600,
                letterSpacing: "-0.01em",
              }}
            >
              Choose a template
            </div>
            <div
              style={{
                fontFamily: "var(--font-body)",
                fontSize: 12.5,
                color: "var(--ff-muted)",
                marginTop: 3,
              }}
            >
              All {templates.length} export as real text, not images. Classic
              and ATS Clean are the safest picks for online applications.
            </div>
            {/* By career stage (lib/seniority.ts). A suggestion: nothing is
                chosen for the person and every template stays available. */}
            <div
              data-testid="stage-template-guidance"
              style={{ fontFamily: "var(--font-body)", fontSize: 12.5, color: "var(--ff-ink-2)", marginTop: 6, lineHeight: 1.5 }}
            >
              {SENIORITY_LABELS[stage.seniority]} CVs often suit{" "}
              {suggestedTemplateNames.join(" or ")}. {LENGTH_GUIDANCE[stage.seniority]}
            </div>
          </div>

          <TemplateOmissionNote templateId={data.settings.templateId} data={data} />

          <div className="ff-templates-grid">
            {templates.map((tmpl) => {
              const isSelected = data.settings.templateId === tmpl.id;
              return (
                <TemplateCard
                  key={tmpl.id}
                  name={tmpl.name}
                  description={tmpl.description}
                  badges={tmpl.badges}
                  selected={isSelected}
                  hopClass={hopClass(tmpl.id)}
                  onClick={() => handleTemplateChange(tmpl.id)}
                  onPreview={() => setPreviewTemplateId(tmpl.id)}
                >
                  <TemplateGalleryPreview Render={tmpl.Render} data={data} />
                </TemplateCard>
              );
            })}
          </div>
        </div>

        {/* ── Right: customize panel ────────────────────────── */}
        <div className="ff-review-customize">
          <CustomizePanel />
        </div>
      </div>

      {/* Back nav */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-start",
          paddingTop: 12,
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="cv-btn-secondary"
        >
          <Icon name="chevron-left" size={13} />
          Back
        </button>
      </div>

      {/* Export gate + tip jar render once at shell level (DownloadContext);
          the local duplicates were removed when exports were unified. */}

      {startOverOpen ? (
        <StartOverDialog
          onCancel={() => setStartOverOpen(false)}
          onCleared={() => {
            setStartOverOpen(false);
            setRestoreNotice(null);
            pushToast("Cleared. This is a new, empty CV.");
            onJump("personal");
          }}
        />
      ) : null}

      <TemplatePreviewModal
        templateId={previewTemplateId}
        open={previewTemplateId !== null}
        onClose={() => setPreviewTemplateId(null)}
        onSelect={(id) => {
          handleTemplateChange(id);
          setPreviewTemplateId(null);
        }}
        onDownload={(id) => {
          handleTemplateChange(id);
          setPreviewTemplateId(null);
          handleDownloadPdf();
        }}
      />

      <style>{`
        /* Stacked on mobile: hero → templates → customize. */
        .ff-review-grid {
          display: grid;
          grid-template-columns: 1fr;
          grid-template-areas: "hero" "templates" "customize";
          gap: 28px;
        }
        .ff-review-hero      { grid-area: hero; }
        .ff-review-templates { grid-area: templates; }
        .ff-review-customize { grid-area: customize; }

        /* Sticky design intent: the score hero and customize panel stay
           pinned (position: sticky against <main>, the single scroll
           container — top: 0, no topbar offset needed) while the template
           gallery scrolls past. On short viewports the pinned columns scroll
           internally via max-height + overflow-y. align-self: start is
           mandatory — grid items stretch by default and sticky silently
           no-ops on a stretched item.
           The pinned columns end above the cookie banner while it shows
           (--mmcv-consent-clear, lib/consentClearance.ts): on a desktop first
           visit the banner covered "Start a new CV" at the foot of the left
           column, and a pinned column cannot be scrolled out from under it. */

        /* 2 columns at 1200px+: hero | templates, with customize joining the
           left rail under hero. Sticky left rail, gallery scrolls. */
        @media (min-width: 1200px) {
          .ff-review-grid {
            grid-template-columns: 1fr 1.4fr;
            grid-template-areas:
              "hero templates"
              "customize templates";
            gap: 28px 32px;
          }
          .ff-review-hero,
          .ff-review-customize {
            align-self: start;
            position: sticky;
            top: 0;
            max-height: calc(100dvh - var(--topbar-h) - var(--progressbar-h) - 56px - var(--mmcv-consent-clear, 0px));
            overflow-y: auto;
            overscroll-behavior: contain;
          }
          .ff-review-hero { padding-bottom: 8px; }
        }

        /* 3 columns at 1500px+: hero | templates | customize. Fills the empty
           right rail on wide displays. Same sticky rails as the 2-col layout. */
        @media (min-width: 1500px) {
          .ff-review-grid {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 0.9fr);
            grid-template-areas: "hero templates customize";
            gap: 32px;
          }
          .ff-review-hero,
          .ff-review-customize {
            align-self: start;
            position: sticky;
            top: 0;
            max-height: calc(100dvh - var(--topbar-h) - var(--progressbar-h) - 56px - var(--mmcv-consent-clear, 0px));
            overflow-y: auto;
            overscroll-behavior: contain;
          }
          .ff-review-hero { padding-bottom: 8px; }
        }

        .ff-templates-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
        }
        /* On the 3-col layout the templates column is narrower — keep it
           2-up there, expand to 3-up only on the 2-col layout where the
           templates rail is wider. */
        @media (min-width: 880px) and (max-width: 1499px) {
          .ff-templates-grid { grid-template-columns: 1fr 1fr 1fr; }
        }
        ${TEMPLATE_TAG_CSS}
      `}</style>
    </div>
  );
};

/* ─── Memoized gallery thumbnail (audit PERF-4) ──────────────
   Six full A4 template trees are mounted at once in the gallery; without
   memo, every unrelated ReviewStep state change (share feedback, modal
   opens) re-rendered all six. memo skips them unless the CV data or the
   template itself changes. content-visibility lets the browser skip
   painting thumbnails that are scrolled off-screen (mobile stacks them
   in one column). */
const TemplateGalleryPreview = memo(function TemplateGalleryPreview({
  Render,
  data,
}: {
  Render: (props: { data: CvData; plan?: "free" | "pro" }) => React.ReactElement;
  data: CvData;
}) {
  return (
    <div style={{ contentVisibility: "auto", containIntrinsicSize: "auto 320px" }}>
      <TemplateThumb>
        <Render data={data} plan="pro" />
      </TemplateThumb>
    </div>
  );
});

/* ─── Score donut ───────────────────────────────────────── */
const ScoreDonut = ({ total }: { total: number }) => {
  const angle = total * 3.6;
  return (
    <div
      style={{
        width: 90,
        height: 90,
        borderRadius: "50%",
        background: `conic-gradient(var(--ff-accent) 0 ${angle}deg, var(--ff-line) ${angle}deg)`,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
        transition: "background 800ms cubic-bezier(0.4,0,0.2,1)",
      }}
    >
      <div
        style={{
          width: 74,
          height: 74,
          borderRadius: "50%",
          background: "var(--ff-card)",
          display: "grid",
          placeItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 26,
              fontWeight: 700,
              color: "var(--ff-ink)",
              lineHeight: 1,
            }}
          >
            {total}
          </div>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              color: "var(--ff-muted)",
              letterSpacing: "0.14em",
              marginTop: 3,
              textTransform: "uppercase",
            }}
          >
            / 100
          </div>
        </div>
      </div>
    </div>
  );
};

const StatRow = ({ label, value }: { label: string; value: string }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      fontFamily: "var(--font-body)",
      fontSize: 13,
      color: "var(--ff-ink-2)",
    }}
  >
    <span>{label}</span>
    <span
      style={{
        fontFamily: "var(--font-mono)",
        fontSize: 12,
        color: "var(--ff-ink)",
        fontWeight: 600,
      }}
    >
      {value}
    </span>
  </div>
);

/* The preview button is 28px wide and 12px from the card's edge; the card's
   own padding is 8px. 28 + 12 - 8, plus 6px of air. */
const PREVIEW_BUTTON_ROOM = 38;

const TemplateCard = ({
  name,
  description,
  badges,
  selected,
  hopClass,
  onClick,
  onPreview,
  children,
}: {
  name: string;
  description: string;
  badges?: TemplateBadge[];
  selected: boolean;
  hopClass: string;
  onClick: () => void;
  onPreview?: () => void;
  children: ReactNode;
}) => (
  /* Stretched-button card (audit WP-7 / axe nested-interactive): the
     thumbnail is a scaled render of the real template — links and all — so
     it must not live INSIDE a button. The card is a plain box; the select
     control is a transparent <button> stretched over it (zIndex 1) and the
     "open full preview" control sits above that (zIndex 3) as a sibling.
     `inert` keeps the thumbnail's links out of the tab order.

     Nothing on the card is drawn over anything else (detail sweep F12,
     2026-12-10): the badges have a row of their own above the thumbnail, and
     the description stops short of the preview button.
     `containerType` lets that row read the card's width, so the two badges
     stack on a narrow phone card (TEMPLATE_TAG_CSS). */
  <div
    className={hopClass}
    style={{
      position: "relative",
      overflow: "hidden",
      containerType: "inline-size",
      padding: 8,
      borderRadius: 14,
      background: selected ? "var(--ff-accent-soft)" : "var(--ff-card)",
      border: `2px solid ${selected ? "var(--ff-accent)" : "var(--ff-line)"}`,
      display: "flex",
      flexDirection: "column",
      transition:
        "background var(--transition-base), border-color var(--transition-base)",
    }}
  >
    <TemplateTag badges={badges} />
    <div inert aria-hidden="true">{children}</div>
    <div
      aria-hidden="true"
      style={{
        marginTop: 10,
        padding: "0 4px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 6,
      }}
    >
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 14,
          color: "var(--ff-ink)",
          fontWeight: 600,
        }}
      >
        {name}
      </div>
      {selected && (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontFamily: "var(--font-body)",
            fontSize: 10,
            color: "var(--ff-accent)",
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          <span
            className="ff-selected-dot"
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--ff-accent)",
            }}
          />
          Selected
        </span>
      )}
    </div>
    <p
      aria-hidden="true"
      style={{
        fontSize: 11,
        color: "var(--ff-faint)",
        marginTop: 4,
        padding: "0 4px",
        // The preview button sits in this corner: the text ends before it
        // instead of running underneath.
        paddingRight: onPreview ? PREVIEW_BUTTON_ROOM : 4,
        lineHeight: 1.4,
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
      }}
    >
      {description}
    </p>
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`${name} template — ${description}`}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 1,
        background: "transparent",
        border: "none",
        borderRadius: 12,
        padding: 0,
        cursor: "pointer",
      }}
    />
    {onPreview && (
      /* ff-hit-target: the -8px ::before halo extends the 28px button to a
         44px tap zone. The inline position:absolute overrides the class's
         position:relative but the button is still a positioned containing
         block, so the halo resolves against it. */
      <button
        type="button"
        className="ff-hit-target"
        onClick={onPreview}
        aria-label={`Open ${name} full preview`}
        title="Open full preview"
        style={{
          position: "absolute",
          bottom: 12,
          right: 12,
          zIndex: 3,
          width: 28,
          height: 28,
          borderRadius: 8,
          background: "var(--ff-ink)",
          color: "white",
          border: "none",
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
          opacity: 0.92,
        }}
      >
        <Icon name="search" size={13} />
      </button>
    )}
  </div>
);
