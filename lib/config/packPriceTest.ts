/**
 * The pack price question on JD Match (2026-12-06): an interest test, not a
 * shop. A browser that has already been shown one tailoring plan is asked,
 * once, which of two credit bundles it would choose, in the place where the
 * "Prepare my application for this job" offer normally stands. Nothing is
 * sold, nothing is blocked, and after any answer the offer comes straight
 * back (components/jdmatch/PackPricePrompt.tsx, lib/packPrice.ts).
 *
 * It only has an effect when the application pack itself is on
 * (lib/config/applicationPack.ts). The two prices live in ONE place,
 * lib/config/packPricing.ts.
 *
 * OFF by default, and it stays off until the owner has said yes to the two
 * prices and its events (`pack_price_view`, `pack_price_choice`) have a
 * trigger and tag published in GTM.
 *
 * NEXT_PUBLIC_* is inlined at build time, so turning this on or off needs a
 * redeploy.
 */
/**
 * RETIRED on 22 Dec 2026, with the MakeMyCV Pro campaign: /pro states the
 * real packs and prices, and this question offers two other bundles at other
 * prices. One product may not show two price lists. The code and its tests
 * stay; the question is not asked whatever the variable below says.
 */
export const PACK_PRICE_RETIRED: boolean = true;

export const PACK_PRICE_TEST_ON = process.env.NEXT_PUBLIC_PACK_PRICE_TEST === "1";
