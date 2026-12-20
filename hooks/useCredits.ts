"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount } from "./useAccount";
import { CREDITS_CHANGED, fetchCredits, type CreditsInfo } from "../lib/credits/client";

/**
 * The balance, the free trial and the payment providers, as /api/credits
 * gives them (Karak Credits, held). Read again whenever the person signs in
 * or out and whenever something on the page says credits changed. Only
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
    read();
    window.addEventListener(CREDITS_CHANGED, read);
    return () => {
      alive = false;
      window.removeEventListener(CREDITS_CHANGED, read);
    };
  }, [account.status]);
  return { info, refresh, account, signedIn: account.status === "in", balance: info?.signedIn ? (info.balance ?? 0) : null, refundableCredits: info?.signedIn ? (info.refundableCredits ?? 0) : 0 };
}
