#!/usr/bin/env node
/**
 * inspect-anomaly-frame — alpha-defect profile of a captured background PNG.
 *
 * Companion to the W39 measure-first port (PRISM-43849a52): given a capture
 * that failed (or nearly failed) the strict opaque gate, print WHERE and HOW
 * the frame is non-opaque instead of a bare "254 !== 255". Works on any PNG,
 * full frame or cropped region, so it can be run against CI contrast
 * artifacts (e.g. the real webkit-390-0 capture of #160 run 47696132753) by
 * whoever holds the artifact bundle:
 *
 *   node inspect-anomaly-frame.mjs <capture.png> [--json out.json] [--rect x,y,w,h]
 *
 * Output: pixel counts, alpha value histogram, first defective pixels with
 * coordinates, bounding box + row/column concentration of defects, and the
 * two ladder-relevant verdicts (would textPaintLeaked withhold the leak vote
 * for this sample; does the strict gate fail).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const args = process.argv.slice(2);
const path = args.find(a => !a.startsWith("--"));
if (!path) {
  console.error("usage: inspect-anomaly-frame.mjs <capture.png> [--json out.json] [--rect x,y,w,h]");
  process.exit(2);
}
const rectFlag = args.indexOf("--rect");
let rect = null;
if (rectFlag !== -1 && args[rectFlag + 1]) {
  const [x, y, width, height] = args[rectFlag + 1].split(",").map(Number);
  rect = { x, y, width, height };
}
const jsonFlag = args.indexOf("--json");

const png = PNG.sync.read(readFileSync(path));
rect = rect ?? { x: 0, y: 0, width: png.width, height: png.height };

const values = new Map();
const rows = new Map();
const cols = new Map();
const firstPixels = [];
let defective = 0, sampled = 0;
let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
for (let y = rect.y; y < rect.y + rect.height && y < png.height; y++) {
  for (let x = rect.x; x < rect.x + rect.width && x < png.width; x++) {
    const i = (y * png.width + x) * 4;
    const alpha = png.data[i + 3];
    sampled++;
    if (alpha !== 255) {
      defective++;
      values.set(alpha, (values.get(alpha) ?? 0) + 1);
      rows.set(y, (rows.get(y) ?? 0) + 1);
      cols.set(x, (cols.get(x) ?? 0) + 1);
      if (firstPixels.length < 8) firstPixels.push({ x, y, alpha, rgb: [png.data[i], png.data[i + 1], png.data[i + 2]] });
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
  }
}

const report = {
  file: path,
  dimensions: [png.width, png.height],
  sampleRect: rect,
  sampled,
  defective,
  share: sampled ? defective / sampled : 0,
  alphaValues: [...values.entries()].sort((a, b) => b[1] - a[1]).map(([alpha, count]) => ({ alpha, count })),
  firstPixels,
  defectBounds: defective ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 } : null,
  hottestRows: [...rows.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([row, count]) => ({ row, count })),
  hottestCols: [...cols.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([col, count]) => ({ col, count })),
  verdicts: {
    strictOpaqueGate: defective === 0 ? "pass" : `fail: ${defective} non-opaque pixel(s) of ${sampled}`,
    ladderLeakVote: "withheld for a defective sample (measure-first): a clean-but-leaking box alone can trigger the ladder",
  },
};
console.log(JSON.stringify(report, null, 2));
if (jsonFlag !== -1 && args[jsonFlag + 1]) writeFileSync(args[jsonFlag + 1], JSON.stringify(report, null, 2) + "\n");
process.exit(defective === 0 ? 0 : 1);
