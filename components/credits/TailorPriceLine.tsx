"use client";

import { useCredits } from "../../hooks/useCredits";
import { SPEND } from "../../lib/credits/pricing";
import { CreditsLink } from "./CreditsLink";

/**
 * The price of tailoring, said once in JD Match's own introduction (Karak
 * Credits, held; only rendered behind KARAK_CREDITS_ON).
 *
 * Until now the page described tailoring and named no price, which is true
 * while it is free. The day the switch goes on, tailoring has a price after
 * the first one, and the place that describes the feature has to say so
 * before anyone pastes an ad. The number comes from the price list; what
 * stays free is said in the same breath. No offer, no "was", no promise of
 * a job. While nothing is on sale (a pause) and the person has no credits to
 * use, no price is named: the server then tailors free inside the daily
 * allowance (lib/server/gateHttp.ts).
 */
export function TailorPriceLine() {
  const { info, balance } = useCredits();
  if (info && info.providers.length === 0 && (balance ?? 0) < SPEND.tailor) {
    return <span data-testid="tailor-price-line"> Matching your CV to the ad is free, and right now so is tailoring, inside a daily limit.</span>;
  }
  return (
    <>
      {" "}
      <span data-testid="tailor-price-line">
        Matching your CV to the ad is free. <strong style={{ color: "var(--ff-ink-2)" }}>Your first AI-tailored CV is free</strong>; after that, tailoring uses{" "}
        {SPEND.tailor.toLocaleString("en-US")} Karak Credits a time (
        <CreditsLink>see credits</CreditsLink>
        ). Building your CV and downloading it stay free, with or without credits.
      </span>
    </>
  );
}
