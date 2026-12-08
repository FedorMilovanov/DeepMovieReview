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

// ---------------------------------------------------------------------------
// Exact contrast infimum for a non-opaque background pixel (diagnostic only).
//
// A pixel P with alpha a in (0,1) painted over an unknown substrate B in
// [0,255]^3 renders as C(B) = a*P + (1-a)*B. Blending happens in sRGB-encoded
// space, so luminance is NOT affine in B: neither the black/white endpoint
// test nor an "interior luminance" refinement of it can see the true minimum
// (counterexample: text 117,117,117 over pixel 117,117,117 with alpha 1/255
// scores 4.545 on black and 4.586 on white but exactly 1.0 on its own colour).
//
// With rendered text u(C) = L(af*F + (1-af)*C) and rendered background
// v(C) = L(C), the ratio is (max(u,v)+0.05)/(min(u,v)+0.05). The channels are
// independent, so every extremum of p*lin(af*F + (1-af)*c) - q*lin(c) on an
// interval has a closed form (at most one critical point per sRGB piece), and
// the ratio is minimised by fractional programming: the smallest T with
// min_C [u(C)+0.05 - T*(v(C)+0.05)] <= 0. Every T with a positive minimum is
// a proven lower bound, and the minimiser at the bracketing T is an attainable
// witness, so the diagnostic reports both and never claims more than it proves.
// ---------------------------------------------------------------------------
const JUNCTION = 0.04045 * 255;
const WEIGHTS = [0.2126, 0.7152, 0.0722];

function channelExtremes(F, af, lo, hi, p, q) {
  const h = c => p * channel(af * F + (1 - af) * c) - q * channel(c);
  const candidates = [lo, hi];
  const add = c => { if (Number.isFinite(c) && c >= lo && c <= hi) candidates.push(c); };
  add(JUNCTION); // lin switches from the linear to the power segment
  if (af < 1) {
    add((JUNCTION - af * F) / (1 - af)); // the text channel switches segment
    // Piece c <= JUNCTION < G: h is convex, minimum where p*(1-af)*lin'(G) = q/(255*12.92).
    const g = 255 * (1.055 * Math.pow(q * 1.055 / (2.4 * 12.92 * p * (1 - af)), 1 / 1.4) - 0.055);
    add((g - af * F) / (1 - af));
  }
  // Piece G <= JUNCTION < c: h is concave, extremum where p*(1-af)/(255*12.92) = q*lin'(c).
  add(255 * (1.055 * Math.pow(p * (1 - af) * 1.055 / (2.4 * 12.92 * q), 1 / 1.4) - 0.055));
  // Power piece: p*(1-af)*lin'(G) = q*lin'(c) is linear in c after the 1/1.4 power.
  const beta = Math.pow(p * (1 - af) / q, 1 / 1.4);
  const denominator = 1 - beta * (1 - af);
  if (denominator > 0) add(255 * (beta * af * F / 255 + 0.055 * (beta - 1)) / denominator);
  let min = Infinity, max = -Infinity, argmin = lo, argmax = lo;
  for (const c of candidates) {
    const value = h(c);
    if (value < min) { min = value; argmin = c; }
    if (value > max) { max = value; argmax = c; }
  }
  return { min, max, argmin, argmax };
}

// fn is continuous on [a, b] with fn(a) = fa <= target <= fn(b) (or reversed).
function bisectToTarget(fn, a, b, fa, target) {
  let lo = a, hi = b, flo = fa;
  for (let i = 0; i < 160; i++) {
    const mid = (lo + hi) / 2, fm = fn(mid);
    if ((fm <= target) === (flo <= target)) { lo = mid; flo = fm; } else { hi = mid; }
  }
  return (lo + hi) / 2;
}

// Infimum of the rendered contrast over every substrate B in [0,255]^3.
// Returns the proven lower bound, the attainable witness (composite colour,
// substrate, ratio actually reached there) and whether the two agree.
export function nonOpaqueContrastInfimum(foreground, pixel, alpha) {
  assert.ok(foreground.length === 4 && foreground.every(Number.isFinite));
  assert.ok(foreground.slice(0, 3).every(value => value >= 0 && value <= 255));
  assert.ok(foreground[3] > 0 && foreground[3] <= 1);
  assert.ok(pixel.length === 3 && pixel.every(value => value >= 0 && value <= 255));
  assert.ok(Number.isInteger(alpha) && alpha > 0 && alpha < 255);
  const af = foreground[3], ap = alpha / 255;
  const lo = pixel.map(value => value * ap);
  const hi = pixel.map(value => value * ap + 255 * (1 - ap));
  const deltas = [0, 1, 2].map(i => channelExtremes(foreground[i], af, lo[i], hi[i], 1, 1));
  const deltaMin = deltas.reduce((sum, range, i) => sum + WEIGHTS[i] * range.min, 0);
  const deltaMax = deltas.reduce((sum, range, i) => sum + WEIGHTS[i] * range.max, 0);
  let composite, bound;
  if (deltaMin <= 0 && deltaMax >= 0) {
    // Some substrate renders the text and the background at equal luminance:
    // the infimum is exactly 1. Walk the channels until delta is zero.
    let need = -deltaMin;
    composite = deltas.map(range => range.argmin);
    for (let i = 0; i < 3 && need > 0; i++) {
      const available = WEIGHTS[i] * (deltas[i].max - deltas[i].min);
      if (available <= 0) continue;
      if (need >= available) { composite[i] = deltas[i].argmax; need -= available; continue; }
      const delta = c => channel(af * foreground[i] + (1 - af) * c) - channel(c);
      composite[i] = bisectToTarget(delta, deltas[i].argmin, deltas[i].argmax, deltas[i].min, deltas[i].min + need / WEIGHTS[i]);
      need = 0;
    }
    bound = 1;
  } else {
    // The sign of u - v is constant, so the ratio is a single fraction.
    const textOverBackground = deltaMin > 0;
    const minimumAt = T => {
      const parts = [0, 1, 2].map(i => channelExtremes(foreground[i], af, lo[i], hi[i], textOverBackground ? 1 : T, textOverBackground ? T : 1));
      // textOverBackground: min_C [u + 0.05 - T (v + 0.05)]; otherwise min_C [v + 0.05 - T (u + 0.05)].
      const sign = textOverBackground ? 1 : -1;
      const pick = range => textOverBackground ? range.min : range.max;
      const value = sign * parts.reduce((sum, range, i) => sum + WEIGHTS[i] * pick(range), 0) + 0.05 - 0.05 * T;
      return { value, composite: parts.map(range => textOverBackground ? range.argmin : range.argmax) };
    };
    let lower = 1, upper = 2, at = minimumAt(upper);
    while (at.value > 0 && upper < 64) { lower = upper; upper *= 2; at = minimumAt(upper); }
    for (let i = 0; i < 200 && upper - lower > 1e-14; i++) {
      const middle = (lower + upper) / 2, found = minimumAt(middle);
      if (found.value > 0) lower = middle; else { upper = middle; at = found; }
    }
    bound = lower; // a proven lower bound: the minimum at `lower` is still positive
    composite = at.composite; // an attainable point whose ratio is <= upper
  }
  const ratio = contrast(foreground, composite);
  return {
    bound,
    ratio,
    exact: ratio - bound <= 1e-9,
    composite,
    substrate: composite.map((value, i) => (value - pixel[i] * ap) / (1 - ap)),
  };
}

// Every background pixel in the text advance rectangle is considered, not just
// an average or a cherry-picked point. This is a conservative contrast bound;
// it does not certify occlusion, readability, or antialiased glyph fringes.
// A capture must be fully opaque; `allowNonOpaque` is an explicit diagnostic
// opt-in that replaces the per-pixel ratio by the exact infimum over every
// possible substrate (see nonOpaqueContrastInfimum).
export function rectangleContrast(image, rectangle, foreground, options = {}) {
  assert.ok(image.width > 0 && image.height > 0 && image.data.length === image.width * image.height * 4);
  assert.ok(foreground.length === 4 && foreground.every(Number.isFinite));
  assert.ok(foreground.slice(0, 3).every(value => value >= 0 && value <= 255));
  assert.ok(foreground[3] > 0 && foreground[3] <= 1);
  assert.ok([rectangle.x, rectangle.y, rectangle.width, rectangle.height].every(Number.isFinite));
  const allowNonOpaque = options.allowNonOpaque === true;
  const left = Math.max(0, Math.floor(rectangle.x)), top = Math.max(0, Math.floor(rectangle.y));
  const right = Math.min(image.width, Math.ceil(rectangle.x + rectangle.width));
  const bottom = Math.min(image.height, Math.ceil(rectangle.y + rectangle.height));
  let minimum = Infinity, worstBackground, pixels = 0, nonOpaquePixels = 0, exact = true;
  const colors = new Map(), translucent = new Map();
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const offset = (y * image.width + x) * 4;
    const alpha = image.data[offset + 3];
    const rgb = [image.data[offset], image.data[offset + 1], image.data[offset + 2]];
    let ratio, entry;
    if (alpha === 255 || !allowNonOpaque) {
      // Production invariant, byte-for-byte the candidate's assertion: strict
      // equal keeps the actual alpha in the evidence ("Background PNG must be
      // opaque\n\n254 !== 255"), which the capture manifest and its inspector read.
      assert.equal(alpha, 255, "Background PNG must be opaque");
      const key = rgb[0] * 65536 + rgb[1] * 256 + rgb[2];
      ratio = colors.get(key);
      if (ratio === undefined) { ratio = contrast(foreground, rgb); colors.set(key, ratio); }
      entry = { rgb };
    } else {
      assert.ok(alpha > 0, "Background PNG must not be transparent");
      const key = (rgb[0] * 65536 + rgb[1] * 256 + rgb[2]) * 256 + alpha;
      let found = translucent.get(key);
      if (found === undefined) {
        found = nonOpaqueContrastInfimum(foreground, rgb, alpha);
        translucent.set(key, found);
      }
      ratio = found.bound;
      if (!found.exact) exact = false;
      nonOpaquePixels++;
      entry = { rgb: found.composite, substrate: found.substrate, ratio: found.ratio, bound: found.bound, exact: found.exact };
    }
    if (ratio < minimum) { minimum = ratio; worstBackground = { ...entry, x, y }; }
    pixels++;
  }
  return { minimum: pixels ? minimum : null, worstBackground, pixels, nonOpaquePixels, exact };
}
