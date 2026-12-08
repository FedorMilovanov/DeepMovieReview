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
  let minimum = Infinity, worstBackground, pixels = 0;
  const colors = new Map();
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const offset = (y * image.width + x) * 4;
    const alpha = image.data[offset + 3];
    assert.ok(alpha > 0, "Background PNG must not be transparent");
    const r = image.data[offset], g = image.data[offset + 1], b = image.data[offset + 2];
    let ratio;
    let worstRgb = [r, g, b];
    if (alpha === 255) {
      const key = r * 65536 + g * 256 + b;
      ratio = colors.get(key);
      if (ratio === undefined) { ratio = contrast(foreground, worstRgb); colors.set(key, ratio); }
    } else {
      // Non-opaque background pixel (e.g. WebKit 254/255): conservatively composite
      // against both black and white extremes and take the lower contrast bound.
      const a = alpha / 255;
      const onBlack = [r * a, g * a, b * a];
      const onWhite = [r * a + 255 * (1 - a), g * a + 255 * (1 - a), b * a + 255 * (1 - a)];
      const ratioBlack = contrast(foreground, onBlack);
      const ratioWhite = contrast(foreground, onWhite);
      const lumBlack = luminance(onBlack);
      const lumWhite = luminance(onWhite);
      const lumFg = luminance(foreground.slice(0, 3));
      if (lumBlack <= lumFg && lumFg <= lumWhite) {
        // L(C(B)) spans [lumBlack, lumWhite] continuously; when L(fg) lies
        // inside this interval, an interior background B* yields contrast 1.0.
        ratio = 1;
        worstRgb = foreground.slice(0, 3);
      } else if (ratioBlack <= ratioWhite) {
        ratio = ratioBlack;
        worstRgb = onBlack;
      } else {
        ratio = ratioWhite;
        worstRgb = onWhite;
      }
    }
    if (ratio < minimum) { minimum = ratio; worstBackground = { rgb: worstRgb, x, y }; }
    pixels++;
  }
  return { minimum: pixels ? minimum : null, worstBackground, pixels };
}
