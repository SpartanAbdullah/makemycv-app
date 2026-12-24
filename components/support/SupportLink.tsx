"use client";

import type { CSSProperties } from "react";
import { track } from "../../lib/analytics";
import { KOFI_URL, SUPPORT_LABEL, type TipPlace } from "../../lib/support/tip";

/** The one tip link of the app: words, not a button. Where it may stand: lib/support/tip.ts. */
export const SupportLink = ({ place, className, style }: { place: TipPlace; className?: string; style?: CSSProperties }) => (
  <a
    href={KOFI_URL}
    target="_blank"
    rel="noopener noreferrer"
    data-support-link={place}
    className={className}
    style={style}
    onClick={() => track("tip_click", { rail: "kofi", context: place })}
  >
    {SUPPORT_LABEL}
    <span className="sr-only"> on Ko-fi (opens in a new tab)</span>
  </a>
);
