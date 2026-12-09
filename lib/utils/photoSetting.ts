/**
 * One photo setting for two screens (detail sweep F24, 2026-12-08).
 *
 * The CV stores two things: `personal.showPhoto` (the "Show photo on CV"
 * switch on the Personal step) and `settings.photoShape` ("round" | "square"
 * | "hidden", the Photo control in the Design panel). The templates and the
 * PDF print a photo only when there is one, the switch is on AND the shape is
 * not "hidden". That rule is unchanged and nothing here touches how a photo
 * prints.
 *
 * What was wrong is that each screen wrote its own half: "Hidden" in the
 * Design panel left the Personal step's switch on with neither Round nor
 * Square selected, and switching the photo on again there did nothing
 * because the shape was still "hidden". Both screens now read `photoChoice()`
 * and write `applyPhotoChoice()`, so they cannot disagree.
 *
 * Pure on purpose: the Design panel, the Personal step and the unit test all
 * use the same two functions.
 */
import type { PhotoShape } from "../types/cv";

export type PhotoChoice = PhotoShape; // "round" | "square" | "hidden"

type Stored = { showPhoto?: boolean; photoShape?: PhotoShape };

/** The shape to draw when the photo is shown; a stored "hidden" falls back to round. */
export const storedPhotoShape = (photoShape: PhotoShape | undefined): "round" | "square" =>
  photoShape === "square" ? "square" : "round";

/**
 * What both screens show as selected. "hidden" covers both ways of not
 * printing a photo: the switch off, or the shape set to "hidden" (CVs saved
 * before this change can hold the second with the switch still on).
 */
export const photoChoice = ({ showPhoto, photoShape }: Stored): PhotoChoice =>
  !showPhoto || photoShape === "hidden" ? "hidden" : storedPhotoShape(photoShape);

/**
 * The two values to store for a choice.
 *
 * - "hidden" switches the photo off and KEEPS the shape, so switching it back
 *   on returns to the shape the person had.
 * - "round" / "square" switch the photo on in that shape.
 * - `keepShape` is for a template that draws one fixed shape (Professional
 *   Photo is always round): "show it" must not overwrite the shape the person
 *   chose for the other templates.
 */
export const applyPhotoChoice = (
  choice: PhotoChoice,
  current: Stored,
  options: { keepShape?: boolean } = {},
): { showPhoto: boolean; photoShape: "round" | "square" } => {
  const stored = storedPhotoShape(current.photoShape);
  if (choice === "hidden") return { showPhoto: false, photoShape: stored };
  return { showPhoto: true, photoShape: options.keepShape ? stored : choice };
};

/**
 * A shape picked on the Personal step, whose switch is a separate control:
 * the shape changes, the switch stays where the person sees it. (A CV saved
 * with the shape "hidden" shows the switch off; storing a real shape must
 * not make its photo appear, so the switch is written as off too.)
 */
export const applyPhotoShape = (
  shape: "round" | "square",
  current: Stored,
): { showPhoto: boolean; photoShape: "round" | "square" } => ({
  showPhoto: photoChoice(current) !== "hidden",
  photoShape: shape,
});
