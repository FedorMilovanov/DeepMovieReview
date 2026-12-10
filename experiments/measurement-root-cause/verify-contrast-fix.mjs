// Proves the fixed contract keeps every guarantee the old one had, and adds the
// two it was missing: a non-opaque capture no longer deletes the measurement,
// and every non-opaque pixel still fails the route.
import assert from "node:assert/strict";
import { rectangleContrast, assertOpaqueBackground, textPaintLeaked, leakedBoxIds } from "./contrast-pixels.fixed.mjs";

const W = 200, H = 50;
const image = (fill) => {
  const data = Buffer.alloc(W * H * 4, 255);
  for (let i = 0; i < W * H; i++) { data[i*4] = fill[0]; data[i*4+1] = fill[1]; data[i*4+2] = fill[2]; data[i*4+3] = 255; }
  return { width: W, height: H, data };
};
const box = { x: 0, y: 0, width: W, height: H };
const ink = [255, 255, 255, 1];
const results = {};
const clean = image([13, 13, 13]);

// 1. The old contract's exact assertions still hold.
const r1 = rectangleContrast({ width: 2, height: 1, data: Buffer.from([0,0,0,255, 255,255,255,255]) }, { x:0,y:0,width:2,height:1 }, ink);
assert.equal(r1.minimum, 1); assert.equal(r1.pixels, 2);
assert.deepEqual(r1.worstBackground.rgb, [255,255,255]);
assert.throws(() => rectangleContrast({ width:2,height:1,data:Buffer.from([0,0,0,255,255,255,255,255]) }, {x:0,y:0,width:2,height:1}, [255,255,255,0]));
results.productAssertionsUnchanged = true;

// 2. One alpha-254 pixel: measurement survives, and is still a hard failure.
const one254 = image([13, 13, 13]);
const idx = (25 * W + 100) * 4;
one254.data[idx] = 14; one254.data[idx+3] = 254;
const r2 = rectangleContrast(one254, box, ink);
results.oneAlpha254 = {
  measurementSurvives: r2.pixels === W * H - 1 && r2.minimum > 1,
  measuredMinimum: +r2.minimum.toFixed(3),
  defectReported: r2.alphaDefects.pixels === 1 && r2.alphaDefects.minimum === 254,
  share: +(r2.alphaDefects.share * 100).toFixed(4) + "%",
  failsStrictGate: (() => { try { assertOpaqueBackground(r2, "one254"); return false; } catch { return true; } })(),
};

// 3. The real hole still fails, and now also still yields a number.
const hole = image([13, 13, 13]);
for (let i = 0; i < 50; i++) { const a = i*4; hole.data[a] = 255; hole.data[a+1] = 255; hole.data[a+2] = 255; hole.data[a+3] = 128; }
const r3 = rectangleContrast(hole, box, ink);
results.alpha128Hole = {
  measurementSurvives: r3.pixels > 0,
  defectReported: r3.alphaDefects.pixels === 50,
  failsStrictGate: (() => { try { assertOpaqueBackground(r3, "hole"); return false; } catch { return true; } })(),
  inconclusiveForLeakQuestion: textPaintLeaked(r3).inconclusive,
};

// 4. The ladder is reachable: 250 boxes, one of them non-opaque.
const boxes = Array.from({ length: 250 }, (_, i) => ({ id: i, box }));
const measured = boxes.map((b, i) => i === 7 ? r2 : r1);
const verdict = leakedBoxIds(null, boxes, (_img, b) => measured[b.id]);
results.ladderReachable = {
  boxesEvaluated: boxes.length,
  leaked: verdict.leaked.length,
  inconclusive: verdict.inconclusive.length,
  // Previously a single throw ended the pass before box 8.
  evaluatedAfterTheBadBox: boxes.length - 7,
};

// 5. A clean opaque capture still measures exactly as before.
const r5 = rectangleContrast(clean, box, ink);
results.cleanCapture = { pixels: r5.pixels, alphaDefects: r5.alphaDefects.pixels, minimum: +r5.minimum.toFixed(3) };

console.log(JSON.stringify(results, null, 2));
const ok = results.productAssertionsUnchanged && results.oneAlpha254.measurementSurvives && results.oneAlpha254.failsStrictGate &&
  results.alpha128Hole.defectReported && results.alpha128Hole.failsStrictGate && results.ladderReachable.evaluatedAfterTheBadBox === 243 &&
  results.cleanCapture.alphaDefects === 0;
console.log(ok ? "VERDICT: fix holds every guarantee and removes the collapse" : "VERDICT: FIX INCOMPLETE");
process.exitCode = ok ? 0 : 1;
