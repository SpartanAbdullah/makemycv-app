"use client";

import { useCallback, useEffect, useState } from "react";
import { recheckAccount, type AccountStatus } from "../lib/account/store";
import { signOutPending } from "../lib/account/pendingSignOut";
import { useAccount } from "./useAccount";
import { CREDITS_CHANGED, fetchCredits, type CreditsInfo } from "../lib/credits/client";

/**
 * The balance, the free trial and the payment providers, as /api/credits
 * gives them (Karak Credits, held). Read again whenever the person signs in
 * or out, whenever something on the page says credits changed, and when the
 * tab comes back to the front (a pack may have been bought in the other
 * one). Only mounted by screens that exist while the switch is on.
 *
 * Buying happens in a new tab, and so may the sign-in. This page then still
 * believes nobody is signed in while the balance it reads is somebody's: the
 * answer from /api/credits is the newer one, so it counts, and the account is
 * asked for again (recheckAccount). The other tab may also have signed in as
 * somebody else, which looks the same from here, so the account is asked for
 * whenever anybody is signed in. The one exception: a sign-out the server has
 * not heard yet. The cookie still works then, and what it opens is not shown
 * and never paid with.
 */
const usable = (next: CreditsInfo | null): next is CreditsInfo => next !== null && !(next.signedIn && signOutPending());

export function useCredits() {
  const account = useAccount();
  const { status } = account;
  /** What the server said, and who this page thought was signed in when it was asked. */
  const [read, setRead] = useState<{ info: CreditsInfo; under: AccountStatus } | null>(null);
  const refresh = useCallback(async () => {
    const next = await fetchCredits();
    if (usable(next)) setRead({ info: next, under: status });
    return next;
  }, [status]);
  useEffect(() => {
    let alive = true;
    const again = () =>
      void fetchCredits().then((next) => {
        if (alive && usable(next)) setRead({ info: next, under: status });
      });
    const onShow = () => {
      if (document.visibilityState === "visible") again();
    };
    again();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener(CREDITS_CHANGED, again);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener(CREDITS_CHANGED, again);
    };
  }, [status]);
  useEffect(() => {
    if (read && read.under === status && (read.info.signedIn || status === "in")) void recheckAccount();
  }, [read, status]);
  // Somebody has just signed out on this page: what was read before is not to be shown any more.
  const info = read && !(read.under === "in" && status === "out") ? read.info : null;
  const signedIn = status === "in" || (status === "out" && info?.signedIn === true);
  return { info, refresh, account, signedIn, balance: info?.signedIn ? (info.balance ?? 0) : null, refundableCredits: info?.signedIn ? (info.refundableCredits ?? 0) : 0 };
}
