/**
 * What a fix in the queue is about, as one word (checker 3A, 2026-12-18).
 * A closed list: `fix_queue_action` sends one of these as `fix_type` and
 * nothing else about the fix (lib/analyticsEvents.ts). Kept in a file of its
 * own so the analytics module does not pull in the score engine.
 */
export const ISSUE_CATEGORIES = [
  "gulf_field",
  "contact",
  "summary",
  "action_verbs",
  "metrics",
  "bullets",
  "wording",
  "experience",
  "education",
  "skills",
  "dates",
  "layout",
  "length",
  "links",
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
