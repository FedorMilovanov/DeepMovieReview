#!/usr/bin/env node
/**
 * pixel-controls — reproducible controls for the two visual-architecture
 * proofs of PRISM-43849a52 (value-identical CSS refactor; capture race).
 *
 * PNG byte hashes are NOT screenshot equality: cross-build font raster can
 * shift bytes while decoded pixels stay identical. These controls make that
 * claim checkable instead of anecdotal:
 *
 *   node pixel-controls.mjs compare <dirA> <dirB>
 *     For every *.png present in both dirs: byte-hash equal? decoded pixels
 *     equal? Exit 0 when ALL pairs are pixel-equal (bytes may differ) — the
 *     equivalence property used by the value-identical refactor proof.
 *
 *   node pixel-controls.mjs race-check <dirA> <dirB>
 *     The capture-race signature: pixels equal on ALL pairs AND at least one
 *     byte hash differs. Exit 0 only when the signature is observed. Used to
 *     demonstrate that a comment-only source edit flips hashes without any
 *     visible change.
 *
 *   node pixel-controls.mjs hash-stability <dirA> <dirB>
 *     Same-build control: every pair must match on BOTH bytes and pixels.
 *     Exit 0 when hashes are stable (no race inside one build).
 *
 * Decoding is strict: dimensions or RGBA mismatches are pixel differences.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";

function pngFiles(dir) {
  return readdirSync(dir).filter((name) => name.endsWith(".png")).sort();
}

function decode(path) {
  return PNG.sync.read(readFileSync(path));
}

function comparePair(a, b) {
  const bufA = readFileSync(a);
  const bufB = readFileSync(b);
  const hashA = createHash("sha256").update(bufA).digest("hex");
  const hashB = createHash("sha256").update(bufB).digest("hex");
  const imgA = decode(a);
  const imgB = decode(b);
  let pixelEqual = imgA.width === imgB.width && imgA.height === imgB.height;
  let firstDiff = null;
  if (pixelEqual) {
    const n = imgA.width * imgA.height * 4;
    for (let i = 0; i < n; i++) {
      if (imgA.data[i] !== imgB.data[i]) {
        pixelEqual = false;
        const px = Math.floor(i / 4);
        firstDiff = {
          x: px % imgA.width,
          y: Math.floor(px / imgA.width),
          channel: ["r", "g", "b", "a"][i % 4],
          a: imgA.data[i],
          b: imgB.data[i],
        };
        break;
      }
    }
  } else {
    firstDiff = {
      sizeA: [imgA.width, imgA.height],
      sizeB: [imgB.width, imgB.height],
    };
  }
  return {
    bytesEqual: hashA === hashB,
    hashA: hashA.slice(0, 16),
    hashB: hashB.slice(0, 16),
    pixelEqual,
    firstDiff,
    dimensions: [imgA.width, imgA.height],
  };
}

function run(mode, dirA, dirB) {
  const names = pngFiles(dirA).filter((n) => pngFiles(dirB).includes(n));
  if (names.length === 0) {
    console.error("no matching .png pairs between", dirA, "and", dirB);
    process.exit(2);
  }
  const pairs = names.map((n) => ({ name: n, ...comparePair(join(dirA, n), join(dirB, n)) }));
  const report = { mode, dirA, dirB, pairs };
  console.log(JSON.stringify(report, null, 2));

  const allPixels = pairs.every((p) => p.pixelEqual);
  const anyBytesDiffer = pairs.some((p) => !p.bytesEqual);
  let verdict;
  if (mode === "compare") {
    verdict = allPixels ? "pixel-equivalent" : "pixel-difference";
  } else if (mode === "race-check") {
    verdict = allPixels && anyBytesDiffer ? "capture-race-signature" : (allPixels ? "bytes-also-stable" : "pixel-difference");
  } else {
    verdict = allPixels && !anyBytesDiffer ? "hash-stable" : (allPixels ? "byte-drift-without-pixel-change" : "pixel-difference");
  }
  console.log(`VERDICT: ${verdict} (${pairs.length} pairs)`);
  const ok = mode === "compare" ? allPixels
    : mode === "race-check" ? verdict === "capture-race-signature"
    : verdict === "hash-stable";
  process.exit(ok ? 0 : 1);
}

const [, , mode, dirA, dirB] = process.argv;
if (!["compare", "race-check", "hash-stability"].includes(mode) || !dirA || !dirB) {
  console.error("usage: pixel-controls.mjs <compare|race-check|hash-stability> <dirA> <dirB>");
  process.exit(2);
}
run(mode, dirA, dirB);
