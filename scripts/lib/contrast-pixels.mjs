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
export function rectangleContrast(image, rectangle, foreground) {
  assert.ok(image.width > 0 && image.height > 0 && image.data.length === image.width * image.height * 4);
  assert.ok(foreground.length === 4 && foreground.every(Number.isFinite));
  assert.ok(foreground.slice(0, 3).every(value => value >= 0 && value <= 255));
  assert.ok(foreground[3] > 0 && foreground[3] <= 1);
  assert.ok([rectangle.x, rectangle.y, rectangle.width, rectangle.height].every(Number.isFinite));
  const left = Math.max(0, Math.floor(rectangle.x)), top = Math.max(0, Math.floor(rectangle.y));
  const right = Math.min(image.width, Math.ceil(rectangle.x + rectangle.width));
  const bottom = Math.min(image.height, Math.ceil(rectangle.y + rectangle.height));
  let minimum = Infinity, worstBackground, pixels = 0, sampled = 0;
  const colors = new Map();
  // R73 / W39. This assertion used to sit INSIDE the pixel loop, and the caller
  // runs rectangleContrast inside a .filter() predicate. One non-opaque pixel
  // therefore threw out of the predicate and destroyed the WHOLE measurement:
  // measured here, 200x50 with a single alpha-254 pixel threw 1000 times out of
  // 1000 — 0.01% of the area caused 100% loss. The recovery ladder above the
  // call (hard mask, scroll nudge, maskEscalations) was unreachable, and the
  // message named neither coordinates nor a count. MAX measured the same on
  // #160 and proposed returning the alphas as data; this implements that.
  // The gate is NOT relaxed: assertOpaqueBackground below still fails on any
  // non-opaque pixel. Only the ORDER changes — measure first, judge after.
  const alphaValues = new Set();
  let alphaDefectPixels = 0, firstAlphaDefect = null;
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const offset = (y * image.width + x) * 4;
    sampled++;
    const alpha = image.data[offset + 3];
    if (alpha !== 255) {
      alphaDefectPixels++;
      alphaValues.add(alpha);
      if (!firstAlphaDefect) firstAlphaDefect = { x, y, alpha };
      // A transparent pixel is not a background colour; counting it would
      // invent a contrast ratio for a surface that was never captured.
      continue;
    }
    const rgb = [...image.data.subarray(offset, offset + 3)];
    const key = rgb[0] * 65536 + rgb[1] * 256 + rgb[2];
    let ratio = colors.get(key);
    if (ratio === undefined) { ratio = contrast(foreground, rgb); colors.set(key, ratio); }
    if (ratio < minimum) { minimum = ratio; worstBackground = { rgb, x, y }; }
    pixels++;
  }
  return { minimum: pixels ? minimum : null, worstBackground, pixels, sampled,
    alphaDefects: alphaDefectPixels === 0 ? null : {
      pixels: alphaDefectPixels, sampled,
      share: Number((alphaDefectPixels / sampled).toFixed(6)),
      values: [...alphaValues].sort((a, b) => a - b),
      first: firstAlphaDefect,
    } };
}

/** Judge the capture AFTER it was measured. Strictness is unchanged: any
 * non-opaque pixel is still a failure. The difference is that the failure now
 * says how many pixels, which alpha values, and where the first one is. */
export function assertOpaqueBackground(measurement, context) {
  const defects = measurement?.alphaDefects;
  if (!defects) return;
  const where = context ? ` [${context}]` : "";
  assert.fail(`Background PNG must be opaque${where}: ${defects.pixels} of ${defects.sampled} sampled pixel(s) ` +
    `(${(defects.share * 100).toFixed(4)}%) are not opaque; alpha values ${defects.values.join(", ")}; ` +
    `first at x=${defects.first.x}, y=${defects.first.y}, alpha=${defects.first.alpha}`);
}

/** Which boxes still show the text paint in a background capture.
 *
 * R73 / W39: this lived as an inline .filter() predicate in rendered-contrast
 * and the opacity assertion threw out of it, making the recovery ladder
 * unreachable. It is exported so the contract test exercises the SHIPPED
 * predicate, not a copy of it — a copy let a mutation survive.
 * `alphaDefective` collects boxes whose capture is not opaque; they are neither
 * cleared nor judged here, because opacity is judged after the ladder.
 */
export function textPaintLeaked(image, boxes, alphaDefective = new Set()) {
  return boxes.filter(box => {
    if (box.issue || box.backgroundExplainable) return false;
    const measured = rectangleContrast(image, box.sample, box.foreground);
    if (measured.alphaDefects) { alphaDefective.add(box.id); return false; }
    return measured.minimum !== null &&
      measured.minimum < 1.05;
  }).map(box => box.id);
}
