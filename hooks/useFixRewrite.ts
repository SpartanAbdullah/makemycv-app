"use client";

import { useCallback } from "react";
import { countAiCall } from "../lib/aiFetch";
import { NOTHING_TO_REWRITE, NOTHING_TO_REWRITE_MESSAGE, type FixRequest } from "../lib/fixRewrite/shared";

/** What one request came back as. `nothing` is an honest "no", shown in plain ink. */
export type FixRewriteOutcome =
  | { kind: "rewrite"; text: string }
  | { kind: "nothing"; message: string }
  | { kind: "rate_limited"; message: string; retryAfter?: number; supportUrl?: string }
  | { kind: "error"; message: string };

const FAILED = "The rewrite did not come back. Your CV is unchanged. Try again, or edit the line yourself.";

/**
 * The one network call of the AI fixes (checker 3B). What is sent is the
 * request built by lib/fixRewrite/shared.ts and nothing else; the caller has
 * already shown the disclosure and taken the consent press.
 */
export function useFixRewrite() {
  return useCallback(async (request: FixRequest): Promise<FixRewriteOutcome> => {
    try {
      const res = await countAiCall(
        "fix_rewrite",
        fetch("/api/fix-rewrite", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(request),
        }),
      );
      const data = (await res.json().catch(() => null)) as
        | { rewrite?: unknown; error?: string; message?: string; retryAfter?: number; supportUrl?: string }
        | null;
      if (res.status === 429) {
        return {
          kind: "rate_limited",
          message: data?.message ?? "You've used your AI rewrites for now. They reset gradually. Your CV is unchanged.",
          retryAfter: data?.retryAfter,
          supportUrl: data?.supportUrl,
        };
      }
      if (res.status === 422 && data?.error === NOTHING_TO_REWRITE) {
        return { kind: "nothing", message: data?.message ?? NOTHING_TO_REWRITE_MESSAGE };
      }
      if (res.ok && typeof data?.rewrite === "string" && data.rewrite.trim()) {
        return { kind: "rewrite", text: data.rewrite.trim() };
      }
      return { kind: "error", message: FAILED };
    } catch {
      return { kind: "error", message: FAILED };
    }
  }, []);
}
