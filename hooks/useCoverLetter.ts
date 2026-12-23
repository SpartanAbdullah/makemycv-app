"use client";

import { useCallback, useState } from "react";
import { KARAK_CREDITS_ON } from "../lib/config/karakCredits";
import { balanceBand, creditsChanged, fetchCredits, packHeaders, paidHeaders, readCreditsRefusal } from "../lib/credits/client";
import { trackCreditsRefused, trackCreditsSpent } from "../lib/analyticsEvents";
import { countAiCall } from "../lib/aiFetch";
import type { CoverLetterRequest } from "../lib/coverLetter/payload";

// Same error shape as useJdMatch / useBulletRewrite so the panel reuses the
// rate-limit pattern (message + Ko-fi support link on 429).
export type CoverLetterError = {
  code: "RATE_LIMITED" | "OTHER" | "CREDITS";
  message: string;
  supportUrl?: string;
  retryAfter?: number;
};

/**
 * Cover letter v1 (WP-9). Sends the CoverLetterRequest built by
 * lib/coverLetter/payload.ts — an EXCERPT of the CV plus the job details the
 * user typed — to /api/cover-letter and exposes the returned letter text.
 * The panel owns the editable copy; this hook only owns the network state.
 */
export function useCoverLetter() {
  const [letter, setLetter] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<CoverLetterError | null>(null);

  const generate = useCallback(async (req: CoverLetterRequest, opts: { useCredits?: boolean } = {}) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await countAiCall("cover_letter", fetch("/api/cover-letter", {
        method: "POST",
        // Karak Credits (held, off): a paid job pack covers one of these; or
        // the person chose to use credits after the free allowance ran out.
        headers: {
          "content-type": "application/json",
          ...(KARAK_CREDITS_ON ? (opts.useCredits ? paidHeaders("cover_letter") : packHeaders()) : {}),
        },
        body: JSON.stringify(req),
      }));
      const data = (await res.json().catch(() => null)) as
        | { letter?: string; error?: string; message?: string; supportUrl?: string; retryAfter?: number; wait?: boolean }
        | null;

      if (KARAK_CREDITS_ON) {
        const refusal = readCreditsRefusal(res.status, data);
        if (refusal) {
          if (refusal.kind !== "unavailable") trackCreditsRefused("cover_letter", refusal.kind);
          setError({ code: "CREDITS", message: refusal.message });
          return null;
        }
        const used = res.ok ? res.headers.get("x-credits-used") : null;
        if (used === "paid") void fetchCredits().then((info) => trackCreditsSpent("cover_letter", balanceBand(info?.balance)));
        if (used) creditsChanged();
      }
      // Seconds apart, not the day's allowance: wait, with no offer to pay.
      if (res.status === 429 && data?.wait && data.message) {
        setError({ code: "OTHER", message: data.message });
        return null;
      }
      if (res.status === 429) {
        setError({
          code: "RATE_LIMITED",
          message: data?.message ?? "You've used your cover letters for now. They reset gradually.",
          supportUrl: data?.supportUrl,
          retryAfter: data?.retryAfter,
        });
        return null;
      }
      if (!res.ok || typeof data?.letter !== "string") {
        setError({ code: "OTHER", message: data?.error ?? "Something went wrong writing the letter." });
        return null;
      }
      setLetter(data.letter);
      return data.letter;
    } catch {
      setError({ code: "OTHER", message: "Something went wrong writing the letter." });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    setLetter(null);
    setError(null);
  }, []);

  return { letter, isLoading, error, generate, clear };
}
