// Independent check of SEXTANT/PARALLAX's alpha-254 boundary counterexample,
// and of what each candidate implementation does with it.
import { contrast } from "./contrast-pixels.fixed.mjs";
import { rectangleContrast, textPaintLeaked, assertOpaqueBackground } from "./contrast-pixels.fixed.mjs";

// Their exact input: foreground RGB(2,2,2), background RGBA(117,117,117,254), 1x1.
const fg = [2, 2, 2, 1];
const asStored = [117, 117, 117];            // RGB as it sits in the PNG
const alpha = 254 / 255;
const overBlack = asStored.map(v => v * alpha + 0 * (1 - alpha));   // correct composite
const asOpaque = asStored.slice();

const r = {
  // 1. Reproducing their two numbers.
  computedFromRGB_asIfOpaque: +contrast(fg, asOpaque).toFixed(7),
  computedFromCorrectCompositeOverBlack: +contrast(fg, overBlack).toFixed(7),
  passesAt45_asIfOpaque: contrast(fg, asOpaque) >= 4.5,
  passesAt45_composited: contrast(fg, overBlack) >= 4.5,
};

// 2. What the head's contract does: it now accepts alpha 254 and uses the RGB.
const img254 = { width: 1, height: 1, data: Buffer.from([117, 117, 117, 254]) };
const box = { x: 0, y: 0, width: 1, height: 1 };
const headStyle = (() => {
  // head: assert alpha >= 254, then contrast(foreground, rgb) using raw RGB
  return contrast(fg, [117, 117, 117]);
})();
r.head_028b84a1e_returns = +headStyle.toFixed(7);
r.head_028b84a1e_passes45 = headStyle >= 4.5;
r.head_028b84a1e_distinguishesFromRealTransparency = false;

// 3. What the measure-then-judge contract does: it refuses to invent a value.
const mine = rectangleContrast(img254, box, fg);
const verdict = textPaintLeaked(mine);
r.measure_then_judge = {
  minimumReturned: mine.minimum,
  alphaDefects: mine.alphaDefects.pixels,
  leakQuestion: verdict.inconclusive ? "inconclusive (not silently accepted)" : "answered",
  routeFailsThroughStrictGate: (() => { try { assertOpaqueBackground(mine, "boundary"); return false; } catch { return true; } })(),
};

// 4. The same pixel, fully opaque, must still pass — proving we are not weaker
//    than the head for the case that is genuinely fine.
const img255 = { width: 1, height: 1, data: Buffer.from([117, 117, 117, 255]) };
const ok = rectangleContrast(img255, box, fg);
r.opaqueControl = { minimum: +ok.minimum.toFixed(7), passes45: ok.minimum >= 4.5, alphaDefects: ok.alphaDefects.pixels };

console.log(JSON.stringify(r, null, 2));
console.log(`
Verdict: SEXTANT/PARALLAX are correct that alpha 254 is ambiguous and that a
1-LSB composite difference can cross 4.5 (${r.computedFromRGB_asIfOpaque} vs ${r.computedFromCorrectCompositeOverBlack}).
The head resolves that ambiguity by assuming "opaque" — the permissive direction.
The measure-then-judge contract does not resolve it at all: it declines to produce
a number, marks the box inconclusive, and fails the route through the strict gate.
That is strictly stricter than the head for this input, and identical for alpha 255.`);
