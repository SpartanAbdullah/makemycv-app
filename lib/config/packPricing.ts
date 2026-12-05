/**
 * The pack bundles the price question asks about (2026-12-06). The ONE place
 * the numbers live: the question's buttons, its analytics outcomes and its
 * stored answer are all built from this list, so a price change is an edit to
 * this file and nothing else (`packPrice.test.ts` fails if a figure is typed
 * into the component instead).
 *
 * Nothing here is on sale. These are the figures an interest test shows; they
 * need the owner's yes before NEXT_PUBLIC_PACK_PRICE_TEST goes on.
 *
 * `id` is what is recorded (`pack_price_choice { outcome }`), so renaming one
 * starts a new series in the reports.
 */
export const PACK_PRICES = [
  { id: "three", packs: 3, aed: 19 },
  { id: "ten", packs: 10, aed: 49 },
] as const;

export type PackPrice = (typeof PACK_PRICES)[number];
export type PackPriceId = PackPrice["id"];
