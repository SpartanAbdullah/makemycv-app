/**
 * One photo setting for the Design panel and the Personal step
 * (lib/utils/photoSetting.ts, detail sweep F24).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyPhotoChoice, applyPhotoShape, photoChoice, storedPhotoShape } from "./photoSetting";
import type { PhotoShape } from "../types/cv";

/** The rule every template and the PDF follow (a photo is assumed present). */
const prints = (s: { showPhoto?: boolean; photoShape?: PhotoShape }) =>
  Boolean(s.showPhoto && s.photoShape !== "hidden");

const STATES: Array<{ showPhoto?: boolean; photoShape?: PhotoShape }> = [
  {},
  { showPhoto: true },
  { showPhoto: true, photoShape: "round" },
  { showPhoto: true, photoShape: "square" },
  { showPhoto: true, photoShape: "hidden" },
  { showPhoto: false, photoShape: "round" },
  { showPhoto: false, photoShape: "square" },
  { showPhoto: false, photoShape: "hidden" },
];

describe("photoChoice", () => {
  it("says 'hidden' exactly when no photo would print", () => {
    for (const s of STATES) {
      assert.equal(photoChoice(s) === "hidden", !prints(s), JSON.stringify(s));
    }
  });

  it("names the shape that prints", () => {
    assert.equal(photoChoice({ showPhoto: true }), "round");
    assert.equal(photoChoice({ showPhoto: true, photoShape: "round" }), "round");
    assert.equal(photoChoice({ showPhoto: true, photoShape: "square" }), "square");
  });
});

describe("applyPhotoChoice", () => {
  it("is read back as the choice that was made, from any starting state", () => {
    for (const s of STATES) {
      for (const choice of ["round", "square", "hidden"] as const) {
        assert.equal(photoChoice(applyPhotoChoice(choice, s)), choice, `${choice} from ${JSON.stringify(s)}`);
      }
    }
  });

  it("'hidden' switches the photo off and keeps the shape for later", () => {
    assert.deepEqual(applyPhotoChoice("hidden", { showPhoto: true, photoShape: "square" }), {
      showPhoto: false,
      photoShape: "square",
    });
    // Switching on again returns to that shape.
    const off = applyPhotoChoice("hidden", { showPhoto: true, photoShape: "square" });
    assert.deepEqual(applyPhotoChoice(storedPhotoShape(off.photoShape), off), { showPhoto: true, photoShape: "square" });
  });

  it("never stores the shape 'hidden' again", () => {
    for (const s of STATES) {
      for (const choice of ["round", "square", "hidden"] as const) {
        assert.notEqual(applyPhotoChoice(choice, s).photoShape, "hidden");
      }
    }
  });

  it("an old CV with the switch on and the shape 'hidden' comes back round", () => {
    const old = { showPhoto: true, photoShape: "hidden" as const };
    assert.equal(photoChoice(old), "hidden");
    assert.deepEqual(applyPhotoChoice(storedPhotoShape(old.photoShape), old), { showPhoto: true, photoShape: "round" });
  });

  it("keepShape shows the photo without overwriting a square", () => {
    assert.deepEqual(
      applyPhotoChoice("round", { showPhoto: false, photoShape: "square" }, { keepShape: true }),
      { showPhoto: true, photoShape: "square" },
    );
  });
});

describe("applyPhotoShape", () => {
  it("changes the shape and never whether the photo prints", () => {
    for (const s of STATES) {
      for (const shape of ["round", "square"] as const) {
        const next = applyPhotoShape(shape, s);
        assert.equal(prints(next), prints(s), `${shape} from ${JSON.stringify(s)}`);
        assert.equal(next.photoShape, shape);
      }
    }
  });
});
