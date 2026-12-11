"use client";

import { Icon } from "./Icon";
import { useBuilderView } from "./BuilderViewContext";

export const NavigationButtons = ({
  onBack,
  onNext,
  backLabel = "← Back",
  nextLabel = "Continue →",
  disableNext,
  showSkip,
  onSkip,
  nextType = "button",
}: {
  onBack?: () => void;
  onNext?: () => void;
  backLabel?: string;
  nextLabel?: string;
  disableNext?: boolean;
  showSkip?: boolean;
  onSkip?: () => void;
  /** "submit" when rendered inside a <form> so Enter still implicitly
   *  submits (react-hook-form's handleSubmit preventDefaults the click,
   *  so onNext never double-fires). */
  nextType?: "button" | "submit";
}) => {
  const { openPreview } = useBuilderView();
  // Back + Skip + Preview + Continue do not fit one row at 390px with every
  // label written out: with all four, Preview is the eye alone.
  const eyeOnly = Boolean(onBack && showSkip && onSkip);
  return (
  // The bar stays at the bottom of the form's view on every step (Step 1
  // experiment 1A, 2026-12-11): .cv-nav-bar in globals.css is the sticky
  // strip, and BuilderShell keeps a field that takes the keyboard clear of
  // it (found by data-sticky-nav). .cv-nav-row holds the gap, the wrapping
  // and the tighter phone paddings: at 375px "Continue →" used to break
  // onto two lines beside Back and Skip (detail sweep F15).
  <div className="cv-nav-bar" data-sticky-nav>
  <div
    className="cv-nav-row"
    style={{
      display: "flex",
      alignItems: "center",
    }}
  >
    {onBack && (
      <button
        type="button"
        onClick={onBack}
        className="cv-btn-secondary"
        style={{ flexShrink: 0 }}
      >
        {backLabel}
      </button>
    )}
    {showSkip && onSkip && (
      <button
        type="button"
        onClick={onSkip}
        className="cv-btn-secondary"
        style={{ flexShrink: 0, color: "var(--text-muted)" }}
        aria-label="Skip for now"
      >
        {/* Four buttons on a phone: the words " for now" give their room to
            the Preview button (.cv-nav-skip-rest, globals.css). The name
            read out stays "Skip for now". */}
        Skip<span className={eyeOnly ? "cv-nav-skip-rest" : undefined}> for now</span>
      </button>
    )}
    {/* Below 1280px the CV is not beside the form: this opens it. The form
        stays mounted underneath, so nothing typed is lost. Hidden from
        1280px up by .cv-nav-preview (globals.css). */}
    {openPreview && (
      <button
        type="button"
        onClick={openPreview}
        className="cv-btn-secondary cv-nav-preview"
        aria-label={eyeOnly ? "Preview your CV" : undefined}
        style={{ flexShrink: 0 }}
      >
        <Icon name="eye" size={14} />
        {!eyeOnly && "Preview"}
      </button>
    )}
    {onNext && (
      <button
        type={nextType}
        onClick={onNext}
        disabled={disableNext}
        className="cv-btn-primary"
        style={{ flex: "1 1 auto" }}
      >
        {nextLabel}
      </button>
    )}
  </div>
  <p className="cv-nav-saved">Saved in this browser</p>
  </div>
  );
};
