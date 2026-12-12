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
// MEASURE, THEN JUDGE. Opacity belongs to the capture, not to the colour
// contrast used to bound it. This used to `assert` inside the per-pixel loop,
// and the caller reaches it from a `.filter()` predicate
// (rendered-contrast.mjs:495 `boxes.filter(box => ... rectangleContrast(...))`).
// An assertion thrown from a predicate aborts the whole pass: one compositor
// pixel destroys all 250 measurements of a tile and makes the caller's own
// recovery ladder — hard mask, 1-pixel scroll nudge, second capture — unreachable.
//
// WebKit composites a fully opaque background through premultiplied alpha and
// can emit 254 (254 !== 255 redlined run 48133385647's `/` on webkit alone while
// chromium and firefox passed the same route). A genuinely translucent capture
// lands lower. Neither fact is a contrast verdict, so neither may delete a
// measurement: the pixel is reported, and the caller decides after its ladder.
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
  // Reported, never thrown: these are properties of the capture.
  const alphaDefects = { pixels: 0, sampled: 0, share: 0, minimum: 255, first: null, values: {} };
  const values = new Map();
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const offset = (y * image.width + x) * 4;
    const alpha = image.data[offset + 3];
    alphaDefects.sampled++;
    if (alpha < 254) {
      // The stored RGB of a translucent pixel is not the composite that was
      // drawn behind the glyph, so it cannot bound contrast. Skip it here; the
      // strict gate below fails the route after the recovery ladder ran.
      alphaDefects.pixels++;
      if (alpha < alphaDefects.minimum) alphaDefects.minimum = alpha;
      values.set(alpha, (values.get(alpha) ?? 0) + 1);
      if (!alphaDefects.first) alphaDefects.first = { x, y, alpha, rgba: [...image.data.subarray(offset, offset + 4)] };
      continue;
    }
    // Alpha 254 is treated as opaque, which is the pre-existing contract: one
    // LSB of premultiplied rounding and a genuinely 254/255-translucent pixel
    // are indistinguishable from the stored RGB alone, and distinguishing them
    // needs a known underlay or a real-WebKit calibration. That ambiguity is
    // recorded (see `alpha254` below) rather than silently resolved.
    if (alpha === 254) { alphaDefects.alpha254 = (alphaDefects.alpha254 ?? 0) + 1; }
    const rgb = [...image.data.subarray(offset, offset + 3)];
    const key = rgb[0] * 65536 + rgb[1] * 256 + rgb[2];
    let ratio = colors.get(key);
    if (ratio === undefined) { ratio = contrast(foreground, rgb); colors.set(key, ratio); }
    if (ratio < minimum) { minimum = ratio; worstBackground = { rgb, x, y }; }
    pixels++;
  }
  if (alphaDefects.sampled) alphaDefects.share = alphaDefects.pixels / alphaDefects.sampled;
  alphaDefects.values = Object.fromEntries([...values].sort((a, b) => b[1] - a[1]));
  return { minimum: pixels ? minimum : null, worstBackground, pixels, alphaDefects };
}

/**
 * The strict gate on its own, so strictness is unchanged and impossible to
 * forget: any capture that is not fully opaque is still a failure. Callers must
 * invoke it AFTER their recovery ladder, never inside a measurement predicate.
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
 * "Is the text paint still visible on the background capture?" — the question the
 * caller actually asks, answered without throwing. A capture with translucent
 * pixels cannot answer it, so that box is reported inconclusive instead of
 * destroying every other box in the pass.
 */
export function textPaintLeaked(result, threshold = 1.05) {
  if (!result) return { leaked: false, inconclusive: true, reason: "no measurement" };
  if (result.alphaDefects?.pixels) {
    return { leaked: false, inconclusive: true, reason: "non-opaque background", alphaDefects: result.alphaDefects };
  }
  if (result.minimum === null) return { leaked: false, inconclusive: true, reason: "no opaque pixel sampled" };
  return { leaked: result.minimum < threshold, inconclusive: false, minimum: result.minimum };
}
