"use client";

import { useEffect, useRef, useState } from "react";
import { track, trackOncePerSession } from "../../lib/analytics";
import { useClientValue } from "../consent/useClientValue";
import { PASS_INTEREST_ON } from "../../lib/config/passInterest";
import {
  PASS_INTEREST_KEY,
  openingStage,
  parsePassInterest,
  recordAfter,
  serializePassInterest,
  stageAfter,
  type PassInterestAnswer,
  type PassInterestStage,
} from "../../lib/passInterest";

const SURFACE = "jd_match";
const SSR_PENDING = "__ssr__";

const readStored = (): string => {
  try {
    return window.localStorage.getItem(PASS_INTEREST_KEY) ?? "";
  } catch {
    return "";
  }
};

/**
 * A two-question interest check for an idea that is not built and not on sale
 * (2026-12-05): a saved CV version per job, and whether AED 29 for 30 days is
 * a price people accept. It sits under the JD Match results, in the same
 * peer's tone as the cover-letter nudge, and renders nothing unless
 * NEXT_PUBLIC_PASS_INTEREST is "1".
 *
 * It takes no payment, no email and no CV data. The only thing that leaves the
 * browser is the answer, as an analytics enum:
 *   pass_interest_view  { surface }           when the question scrolls into view
 *   pass_interest_click { surface, outcome }  yes | no | would_buy | would_not_buy
 *
 * The view fires on sight, not on mount, for the reason HumanReviewLine gives:
 * a line under a long result would otherwise count people who never reached it.
 * A browser that has answered is not asked again (lib/passInterest.ts).
 */
export function PassInterestPrompt() {
  // The stored answer, read without a setState-in-effect. SSR_PENDING is what
  // the server and the first client render see, so the question never flashes
  // at someone who has already answered it. Blocked storage reads as "never
  // asked": the answer just won't be remembered.
  const storedRaw = useClientValue(readStored, SSR_PENDING);
  // Set by the first answer of this visit, and then it wins: the answer has
  // just been written to storage, and reading that back would hide the
  // follow-up question and the thank-you.
  const [visitStage, setVisitStage] = useState<PassInterestStage | null>(null);
  const stage: PassInterestStage =
    visitStage ?? (storedRaw === SSR_PENDING ? "hidden" : openingStage(parsePassInterest(storedRaw)));
  const sectionRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (stage !== "ask_use") return;
    const el = sectionRef.current;
    // No observer support: count nothing rather than count a page load as a view.
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          trackOncePerSession("mmcv_pi_view_jd", "pass_interest_view", { surface: SURFACE });
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [stage]);

  // The buttons a person just pressed are gone after an answer; put the
  // keyboard on the sentence that replaced them instead of dropping it.
  useEffect(() => {
    if (visitStage) textRef.current?.focus();
  }, [visitStage]);

  if (!PASS_INTEREST_ON || stage === "hidden") return null;

  const answer = (value: PassInterestAnswer) => {
    const next = stageAfter(stage, value);
    const record = recordAfter(stage, value);
    if (!next || !record) return;
    track("pass_interest_click", { surface: SURFACE, outcome: value });
    try {
      window.localStorage.setItem(PASS_INTEREST_KEY, serializePassInterest(record));
    } catch {
      /* not remembered; the answer was still counted */
    }
    setVisitStage(next);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="An idea we are considering"
      style={{
        padding: "14px 16px",
        borderRadius: 14,
        border: "1px dashed var(--ff-line-strong)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <p
        ref={textRef}
        tabIndex={-1}
        style={{ fontSize: 13, color: "var(--ff-muted)", margin: 0, lineHeight: 1.5, outline: "none" }}
      >
        {stage === "ask_use" && (
          <>
            <strong style={{ color: "var(--ff-ink-2)" }}>An idea, not on sale and not built yet.</strong>{" "}
            We&apos;re thinking about letting you keep a saved copy of your CV for each job you apply to, so you
            can find the exact version you sent. Would you use that?
          </>
        )}
        {stage === "ask_price" && (
          <>
            <strong style={{ color: "var(--ff-ink-2)" }}>Thanks.</strong> If we build it, it would be a one-time
            AED 29 for 30 days, with no renewal. The builder and downloads stay free. It is not on sale, so
            nothing happens when you answer. Would you pay that?
          </>
        )}
        {stage === "thanks" && (
          <>
            <strong style={{ color: "var(--ff-ink-2)" }}>Thanks, that helps us decide.</strong> Nothing is on
            sale and nothing has changed for you.
          </>
        )}
      </p>

      {stage === "ask_use" && (
        <div role="group" aria-label="Would you use it?" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            onClick={() => answer("yes")}
          >
            Yes, I&apos;d use it
          </button>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            onClick={() => answer("no")}
          >
            Not for me
          </button>
        </div>
      )}

      {stage === "ask_price" && (
        <div role="group" aria-label="Would you pay that?" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            onClick={() => answer("would_buy")}
          >
            Yes, I&apos;d pay that
          </button>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            onClick={() => answer("would_not_buy")}
          >
            No
          </button>
        </div>
      )}
    </section>
  );
}
