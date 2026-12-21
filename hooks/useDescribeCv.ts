"use client";

import { useCallback, useState } from "react";
import { countAiCall } from "../lib/aiFetch";
import type { ParsedDocument } from "../lib/importers/adapter";
import { hasUsableContent, mapParsedToCv } from "../lib/importers/fieldMapper";
import { withLeftovers } from "../lib/describe/leftovers";
import {
  NOTHING_TO_DRAFT,
  NOTHING_TO_DRAFT_MESSAGE,
  describeProblem,
  describeProblemMessage,
  stripContact,
} from "../lib/describe/shared";

// Same error shape as useTailorPlan / useCoverLetter, so the dialog reuses
// the rate-limit pattern (message + Ko-fi support link on 429).
export type DescribeError = {
  code: "RATE_LIMITED" | "OTHER";
  message: string;
  supportUrl?: string;
  retryAfter?: number;
};

/**
 * What one request came back as. `nothing` is not a fault: there was nothing
 * in the text a CV could be drafted from (the page's own check, or the
 * route's 422 `nothing_to_draft`). The dialog says so in plain ink, never in
 * red. `null` means the request failed and `error` says why.
 */
export type DescribeOutcome =
  | { kind: "draft"; parsed: ParsedDocument }
  | { kind: "nothing"; message: string }
  | null;

/** The draft in a 200 body, or null when the body is not one. */
function readDraft(raw: unknown): ParsedDocument | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const parsed = raw as ParsedDocument;
  return hasUsableContent(mapParsedToCv(parsed)) ? parsed : null;
}

/**
 * "Describe yourself in plain words": the one network call (2026-12-08).
 *
 * Email addresses, phone numbers and links are taken out of the typed text
 * HERE, before anything is sent, and put straight into the draft's contact
 * fields: they never reach the server. What is sent is `{ text }` and nothing
 * else. The draft that comes back is handed to the caller, which shows it on
 * the import review screen; this hook writes nothing to the CV and keeps
 * nothing.
 */
export function useDescribeCv() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<DescribeError | null>(null);
  const [nothing, setNothing] = useState<string | null>(null);

  const run = useCallback(async (typed: string): Promise<DescribeOutcome> => {
    setError(null);
    setNothing(null);
    const stripped = stripContact(typed);
    const problem = describeProblem(stripped.text);
    if (problem) {
      const message = describeProblemMessage(problem);
      setNothing(message);
      return { kind: "nothing", message };
    }

    setIsLoading(true);
    const failed = "Something went wrong drafting your CV. Your text is still here. Please try again.";
    try {
      const res = await countAiCall("describe", fetch("/api/describe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: stripped.text }),
      }));
      const data = (await res.json().catch(() => null)) as
        | { parsed?: unknown; error?: string; message?: string; supportUrl?: string; retryAfter?: number }
        | null;

      if (res.status === 429) {
        setError({
          code: "RATE_LIMITED",
          message: data?.message ?? "You've used your CV drafts for now. They reset gradually.",
          supportUrl: data?.supportUrl,
          retryAfter: data?.retryAfter,
        });
        return null;
      }
      if (res.status === 422 && data?.error === NOTHING_TO_DRAFT) {
        const message = data?.message ?? NOTHING_TO_DRAFT_MESSAGE;
        setNothing(message);
        return { kind: "nothing", message };
      }
      const draft = res.ok ? readDraft(data?.parsed) : null;
      if (!draft) {
        setError({ code: "OTHER", message: (!res.ok && data?.error) || failed, retryAfter: data?.retryAfter });
        return null;
      }
      // The details removed above go into the contact fields here, in the
      // browser. The server never had them.
      // So does a date of birth the text states, and the sentences that
      // ended up in no field (lib/describe/leftovers.ts): read here, from
      // the text as typed, and shown in the review.
      return {
        kind: "draft",
        parsed: withLeftovers(
          { ...draft, contact: { ...draft.contact, ...stripped.contact } },
          stripped.text,
        ),
      };
    } catch {
      setError({ code: "OTHER", message: failed });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    setError(null);
    setNothing(null);
  }, []);

  return { run, isLoading, error, nothing, clear };
}
