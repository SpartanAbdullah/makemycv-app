"use client";

import { useCallback } from "react";
import { countAiCall } from "../lib/aiFetch";
import { NOTHING_TO_REWRITE, NOTHING_TO_REWRITE_MESSAGE, type FixRequest } from "../lib/fixRewrite/shared";
import { currentFixSession, fixSessionHeaders, fixSessionRefusal, noteFixSessionAnswer } from "../lib/fixRewrite/session";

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
    const ask = async (again: boolean): Promise<FixRewriteOutcome> => {
      const session = currentFixSession();
      const res = await countAiCall(
        "fix_rewrite",
        fetch("/api/fix-rewrite", {
          method: "POST",
          // A paid session, when the person started one after the free
          // rewrites ran out (lib/fixRewrite/session.ts). Otherwise nothing.
          headers: { "content-type": "application/json", ...fixSessionHeaders(session) },
          body: JSON.stringify(request),
        }),
      );
      const data = (await res.json().catch(() => null)) as
        | { rewrite?: unknown; error?: string; message?: string; retryAfter?: number; supportUrl?: string; wait?: boolean }
        | null;
      // A session in hand: what the server says about it, before anything else.
      if (session) {
        const used = res.headers.get("x-credits-used");
        if (noteFixSessionAnswer(session, { status: res.status, used, error: data?.error }) && again) return ask(false);
        // With `used`, it is the route that answered, and what was taken is back.
        const refused = used === null ? fixSessionRefusal(res.status) : null;
        if (refused) return { kind: "error", message: refused };
      }
      // A place of a paid session was refused for now and is still there: no offer to buy another one.
      if (session && res.status === 429 && res.headers.get("x-credits-used") === "included") {
        return { kind: "error", message: "Too many at once. Wait a little and try again. Your rewrite session is kept and your CV is unchanged." };
      }
      // Seconds apart, not the day's allowance: wait, with no offer to pay.
      if (res.status === 429 && data?.wait && data.message) return { kind: "error", message: `${data.message} Your CV is unchanged.` };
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
    };
    try {
      return await ask(true);
    } catch {
      return { kind: "error", message: FAILED };
    }
  }, []);
}
