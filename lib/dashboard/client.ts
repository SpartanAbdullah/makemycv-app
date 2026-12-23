/**
 * The dashboard's calls (Karak Credits, held). Server-side storage only: a
 * status is never kept in the browser.
 */
import { type Tracking, type TrackingPatch } from "./tracking";

const URL = "/api/account/applications/tracking";

export async function fetchTracking(): Promise<Tracking[] | null> {
  try {
    const res = await fetch(URL, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { tracking?: Tracking[] };
    return Array.isArray(data.tracking) ? data.tracking : null;
  } catch {
    return null;
  }
}

export async function saveTracking(id: string, patch: TrackingPatch): Promise<Tracking | null> {
  try {
    const res = await fetch(URL, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, ...patch }) });
    if (!res.ok) return null;
    return ((await res.json()) as { tracking?: Tracking }).tracking ?? null;
  } catch {
    return null;
  }
}

/** The match score before and after tailoring, when both are known. Fails quietly: the card simply shows no score. */
export async function noteScores(id: string, before: number | null, after: number | null): Promise<void> {
  if (before === null || after === null) return;
  // The application is uploaded a moment after it is saved, and the server
  // only notes an application the account holds: try a few times, then stop.
  for (let attempt = 0; attempt < 4; attempt++) {
    await new Promise((done) => setTimeout(done, 1500 * (attempt + 1)));
    if (await saveTracking(id, { scoreBefore: before, scoreAfter: after })) return;
  }
}

/** One line of credit activity, as /api/credits/activity gives it. No payment or generation id. */
export type ActivityItem = {
  kind: "purchase" | "grant" | "spend" | "refund" | "reversal";
  credits: number;
  action: "tailor" | "cover_letter" | "linkedin_message" | "job_pack" | "bullet_fix_session" | "premium_template" | null;
  at: string;
};

export async function fetchActivity(): Promise<ActivityItem[] | null> {
  try {
    const res = await fetch("/api/credits/activity", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { activity?: ActivityItem[] };
    return Array.isArray(data.activity) ? data.activity : null;
  } catch {
    return null;
  }
}

const SPENT_ON: Record<NonNullable<ActivityItem["action"]>, string> = {
  tailor: "Tailored CV",
  job_pack: "Full job pack",
  cover_letter: "Extra cover letter",
  linkedin_message: "Extra recruiter message",
  bullet_fix_session: "AI bullet fixes",
  premium_template: "Template",
};

/** What happened, in plain words. */
export function activityLine(item: Pick<ActivityItem, "kind" | "action">): string {
  switch (item.kind) {
    case "purchase":
      return "Credits bought";
    case "grant":
      return "Credits added by MakeMyCV";
    case "spend":
      return item.action ? SPENT_ON[item.action] : "Credits used";
    case "refund":
      return "Returned to you: that one did not finish";
    case "reversal":
      return "Taken back: the payment was refunded or is disputed";
  }
}
