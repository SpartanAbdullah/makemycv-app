/**
 * Application tracking on the server (Karak Credits, 2026-12-21): reads and
 * writes `pro_application_tracking`. It never touches `pro_applications`:
 * the saved CV and ad are not rewritten by a status change.
 */
import type { Db } from "./account";
import { type Tracking, type TrackingPatch } from "../dashboard/tracking";

const TABLE = "pro_application_tracking";
const CLIENT_ID_RE = /^[A-Za-z0-9-]{1,80}$/;
type Row = { client_id: string; status: Tracking["status"]; company: string | null; score_before: number | null; score_after: number | null };
const COLUMNS = "client_id,status,company,score_before,score_after";

const toTracking = (r: Row): Tracking => ({
  id: r.client_id,
  status: r.status ?? null,
  company: r.company ?? "",
  scoreBefore: r.score_before ?? null,
  scoreAfter: r.score_after ?? null,
});

export function makeTracking(db: Db, now: () => Date = () => new Date()) {
  const list = async (userId: string): Promise<Tracking[]> =>
    (await db.select<Row>(TABLE, `user_id=eq.${userId}&select=${COLUMNS}&limit=200`)).map(toTracking);

  /** Null when the id is not one a browser makes, or the account has no such application. */
  async function set(userId: string, clientId: string, patch: TrackingPatch): Promise<Tracking | null> {
    if (!CLIENT_ID_RE.test(clientId)) return null;
    const owned = await db.select("pro_applications", `user_id=eq.${userId}&client_id=eq.${clientId}&select=id&limit=1`);
    if (owned.length === 0) return null;
    const row: Record<string, unknown> = { user_id: userId, client_id: clientId, updated_at: now().toISOString() };
    if ("status" in patch) row.status = patch.status;
    if ("company" in patch) row.company = patch.company;
    if ("scoreBefore" in patch) row.score_before = patch.scoreBefore;
    if ("scoreAfter" in patch) row.score_after = patch.scoreAfter;
    return toTracking(await db.upsert<Row>(TABLE, row, "user_id,client_id", COLUMNS));
  }

  return { list, set };
}
