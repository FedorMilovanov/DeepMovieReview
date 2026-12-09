import assert from "node:assert/strict";

const linear = value => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
};
const table = Array.from({ length: 256 }, (_, value) => linear(value));
const channel = value => Number.isInteger(value) ? table[value] : linear(value);
export const luminance = rgb => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
export function contrast(foreground, background) {
  const alpha = foreground[3] ?? 1;
  const composite = foreground.slice(0, 3).map((value, index) => value * alpha + background[index] * (1 - alpha));
  const a = luminance(composite), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Every background pixel in the text advance rectangle is considered, not just
// an average or a cherry-picked point. This is a conservative contrast bound;
// it does not certify occlusion, readability, or antialiased glyph fringes.
//
// MEASURE, THEN JUDGE. Opacity is a property of the capture, not of the colour
// contrast it is used to bound. An `assert` inside the per-pixel loop used to
// throw out of the caller's `.filter()` predicate
// (rendered-contrast.mjs:495 `boxes.filter(box => rectangleContrast(...))`),
// which meant one compositor-quantised pixel (alpha 254, i.e. 1/255 of
// coverage) destroyed the entire tile and made the caller's own recovery ladder
// — hard mask, 1-pixel scroll nudge, second capture — unreachable. Measured in
// experiments/measurement-root-cause/alpha-254-model.mjs: alpha 254 on the
// app's own near-black surface moves a 17.83:1 bound to 17.68:1, while a real
// hole (alpha 128) moves it to 5.02:1. Both must still fail; neither may
// delete the measurement.
//
// So this function never throws for a non-opaque background. It reports what it
// saw, excludely non-opaque pixels from the colour bound (their RGB is not the
// composite that was rendered), and leaves the decision to the caller, which
// can then mask, re-capture, and fail closed if the defect persists.
export function rectangleContrast(image, rectangle, foreground) {
  assert.ok(image.width > 0 && image.height > 0 && image.data.length === image.width * image.height * 4);
  assert.ok(foreground.length === 4 && foreground.every(Number.isFinite));
  assert.ok(foreground.slice(0, 3).every(value => value >= 0 && value <= 255));
  assert.ok(foreground[3] > 0 && foreground[3] <= 1);
  assert.ok([rectangle.x, rectangle.y, rectangle.width, rectangle.height].every(Number.isFinite));
  const left = Math.max(0, Math.floor(rectangle.x)), top = Math.max(0, Math.floor(rectangle.y));
  const right = Math.min(image.width, Math.ceil(rectangle.x + rectangle.width));
  const bottom = Math.min(image.height, Math.ceil(rectangle.y + rectangle.height));
  let minimum = Infinity, worstBackground, pixels = 0;
  const colors = new Map();
  // Non-opaque captures are reported, never silently folded into the bound.
  const alphaDefects = { pixels: 0, sampled: 0, share: 0, minimum: 255, first: null, values: new Map() };
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const offset = (y * image.width + x) * 4;
    const alpha = image.data[offset + 3];
    alphaDefects.sampled++;
    if (alpha !== 255) {
      alphaDefects.pixels++;
      if (alpha < alphaDefects.minimum) alphaDefects.minimum = alpha;
      alphaDefects.values.set(alpha, (alphaDefects.values.get(alpha) ?? 0) + 1);
      if (!alphaDefects.first) alphaDefects.first = { x, y, alpha, rgba: [...image.data.subarray(offset, offset + 4)] };
      // The stored RGB of a translucent pixel is not the composite that was
      // drawn behind the glyph, so it cannot bound contrast. Skip it here; the
      // caller fails closed on `alphaDefects` after its recovery attempts.
      continue;
    }
    const rgb = [...image.data.subarray(offset, offset + 3)];
    const key = rgb[0] * 65536 + rgb[1] * 256 + rgb[2];
    let ratio = colors.get(key);
    if (ratio === undefined) { ratio = contrast(foreground, rgb); colors.set(key, ratio); }
    if (ratio < minimum) { minimum = ratio; worstBackground = { rgb, x, y }; }
    pixels++;
  }
  if (alphaDefects.sampled) alphaDefects.share = alphaDefects.pixels / alphaDefects.sampled;
  alphaDefects.values = Object.fromEntries([...alphaDefects.values].sort((a, b) => b[1] - a[1]));
  return { minimum: pixels ? minimum : null, worstBackground, pixels, alphaDefects };
}

/**
 * The strict gate on its own, so strictness is unchanged and impossible to
 * forget: every non-opaque background pixel is still a failure. Callers must
 * invoke it *after* the recovery ladder, not inside a measurement predicate.
 */
export function assertOpaqueBackground(result, label) {
  assert.ok(result && typeof result === "object", `${label}: a contrast measurement is required`);
  assert.ok(result.alphaDefects, `${label}: the capture must report opacity`);
  assert.equal(result.alphaDefects.pixels, 0,
    `${label}: background PNG must be opaque; ` +
    `${result.alphaDefects.pixels}/${result.alphaDefects.sampled} sampled pixels ` +
    `(${(result.alphaDefects.share * 100).toFixed(4)}%) were translucent, ` +
    `minimum alpha ${result.alphaDefects.minimum}, first at ${JSON.stringify(result.alphaDefects.first)}`);
  return result;
}

/**
 * "The text paint is still visible on the background capture" — the question the
 * caller actually asks, answered without throwing. A capture that is not opaque
 * cannot answer it, so it reports `inconclusive` for that box instead of
 * destroying every other box in the same pass.
 */
export function textPaintLeaked(result, threshold = 1.05) {
  if (!result) return { leaked: false, inconclusive: true, reason: "no measurement" };
  if (result.alphaDefects?.pixels) {
    return { leaked: false, inconclusive: true, reason: "non-opaque background", alphaDefects: result.alphaDefects };
  }
  if (result.minimum === null) return { leaked: false, inconclusive: true, reason: "no opaque pixel sampled" };
  return { leaked: result.minimum < threshold, inconclusive: false, minimum: result.minimum };
}

/** A leaked() replacement that keeps every box, so the ladder can still run. */
export function leakedBoxIds(image, boxes, measure) {
  const leaked = [], inconclusive = [];
  for (const box of boxes) {
    if (box.issue || box.backgroundExplainable) continue;
    const verdict = textPaintLeaked(measure(image, box));
    if (verdict.inconclusive) inconclusive.push({ id: box.id, reason: verdict.reason, alphaDefects: verdict.alphaDefects });
    else if (verdict.leaked) leaked.push(box.id);
  }
  return { leaked, inconclusive };
}
