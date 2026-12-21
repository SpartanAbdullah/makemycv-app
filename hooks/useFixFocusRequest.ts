"use client";

import { useEffect, useRef } from "react";
import { FIX_FOCUS_EVENT, pendingFieldFocus } from "@/lib/fixQueueState";

/**
 * Lets a builder step get ready for a field the fix queue is about to focus
 * (checker 3A): open the folded card or section the field sits in. The queue
 * panel does the scrolling and the focus once the field is on the page.
 * `onField` gets the form field's name, or a prefix such as "experience.2.".
 */
export function useFixFocusRequest(onField: (field: string) => void): void {
  const latest = useRef(onField);
  useEffect(() => {
    latest.current = onField;
  });
  useEffect(() => {
    // A request made before this step was on the page (the queue changes the
    // step first). Deferred a tick: this opens a card, it is not derived state.
    const waiting = pendingFieldFocus();
    const timer = waiting ? window.setTimeout(() => latest.current(waiting), 0) : 0;
    const onEvent = (e: Event) => {
      const field = (e as CustomEvent<string>).detail;
      if (typeof field === "string") latest.current(field);
    };
    window.addEventListener(FIX_FOCUS_EVENT, onEvent);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener(FIX_FOCUS_EVENT, onEvent);
    };
  }, []);
}
