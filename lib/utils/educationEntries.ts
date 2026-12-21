/**
 * What Continue does with the entries on the Education step (2026-12-20),
 * the same rules as the Experience step's roles (lib/utils/experienceRoles.ts,
 * 4A), so the two list steps behave and read alike.
 *
 * Until now the step's form ran the whole list through `educationSchema`: a
 * second card the person opened and never typed in stopped Continue, the
 * messages named fields by other words than the screen ("Start date is
 * required" under a box labelled "Start year"), and nothing said which boxes
 * were needed before Continue was pressed.
 *
 *   1. A card nobody typed in is not an entry. Continue never judges it and
 *      takes it off the list, with an Undo. When every card is untouched the
 *      step goes on as it is (one empty card stays, as a new CV starts).
 *   2. A card with something in it needs a qualification, a school and a
 *      start date: the same three as before. Each message starts with the
 *      label of the field it is about, word for word.
 *   3. The achievement line and the city are optional and never judged.
 *
 * `educationSchema` is unchanged: the importers, the Review step's list and
 * anything else that reads it still see the same rule.
 */
import type { CvEducation } from "../types/cv";

const filled = (value?: string | null) => Boolean(value && value.trim());

/** Nothing was typed or switched on this card. */
export const isUntouchedEducation = (e: CvEducation): boolean =>
  !filled(e.school) &&
  !filled(e.degree) &&
  !filled(e.field) &&
  !filled(e.startDate) &&
  !filled(e.endDate) &&
  !filled(e.notes) &&
  !filled(e.location) &&
  !e.attested &&
  !filled(e.attestingBody);

export type RemovedEducation = { index: number; entry: CvEducation };

/** The list without its untouched cards, and what was taken out. The first card stays when all are untouched. */
export function pruneUntouchedEducation(entries: readonly CvEducation[]): { kept: CvEducation[]; removed: RemovedEducation[] } {
  const allUntouched = entries.every(isUntouchedEducation);
  const kept: CvEducation[] = [];
  const removed: RemovedEducation[] = [];
  entries.forEach((entry, index) => {
    const keep = allUntouched ? index === 0 : !isUntouchedEducation(entry);
    if (keep) kept.push(entry);
    else removed.push({ index, entry });
  });
  return { kept, removed };
}

/** Undo: each removed card goes back where it stood; never twice. */
export function restoreEducation(current: readonly CvEducation[], removed: readonly RemovedEducation[]): CvEducation[] {
  const next = [...current];
  const present = new Set(next.map((e) => e.id));
  [...removed]
    .sort((a, b) => a.index - b.index)
    .forEach(({ index, entry }) => {
      if (present.has(entry.id)) return;
      next.splice(Math.min(Math.max(index, 0), next.length), 0, entry);
      present.add(entry.id);
    });
  return next;
}

export const EDUCATION_REQUIRED_FIELDS = ["degree", "school", "startDate"] as const;
export type EducationRequiredField = (typeof EDUCATION_REQUIRED_FIELDS)[number];

/** The label drawn beside each field. The step draws its labels from this list. */
export const EDUCATION_FIELD_LABELS = {
  degree: "Qualification",
  school: "School or university",
  field: "Field of study",
  startDate: "Start date",
  endDate: "End date",
  location: "City",
  notes: "Achievement or grade",
} as const;

/** What Continue says. Each starts with the field's label, word for word. */
export const EDUCATION_FIELD_MESSAGES: Record<EducationRequiredField, string> = {
  degree: `${EDUCATION_FIELD_LABELS.degree} is required`,
  school: `${EDUCATION_FIELD_LABELS.school} is required`,
  startDate: "Start date or end date is required: the year is enough",
};

/** Which required fields an entry is missing. An untouched card is missing none. */
export function educationProblems(entry: CvEducation): EducationRequiredField[] {
  if (isUntouchedEducation(entry)) return [];
  // One year in either box is enough (owner's decision of 21 Dec; the Describe addendum's rule).
  return EDUCATION_REQUIRED_FIELDS.filter((f) => (f === "startDate" ? !filled(entry.startDate) && !filled(entry.endDate) : !filled(entry[f])));
}

/**
 * Places offered under "City". Suggestions only: the box takes any text, so
 * a city abroad or a campus name is typed as it is.
 */
export const EDUCATION_CITY_SUGGESTIONS = [
  "Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain", "Al Ain",
  "Karachi", "Lahore", "Islamabad", "Mumbai", "Delhi", "Bengaluru", "Kochi", "Chennai", "Hyderabad",
  "Manila", "Cebu", "Cairo", "Alexandria", "Amman", "Beirut", "Riyadh", "Jeddah", "Doha", "Muscat",
  "Kuwait City", "Manama", "Dhaka", "Colombo", "Kathmandu", "Lagos", "Nairobi", "London",
] as const;

/**
 * The gentle line under an empty achievement box. Shown only once the entry
 * has a qualification, never as an error, and it blocks nothing.
 */
export const ACHIEVEMENT_PROMPT = "Optional. A grade, an award or a final project helps if you have one. Leave it empty if not.";
