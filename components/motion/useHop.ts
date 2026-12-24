"use client";

import { useCallback, useState } from "react";

/**
 * The hop of what was just chosen (24 Dec 2026, byte-identical in both repos;
 * the movement is in motion.css). Called from the press, never from the
 * state: a page that opens with a choice already made stands still. `hop(null)`
 * forgets it: a card that a filter hides and brings back would hop again.
 */
export function useHop(): readonly [(id: string) => string, (id: string | null) => void] {
  const [last, setLast] = useState<{ id: string; n: number } | null>(null);
  const hop = useCallback((id: string | null) => setLast((was) => (id === null ? null : { id, n: (was?.n ?? 0) + 1 })), []);
  const hopClass = (id: string) => (last?.id === id ? (last.n % 2 ? "mi-hop-a" : "mi-hop-b") : "");
  return [hopClass, hop];
}
