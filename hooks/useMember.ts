"use client";

import { useProMember } from "../components/pro/useProMember";
import { NO_MEMBER, type Member } from "../lib/pro/member";
import { useAccount } from "./useAccount";

const NOBODY: Member = { ...NO_MEMBER, known: true };

/**
 * Is the signed-in person a MakeMyCV Pro member? (23 Dec 2026)
 *
 * The account store says who is signed in (it also holds back a session whose
 * sign-out the server has not heard yet), and only then is the server asked
 * about that person. Signed out: nothing is asked and there is no crown, at
 * once. Mount it only behind PRO_OPEN.
 */
export function useMember(): Member {
  const { status, email } = useAccount();
  const member = useProMember(status === "in" ? email : null);
  return status === "in" || status === "unknown" ? member : NOBODY;
}
