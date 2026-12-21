/**
 * What Continue does with the roles on the Experience step (4A, 2026-12-20).
 *
 * Until now the step's form ran the whole list through `experienceSchema`:
 * a second card the person opened and never typed in stopped Continue with
 * "Role is required" on a field labelled "Job title", an empty achievement
 * row stopped it with no message drawn anywhere, and a graduate with nothing
 * to enter met a wall of red. Between the Experience and Education steps
 * 19.3% of people were lost (1,015 to 819, read of 18 Dec 2026).
 *
 * The rules here, pure so they can be tested without a browser:
 *
 *   1. A card nobody typed in is not a role. Continue never judges it and
 *      takes it off the list, with an Undo. When every card is untouched the
 *      step goes on as it is (one empty card stays, as a new CV starts).
 *   2. A card with something in it is a role, and a role needs a job title,
 *      a company, a start date and one achievement. Each message starts with
 *      the label of the field it is about, word for word.
 *
 * `experienceSchema` is unchanged: the importers and anything else that
 * reads it still see the same rule.
 */
import type { CvExperience } from "../types/cv";

const filled = (value?: string | null) => Boolean(value && value.trim());

/** The shortest achievement that counts, as `experienceSchema` has it. */
export const MIN_BULLET_LENGTH = 3;

/**
 * Nothing was typed or ticked on this card. Stricter than
 * `isBlankExperience` (which ignores the city and the "current" tick): a
 * card with only a city on it was touched, and a touched card is never
 * removed for the person.
 */
export const isUntouchedRole = (role: CvExperience): boolean =>
  !filled(role.role) &&
  !filled(role.company) &&
  !filled(role.startDate) &&
  !filled(role.endDate) &&
  !filled(role.location) &&
  !role.isCurrent &&
  !(role.bullets ?? []).some((b) => filled(b));

export type RemovedRole = { index: number; role: CvExperience };

/**
 * The list without its untouched cards, and what was taken out (with where
 * it stood, for Undo). When every card is untouched the first one stays: the
 * step is never left with no card to type in.
 */
export function pruneUntouchedRoles(roles: readonly CvExperience[]): {
  kept: CvExperience[];
  removed: RemovedRole[];
} {
  const allUntouched = roles.every(isUntouchedRole);
  const kept: CvExperience[] = [];
  const removed: RemovedRole[] = [];
  roles.forEach((role, index) => {
    const keep = allUntouched ? index === 0 : !isUntouchedRole(role);
    if (keep) kept.push(role);
    else removed.push({ index, role });
  });
  return { kept, removed };
}

/**
 * Undo: each removed card goes back where it stood. The list may have
 * changed since (the person moved on and came back), so a place past the end
 * means the end, and a card whose id is already on the list is not added
 * twice.
 */
export function restoreRoles(
  current: readonly CvExperience[],
  removed: readonly RemovedRole[],
): CvExperience[] {
  const next = [...current];
  const present = new Set(next.map((r) => r.id));
  [...removed]
    .sort((a, b) => a.index - b.index)
    .forEach(({ index, role }) => {
      if (present.has(role.id)) return;
      next.splice(Math.min(Math.max(index, 0), next.length), 0, role);
      present.add(role.id);
    });
  return next;
}

/** The fields Continue asks of a role that has something in it. */
export const ROLE_REQUIRED_FIELDS = ["role", "company", "startDate", "bullets"] as const;
export type RoleRequiredField = (typeof ROLE_REQUIRED_FIELDS)[number];

/**
 * The label drawn beside each of those fields. ExperienceStep draws its
 * labels from this list, so a message can never name a field by another
 * word than the one on the screen.
 */
export const ROLE_FIELD_LABELS: Record<RoleRequiredField | "endDate" | "location", string> = {
  role: "Job title",
  company: "Company",
  startDate: "Start date",
  endDate: "End date",
  location: "City",
  bullets: "Achievements",
};

/** What Continue says. Each starts with the field's label, word for word. */
export const ROLE_FIELD_MESSAGES: Record<RoleRequiredField, string> = {
  role: `${ROLE_FIELD_LABELS.role} is required`,
  company: `${ROLE_FIELD_LABELS.company} is required`,
  startDate: `${ROLE_FIELD_LABELS.startDate} is required`,
  bullets: `${ROLE_FIELD_LABELS.bullets}: add at least one line, or use Skip for now`,
};

/** Which required fields a role is missing. An untouched card is missing none. */
export function roleProblems(role: CvExperience): RoleRequiredField[] {
  if (isUntouchedRole(role)) return [];
  const missing: RoleRequiredField[] = [];
  if (!filled(role.role)) missing.push("role");
  if (!filled(role.company)) missing.push("company");
  if (!filled(role.startDate)) missing.push("startDate");
  if (!(role.bullets ?? []).some((b) => b.trim().length >= MIN_BULLET_LENGTH)) missing.push("bullets");
  return missing;
}
