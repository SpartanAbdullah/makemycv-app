"use client";

import { useCvStore } from "../lib/store/cvStore";
import { readSeniority, type SeniorityReading } from "../lib/seniority";

/** The career stage as the builder reads it now: chosen, read from the headline, or the default. */
export function useSeniority(): SeniorityReading {
  const headline = useCvStore((s) => s.data.personal.headline);
  const chosen = useCvStore((s) => s.data.settings.seniority);
  return readSeniority({ personal: { headline } as never, settings: { seniority: chosen } as never });
}
