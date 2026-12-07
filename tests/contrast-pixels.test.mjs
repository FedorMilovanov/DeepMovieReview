import test from "node:test";
import assert from "node:assert/strict";
import { assertOpaqueBackground, rectangleContrast, OPAQUE_BACKGROUND_MIN_ALPHA } from "../scripts/lib/contrast-pixels.mjs";

// A background capture is the backdrop every text pixel is composited over. The
// audit once treated a single alpha-254 fringe as fatal and aborted a whole
// WebKit scan, losing 17 of 67 blocks of contrast evidence. These cases pin the
// replacement contract in both directions.

const image = (alphas) => ({
  width: alphas.length, height: 1,
  data: new Uint8Array(alphas.flatMap((alpha) => [12, 18, 24, alpha])),
});

test("an opaque capture reports its minimum alpha", () => {
  assert.deepEqual(assertOpaqueBackground(image([255, 255, 255])), { minimum: 255, pixels: 3 });
});

test("a one-step fringe is compositing, not an unpainted page", () => {
  // Exactly the WebKit failure: 254 !== 255.
  const result = assertOpaqueBackground(image([255, 254, 255]));
  assert.equal(result.minimum, 254);
});

test("a genuinely unpainted capture still fails", () => {
  assert.throws(() => assertOpaqueBackground(image([255, 10, 255])), /must be an opaque render/);
  assert.throws(() => assertOpaqueBackground(image([0])), /must be an opaque render/);
});

test("the opacity floor is below 255 but far above transparent", () => {
  assert.ok(OPAQUE_BACKGROUND_MIN_ALPHA < 255, "255 exactly would restore the fringe abort");
  assert.ok(OPAQUE_BACKGROUND_MIN_ALPHA > 200, "too low would accept an unpainted page");
  assert.doesNotThrow(() => assertOpaqueBackground(image([OPAQUE_BACKGROUND_MIN_ALPHA])));
  assert.throws(() => assertOpaqueBackground(image([OPAQUE_BACKGROUND_MIN_ALPHA - 1])));
});

test("an empty capture is rejected rather than passing vacuously", () => {
  assert.throws(() => assertOpaqueBackground({ width: 0, height: 0, data: [] }), /has no pixels/);
});

test("contrast still reads the backdrop, and a fringe does not move it", () => {
  // Same colour, alpha 255 vs 254: the ratio comes from the composited RGB, so
  // an antialiasing fringe must not change the measurement.
  const solid = { width: 2, height: 1, data: new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255]) };
  const fringed = { width: 2, height: 1, data: new Uint8Array([255, 255, 255, 254, 255, 255, 255, 255]) };
  const box = { x: 0, y: 0, width: 2, height: 1 };
  const foreground = [0, 0, 0, 1];
  assert.equal(rectangleContrast(fringed, box, foreground).minimum,
    rectangleContrast(solid, box, foreground).minimum);
});
