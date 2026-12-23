"use client";

import { FEEDBACK_COPY, FEEDBACK_MAILTO, REVIEW_URL, trackFeedbackClick, trackFeedbackView, type FeedbackSurface } from "@/lib/feedback/ask";
import { FeedbackSeen } from "./FeedbackSeen";

/**
 * The quiet version of the feedback ask: one line of text on /about, /pro and
 * in the footer. It is always there, so it is not capped and has no Dismiss.
 * Byte-identical in makemycv-app and makemycv-site; the page gives the
 * colours. In the footer a view is not counted: it is on every page.
 */
export function FeedbackLine({
  surface,
  className,
  linkClassName,
}: {
  surface: Extract<FeedbackSurface, "about" | "pro_page" | "footer">;
  className?: string;
  linkClassName?: string;
}) {
  return (
    <p className={className} data-feedback={surface}>
      {surface !== "footer" && <FeedbackSeen onSeen={() => trackFeedbackView(surface)} />}
      {FEEDBACK_COPY.title} {surface !== "footer" && <>{FEEDBACK_COPY.body} </>}
      <a href={FEEDBACK_MAILTO} className={linkClassName} onClick={() => trackFeedbackClick(surface, "email")}>
        {FEEDBACK_COPY.email}
      </a>
      {REVIEW_URL && (
        <>
          {" or "}
          <a href={REVIEW_URL} target="_blank" rel="noopener noreferrer" className={linkClassName} onClick={() => trackFeedbackClick(surface, "review")}>
            {FEEDBACK_COPY.review.toLowerCase()}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </>
      )}
    </p>
  );
}
