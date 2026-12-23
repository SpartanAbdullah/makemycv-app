"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { PRO_LINKS } from "@/lib/config/proState";
import { MEMBER_CHANGED, NO_MEMBER, askMemberAgain, getMember, getServerMember, memberFor, subscribeMember, type Member } from "@/lib/pro/member";

/**
 * The member state for a pill (byte-identical in both repos). `who` is who the
 * page is drawn for, or null when there is nobody to ask about: then no
 * request is made and the answer is "none", also in the moment between a
 * sign-out and the next paint. It asks again after a purchase or a spend, and
 * when the person comes back to the tab.
 */
export function useProMember(who: string | null): Member {
  const member = useSyncExternalStore(subscribeMember, () => getMember(who), getServerMember);
  // The question. What is drawn until it is answered is getMember(who): nothing about anybody else.
  useLayoutEffect(() => memberFor(who, PRO_LINKS.member), [who]);
  useEffect(() => {
    if (who === null) return;
    const now = () => askMemberAgain(PRO_LINKS.member, "now");
    const onShow = () => {
      if (document.visibilityState === "visible") askMemberAgain(PRO_LINKS.member, "return");
    };
    // The browser's Back button can bring the page exactly as it was left.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) askMemberAgain(PRO_LINKS.member, "restored");
    };
    window.addEventListener(MEMBER_CHANGED, now);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener(MEMBER_CHANGED, now);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [who]);
  return who === null ? NO_MEMBER : member;
}
