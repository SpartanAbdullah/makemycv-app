/**
 * Where the toast stack sits so it never covers a pinned control (4A,
 * 2026-12-20). Pure, so it can be tested without a browser; the Toaster
 * measures the page and calls it.
 *
 * The stack is fixed near the bottom of the window. A control pinned to the
 * bottom (the Continue bar, the Edit | Preview pill, the cookie banner) that
 * shares any of the stack's width and reaches above the stack's bottom edge
 * would be under a toast. The answer is how far from the bottom of the window
 * the stack's bottom edge has to be to clear the tallest of them, or null
 * when nothing is in the way and the stylesheet's own offset stands.
 */

export type ToastBox = { left: number; right: number; bottom: number };
export type CoverBox = { left: number; right: number; top: number; bottom: number };

/** Space left between a pinned control and the toast above it. */
export const TOAST_COVER_GAP = 8;

export function toastLift(
  stack: ToastBox,
  covers: readonly CoverBox[],
  viewportHeight: number,
  gap: number = TOAST_COVER_GAP,
): number | null {
  let lift: number | null = null;
  for (const cover of covers) {
    const sharesWidth = cover.right > stack.left && cover.left < stack.right;
    // Only what is pinned in the lower part of the window: a bar scrolled up
    // the page is not something a bottom toast can sit on.
    const reachesStack = cover.top < stack.bottom && cover.bottom > viewportHeight / 2;
    if (!sharesWidth || !reachesStack) continue;
    const needed = Math.ceil(viewportHeight - cover.top) + gap;
    if (lift === null || needed > lift) lift = needed;
  }
  // Never off the top: a cover taller than the window leaves the offset alone.
  if (lift !== null && lift > viewportHeight - 80) return null;
  return lift;
}
