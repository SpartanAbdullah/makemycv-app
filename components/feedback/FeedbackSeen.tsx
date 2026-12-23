"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `onSeen` once, when half of the element it sits in has been on screen
 * for a moment and no dialog lies over it (the checker report opens its tip
 * dialog at the same place). Draws nothing. Byte-identical in makemycv-app and makemycv-site.
 */
export function FeedbackSeen({ onSeen }: { onSeen: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const call = useRef(onSeen);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box || !("IntersectionObserver" in window)) return;
    let timer = 0;
    const look = () => {
      if (document.querySelector("[aria-modal='true']")) {
        timer = window.setTimeout(look, 600);
        return;
      }
      io.disconnect();
      call.current();
    };
    const io = new IntersectionObserver(
      (entries) => {
        window.clearTimeout(timer);
        if (entries[entries.length - 1].isIntersecting) timer = window.setTimeout(look, 600);
      },
      { threshold: 0.5 },
    );
    io.observe(box);
    return () => {
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, []);
  return <span ref={ref} hidden />;
}
