"use client";

import { useCallback, useEffect, useMemo } from "react";
import { notifyClientValues, useClientValue } from "../components/consent/useClientValue";
import {
  deleteStoredApplication,
  dropUnreadableApplications,
  parseApplications,
  readApplicationsRaw,
  renameStoredApplication,
  saveApplication,
  type SavedApplication,
} from "../lib/applications";

const none = () => "";

/**
 * The saved applications on this device (lib/applications.ts), as a list a
 * screen can render and change.
 *
 * The stored text is read with useClientValue, so the server and the first
 * client render see an empty list (no hydration mismatch, no setState in an
 * effect) and every write re-renders whoever is showing the list. With
 * `enabled` false nothing is read from storage at all: that is the page with
 * the application pack switched off.
 */
export function useSavedApplications(enabled: boolean) {
  const raw = useClientValue(enabled ? readApplicationsRaw : none, "");
  const list = useMemo(() => parseApplications(raw), [raw]);

  // A stored payload that is not ours can never be read; take it away once.
  useEffect(() => {
    if (raw && dropUnreadableApplications()) notifyClientValues();
  }, [raw]);

  /** False when the browser could not store it (full, or storage blocked). */
  const save = useCallback((record: SavedApplication): boolean => {
    const { saved } = saveApplication(record);
    notifyClientValues();
    return saved;
  }, []);

  const rename = useCallback((id: string, title: string): void => {
    renameStoredApplication(id, title);
    notifyClientValues();
  }, []);

  const remove = useCallback((id: string): boolean => {
    const removed = deleteStoredApplication(id);
    notifyClientValues();
    return removed;
  }, []);

  return { list, save, rename, remove };
}
