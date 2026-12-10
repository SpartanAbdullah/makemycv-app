"use client";

import { useEffect, useState } from "react";
import { useCvStore } from "../../lib/store/cvStore";
import { getTemplateById } from "../../lib/templates";
import { accentNote, accentShows, getTemplateCapabilities, highlightsSummary } from "../../lib/templates/capabilities";
import type { CvFontFamily, CvPersonal, PhotoShape } from "../../lib/types/cv";
import { onColor } from "../../lib/utils/color";
import { applyPhotoChoice, photoChoice, type PhotoChoice } from "../../lib/utils/photoSetting";
import { Icon } from "./Icon";

// Curated, professional accent palette. Ordered blues → greens → warm → neutral.
// Every colour renders readably because the templates derive contrast-safe text
// from the accent (lib/utils/color.ts) — so even the lighter "Sand" is safe.
//
// "Pine" is the colour every new CV starts with (DEFAULT_ACCENT below; the
// store's default settings and lib/templates/theme.ts hold the same value).
// It was not on this list (detail sweep F10), so a new CV had no swatch
// ticked and the custom-colour field stood open with a link reading "Hide
// custom colour". Twelve swatches also make two even rows of six.
const DEFAULT_ACCENT = "#1e5b54";
const ACCENT_SWATCHES: { label: string; hex: string }[] = [
  { label: "Midnight", hex: "#1E2A4A" },
  { label: "Royal", hex: "#1E40AF" },
  { label: "Slate", hex: "#334155" },
  { label: "Pine", hex: "#1E5B54" },
  { label: "Teal", hex: "#0F766E" },
  { label: "Emerald", hex: "#047857" },
  { label: "Forest", hex: "#14532D" },
  { label: "Burgundy", hex: "#7A1F2B" },
  { label: "Plum", hex: "#6B21A8" },
  { label: "Bronze", hex: "#92400E" },
  { label: "Graphite", hex: "#33373D" },
  { label: "Sand", hex: "#C9A96A" },
];

// The list shows the face and what kind of face it is ("Inter: plain and
// modern"). The bare names said nothing to someone who does not know them
// (detail sweep F62).
const FONT_FAMILIES: { label: string; value: CvFontFamily; sample: string; kind: string }[] = [
  { label: "Sans", value: "sans", sample: "Inter", kind: "plain and modern" },
  { label: "Display", value: "display", sample: "Bricolage", kind: "more character" },
  { label: "Serif", value: "serif", sample: "Instrument", kind: "classic serif" },
];

const PHOTO_SHAPES: { label: string; value: PhotoShape }[] = [
  { label: "Round", value: "round" },
  { label: "Square", value: "square" },
  { label: "Hidden", value: "hidden" },
];

// For a template that draws the photo in one fixed shape (Professional
// Photo: always round). "Square" changed nothing there (detail sweep F25).
const PHOTO_FIXED_ROUND: { label: string; value: PhotoShape }[] = [
  { label: "Round", value: "round" },
  { label: "Hidden", value: "hidden" },
];

const HIGHLIGHT_OPTIONS: { label: string; value: "off" | "on" }[] = [
  { label: "Off", value: "off" },
  { label: "On", value: "on" },
];

const SLIDER_GREEN = "var(--ff-accent)";
const SLIDER_TRACK = "#2B3648";
const SLIDER_TICK = "#94A3B8";

const Group = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div>
    <div
      style={{
        fontFamily: "var(--font-body)",
        fontSize: 10,
        letterSpacing: "0.12em",
        color: "var(--ff-muted)",
        textTransform: "uppercase",
        marginBottom: 10,
      }}
    >
      {label}
    </div>
    {children}
  </div>
);

const Divider = () => (
  <div style={{ borderTop: "1px solid var(--ff-line)" }} />
);

// − / + end buttons for the stepped slider.
const StepButton = ({
  glyph,
  onClick,
  disabled,
  ariaLabel,
}: {
  glyph: string;
  onClick: () => void;
  disabled: boolean;
  ariaLabel: string;
}) => (
  <button
    type="button"
    className="ff-hit-target"
    onClick={onClick}
    disabled={disabled}
    aria-label={ariaLabel}
    style={{
      width: 28,
      height: 28,
      flexShrink: 0,
      borderRadius: 999,
      border: "1px solid var(--ff-line)",
      background: "var(--ff-paper)",
      color: "var(--ff-ink-2)",
      fontSize: 16,
      lineHeight: 1,
      display: "grid",
      placeItems: "center",
      cursor: disabled ? "default" : "pointer",
      opacity: disabled ? 0.4 : 1,
      padding: 0,
    }}
  >
    {glyph}
  </button>
);

/**
 * Discrete slider (min..max integer steps) styled like the reference: a dark
 * track with tick notches, a green capsule thumb, and −/＋ ends. Values are
 * discrete so there's no drag state — click a position, use the ends, or
 * arrow-key. Rendered at module level so react-compiler is happy.
 */
const StepSlider = ({
  value,
  min,
  max,
  onChange,
  leftLabel,
  rightLabel,
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  leftLabel: string;
  rightLabel: string;
  ariaLabel: string;
}) => {
  const steps = max - min;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const pct = ((clamp(value) - min) / steps) * 100;
  const labelStyle: React.CSSProperties = {
    fontSize: 11,
    color: "var(--ff-muted)",
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {/* Named after their slider (detail sweep F11): four pairs of buttons
            were all called "Decrease" and "Increase". */}
        <StepButton
          glyph="−"
          ariaLabel={`Decrease ${ariaLabel.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - 1))}
        />
        <div
          role="slider"
          tabIndex={0}
          aria-label={ariaLabel}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clamp(value)}
          // "3 of 5", and the end words where they apply ("1 of 5, narrow").
          aria-valuetext={`${clamp(value)} of ${max}${
            clamp(value) === min ? `, ${leftLabel}` : clamp(value) === max ? `, ${rightLabel}` : ""
          }`}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const rel = Math.min(
              1,
              Math.max(0, (e.clientX - rect.left) / rect.width),
            );
            onChange(clamp(Math.round(rel * steps) + min));
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              onChange(clamp(value - 1));
            } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              onChange(clamp(value + 1));
            }
          }}
          style={{
            position: "relative",
            flex: 1,
            height: 36,
            cursor: "pointer",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "50%",
              height: 4,
              marginTop: -2,
              borderRadius: 2,
              background: SLIDER_TRACK,
            }}
          />
          {Array.from({ length: steps + 1 }).map((_, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: `${(i / steps) * 100}%`,
                top: "50%",
                width: 2,
                height: 10,
                marginTop: -5,
                marginLeft: -1,
                borderRadius: 1,
                background: SLIDER_TICK,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              left: `${pct}%`,
              top: "50%",
              width: 12,
              height: 22,
              marginTop: -11,
              marginLeft: -6,
              borderRadius: 6,
              background: SLIDER_GREEN,
              border: "2px solid #fff",
              boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
            }}
          />
        </div>
        <StepButton
          glyph="+"
          ariaLabel={`Increase ${ariaLabel.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + 1))}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 6,
        }}
      >
        <span style={labelStyle}>{leftLabel}</span>
        <span style={labelStyle}>{rightLabel}</span>
      </div>
    </div>
  );
};

const Segmented = <T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { label: string; value: T; sample?: string }[];
  value: T;
  onChange: (v: T) => void;
  /** Names the group for a screen reader; each button says whether it is
   *  the selected one (detail sweep F11: neither was said). */
  ariaLabel: string;
}) => (
  <div
    role="group"
    aria-label={ariaLabel}
    style={{
      display: "inline-flex",
      background: "var(--ff-paper)",
      border: "1px solid var(--ff-line)",
      borderRadius: 10,
      padding: 3,
      gap: 2,
    }}
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={String(opt.value)}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(opt.value)}
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 12,
            fontWeight: active ? 600 : 500,
            padding: "5px 12px",
            borderRadius: 7,
            border: "none",
            background: active ? "var(--ff-ink)" : "transparent",
            color: active ? "white" : "var(--ff-ink-2)",
            cursor: "pointer",
            transition: "background 120ms",
          }}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const CustomizePanel = () => {
  const data = useCvStore((s) => s.data);
  const updateSection = useCvStore((s) => s.updateSection);
  const settings = data.settings;

  const setSetting = <K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K],
  ) => {
    updateSection("settings", { ...settings, [key]: value });
  };

  const accentColor = settings.accentColor ?? DEFAULT_ACCENT;
  // A colour picker whose choice never shows up is a dead control. Harvard
  // prints black only; Classic and Modern draw nothing in the accent colour
  // (product audit 2026-11, T6 — the control did nothing on the default
  // template). The swatches give way to one line saying so. Classic takes
  // the colour only with Highlights on, so its swatches follow that switch.
  const showColours = accentShows(settings.templateId, settings);
  // Highlights (user feedback 2026-12-08): shown only on the templates that
  // draw it (ATS Clean, Classic), never as a control that does nothing.
  const caps = getTemplateCapabilities(settings.templateId);
  const supportsHighlights = caps.supportsHighlights;

  // Photo: ONE setting shared with the Personal step's "Show photo on CV"
  // switch (lib/utils/photoSetting.ts, detail sweep F24). The control is
  // drawn only where it can change the page (F25): not on a CV with no photo,
  // and not on a template that prints none, where one line says so instead.
  const hasPhoto = Boolean(data.personal.photo);
  const photoNow = photoChoice({
    showPhoto: data.personal.showPhoto,
    photoShape: settings.photoShape,
  });
  const setPhoto = (choice: PhotoChoice) => {
    const now = useCvStore.getState().data;
    const next = applyPhotoChoice(
      choice,
      { showPhoto: now.personal.showPhoto, photoShape: now.settings.photoShape },
      { keepShape: !caps.photoShapeApplies },
    );
    if (now.settings.photoShape !== next.photoShape) {
      updateSection("settings", { ...now.settings, photoShape: next.photoShape });
    }
    if (Boolean(now.personal.showPhoto) !== next.showPhoto) {
      updateSection("personal", { ...now.personal, showPhoto: next.showPhoto } as CvPersonal);
    }
  };
  const highlightsOn = settings.highlights === true;
  const isCustomColor = !ACCENT_SWATCHES.some(
    (sw) => sw.hex.toLowerCase() === accentColor.toLowerCase(),
  );
  const pageMargins = settings.pageMargins ?? 3;
  const fontSize = settings.fontSize ?? 3;
  const lineHeight = settings.lineHeight ?? 3;
  const sectionSpacing = settings.sectionSpacing ?? 3;

  // Custom-colour drawer, revealed by the "Use custom colour" link. Opens by
  // default when the saved accent isn't one of the presets so it stays visible.
  const [showCustom, setShowCustom] = useState(isCustomColor);

  // Typeable hex field — local draft so the user can type freely; committed
  // on blur/Enter. A short code ("#abc") is taken as its long form. Anything
  // else stays in the field as typed and the line under it, which is always
  // there, turns amber: until 2026-12 a code that could not be read was
  // swapped back for the old colour without a word (detail sweep F61). The
  // line never appears or goes, so leaving the field moves nothing.
  const [hexDraft, setHexDraft] = useState(accentColor);
  // The text that could not be read when the field was left. The line is
  // amber only while the field still holds exactly that: typing, or a new
  // colour from a swatch, clears it without anything being reset.
  const [hexRejected, setHexRejected] = useState<string | null>(null);
  const hexUnread = hexRejected !== null && hexRejected === hexDraft;
  useEffect(() => {
    setHexDraft(accentColor);
  }, [accentColor]);

  const commitHexDraft = () => {
    const typed = hexDraft.trim();
    const long = typed.match(/^#?([0-9a-fA-F]{6})$/);
    const short = typed.match(/^#?([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
    const code = long
      ? long[1]
      : short
        ? `${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
        : null;
    if (code) {
      const normalized = `#${code.toLowerCase()}`;
      setHexDraft(normalized);
      setSetting("accentColor", normalized);
    } else if (typed === "") {
      setHexDraft(accentColor);
    } else {
      setHexRejected(hexDraft);
    }
  };

  return (
    <div
      style={{
        background: "var(--ff-card)",
        border: "1px solid var(--ff-line)",
        borderRadius: 14,
        padding: 18,
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      {/* Founder, 2026-10-24: the card is headed "Your call" and runs in the
          order a person actually decides things — photo, typeface, colour,
          then the fine-tuning sliders under their own "Design & Font" label.
          (It used to open with the four sliders under a "Design & Font"
          card heading and bury Photo at the bottom.) */}
      <div>
        <div
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 16,
            fontWeight: 600,
            color: "var(--ff-ink)",
            marginBottom: 2,
          }}
        >
          Your call
        </div>
        <div style={{ fontSize: 12, color: "var(--ff-muted)", lineHeight: 1.5 }}>
          Live preview updates as you tweak.
        </div>
      </div>

      {hasPhoto && caps.printsPhoto ? (
        <Group label="Photo">
          <div data-testid="photo-control">
            <Segmented
              ariaLabel="Photo"
              options={caps.photoShapeApplies ? PHOTO_SHAPES : PHOTO_FIXED_ROUND}
              value={caps.photoShapeApplies || photoNow === "hidden" ? photoNow : "round"}
              onChange={setPhoto}
            />
          </div>
          {!caps.photoShapeApplies && (
            <p
              style={{
                margin: "8px 0 0",
                fontFamily: "var(--font-body)",
                fontSize: 12.5,
                lineHeight: 1.45,
                color: "var(--ff-muted)",
              }}
            >
              The {getTemplateById(settings.templateId).name} template draws the photo round.
            </p>
          )}
        </Group>
      ) : hasPhoto && photoNow !== "hidden" ? (
        <Group label="Photo">
          <p
            data-testid="photo-fixed-note"
            style={{
              margin: 0,
              fontFamily: "var(--font-body)",
              fontSize: 12.5,
              lineHeight: 1.45,
              color: "var(--ff-muted)",
            }}
          >
            The {getTemplateById(settings.templateId).name} template does not print a
            photo. Pick another template to show yours.
          </p>
        </Group>
      ) : null}

      <Group label="Font style">
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            maxWidth: 240,
          }}
        >
          <select
            value={settings.fontFamily ?? "sans"}
            onChange={(e) =>
              setSetting("fontFamily", e.target.value as CvFontFamily)
            }
            aria-label="Font style"
            style={{
              appearance: "none",
              WebkitAppearance: "none",
              width: "100%",
              border: "1px solid var(--ff-line)",
              borderRadius: 10,
              background: "var(--ff-paper)",
              padding: "9px 34px 9px 12px",
              fontFamily: "var(--font-body)",
              fontSize: 13,
              fontWeight: 600,
              color: "var(--ff-ink)",
              cursor: "pointer",
            }}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.sample}: {f.kind}
              </option>
            ))}
          </select>
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              right: 12,
              pointerEvents: "none",
              color: "var(--ff-muted)",
              display: "inline-flex",
            }}
          >
            <Icon name="chevron-down" size={14} />
          </span>
        </div>
      </Group>

      {supportsHighlights ? (
      <>
      <Divider />

      <Group label="Highlights">
        <div data-testid="highlights-control">
          <Segmented
            ariaLabel="Highlights"
            options={HIGHLIGHT_OPTIONS}
            value={highlightsOn ? "on" : "off"}
            onChange={(v) => setSetting("highlights", v === "on")}
          />
        </div>
        <p
          style={{
            margin: "8px 0 0",
            fontFamily: "var(--font-body)",
            fontSize: 12.5,
            lineHeight: 1.45,
            color: "var(--ff-muted)",
          }}
        >
          {highlightsSummary(settings.templateId)} The layout and the text stay the same.
        </p>
      </Group>
      </>
      ) : null}

      {showColours ? (
      <>
      <Divider />

      <Group label="Colours">
        {/* Rows of six at most, so twelve swatches never leave one alone on
            a row of its own (detail sweep F10). */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, 40px)",
            maxWidth: 6 * 40 + 5 * 10,
            gap: 10,
            alignItems: "center",
          }}
        >
          {ACCENT_SWATCHES.map((sw) => {
            const active =
              accentColor.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                title={sw.label}
                aria-label={sw.label}
                aria-pressed={active}
                onClick={() => setSetting("accentColor", sw.hex)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  padding: 3,
                  background: "var(--ff-ink)",
                  border: "none",
                  cursor: "pointer",
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <span
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    background: sw.hex,
                    display: "grid",
                    placeItems: "center",
                    color: onColor(sw.hex),
                  }}
                >
                  {active && <Icon name="check" size={16} />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Where the colour is one small thing on this template, say so:
            a swatch that seems to do nothing reads as a broken control
            (detail sweep F63). */}
        {accentNote(settings.templateId, settings) ? (
          <p
            data-accent-note
            style={{
              margin: "12px 0 0",
              fontFamily: "var(--font-body)",
              fontSize: 12,
              lineHeight: "18px",
              color: "var(--ff-muted)",
            }}
          >
            {accentNote(settings.templateId, settings)}
          </p>
        ) : null}

        <button
          type="button"
          onClick={() => setShowCustom((v) => !v)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            marginTop: 14,
            color: "var(--ff-accent)",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {showCustom ? "Hide custom colour" : "Use custom colour"}
        </button>

        {showCustom && (
          <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginTop: 10,
            }}
          >
            <input
              type="color"
              value={accentColor}
              aria-label="Choose your own colour"
              onChange={(e) => setSetting("accentColor", e.target.value)}
              style={{
                width: 40,
                height: 34,
                border: "1px solid var(--ff-line)",
                borderRadius: 10,
                background: "transparent",
                cursor: "pointer",
                padding: 0,
              }}
            />
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => setHexDraft(e.target.value)}
              onBlur={commitHexDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitHexDraft();
                }
              }}
              aria-label="Accent colour hex code"
              aria-describedby="accent-hex-hint"
              spellCheck={false}
              maxLength={7}
              className="cv-input"
              style={{
                width: 96,
                height: 34,
                padding: "7px 8px",
                fontSize: 12,
                fontFamily: "var(--font-mono)",
                borderRadius: 10,
              }}
            />
          </div>
          <p
            id="accent-hex-hint"
            data-hex-hint
            data-state={hexUnread ? "unread" : "idle"}
            role={hexUnread ? "status" : undefined}
            style={{
              margin: "6px 0 0",
              fontFamily: "var(--font-body)",
              fontSize: 12,
              lineHeight: "18px",
              // Room for two lines either way, so the amber wording cannot
              // push the controls below it when the field is left.
              minHeight: 36,
              color: hexUnread ? "var(--ff-warn)" : "var(--ff-muted)",
            }}
          >
            {hexUnread
              ? "Not a colour code. Use # and six characters, such as #1e5b54."
              : "A colour code: # and six characters, such as #1e5b54."}
          </p>
          </>
        )}
      </Group>
      </>
      ) : (
      <>
      <Divider />

      <Group label="Colours">
        <p
          data-testid="colours-fixed-note"
          style={{
            margin: 0,
            fontFamily: "var(--font-body)",
            fontSize: 12.5,
            lineHeight: 1.45,
            color: "var(--ff-muted)",
          }}
        >
          The {getTemplateById(settings.templateId).name} template prints in
          its own fixed colours.{" "}
          {supportsHighlights
            ? "Switch on Highlights to choose a colour."
            : "Pick another template to choose a colour."}
        </p>
      </Group>
      </>
      )}

      <Divider />

      {/* Fine-tuning sliders, grouped under their own label now that the
          card heading no longer names them. */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 14,
            fontWeight: 600,
            color: "var(--ff-ink)",
            marginBottom: -6,
          }}
        >
          Design &amp; Font
        </div>

        <Group label={`Page margins: ${pageMargins}`}>
          <StepSlider
            value={pageMargins}
            min={1}
            max={5}
            onChange={(v) => setSetting("pageMargins", v)}
            leftLabel="narrow"
            rightLabel="wide"
            ariaLabel="Page margins"
          />
        </Group>

        <Group label={`Font size: ${fontSize}`}>
          <StepSlider
            value={fontSize}
            min={1}
            max={5}
            onChange={(v) => setSetting("fontSize", v)}
            leftLabel="smaller"
            rightLabel="larger"
            ariaLabel="Font size"
          />
        </Group>

        <Group label={`Line height: ${lineHeight}`}>
          <StepSlider
            value={lineHeight}
            min={1}
            max={5}
            onChange={(v) => setSetting("lineHeight", v)}
            leftLabel="tight"
            rightLabel="loose"
            ariaLabel="Line height"
          />
        </Group>

        <Group label={`Section spacing: ${sectionSpacing}`}>
          <StepSlider
            value={sectionSpacing}
            min={1}
            max={5}
            onChange={(v) => setSetting("sectionSpacing", v)}
            leftLabel="compact"
            rightLabel="airy"
            ariaLabel="Section spacing"
          />
        </Group>
      </div>
    </div>
  );
};
