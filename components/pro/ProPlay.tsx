"use client";

import { useEffect, useRef } from "react";

/**
 * Lets the thread light up once, when its picture comes into view
 * (byte-identical in both repos). Draws nothing.
 *
 * The picture is complete in the page as it is sent: with no script, with
 * reduced motion, or when it is on screen from the start, it simply stands
 * there lit. Only a picture that is still out of sight is put back to its
 * first moment, so nobody ever sees it go dark.
 */
export function ProPlay() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box || !("IntersectionObserver" in window)) return;
    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    if (box.getBoundingClientRect().top < window.innerHeight) return;
    box.dataset.light = "wait";
    const io = new IntersectionObserver(
      (entries) => {
        // A third of it, or half of the window where it is taller than that (a page zoomed to 400%).
        if (!entries.some((e) => e.intersectionRatio >= 0.35 || e.intersectionRect.height >= window.innerHeight / 2)) return;
        box.dataset.light = "play";
        io.disconnect();
      },
      { threshold: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35] },
    );
    io.observe(box);
    return () => {
      io.disconnect();
      delete box.dataset.light;
    };
  }, []);
  return <span ref={ref} hidden />;
}
