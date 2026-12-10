"use client";

import { useState, useCallback } from "react";
import { countAiCall } from "../lib/aiFetch";
import type { AiHelper } from "../lib/analyticsEvents";
import type { RoleFamily } from "../lib/data/roleFamily";
import { NOTHING_TO_SUGGEST, nothingToSuggestMessage } from "../lib/ai/improveOutcome";

export type AIImproveType = "bullets" | "skills" | "summary";

/** The helper name each kind of request is counted under (ai_helper_used). */
const IMPROVE_HELPER: Record<AIImproveType, AiHelper> = {
  bullets: "improve_bullets",
  skills: "suggest_skills",
  summary: "improve_summary",
};

export type AIImprovePayload = {
  type: AIImproveType;
  jobTitle?: string;
  company?: string;
  existingBullets?: string[];
  headline?: string;
  experienceRoles?: { title: string; company: string; bullets: string[] }[];
  existingSkills?: string[];
  existingSummary?: string;
  domain?: RoleFamily;
};

export type AIError = {
  /**
   * NOTHING_TO_SUGGEST is not a fault: the model declined or had nothing to
   * add. Screens show it as a neutral note with a retry, never in red.
   */
  code: "RATE_LIMITED" | "NOTHING_TO_SUGGEST" | "OTHER";
  message: string;
  supportUrl?: string;
  /** Seconds until the limit that refused the request resets, when known. */
  retryAfter?: number;
};

export function useAIImprove() {
  const [results, setResults] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<AIError | null>(null);

  const improve = useCallback(async (payload: AIImprovePayload) => {
    setIsLoading(true);
    setError(null);
    setResults([]);

    try {
      const res = await countAiCall(IMPROVE_HELPER[payload.type], fetch("/api/ai-improve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      }));

      const data = (await res.json().catch(() => null)) as
        | {
            results?: string[];
            error?: string;
            message?: string;
            supportUrl?: string;
            retryAfter?: number;
          }
        | null;

      if (res.status === 429) {
        setError({
          code: "RATE_LIMITED",
          message:
            data?.message ??
            "You've used your AI improvements for now. They reset gradually.",
          supportUrl: data?.supportUrl,
          retryAfter: data?.retryAfter,
        });
        return;
      }

      if (res.status === 422 && data?.error === NOTHING_TO_SUGGEST) {
        setError({
          code: "NOTHING_TO_SUGGEST",
          message: data.message ?? nothingToSuggestMessage(payload.type),
        });
        return;
      }

      if (!res.ok) {
        setError({
          code: "OTHER",
          message: data?.error ?? "Something went wrong",
          // The shared daily cap (503) says when it resets too.
          retryAfter: data?.retryAfter,
        });
        return;
      }

      // An empty list on a 200 must never be a blank screen (it was: the
      // modal rendered a title and nothing else).
      const results = data?.results ?? [];
      if (results.length === 0) {
        setError({
          code: "NOTHING_TO_SUGGEST",
          message: nothingToSuggestMessage(payload.type),
        });
        return;
      }
      setResults(results);
    } catch {
      setError({ code: "OTHER", message: "Something went wrong" });
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearResults = useCallback(() => {
    setResults([]);
    setError(null);
  }, []);

  return { improve, results, isLoading, error, clearResults };
}
