"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount } from "./useAccount";
import { CREDITS_CHANGED, fetchCredits, type CreditsInfo } from "../lib/credits/client";

/**
 * The balance, the free trial and the payment providers, as /api/credits
 * gives them (Karak Credits, held). Read again whenever the person signs in
 * or out, whenever something on the page says credits changed, and when the
 * tab comes back to the front (a pack may have been bought in the other
 * one). Only
 * mounted by screens that exist while the switch is on.
 */
export function useCredits() {
  const account = useAccount();
  const [info, setInfo] = useState<CreditsInfo | null>(null);
  const refresh = useCallback(async () => {
    const next = await fetchCredits();
    if (next) setInfo(next);
    return next;
  }, []);
  useEffect(() => {
    let alive = true;
    const read = () =>
      void fetchCredits().then((next) => {
        if (alive && next) setInfo(next);
      });
    const onShow = () => {
      if (document.visibilityState === "visible") read();
    };
    read();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener(CREDITS_CHANGED, read);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener(CREDITS_CHANGED, read);
    };
  }, [account.status]);
  return { info, refresh, account, signedIn: account.status === "in", balance: info?.signedIn ? (info.balance ?? 0) : null, refundableCredits: info?.signedIn ? (info.refundableCredits ?? 0) : 0 };
}
