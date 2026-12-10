"use client";

import { useCallback, useState } from "react";
import { countAiCall } from "../lib/aiFetch";
import type { TailorRequest } from "../lib/tailor/payload";
import type { TailorDropped, TailorPlan } from "../lib/tailor/reply";
import { NOTHING_TO_CHANGE } from "../lib/tailor/outcome";

// Same error shape as useJdMatch / useCoverLetter so the panel reuses the
// rate-limit pattern (message + Ko-fi support link on 429).
export type TailorPlanError = {
  code: "RATE_LIMITED" | "OTHER";
  message: string;
  supportUrl?: string;
  retryAfter?: number;
};

/**
 * What one request came back as. `nothing` is not a fault: the route looked
 * and had nothing to change (422 `nothing_to_change`). The screen says so in
 * plain ink, never in red. `null` means the request failed and `error` says
 * why.
 */
export type TailorOutcome =
  | { kind: "plan"; plan: TailorPlan; dropped: TailorDropped | null }
  | { kind: "nothing" }
  | null;

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** The plan in a 200 body, or null when the body is not one. */
function readPlan(raw: unknown): TailorPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (!(p.summary === null || typeof p.summary === "string")) return null;
  if (!Array.isArray(p.bullets) || !isStringArray(p.skillOrder) || !isStringArray(p.missing)) return null;
  const bullets = p.bullets.every(
    (b) =>
      b &&
      typeof b === "object" &&
      typeof (b as Record<string, unknown>).roleId === "string" &&
      Number.isInteger((b as Record<string, unknown>).index) &&
      typeof (b as Record<string, unknown>).original === "string" &&
      typeof (b as Record<string, unknown>).text === "string",
  );
  return bullets ? (raw as TailorPlan) : null;
}

/**
 * The application pack's one network call (2026-12-05). Sends the
 * TailorRequest built by lib/tailor/payload.ts — the job ad plus an EXCERPT
 * of the CV, listed on the page above the button — to /api/tailor and hands
 * back the plan. The panel turns the plan into staged changes; this hook only
 * owns the network state.
 */
export function useTailorPlan() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<TailorPlanError | null>(null);
  const [nothingToChange, setNothingToChange] = useState(false);

  const run = useCallback(async (req: TailorRequest): Promise<TailorOutcome> => {
    setIsLoading(true);
    setError(null);
    setNothingToChange(false);
    const failed = "Something went wrong preparing your changes. Nothing was lost — please try again.";
    try {
      const res = await countAiCall("tailor", fetch("/api/tailor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(req),
      }));
      const data = (await res.json().catch(() => null)) as
        | {
            plan?: unknown;
            dropped?: TailorDropped;
            error?: string;
            message?: string;
            supportUrl?: string;
            retryAfter?: number;
          }
        | null;

      if (res.status === 429) {
        setError({
          code: "RATE_LIMITED",
          message: data?.message ?? "You've used your CV tailoring for now. It resets gradually.",
          supportUrl: data?.supportUrl,
          retryAfter: data?.retryAfter,
        });
        return null;
      }
      if (res.status === 422 && data?.error === NOTHING_TO_CHANGE) {
        setNothingToChange(true);
        return { kind: "nothing" };
      }
      const plan = res.ok ? readPlan(data?.plan) : null;
      if (!plan) {
        setError({ code: "OTHER", message: (!res.ok && data?.error) || failed, retryAfter: data?.retryAfter });
        return null;
      }
      return { kind: "plan", plan, dropped: data?.dropped ?? null };
    } catch {
      setError({ code: "OTHER", message: failed });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    setError(null);
    setNothingToChange(false);
  }, []);

  return { run, isLoading, error, nothingToChange, clear };
}
