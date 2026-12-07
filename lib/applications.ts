/**
 * Saved applications (2026-12-06): the CV a person sent to each job, kept on
 * this device so they can find it again.
 *
 * Part of the application pack on JD Match. When a tailoring plan is
 * accepted, the tailored CV, the pasted ad and a title are saved here, and
 * `/jd-match` lists them under "Your applications" with a download per row.
 *
 * Device-local only, like the CV itself: nothing in this file is ever sent
 * anywhere. The list holds CV content, so "Start a new CV" clears it
 * (`reset()` in lib/store/cvStore.ts calls `clearApplications()`).
 *
 * The record follows the repo's rule for anything kept in the browser: a
 * `makemycv:*` key, a shape version in the payload, and a parse that discards
 * rather than guesses. A payload that is not ours is removed; a record inside
 * it that cannot be read is dropped and the others are kept.
 *
 * The photo is NOT part of a snapshot. It is a data URL of up to several
 * hundred kilobytes and twelve copies would exhaust the browser's storage;
 * a later download uses the photo and photo settings of the current CV
 * (`withCurrentPhoto`), and the list says so when there is one.
 *
 * Pure except for the storage calls at the bottom, which read
 * `globalThis.localStorage` lazily (SSR-safe, and testable in Node with a
 * stub, as lib/skills/setAside.ts is).
 */
import { CURRENT_VERSION, migrate } from "./store/migrate";
import type { CvData } from "./types/cv";

export const APPLICATIONS_KEY = "makemycv:applications";

/** Bumped if the stored shape ever changes; a mismatch is discarded. */
const VERSION = 1;

export const APPLICATION_LIMITS = {
  /** The oldest record is dropped when one more than this is saved. */
  records: 12,
  /** Characters of the title a person can give an application. */
  title: 80,
  /** Characters of the pasted ad that are kept. */
  jobText: 12_000,
} as const;

/** The title when the match found no job title in the ad. */
export const DEFAULT_APPLICATION_TITLE = "Application";

export type SavedApplication = {
  id: string;
  /** ISO 8601, the moment the plan was accepted. */
  createdAt: string;
  title: string;
  /** The ad as it was pasted, capped at APPLICATION_LIMITS.jobText. */
  jobText: string;
  /** How many of the plan's changes were kept. A count. */
  changes: number;
  /** The tailored CV at the moment of accepting, without the photo. */
  cv: CvData;
};

type StoredShape = { v: number; items: unknown[] };

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Cut to `max` characters without splitting a surrogate pair. */
const cap = (text: string, max: number): string => {
  if (text.length <= max) return text;
  return Array.from(text).slice(0, max).join("");
};

/**
 * A title as it is stored: one line, trimmed, at most 80 characters, and
 * never empty ("Application" when nothing usable was given).
 */
export function cleanApplicationTitle(raw: string | null | undefined): string {
  const oneLine = (raw ?? "").replace(/\s+/g, " ").trim();
  const title = cap(oneLine, APPLICATION_LIMITS.title).trim();
  return title || DEFAULT_APPLICATION_TITLE;
}

/** The CV as a snapshot keeps it: everything except the photo. */
export function snapshotCv(cv: CvData): CvData {
  const personal = { ...cv.personal };
  delete personal.photo;
  return { ...cv, personal };
}

/**
 * A snapshot ready to export: the saved CV with the CURRENT CV's photo and
 * photo settings (whether it is shown, and its shape). Everything else,
 * template and design included, is the snapshot's own.
 */
export function withCurrentPhoto(snapshot: CvData, current: CvData): CvData {
  const personal = { ...snapshot.personal };
  delete personal.photo;
  delete personal.showPhoto;
  if (current.personal.photo) personal.photo = current.personal.photo;
  if (current.personal.showPhoto !== undefined) personal.showPhoto = current.personal.showPhoto;
  const settings = { ...snapshot.settings };
  delete settings.photoShape;
  if (current.settings.photoShape !== undefined) settings.photoShape = current.settings.photoShape;
  return { ...snapshot, personal, settings };
}

/** True when the current CV has a photo a saved download would pick up. */
export function hasPhoto(cv: CvData): boolean {
  return typeof cv.personal.photo === "string" && cv.personal.photo.length > 0;
}

export function createApplication(input: {
  id: string;
  now: Date;
  title: string | null | undefined;
  jobText: string;
  changes: number;
  cv: CvData;
}): SavedApplication {
  return {
    id: input.id,
    createdAt: input.now.toISOString(),
    title: cleanApplicationTitle(input.title),
    jobText: cap(input.jobText, APPLICATION_LIMITS.jobText),
    changes: Math.max(0, Math.floor(input.changes)),
    cv: snapshotCv(input.cv),
  };
}

/** Newest first. The oldest is dropped when a thirteenth is saved. */
export function addApplication(list: SavedApplication[], record: SavedApplication): SavedApplication[] {
  return [record, ...list.filter((a) => a.id !== record.id)].slice(0, APPLICATION_LIMITS.records);
}

export function renameApplication(list: SavedApplication[], id: string, title: string): SavedApplication[] {
  const next = cleanApplicationTitle(title);
  return list.map((a) => (a.id === id ? { ...a, title: next } : a));
}

export function removeApplication(list: SavedApplication[], id: string): SavedApplication[] {
  return list.filter((a) => a.id !== id);
}

/** The sections every renderer reads. A snapshot without one cannot be exported. */
const CV_LISTS = ["experience", "education", "skills", "languages", "certifications", "projects"] as const;

/** A stored snapshot as a CV, brought up to the current schema, or null. */
function readSnapshot(raw: unknown): CvData | null {
  if (!isPlainObject(raw)) return null;
  const { data, outcome } = migrate(raw);
  if (!data || outcome.status === "failed") return null;
  const cv = data as unknown as Record<string, unknown>;
  if (!isPlainObject(cv.personal) || !isPlainObject(cv.settings)) return null;
  if (typeof cv.settings.templateId !== "string") return null;
  for (const key of CV_LISTS) if (!Array.isArray(cv[key])) return null;
  return data;
}

/**
 * One record as it would be read from storage, or null when it is not exactly
 * ours. The account routes use it too (lib/server/account.ts), so a record
 * means the same thing in the browser and on the server.
 */
export function parseApplicationRecord(raw: unknown): SavedApplication | null {
  return readRecord(raw);
}

function readRecord(raw: unknown): SavedApplication | null {
  if (!isPlainObject(raw)) return null;
  const { id, createdAt, title, jobText, changes } = raw;
  if (typeof id !== "string" || id.length === 0) return null;
  if (typeof createdAt !== "string" || Number.isNaN(Date.parse(createdAt))) return null;
  if (typeof title !== "string" || title !== cleanApplicationTitle(title)) return null;
  if (typeof jobText !== "string" || jobText.length > APPLICATION_LIMITS.jobText) return null;
  if (typeof changes !== "number" || !Number.isInteger(changes) || changes < 0) return null;
  const cv = readSnapshot(raw.cv);
  if (!cv) return null;
  return { id, createdAt, title, jobText, changes, cv };
}

/** The payload's `items`, or null when the payload is not ours at all. */
function readPayload(raw: string | null): unknown[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredShape> | null;
    if (!isPlainObject(parsed) || parsed.v !== VERSION || !Array.isArray(parsed.items)) return null;
    return parsed.items;
  } catch {
    return null;
  }
}

/**
 * Discards rather than guesses: a payload of another version, or one that is
 * not JSON, reads as an empty list; a record that is not exactly ours is
 * dropped. Never more than twelve, never two with the same id.
 */
export function parseApplications(raw: string | null): SavedApplication[] {
  const items = readPayload(raw);
  if (!items) return [];
  const seen = new Set<string>();
  const list: SavedApplication[] = [];
  for (const item of items) {
    const record = readRecord(item);
    if (!record || seen.has(record.id)) continue;
    seen.add(record.id);
    list.push(record);
    if (list.length === APPLICATION_LIMITS.records) break;
  }
  return list;
}

/** Each snapshot carries the CV schema version, as the saved CV itself does. */
export function serializeApplications(list: SavedApplication[]): string {
  const payload: StoredShape = {
    v: VERSION,
    items: list
      .slice(0, APPLICATION_LIMITS.records)
      .map((a) => ({ ...a, cv: { ...snapshotCv(a.cv), version: CURRENT_VERSION } })),
  };
  return JSON.stringify(payload);
}

/* ─── Storage ─────────────────────────────────────────────────────────────── */

function storage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

/** The stored text as it is ("" when there is none, or no storage). */
export function readApplicationsRaw(): string {
  try {
    return storage()?.getItem(APPLICATIONS_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Removes a stored payload that is not ours (another version, not JSON):
 * left behind, it could never be read and would only take up room. Returns
 * true when it removed one.
 */
export function dropUnreadableApplications(): boolean {
  const raw = readApplicationsRaw();
  if (!raw || readPayload(raw)) return false;
  try {
    storage()?.removeItem(APPLICATIONS_KEY);
    return true;
  } catch {
    return false;
  }
}

/** The saved list, newest first. */
export function loadApplications(): SavedApplication[] {
  dropUnreadableApplications();
  return parseApplications(readApplicationsRaw());
}

/** Writes the list. False when the browser refused (quota, private mode, no storage). */
function writeApplications(list: SavedApplication[]): boolean {
  const s = storage();
  if (!s) return false;
  try {
    if (list.length === 0) s.removeItem(APPLICATIONS_KEY);
    else s.setItem(APPLICATIONS_KEY, serializeApplications(list));
    return true;
  } catch {
    return false;
  }
}

/**
 * Saves one application at the top of the list. Never throws.
 *
 * When the browser refuses the write (storage full), the oldest record is
 * dropped and the write is tried once more. If that fails too, nothing is
 * changed and `saved` is false, so the page can say the application was not
 * saved on this device.
 */
export function saveApplication(record: SavedApplication): { saved: boolean; list: SavedApplication[] } {
  const current = loadApplications();
  const next = addApplication(current, record);
  if (writeApplications(next)) return { saved: true, list: next };
  // Dropping the oldest only helps when it is not the record being saved.
  if (next.length > 1) {
    const smaller = next.slice(0, -1);
    if (writeApplications(smaller)) return { saved: true, list: smaller };
  }
  return { saved: false, list: current };
}

/** Renames one stored application. False when it is gone or the write failed. */
export function renameStoredApplication(id: string, title: string): boolean {
  const current = loadApplications();
  if (!current.some((a) => a.id === id)) return false;
  return writeApplications(renameApplication(current, id, title));
}

/** Deletes one stored application. False when it was not there or the write failed. */
export function deleteStoredApplication(id: string): boolean {
  const current = loadApplications();
  if (!current.some((a) => a.id === id)) return false;
  return writeApplications(removeApplication(current, id));
}

/** Removes every saved application ("Start a new CV"). Never throws. */
export function clearApplications(): void {
  try {
    storage()?.removeItem(APPLICATIONS_KEY);
  } catch {
    /* storage blocked: nothing to remove */
  }
}
