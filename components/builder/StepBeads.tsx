"use client";

import { BUILDER_PHASES, formatPhaseCounter, phaseIndexOf } from "../../lib/builderPhases";
import type { BuilderStep } from "../../lib/utils/steps";
import type { StepStatus } from "./Stepper";

type Props = {
  steps: BuilderStep[];
  statuses: Record<string, StepStatus>;
  currentId: string;
  onStepClick: (id: BuilderStep["id"]) => void;
  /** Optional right-aligned content on the context line (e.g. the UAE pill). */
  rightSlot?: React.ReactNode;
};

// One name per step (detail sweep F08): the bar says what the page heading
// says. "Contact" here against "Personal Info" on the page read as two
// different steps. Where the heading has a describing word in front
// ("Professional Summary", "Work Experience") the bar keeps the noun.
const STEP_LABELS: Record<string, string> = {
  personal: "Personal Info",
  uaeEssentials: "UAE Essentials",
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
  certifications: "Certifications",
  projects: "Projects",
  review: "Review",
};

// The tiny under-bar row has a tenth of the bar per label (54 to 92px), and
// three names do not always fit. Each of those is printed in full when its
// segment is at least `fits` px wide (a container query in the <style>
// below; the widths are the names measured at 10px, weight 800, plus a
// little air) and as `short` otherwise. The short form is the first word of
// the name, never another word and never a dotted abbreviation; "Certs" is
// the one exception, because "Certifications" is a single word.
const SHORT_LABELS: Record<string, { short: string; fits: 66 | 70 | 74 }> = {
  personal: { short: "Personal", fits: 66 },
  uaeEssentials: { short: "UAE", fits: 74 },
  certifications: { short: "Certs", fits: 70 },
};

const stateText = (status: StepStatus | undefined, isActive: boolean) =>
  isActive
    ? "current step"
    : status === "done"
      ? "completed"
      : status === "attention"
        ? "needs attention"
        : "not started";

// Map each step's state to our palette (not the mockup's hardcoded hex).
const segColor = (status: StepStatus | undefined, isActive: boolean) =>
  isActive
    ? "var(--ff-ink)"
    : status === "done"
      ? "var(--ff-accent)"
      : status === "attention"
        ? "var(--ff-warn)"
        : "var(--ff-line-strong)";

/**
 * "Segmented focus" stepper (founder design Concept 03). A context line names
 * the moment — "Part 3 of 4 · Skills and extras · Skills · next: Languages" —
 * over a ten-segment progress bar drawn as four groups, one per part
 * (guided start, 2026-12-21: "STEP 01 / 10" told a first-time visitor that
 * nine more screens stood in the way; lib/builderPhases.ts). Tiny labels
 * ride beneath on desktop. Far lighter than the old
 * chunky capsule row, and the segment bar flexes to any width so it never
 * scrolls sideways (the labels hide on mobile; the context line still says
 * where you are).
 *
 * Every segment stays a real button — done/current/future alike navigate
 * (audit UX-1) — with a tooltip + aria-label so nothing is lost when the labels
 * are hidden. The amber "needs attention" state (a required, visited, still
 * incomplete section) is preserved.
 */
export const StepBeads = ({ steps, statuses, currentId, onStepClick, rightSlot }: Props) => {
  const currentIndex = Math.max(0, steps.findIndex((s) => s.id === currentId));
  const activeLabel = STEP_LABELS[currentId] ?? steps[currentIndex]?.title ?? "";
  const next = steps[currentIndex + 1];
  const nextLabel = next ? STEP_LABELS[next.id] ?? next.title : null;
  const phaseIndex = phaseIndexOf(currentId);
  const phase = BUILDER_PHASES[phaseIndex];
  const byId = new Map(steps.map((s) => [s.id as string, s]));

  return (
    <div style={{ width: "100%", minWidth: 0 }} role="navigation" aria-label="CV builder progress">
      {/* Context line — where you are, what's next */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 9, flexWrap: "wrap", lineHeight: 1.1 }}>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            // --ff-muted, not --ff-faint: this is functional wayfinding text
            // (~2.3:1 in faint — below the 4.5:1 body-text floor).
            color: "var(--ff-muted)",
          }}
        >
          {formatPhaseCounter(phaseIndex)}
        </span>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ff-muted)" }} data-testid="phase-name">
          {phase.label}:
        </span>
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "-0.01em",
            color: "var(--ff-ink)",
          }}
        >
          {activeLabel}
        </span>
        <span className="cv-step-next" style={{ fontSize: 12, fontWeight: 600, color: "var(--ff-muted)" }}>
          {nextLabel ? `· next: ${nextLabel}` : "· final step"}
        </span>
        {rightSlot && <span style={{ marginLeft: "auto" }}>{rightSlot}</span>}
      </div>

      {/* Segmented bar — one segment per step, each a navigable button */}
      <div style={{ display: "flex", gap: 14, marginTop: 7 }} data-step-bar>
        {BUILDER_PHASES.map((group, groupIndex) => (
        <div
          key={group.id}
          role="group"
          aria-label={`${formatPhaseCounter(groupIndex)}: ${group.label}`}
          data-phase={group.id}
          data-current={groupIndex === phaseIndex ? "true" : "false"}
          style={{ flex: group.steps.length, minWidth: 0, display: "flex", gap: 5 }}
        >
        {group.steps.map((id) => byId.get(id)).filter((s): s is BuilderStep => Boolean(s)).map((step) => {
          const status = statuses[step.id];
          const isActive = step.id === currentId;
          const label = STEP_LABELS[step.id] ?? step.title;
          const shortLabel = SHORT_LABELS[step.id];
          return (
            <button
              key={step.id}
              type="button"
              className={shortLabel ? `cv-step-seg cv-step-seg-fits-${shortLabel.fits}` : "cv-step-seg"}
              onClick={() => onStepClick(step.id)}
              // Roving tabindex (audit F06): the bar is ONE tab stop — the
              // current step — and Left/Right/Home/End move between beads.
              // Ten separate tab stops stood between the top bar and the form.
              tabIndex={isActive ? 0 : -1}
              onKeyDown={(e) => {
                const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
                if (!keys.includes(e.key)) return;
                // Across the four groups: the bar is still one row of ten.
                const beads = Array.from(
                  e.currentTarget.closest("[data-step-bar]")?.querySelectorAll<HTMLButtonElement>(
                    "button.cv-step-seg",
                  ) ?? [],
                );
                const i = beads.indexOf(e.currentTarget);
                if (i === -1) return;
                e.preventDefault();
                const next =
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? beads.length - 1
                      : e.key === "ArrowLeft"
                        ? Math.max(0, i - 1)
                        : Math.min(beads.length - 1, i + 1);
                beads[next]?.focus();
              }}
              aria-current={isActive ? "step" : undefined}
              aria-label={`${label} — ${stateText(status, isActive)}`}
              title={label}
              style={{
                flex: 1,
                minWidth: 0,
                display: "flex",
                flexDirection: "column",
                gap: 5,
                padding: "2px 0 0",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              <span
                className="cv-step-seg-bar"
                style={{
                  display: "block",
                  height: 7,
                  borderRadius: 999,
                  background: segColor(status, isActive),
                  boxShadow: isActive ? "0 0 0 3px var(--ff-line)" : undefined,
                  transition: "background 200ms ease",
                }}
              />
              <span
                className="cv-step-seg-label"
                style={{
                  textAlign: "center",
                  fontSize: 10,
                  lineHeight: 1,
                  fontWeight: isActive ? 800 : 600,
                  // Untouched steps share --ff-muted with done ones (faint was
                  // ~2.3:1); state stays distinguishable via the segment bar
                  // colors, the tooltip, and the aria-label state text.
                  color: isActive
                    ? "var(--ff-ink)"
                    : status === "attention"
                      ? "var(--ff-warn)"
                      : "var(--ff-muted)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {shortLabel ? (
                  <>
                    <span className="cv-step-seg-full">{label}</span>
                    <span className="cv-step-seg-short">{shortLabel.short}</span>
                  </>
                ) : (
                  label
                )}
              </span>
            </button>
          );
        })}
        </div>
        ))}
      </div>

      <style>{`
        .cv-step-seg:hover .cv-step-seg-bar { filter: brightness(0.92); }
        /* Full name when the segment has room for it, first word otherwise. */
        .cv-step-seg { container-type: inline-size; }
        .cv-step-seg-full { display: none; }
        @container (min-width: 66px) {
          .cv-step-seg-fits-66 .cv-step-seg-full { display: inline; }
          .cv-step-seg-fits-66 .cv-step-seg-short { display: none; }
        }
        @container (min-width: 70px) {
          .cv-step-seg-fits-70 .cv-step-seg-full { display: inline; }
          .cv-step-seg-fits-70 .cv-step-seg-short { display: none; }
        }
        @container (min-width: 74px) {
          .cv-step-seg-fits-74 .cv-step-seg-full { display: inline; }
          .cv-step-seg-fits-74 .cv-step-seg-short { display: none; }
        }
        .cv-step-seg:focus-visible {
          outline: 2px solid var(--ff-accent);
          outline-offset: 3px;
          border-radius: 6px;
        }
        /* On a phone the line is the part and the step; "next" would wrap it
           onto a second line now that the part's name is on it. */
        @media (max-width: 479.98px) { .cv-step-next { display: none; } }
        @media (max-width: 639.98px) {
          .cv-step-seg-label { display: none !important; }
          /* With labels hidden each segment collapses to ~9px tall — an
             invisible vertical hit extension restores a ~45px tap target
             (audit UI-5 floor) with zero layout shift. Vertical-only so
             neighbouring segments (5px gaps) never overlap. */
          .cv-step-seg { position: relative; }
          .cv-step-seg::before { content: ""; position: absolute; inset: -18px 0; }
        }
      `}</style>
    </div>
  );
};
