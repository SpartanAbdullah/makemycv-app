/**
 * What a person records about an application on the dashboard (Karak
 * Credits, 2026-12-21): what happened to it, the company, and the match
 * score before and after tailoring. Shared by the browser and the server so
 * a value means the same thing in both.
 *
 * Kept on the server only, beside the saved application and keyed by its id
 * (owner's rule: nothing paid is built on browser storage). The saved
 * application itself, and the CV in the builder, are never written from here.
 */
export const APPLICATION_STATUSES = ["applied", "interview", "offer", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};
export const COMPANY_MAX = 80;

export type Tracking = {
  id: string;
  status: ApplicationStatus | null;
  company: string;
  scoreBefore: number | null;
  scoreAfter: number | null;
};

export const isStatus = (v: unknown): v is ApplicationStatus =>
  typeof v === "string" && (APPLICATION_STATUSES as readonly string[]).includes(v);

const score = (v: unknown): number | null | undefined =>
  v === null ? null : typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : undefined;

export type TrackingPatch = Partial<Omit<Tracking, "id">>;

/** A change as sent by the browser, or null when any part of it is not ours. Unknown keys are refused, not ignored. */
export function parseTrackingPatch(raw: unknown): TrackingPatch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: TrackingPatch = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key === "status") {
      if (value !== null && !isStatus(value)) return null;
      out.status = value;
    } else if (key === "company") {
      if (typeof value !== "string") return null;
      out.company = Array.from(value.replace(/\s+/g, " ").trim()).slice(0, COMPANY_MAX).join("");
    } else if (key === "scoreBefore" || key === "scoreAfter") {
      const s = score(value);
      if (s === undefined) return null;
      out[key] = s;
    } else return null;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Score as a band, for analytics: never the number. */
export const scoreMove = (t: Pick<Tracking, "scoreBefore" | "scoreAfter">): "up" | "same" | "down" | "none" =>
  t.scoreBefore === null || t.scoreAfter === null ? "none" : t.scoreAfter > t.scoreBefore ? "up" : t.scoreAfter < t.scoreBefore ? "down" : "same";
