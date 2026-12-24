"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  claimAsk,
  FEEDBACK_COPY,
  FEEDBACK_EMAIL,
  FEEDBACK_MAILTO,
  noteAsk,
  releaseAsk,
  REVIEW_URL,
  trackFeedbackClick,
  trackFeedbackDismiss,
  trackFeedbackView,
  type FeedbackAction,
  type FeedbackSurface,
} from "../../lib/feedback/ask";
import { SentTick } from "../motion/marks";
import { FeedbackSeen } from "./FeedbackSeen";
import s from "./feedback.module.css";

/**
 * "Did MakeMyCV help?" A card in the page, after something useful happened
 * (23 Dec 2026). It never opens over anything, holds nothing back and is
 * drawn for everyone alike: it is given no score, rating or answer, and must
 * never be. The words, how often it is asked and the counting are in
 * lib/feedback/ask.ts.
 *
 * Not drawn on the server, so a returning person never sees it flash and go.
 */
export function FeedbackCard({ surface }: { surface: Exclude<FeedbackSurface, "about" | "pro_page" | "footer"> }) {
  const titleId = useId();
  const [view, setView] = useState<"none" | "ask" | "closed">("none");
  const [emailed, setEmailed] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [copied, setCopied] = useState(false);
  const closedRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const me = {};
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (claimAsk(me)) setView("ask");
    return () => releaseAsk(me);
  }, []);

  // The button that had the keyboard is gone: the line that replaced it takes it.
  useEffect(() => {
    if (view === "closed") closedRef.current?.focus({ preventScroll: true });
  }, [view]);

  if (view === "none") return null;
  if (view === "closed") {
    return (
      <p ref={closedRef} tabIndex={-1} className={s.closed} data-feedback-closed>
        {pressed ? (
          FEEDBACK_COPY.thanks
        ) : (
          <>
            {FEEDBACK_COPY.closed} <span className={s.address}>{FEEDBACK_EMAIL}</span>.
          </>
        )}
      </p>
    );
  }

  const press = (action: FeedbackAction) => {
    noteAsk("answered");
    trackFeedbackClick(surface, action);
    setPressed(true);
    if (action === "email") setEmailed(true);
  };

  return (
    <section className={s.card} aria-labelledby={titleId} data-feedback={surface}>
      <FeedbackSeen
        onSeen={() => {
          noteAsk("seen");
          trackFeedbackView(surface);
        }}
      />
      <div className={s.inner}>
      <div className={s.text}>
        <h2 id={titleId} className={s.title}>
          {FEEDBACK_COPY.title}
        </h2>
        <p className={s.body}>{FEEDBACK_COPY.body}</p>
      </div>
      <div className={s.actions}>
        <a href={FEEDBACK_MAILTO} className={s.primary} onClick={() => press("email")}>
          {FEEDBACK_COPY.email}
        </a>
        {REVIEW_URL && (
          <a href={REVIEW_URL} target="_blank" rel="noopener noreferrer" className={`${s.secondary} mi-fill`} onClick={() => press("review")}>
            {FEEDBACK_COPY.review}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      </div>
      <div role="status">
        {emailed && (
          <p className={s.noApp}>
            {FEEDBACK_COPY.noApp} <span className={s.address}>{FEEDBACK_EMAIL}</span>{" "}
            <button
              type="button"
              className={s.copy}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(FEEDBACK_EMAIL);
                  setCopied(true);
                } catch {
                  /* no clipboard: the address is there to select */
                }
              }}
            >
              {copied ? FEEDBACK_COPY.copied : FEEDBACK_COPY.copy}
              {copied && <SentTick />}
            </button>
          </p>
        )}
      </div>
      <button
        type="button"
        className={s.close}
        aria-label="Dismiss"
        onClick={() => {
          noteAsk("dismissed");
          // Closed after an answer is not a "no".
          if (!pressed) trackFeedbackDismiss(surface);
          setView("closed");
        }}
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M2 2l10 10M12 2L2 12" />
        </svg>
      </button>
    </section>
  );
}
