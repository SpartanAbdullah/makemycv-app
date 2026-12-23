/**
 * MakeMyCV Pro: the few words and the one function the small pieces need (a
 * card, the pill, the small before and after). 23 Dec 2026.
 *
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 *
 * NO NUMBERS and no import: these pieces are drawn in the free builder and
 * the checker, which must not download the price list (./content.ts) for one
 * quiet card. The app's content.test.ts fails when one of them imports it.
 */
export const PRO_SOON_LABEL = "Launching soon";

/** Beside the word "Pro" in a menu, where there is room. */
export const PRO_NAV_LINE = "Fit your CV to each job";

/** Splits a line so the words the ad asked for can be marked. */
export function markAdWords(line: string, asks: readonly string[]): Array<{ text: string; hit: boolean }> {
  const re = new RegExp(`(${asks.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return line
    .split(re)
    .filter((t) => t !== "")
    .map((text) => ({ text, hit: asks.some((a) => a.toLowerCase() === text.toLowerCase()) }));
}
