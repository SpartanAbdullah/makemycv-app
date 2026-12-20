import { builderSteps } from "../../lib/utils/steps";
import type { BuilderStep } from "../../lib/utils/steps";
import { BUILDER_PHASES, formatPhaseCounter, phaseIndexOf } from "../../lib/builderPhases";

/**
 * Step title block mounted at the top of every builder step (audit
 * UI-3/UX-7: 8 of 10 steps had no heading at all — the only wayfinding
 * was a 12px bead label that scrolls off-screen on phones).
 *
 * Gives every step: an h1 landmark for screen readers, a one-line
 * plain-English purpose statement, and the step's ATS tip. The printed
 * "Step 06 / 10" counter that sat on the h1's right is gone (detail sweep
 * F08): the progress bar's context line prints the same counter a few
 * lines above it on every screen size, so one screen said it twice. The
 * part ("Part 1 of 4: About you") is still read out after the heading for
 * screen readers.
 *
 * The h1 carries tabIndex={-1} so BuilderShell can move focus here on
 * step change (keyboard/SR users land on the new step's heading instead
 * of being dropped on <body>).
 */
export const StepHeader = ({ stepId }: { stepId: BuilderStep["id"] }) => {
  const index = builderSteps.findIndex((s) => s.id === stepId);
  const step = builderSteps[index];
  if (!step) return null;

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <h1 className="cv-step-heading" tabIndex={-1} style={{ outline: "none" }}>
          {step.title}
        </h1>
        <p className="sr-only">
          {/* The same words the progress bar prints (guided start): the
              part, never a count of ten. */}
          {formatPhaseCounter(phaseIndexOf(stepId))}: {BUILDER_PHASES[phaseIndexOf(stepId)].label}
        </p>
      </div>
      {step.subtitle && (
        <p className="cv-step-subtitle" style={{ marginTop: 6 }}>
          {step.subtitle}
        </p>
      )}
      <p
        style={{
          marginTop: 8,
          fontSize: 12,
          lineHeight: 1.5,
          color: "var(--ff-accent)",
          fontWeight: 500,
        }}
      >
        ATS tip: {step.atsTip}
      </p>
    </div>
  );
};
