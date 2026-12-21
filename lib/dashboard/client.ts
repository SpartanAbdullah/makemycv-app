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
