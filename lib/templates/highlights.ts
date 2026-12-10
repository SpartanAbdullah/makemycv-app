import type { CvSettings } from "../types/cv";
import { mix, softTint } from "../utils/color";
import type { CvTheme } from "./theme";

/**
 * "Highlights" for the plain single-column templates (user feedback
 * 2026-12-08: keep the ATS Clean and Classic structure, give it the visual
 * weight of the design-led templates, and let the colour be chosen).
 *
 * One opt-in switch (`settings.highlights`). On, a template in
 * TEMPLATES_WITH_HIGHLIGHTS prints its skills as chips and draws the
 * personal-details labels and the section headings in the accent colour. Off
 * (the default, and every CV saved before the switch existed) nothing changes.
 *
 * What does NOT change either way: one column, the same sections in the same
 * order, every word real text in reading order. A chip is a box around a
 * skill name, not an image.
 *
 * Both renderers resolve their colours here, so the preview and the PDF
 * cannot drift: lib/templates/{ats-clean,classic}.tsx and the two layouts in
 * components/pdf/CVDocument.tsx.
 */
export const highlightsOn = (settings: Pick<CvSettings, "highlights">): boolean =>
  settings.highlights === true;

export type HighlightColors = {
  /** Labels ("Visa:") and section headings: the accent, readable on white. */
  ink: string;
  /** Chip background: a pale tint of the accent. Opaque (the PDF takes no alpha). */
  chipFill: string;
  /** Chip outline: the readable accent mixed most of the way to white. */
  chipBorder: string;
};

export const resolveHighlights = (
  theme: Pick<CvTheme, "accent" | "accentText">,
): HighlightColors => ({
  ink: theme.accentText,
  chipFill: softTint(theme.accent, 0.93),
  chipBorder: mix(theme.accentText, "#ffffff", 0.7),
});

/**
 * Chip geometry in CSS px, shared by the preview and (through pt()) the PDF.
 * Padding is in px, not em, so a chip keeps its shape at every font level.
 */
export const HIGHLIGHT_CHIP = {
  radius: 4,
  paddingY: 2,
  paddingX: 8,
  gap: 6,
} as const;
