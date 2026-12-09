// LUMEN — independent reproduction of SUPER MAX #7546604897 on PR #178.
//
// What it does: takes the `leaked` closure and the final `nonOpaque` loop
// VERBATIM out of scripts/lib/rendered-contrast.mjs and runs them against the
// real rectangleContrast / textPaintLeaked / assertOpaqueBackground with
// synthetic two-pixel frames. It answers one question: after the recovery
// ladder produced an opaque capture, does the strict gate still fail on an
// observation from a superseded capture?
//
// What it is not: not native WebKit, not a hosted run, not an exploitability
// claim, not a proposed fix.
//
// Usage (the checkout must contain the `nonOpaque` mechanism, i.e. PR #178):
//   node docs/61-AUDIT-EVIDENCE/lumen-nonopaque-mixed.mjs [checkout-root]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(process.argv[2] ?? fileURLToPath(new URL("../..", import.meta.url)));
const require = createRequire(pathToFileURL(`${ROOT}/`));
const { PNG } = require("pngjs");
const { rectangleContrast, textPaintLeaked, assertOpaqueBackground } =
  await import(pathToFileURL(`${ROOT}/scripts/lib/contrast-pixels.mjs`).href);
const FILE = `${ROOT}/scripts/lib/rendered-contrast.mjs`;
const src = readFileSync(FILE, "utf8");
const a = src.indexOf("const leaked = (image, boxes) => {");
const b = src.indexOf("\n          };", a) + "\n          };".length;
const c = src.indexOf("for (const capture of nonOpaque) {");
const d = src.indexOf("\n    }\n", c) + "\n    }".length;
if (a < 0 || b < 0 || c < 0 || d < 0) {
  console.error(`${FILE}: the nonOpaque mechanism is not present in this checkout; nothing to reproduce`);
  process.exit(2);
}
const leakedSrc = src.slice(a, b), finalSrc = src.slice(c, d);
const lineOf = index => src.slice(0, index).split("\n").length;
console.log(`checkout: ${ROOT}`);
console.log(`extracted leaked(): lines ${lineOf(a)}-${lineOf(b) - 1}; final loop: lines ${lineOf(c)}-${lineOf(d) - 1}`);
console.log(`nonOpaque in source: push x${(src.match(/nonOpaque\.push/g) ?? []).length}; other writes: ` +
  `${JSON.stringify(src.match(/nonOpaque\s*(\.splice|\.filter|\.pop|\.shift|\.length\s*=|=\s*\[)/g) ?? [])}`);

const makeLeaked = new Function("rectangleContrast", "textPaintLeaked", "PNG", "nonOpaque", "tile", `${leakedSrc}\nreturn leaked;`);
const runFinal = new Function("nonOpaque", "assertOpaqueBackground", finalSrc);
const BLACK = [0, 0, 0, 1];
const frame = pixels => {
  const png = new PNG({ width: pixels.length, height: 1 });
  pixels.forEach((pixel, x) => png.data.set(pixel, x * 4));
  return PNG.sync.write(png);
};
const boxes = count => Array.from({ length: count }, (_, id) =>
  ({ id, sample: { x: id, y: 0, width: 1, height: 1 }, foreground: BLACK }));

function scenario(name, count, captures, expect) {
  const nonOpaque = [], tile = 7, bx = boxes(count), log = [];
  const leaked = makeLeaked(rectangleContrast, textPaintLeaked, PNG, nonOpaque, tile);
  let background = captures[0], step = 0;
  const first = leaked(PNG.sync.read(background), bx);
  log.push(`capture#1 leaked=[${first}] nonOpaque=${nonOpaque.length}`);
  if (first.length) { // the ladder as in the source: hard mask, then 1px nudge + second capture
    background = captures[1]; step = 1;
    let still = leaked(PNG.sync.read(background), bx);
    log.push(`capture#2 leaked=[${still}] nonOpaque=${nonOpaque.length}`);
    if (still.length && captures[2]) {
      background = captures[2]; step = 2;
      still = leaked(PNG.sync.read(background), bx);
      log.push(`capture#3 leaked=[${still}] nonOpaque=${nonOpaque.length}`);
    }
    for (const box of bx) if (still.includes(box.id)) box.issue = "Text paint survived both masks";
  }
  const finalImage = PNG.sync.read(background);
  const final = bx.map(box => rectangleContrast(finalImage, box.sample, box.foreground));
  let verdict;
  try { runFinal(nonOpaque, assertOpaqueBackground); verdict = "final loop: PASS"; }
  catch (error) { verdict = `final loop: THROW ${error.message.split("\n")[0].slice(0, 230)}`; }
  console.log(`\n[${name}] expected: ${expect}`);
  for (const line of log) console.log(`   ${line}`);
  console.log(`   final capture #${step + 1}: ` + final.map((result, i) =>
    `box${i} minimum=${result.minimum === null ? "null" : result.minimum.toFixed(2)} alphaDefects.pixels=${result.alphaDefects.pixels}`).join("; "));
  console.log(`   nonOpaque kept: ${JSON.stringify(nonOpaque.map(entry => ({ tile: entry.tile,
    boxes: entry.boxes.map(box => ({ id: box.id, reason: box.reason, alpha: box.alphaDefects?.minimum })) })))}`);
  console.log(`   ${verdict}`);
}

const W253 = [255, 255, 255, 253], K = [0, 0, 0, 255], W = [255, 255, 255, 255];
scenario("S1 LUMEN earlier finding: single box, alpha 253, nothing leaked", 1, [frame([W253])],
  "ladder NOT entered, strict gate fails");
scenario("S2 MAX mixed witness: A alpha253 + B black -> repaired to opaque white", 2, [frame([W253, K]), frame([W, W])],
  "ladder entered and repaired, yet strict gate still fails on the stale A observation");
scenario("S3 control: pure leak (both black), repaired to opaque white", 2, [frame([K, K]), frame([W, W])],
  "ladder repairs it, no nonOpaque entry, gate passes");
scenario("S4 persistent: A stays alpha253 in the repaired capture", 2, [frame([W253, K]), frame([W253, W])],
  "two entries, gate fails (correct outcome)");
