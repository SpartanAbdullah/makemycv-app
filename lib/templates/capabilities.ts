import type { CvData, CvSettings } from "../types/cv";

/**
 * What each template actually prints (product audit 2026-11, T6–T8).
 *
 * Until this file existed the only way to learn that a template leaves out
 * the photo or the date of birth was to pick it and compare the page with
 * what you typed — four templates dropped the date of birth and two the
 * photo with no notice, and the Colours control did nothing on the default
 * template. The lists below are the one place that says so; the Design panel
 * and the template notices read them.
 *
 * Plain data on purpose: `lib/` unit tests cannot import the `.tsx`
 * registry. `capabilities.test.ts` reads the template sources and fails when
 * a list here stops matching what a template file does, so a template that
 * gains (or loses) a field cannot drift away from its notice.
 *
 * Both render paths count: a field is "printed" only when the live template
 * AND its PDF layout in `components/pdf/CVDocument.tsx` print it.
 */

/** Templates that never draw the photo, whatever the user's switch says. */
export const TEMPLATES_WITHOUT_PHOTO: readonly string[] = ["harvard", "professional"];

/**
 * Templates that draw the photo in one fixed shape: Professional Photo is
 * always round, so "Square" in the Design panel changed nothing there
 * (detail sweep F25). The panel offers only show / hide on these.
 */
export const TEMPLATES_WITH_FIXED_PHOTO_SHAPE: readonly string[] = ["professional-photo"];

/** Templates that never print the date of birth. */
export const TEMPLATES_WITHOUT_DATE_OF_BIRTH: readonly string[] = [
  "harvard",
  "onyx",
  "professional",
  "professional-photo",
];

/**
 * Templates that draw nothing in the user's accent colour, whatever the
 * settings. Harvard prints black only.
 */
export const TEMPLATES_WITHOUT_ACCENT: readonly string[] = ["harvard"];

/**
 * Templates with the opt-in "Highlights" switch (`settings.highlights`,
 * lib/templates/highlights.ts). A user asked for it on ATS Clean and Classic
 * (feedback 2026-12-08); the same day it was extended to every template whose
 * skills print as a line of text, and to Modern, whose colours were fixed.
 * The five templates left out (Executive, Executive Split, Corporate, Onyx,
 * Sandstone) already print skills in boxes and take the colour by design;
 * Harvard stays plain on purpose.
 */
export const TEMPLATES_WITH_HIGHLIGHTS: readonly string[] = [
  "ats-clean",
  "classic",
  "modern",
  "professional",
  "professional-photo",
  "gulf-standard",
  "chronicle",
  "banner",
];

/**
 * Templates whose ONLY use of the accent colour is Highlights. Classic and
 * Modern print in their own fixed colours until the switch is on, so their
 * colour swatches stay hidden until then (a picker whose choice never shows
 * is a dead control).
 */
export const TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS: readonly string[] = ["classic", "modern"];

/**
 * What switching Highlights on changes, per template, in the words the Design
 * panel prints under the switch. It differs because the templates start from
 * different places: Banner's labels are already in the colour, Modern's
 * skills are already in boxes.
 */
const HIGHLIGHTS_SUMMARY: Record<string, string> = {
  "ats-clean": "Skills in boxes, and your colour on labels and section headings.",
  classic: "Skills in boxes, and your colour on labels and section headings.",
  modern: "Your colour on the labels, the section headings and the skill boxes.",
  professional: "Skills in boxes, and your colour on the labels.",
  "professional-photo": "Skills in boxes, and your colour on the labels.",
  "gulf-standard": "Skills in boxes, and your colour on the labels.",
  chronicle: "Skills in boxes, and your colour on the labels.",
  banner: "Skills in boxes, in your colour.",
};

/** The sentence under the Highlights switch; empty for a template without it. */
export const highlightsSummary = (templateId: string | undefined): string =>
  HIGHLIGHTS_SUMMARY[templateId ?? "classic"] ?? "";

export type TemplateCapabilities = {
  printsPhoto: boolean;
  /** The photo follows the user's Round / Square choice (false: no photo, or one fixed shape). */
  photoShapeApplies: boolean;
  printsDateOfBirth: boolean;
  /** The template source draws something in the accent colour (possibly only with Highlights on). */
  usesAccent: boolean;
  supportsHighlights: boolean;
};

export const getTemplateCapabilities = (templateId: string | undefined): TemplateCapabilities => {
  const id = templateId ?? "classic";
  return {
    printsPhoto: !TEMPLATES_WITHOUT_PHOTO.includes(id),
    photoShapeApplies:
      !TEMPLATES_WITHOUT_PHOTO.includes(id) && !TEMPLATES_WITH_FIXED_PHOTO_SHAPE.includes(id),
    printsDateOfBirth: !TEMPLATES_WITHOUT_DATE_OF_BIRTH.includes(id),
    usesAccent: !TEMPLATES_WITHOUT_ACCENT.includes(id),
    supportsHighlights: TEMPLATES_WITH_HIGHLIGHTS.includes(id),
  };
};

/**
 * Whether the colour the user picks shows up on the page RIGHT NOW: the
 * question the Design panel asks before drawing its swatches. Classic answers
 * yes only once Highlights is switched on.
 */
export const accentShows = (
  templateId: string | undefined,
  settings: Pick<CvSettings, "highlights">,
): boolean => {
  const id = templateId ?? "classic";
  if (TEMPLATES_WITHOUT_ACCENT.includes(id)) return false;
  if (TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS.includes(id)) return settings.highlights === true;
  return true;
};

/**
 * Templates that, with Highlights off, draw one small thing in the chosen
 * colour and nothing else. The Design panel says so under the swatches
 * (detail sweep F63: on ATS Clean a new colour changed one thin line and
 * nothing told the person why so little happened). Measured on a full CV,
 * 2026-12-11: a change of colour touched 0.3% of ATS Clean's page, against
 * 0.7% to 1.8% on Chronicle, the Professionals and Gulf Standard (headings,
 * rules, the headline) and 13% or more on the banner and sidebar templates.
 * `capabilities.test.ts` fails if ATS Clean starts using the colour
 * elsewhere without this sentence changing.
 */
const ACCENT_NOTE: Record<string, string> = {
  "ats-clean":
    "On this template your colour is the one line under your name and details. Switch Highlights on to use it on labels, headings and skills too.",
};

/** The sentence under the colour swatches, or "" when the colour needs no note. */
export const accentNote = (
  templateId: string | undefined,
  settings: Pick<CvSettings, "highlights">,
): string => (settings.highlights === true ? "" : (ACCENT_NOTE[templateId ?? "classic"] ?? ""));

export type OmittedDetail = "photo" | "dateOfBirth";

/**
 * The details this user has asked to show that `templateId` will not print.
 * Empty when there is nothing to warn about — a user with no photo is not
 * told that a template has no photo slot.
 */
export const getOmittedDetails = (
  templateId: string | undefined,
  data: Pick<CvData, "personal" | "settings">,
): OmittedDetail[] => {
  const caps = getTemplateCapabilities(templateId);
  const omitted: OmittedDetail[] = [];
  const wantsPhoto = Boolean(
    data.personal.photo && data.personal.showPhoto && data.settings.photoShape !== "hidden",
  );
  if (wantsPhoto && !caps.printsPhoto) omitted.push("photo");
  if (data.personal.dateOfBirth?.trim() && !caps.printsDateOfBirth) omitted.push("dateOfBirth");
  return omitted;
};

const DETAIL_WORDS: Record<OmittedDetail, string> = {
  photo: "your photo",
  dateOfBirth: "your date of birth",
};

/**
 * One sentence for the notice, or null when nothing is left out. Describes
 * the template, never the person, and names the way out.
 */
export const describeOmittedDetails = (
  templateName: string,
  omitted: OmittedDetail[],
): string | null => {
  if (omitted.length === 0) return null;
  const words = omitted.map((d) => DETAIL_WORDS[d]);
  const list = words.length === 1 ? words[0] : `${words[0]} or ${words[1]}`;
  const pronoun = omitted.length === 1 ? "it" : "them";
  return `The ${templateName} template does not print ${list}. Pick another template if you want ${pronoun} on your CV.`;
};
