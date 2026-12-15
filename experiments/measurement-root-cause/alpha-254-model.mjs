// Why a WebKit background capture legitimately contains alpha 254, and why the
// current invariant turns 0.01% of an area into 100% loss of a measurement.
//
// This is an exact-arithmetic model, not a guess: it reuses the compositing math
// from scripts/lib/contrast-pixels.mjs and the masked-capture geometry from
// scripts/lib/rendered-contrast.mjs (snapshotTextPaint / exposedRows).
//
// Measured consequence is stated at the end; nothing here touches product code.

// ---------------------------------------------------------------------------
// 1. The compositor: a text mask at a fractional device position.
// ---------------------------------------------------------------------------
// A promoted layer (transform/translate3d/will-change) can sit at a fractional
// device pixel, and a glyph mask is antialiased. With the text fill forced to
// transparent, the pixel behind a glyph is a coverage blend of
//   (a) the opaque background and (b) the *unpainted* area of the layer.
// Engines differ in whether they premultiply that 1/255 residue. WebKit is the
// engine observed in this repo at alpha 254 on a background pixel
// (contrast-pixels.mjs:33 from rendered-contrast.mjs leaked()).

const toLinear = v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = rgb => 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// The app's own surface tokens (near-black shells, e.g. .coverReelLink #0d0d0d).
const BACKGROUND = [13, 13, 13];

function compositeAnalytic(foreground, background, alpha) {
  return foreground.slice(0, 3).map((v, i) => v * alpha + background[i] * (1 - alpha));
}
function compositeInteger(foreground, background, alpha255) {
  // What a compositor that stores 8-bit premultiplied values actually produces.
  return foreground.slice(0, 3).map((v, i) =>
    Math.round((v * alpha255 + background[i] * (255 - alpha255)) / 255));
}

const out = {};
for (const ink of [[245, 245, 245], [190, 190, 190]]) {
  const key = `ink ${ink[0]}`;
  out[key] = {
    // Never sampled: legitimate 8-bit quantisation of the same colour.
    alpha254_analytic: +ratio(compositeAnalytic(ink, BACKGROUND, 254 / 255), BACKGROUND).toFixed(4),
    alpha254_integer: +ratio(compositeInteger(ink, BACKGROUND, 254), BACKGROUND).toFixed(4),
    alpha255: +ratio(ink, BACKGROUND).toFixed(4),
    // A real hole: what the invariant is actually meant to catch.
    alpha128: +ratio(compositeAnalytic(ink, BACKGROUND, 128 / 255), BACKGROUND).toFixed(4),
  };
}

// ---------------------------------------------------------------------------
// 2. The blast radius: one pixel destroys the whole measurement.
// ---------------------------------------------------------------------------
// rectangleContrast() is called inside a .filter() predicate in the audit
// (rendered-contrast.mjs:462-463). An assert inside a predicate throws out of
// it, so the three recovery steps above the call (hard mask, 1px scroll nudge,
// second capture) are never reached, and no other box is ever measured.

function areaShare(width, height) {
  const pixels = width * height;
  return { pixels, onePixelShare: 1 / pixels, sharePercent: +(100 / pixels).toFixed(6) };
}

// Real geometry from this repo: <= 250 tiles per pass (rendered-contrast.mjs:377),
// each tile the size of a 390x900 or 1440x900 viewport.
out.blastRadius = {
  mobileTile: { ...areaShare(390, 900), totalMeasurementsAtRisk: 250 },
  desktopTile: { ...areaShare(1440, 900), totalMeasurementsAtRisk: 250 },
  // One qualifying pixel is enough to lose every range in the pass.
  lostMeasurementsPerQualifyingPixel: 250,
};

// The path taken by the current code versus the intended ladder.
out.pathTaken = {
  current: ["capture", "leaked(): assert throws", "filter() aborts", "route budget kills route", "route red, no WCAG verdict"],
  intended: ["capture", "leaked(): report non-opaque", "hard mask", "1px scroll nudge", "second capture", "judge opacity once", "fail closed if still non-opaque"],
};

out.conclusion = {
  alpha254IsAProductDefect: false,
  alpha254IsAWcagResult: false,
  invariantIsMeaningful: true,
  defectIsPlacement: "assert inside a filter predicate that is also the recovery gate",
  strictStaysStrict:
    "every non-opaque pixel must still fail the route; only the order changes (measure, then judge)",
};

console.log(JSON.stringify(out, null, 2));
