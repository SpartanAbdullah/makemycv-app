"use client";

import { useEffect } from "react";
import { useCvStore } from "../../lib/store/cvStore";
import { useUiStore } from "../../lib/store/uiStore";
import {
  CARRY_PARAM,
  CARRY_READY,
  CARRY_SITE_ORIGINS,
  CARRY_SOURCES,
  applyCarry,
  applyLetter,
  carryToast,
  readCarry,
  readLetterMessage,
  type CarryResult,
} from "../../lib/carry";
import type { CvData } from "../../lib/types/cv";

/**
 * Takes in what a page of www handed to the builder (6B). The rules, the two
 * channels and why are in lib/carry.ts; this is the part that reads the
 * address, asks the opening tab, writes to the store and says what it did.
 *
 * Mounted once in BuilderShell and run once, after the saved CV has loaded:
 * a value goes only into a field that is empty, and "empty" is only known
 * then. The word is removed from the address before anything else, so a
 * reload does nothing and no reader of the address ever meets it.
 */
export const CarryIntake = () => {
  const hydrated = useCvStore((state) => state.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    const url = new URL(window.location.href);
    const word = url.searchParams.get(CARRY_PARAM);
    if (word === null) return;
    url.searchParams.delete(CARRY_PARAM);
    window.history.replaceState(null, "", url.toString());

    const carry = readCarry(word);
    if (!carry) return;

    const write = (result: CarryResult, source: string) => {
      if (result.added.length === 0) return;
      const store = useCvStore.getState();
      const before: Pick<CvData, "personal" | "experience"> = {
        personal: store.data.personal,
        experience: store.data.experience,
      };
      if (result.personal) store.updateSection("personal", result.personal);
      if (result.experience) store.updateSection("experience", result.experience);
      const after = useCvStore.getState().data;
      const wrote = { personal: after.personal, experience: after.experience };
      useUiStore.getState().pushToast(carryToast(source, result.added), {
        tone: "success",
        duration: 9000,
        actionLabel: "Undo",
        // Undo takes back only what this wrote, and only where nobody has
        // typed since: a section that changed again is left as it is.
        onAction: () => {
          const now = useCvStore.getState();
          if (result.personal && now.data.personal === wrote.personal) now.updateSection("personal", before.personal);
          if (result.experience && useCvStore.getState().data.experience === wrote.experience) {
            useCvStore.getState().updateSection("experience", before.experience);
          }
        },
      });
    };

    if (carry.kind !== "letter") {
      write(applyCarry(useCvStore.getState().data, carry), CARRY_SOURCES[carry.kind]);
      return;
    }

    // The letter: ask the tab that opened this one. Nobody opened it, nobody
    // to ask. The question goes to each page of www by name, never to "*",
    // and an answer counts only from one of those origins and from that tab.
    const opener = window.opener as Window | null;
    if (!opener) return;
    let done = false;
    const onMessage = (event: MessageEvent) => {
      if (done) return;
      if (!(CARRY_SITE_ORIGINS as readonly string[]).includes(event.origin)) return;
      if (event.source !== opener) return;
      const details = readLetterMessage(event.data);
      if (!details) return;
      done = true;
      window.removeEventListener("message", onMessage);
      write(applyLetter(useCvStore.getState().data, details), CARRY_SOURCES.letter);
    };
    window.addEventListener("message", onMessage);
    for (const origin of CARRY_SITE_ORIGINS) {
      try {
        opener.postMessage({ type: CARRY_READY, v: 1 }, origin);
      } catch {
        // The opening tab has gone or is not ours: nothing is carried.
      }
    }
    const giveUp = window.setTimeout(() => {
      done = true;
      window.removeEventListener("message", onMessage);
    }, 20000);
    return () => {
      window.clearTimeout(giveUp);
      window.removeEventListener("message", onMessage);
    };
  }, [hydrated]);

  return null;
};
