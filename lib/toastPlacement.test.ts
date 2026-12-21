/**
 * A toast never sits on a pinned control (4A). See toastPlacement.ts.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { TOAST_COVER_GAP, toastLift } from "./toastPlacement";

describe("toastLift", () => {
  // A 1440 x 900 laptop: the stack is 420 wide in the middle, 24px up.
  const laptop = { left: 510, right: 930, bottom: 876 };
  // The Continue bar across the form column, in the bottom 92px.
  const bar = { left: 0, right: 760, top: 808, bottom: 900 };

  it("nothing pinned, nothing to do", () => {
    assert.equal(toastLift(laptop, [], 900), null);
  });

  it("the stack goes above a bar it would sit on", () => {
    assert.equal(toastLift(laptop, [bar], 900), 92 + TOAST_COVER_GAP);
  });

  it("a bar beside the stack, not under it, is left alone", () => {
    assert.equal(toastLift(laptop, [{ ...bar, right: 500 }], 900), null);
  });

  it("the tallest thing in the way decides", () => {
    const banner = { left: 400, right: 1040, top: 700, bottom: 884 };
    assert.equal(toastLift(laptop, [bar, banner], 900), 200 + TOAST_COVER_GAP);
  });

  it("a phone: the 96px offset already clears a 92px bar, a taller bar lifts it", () => {
    const phone = { left: 16, right: 374, bottom: 844 - 96 };
    assert.equal(toastLift(phone, [{ left: 0, right: 390, top: 844 - 92, bottom: 844 }], 844), null);
    assert.equal(toastLift(phone, [{ left: 0, right: 390, top: 844 - 285, bottom: 844 }], 844), 285 + TOAST_COVER_GAP);
  });

  it("something up the page is not something a bottom toast can sit on", () => {
    assert.equal(toastLift(laptop, [{ left: 0, right: 1440, top: 0, bottom: 64 }], 900), null);
  });

  it("a cover as tall as the window does not send the toast off the top", () => {
    assert.equal(toastLift(laptop, [{ left: 0, right: 1440, top: 10, bottom: 900 }], 900), null);
  });
});

describe("the Toaster uses it", () => {
  it("and keeps clear of the Continue bar, the view pill and the cookie banner", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components", "ui", "Toaster.tsx"), "utf8");
    assert.match(src, /toastLift\(/);
    assert.match(src, /\[data-sticky-nav\]/);
    assert.match(src, /\[data-view-toggle\]/);
    assert.match(src, /CONSENT_BANNER_SELECTOR/);
  });
});
