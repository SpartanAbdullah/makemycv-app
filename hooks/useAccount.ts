"use client";

import { useEffect, useSyncExternalStore } from "react";
import { notifyClientValues } from "../components/consent/useClientValue";
import { PRO_ACCOUNTS_ON } from "../lib/config/proAccounts";
import {
  getAccountView,
  getServerAccountView,
  setDeviceListener,
  startAccount,
  subscribeAccount,
  type AccountView,
} from "../lib/account/store";

/**
 * Who is signed in, and the account's saved applications (lib/account/store.ts).
 *
 * With NEXT_PUBLIC_PRO_ACCOUNTS off nothing is asked of the server and the
 * view stays "unknown" for ever, which every screen treats as "no accounts".
 * With it on, the first screen to mount asks once; the rest share the answer.
 */
export function useAccount(): AccountView {
  const view = useSyncExternalStore(subscribeAccount, getAccountView, getServerAccountView);
  useEffect(() => {
    if (!PRO_ACCOUNTS_ON) return;
    // The store moves records out of the browser's own list; the hook that
    // shows that list (useSavedApplications) has to hear about it.
    setDeviceListener(notifyClientValues);
    startAccount();
  }, []);
  return view;
}
