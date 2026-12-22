"use client";

import { useEffect, useRef } from "react";
import { trackProView, type ProSurface } from "@/lib/pro/track";

/**
 * Counts `pro_view { surface }` when the element it sits in comes into view,
 * once per tab. Draws nothing (byte-identical in both repos).
 */
export function ProSeen({ surface }: { surface: ProSurface }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        trackProView(surface);
        io.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(box);
    return () => io.disconnect();
  }, [surface]);
  return <span ref={ref} hidden />;
}
