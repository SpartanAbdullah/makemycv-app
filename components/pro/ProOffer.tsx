"use client";

import { useSyncExternalStore } from "react";
import { launchOffer } from "@/lib/pro/content";

const never = () => () => {};

/**
 * The launch offer's one sentence, read again on the visitor's own clock
 * (byte-identical in both repos). The page is made once an hour and an old
 * copy can be served after that, so without this a visitor could still read
 * about an offer the day after it ended.
 */
export function ProOffer({ start, made, open, className }: { start: string | undefined; made: string | null; open: boolean; className?: string }) {
  const text = useSyncExternalStore(never, () => launchOffer(start, new Date(), open), () => made);
  return text ? (
    <p className={className} data-pro-offer>
      {text}
    </p>
  ) : null;
}
