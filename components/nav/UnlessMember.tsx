"use client";

import type { ReactNode } from "react";
import { useMember } from "../../hooks/useMember";

/**
 * The "My dashboard" link of the three tools' headers, for everybody but a
 * MakeMyCV Pro member (23 Dec 2026): a member's crown and their balance beside
 * it both lead there already, and on a phone the three pills took three rows.
 * Drawn once the server has answered, so the link never turns into nothing.
 * Mount it only behind the Karak switch, like the link.
 */
export function UnlessMember({ children }: { children: ReactNode }) {
  const member = useMember();
  return member.known && member.state === "none" ? children : null;
}
