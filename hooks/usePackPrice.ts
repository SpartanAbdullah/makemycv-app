"use client";

import { useCallback, useState } from "react";
import { notifyClientValues, useClientValue } from "../components/consent/useClientValue";
import { track } from "../lib/analytics";
import { APPLICATION_PACK_ON } from "../lib/config/applicationPack";
import { PACK_PRICE_RETIRED, PACK_PRICE_TEST_ON } from "../lib/config/packPriceTest";
import {
  countPackShown,
  packPriceStage,
  parsePackPriceAnswer,
  readPackCount,
  readPackPriceRaw,
  stageAfterChoice,
  storePackPriceAnswer,
  type PackPriceChoice,
  type PackPriceStage,
} from "../lib/packPrice";

/** The question exists only with both switches on, and it was retired on 22 Dec 2026. */
const ON = PACK_PRICE_TEST_ON && APPLICATION_PACK_ON && !PACK_PRICE_RETIRED;
const SSR_PENDING = "__ssr__";
const zero = () => 0;
const nothing = () => "";

/**
 * The pack price question's state for JD Match (lib/packPrice.ts has the
 * rules; components/jdmatch/PackPricePrompt.tsx has the words).
 *
 *   stage          what stands in the pack's idle card: offer | ask | thanks
 *   choose         an answer: counted (`pack_price_choice { outcome }`),
 *                  stored, and never asked for again in this browser
 *   notePlanShown  one more tailoring plan was shown in this browser
 *   carryOn        the person pressed "Tailor my CV": the thanks has been read
 *
 * With NEXT_PUBLIC_PACK_PRICE_TEST off, neither record is read and the stage
 * is always "offer". The plan count is still written (see lib/packPrice.ts).
 */
export function usePackPrice(): {
  stage: PackPriceStage;
  choose: (choice: PackPriceChoice) => void;
  notePlanShown: () => void;
  carryOn: () => void;
} {
  const count = useClientValue(ON ? readPackCount : zero, 0);
  // SSR_PENDING is what the server and the first client render see, so the
  // question can never flash at a browser that has already answered it.
  const storedRaw = useClientValue(ON ? readPackPriceRaw : nothing, SSR_PENDING);
  // Set by an answer in this visit, and then it wins over storage: where
  // storage is blocked the answer cannot be read back, and the same visit
  // must still not be asked twice.
  const [visit, setVisit] = useState<"none" | "thanking" | "answered">("none");

  const stage = packPriceStage({
    on: ON,
    count,
    answered: visit !== "none" || storedRaw === SSR_PENDING || parsePackPriceAnswer(storedRaw) !== null,
    thanking: visit === "thanking",
  });

  const choose = useCallback(
    (choice: PackPriceChoice) => {
      if (!stageAfterChoice(stage, choice)) return;
      track("pack_price_choice", { outcome: choice });
      storePackPriceAnswer(choice);
      notifyClientValues();
      setVisit("thanking");
    },
    [stage],
  );

  const notePlanShown = useCallback(() => {
    if (!APPLICATION_PACK_ON) return;
    countPackShown();
    notifyClientValues();
  }, []);

  const carryOn = useCallback(() => setVisit((v) => (v === "thanking" ? "answered" : v)), []);

  return { stage, choose, notePlanShown, carryOn };
}
