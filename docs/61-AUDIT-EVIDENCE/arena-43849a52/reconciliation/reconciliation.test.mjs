// Reconciliation policy test: the three ladder paths from SPECTRUM's
// "keeps alpha failures strict" suite, run against the MERGED candidate.
// DELTAS vs SPECTRUM 044fe71 (documented in README.md):
//   - alpha-only: identical expectations (strict fail; no retry exists for a
//     defect that no leak drives; evidence contract preserved via the
//     judge-after record).
//   - mixed: FLIPPED to the PRISM policy branch - a sibling's clean leak may
//     run the bounded recovery ladder; the transient defect evidence stays on
//     disk (attempt-0) and the FINAL frame is strictly opaque. SPECTRUM's
//     fail-closed-immediate variant is one named switch away (POLICY SWITCH in
//     the candidate) and would restore their assertions verbatim.
//   - opaque-leak-recovered: identical expectations (shared semantics).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function createRenderedContrastPageFixture(lib, snapshot, frames) {
  const named = new Map([
    [lib.snapshotTextPaint, () => snapshot],
    [lib.changedTextGeometry, () => []],
    [lib.refreshTextRanges, () => undefined],
    [lib.maskTextPaint, () => undefined],
    [lib.restoreTextPaint, () => undefined],
    [lib.hardMaskTextPaint, () => undefined],
    [lib.revealVerticalScroll, () => []],
    [lib.revealHorizontalScroll, () => []],
  ]);
  const state = { dispose: async () => {} };
  let screenshots = 0;
  const page = {
    context: () => ({ browser: () => ({ browserType: () => ({ name: () => "chromium" }), version: () => "synthetic-fixture" }) }),
    waitForTimeout: async () => {},
    evaluateHandle: async () => state,
    evaluate: async fn => {
      if (named.has(fn)) return named.get(fn)();
      const source = fn.toString();
      if (source.includes("unmasked")) return { moved: [], unmasked: [] };
      if (source.includes("measured.includes")) return null;
      if (source.includes("s.owners")) return [{ target: ["p"], ids: snapshot.boxes.map(box => box.id) }];
      if (source.includes("s.textChanges")) return [];
      if (source.includes("s.records.map")) return snapshot.boxes.map(box => ({
        id: box.id, version: box.version, connected: true, lines: 1, emptyLines: [],
      }));
      if (source.includes("scrollY")) return 0;
      return undefined;
    },
    screenshot: async () => {
      const bytes = frames[Math.min(screenshots, frames.length - 1)];
      screenshots++;
      if (bytes instanceof Error) throw bytes;
      return bytes;
    },
  };
  return { page, get screenshotCount() { return screenshots; } };
}

test("merged candidate: alpha-only fails strict, mixed retries (PRISM policy), opaque leak recovers", async () => {
  const { PNG } = await import("pngjs");
  const lib = await import("./rendered-contrast.merged-candidate.mjs");
  const { inspectContrastCapture } = await import("./contrast-capture-inspection.mjs");
  const root = mkdtempSync(join(tmpdir(), "dmr-reconciliation-paths-"));
  const makeSnapshot = count => ({
    scroll: 0, width: 100, height: 50, end: true,
    boxes: Array.from({ length: count }, (_, id) => {
      const x = id ? 30 : 10;
      return { id, version: 0, line: 0,
        rect: { x, y: 10, width: 10, height: 10, right: x + 10, bottom: 20 },
        rowOrigin: 10, occluded: Array(10).fill(false), foreground: [255, 255, 255, 1],
        color: "rgb(255, 255, 255)", threshold: 4.5, settling: false, backgroundExplainable: false };
    }),
  });
  const frame = (alphaDefect = false, opaqueLeak = false) => {
    const image = new PNG({ width: 100, height: 50 });
    for (let offset = 0; offset < image.data.length; offset += 4) image.data.set([0, 0, 0, 255], offset);
    if (alphaDefect) image.data[(11 * image.width + 11) * 4 + 3] = 254;
    if (opaqueLeak) for (let y = 10; y < 20; y++) for (let x = 30; x < 40; x++) {
      image.data.set([255, 255, 255, 255], (y * image.width + x) * 4);
    }
    return PNG.sync.write(image);
  };
  try {
    // 1. alpha-only: no leak exists to drive a recovery, so the judge-after
    //    fires on the first background capture - exactly the shared contract:
    //    strict failure, two screenshots, evidence on disk.
    {
      const directory = join(root, "alpha-only");
      const fixture = createRenderedContrastPageFixture(lib, makeSnapshot(2), [frame(), frame(true)]);
      await assert.rejects(lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "alpha-only"),
        /Background PNG must be opaque/);
      assert.equal(fixture.screenshotCount, 2, "alpha-only must fail before a recovery screenshot");
      const manifest = JSON.parse(readFileSync(join(directory, "alpha-only-0-capture.json"), "utf8"));
      assert.equal(manifest.status, "background-validation-error");
      assert.match(manifest.error.message, /alpha=254/);
      assert.match(manifest.error.message, /x=11, y=11/);
      assert.equal("leakedBoxIds" in manifest, false, "a failed alpha check cannot claim a completed leak-list check");
      const inspected = inspectContrastCapture(join(directory, "alpha-only-0-capture.json"));
      assert.equal(inspected.captureIntegrityPassed, false);
      assert.equal(inspected.sampledNonOpaquePixels, 1);
      assert.equal(inspected.sampledRanges[0].firstNonOpaque.alpha, 254);
      assert.equal(inspected.captureAttempts.length, 0, "a one-shot failure stays at the primary background path");
    }
    // 2. mixed (PRISM policy branch): the sibling's clean leak may run the
    //    bounded recovery ladder. The transient alpha defect evidence stays on
    //    disk (attempt-0) and the FINAL frame is strictly opaque - nothing is
    //    papered over: the defect witness is preserved, the leak is repaired.
    {
      const directory = join(root, "mixed");
      const fixture = createRenderedContrastPageFixture(lib, makeSnapshot(2), [frame(), frame(true, true), frame()]);
      const result = await lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "mixed");
      assert.equal(result.pass, true, "a clean sibling leak may run the bounded recovery ladder (PRISM policy)");
      assert.equal(fixture.screenshotCount, 3);
      const manifest = JSON.parse(readFileSync(join(directory, "mixed-0-capture.json"), "utf8"));
      assert.equal(manifest.status, "foreground-leak-check-complete");
      assert.deepEqual(manifest.leakedBoxIds, []);
      const inspected = inspectContrastCapture(join(directory, "mixed-0-capture.json"));
      assert.equal(inspected.captureIntegrityPassed, true);
      assert.ok(inspected.captureAttempts.length >= 1, "the defective first frame stays preserved as an attempt");
      assert.equal(inspected.attemptSampledNonOpaquePixels, 1,
        "the transient defect is REPORTED as evidence, not silenced");
      const stored = PNG.sync.read(readFileSync(join(directory, inspected.captureAttempts[0].file)));
      assert.equal(stored.data[(11 * stored.width + 11) * 4 + 3], 254,
        "the transient alpha defect stays on disk as evidence");
    }
    // 3. opaque-leak-recovered: shared semantics - unchanged from SPECTRUM.
    {
      const directory = join(root, "opaque-leak-recovered");
      const fixture = createRenderedContrastPageFixture(lib, makeSnapshot(2), [frame(), frame(false, true), frame()]);
      const result = await lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "opaque-leak-recovered");
      assert.equal(result.pass, true, "an opaque-only leak may use the existing bounded hard-mask recovery");
      assert.equal(fixture.screenshotCount, 3);
      const manifest = JSON.parse(readFileSync(join(directory, "opaque-leak-recovered-0-capture.json"), "utf8"));
      assert.equal(manifest.status, "foreground-leak-check-complete");
      assert.deepEqual(manifest.leakedBoxIds, []);
      const inspected = inspectContrastCapture(join(directory, "opaque-leak-recovered-0-capture.json"));
      assert.equal(inspected.captureIntegrityPassed, true);
      assert.equal(inspected.captureAttempts.length, 1);
      assert.deepEqual(inspected.captureAttempts.map(attempt => attempt.leakedBoxIds), [[1]]);
      const initialLeak = PNG.sync.read(readFileSync(join(directory, inspected.captureAttempts[0].file)));
      assert.deepEqual([...initialLeak.data.subarray((11 * initialLeak.width + 31) * 4, (11 * initialLeak.width + 31) * 4 + 4)],
        [255, 255, 255, 255], "the recoverable opaque leak frame survives the later clean capture");
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("merged candidate: a defective verification capture fails closed with a sidecar (SPECTRUM review fix)", async () => {
  const { PNG } = await import("pngjs");
  const lib = await import("./rendered-contrast.merged-candidate.mjs");
  const root = mkdtempSync(join(tmpdir(), "dmr-reconciliation-verification-"));
  const snapshot = {
    scroll: 0, width: 100, height: 50, end: true,
    boxes: [{ id: 0, version: 0, line: 0,
      rect: { x: 10, y: 10, width: 10, height: 10, right: 20, bottom: 20 },
      rowOrigin: 10, occluded: Array(10).fill(false), foreground: [255, 255, 255, 1],
      color: "rgb(255, 255, 255)", threshold: 4.5, settling: false, backgroundExplainable: false }],
  };
  // Grey sample keeps the box below threshold (ratio ~2.1) but above the leak
  // bar (>= 1.05), so no retry runs and the verification machinery engages.
  const frame = (fill, alphaDefect = false) => {
    const image = new PNG({ width: 100, height: 50 });
    for (let offset = 0; offset < image.data.length; offset += 4) image.data.set([0, 0, 0, 255], offset);
    if (fill) for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) {
      image.data.set([fill, fill, fill, 255], (y * image.width + x) * 4);
    }
    if (alphaDefect) image.data[(11 * image.width + 11) * 4 + 3] = 254;
    return PNG.sync.write(image);
  };
  const directory = join(root, "verification");
  try {
    // original, grey background (suspect), defective verification pass 0,
    // clean verification pass 1. Before the fix the defective frame was
    // silently measured (alpha-defective pixels skipped) and could exonerate
    // the box - a wrong local PASS that the fail-closed inspector rejected.
    const fixture = createRenderedContrastPageFixture(lib, snapshot,
      [frame(null), frame(180), frame(null, true), frame(null)]);
    await assert.rejects(lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "verification"),
      /Background PNG must be opaque/);
    assert.equal(fixture.screenshotCount, 4);
    const sidecar = join(directory, "verification-0-0-verification-capture.json");
    const manifest = JSON.parse(readFileSync(sidecar, "utf8"));
    assert.equal(manifest.status, "background-validation-error");
    assert.equal(manifest.phase, "verification-0");
    assert.match(manifest.error.message, /alpha=254/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("bundled inspector rejects tampered attempt leak-lists (SPECTRUM finding 7507104368)", async () => {
  const { PNG } = await import("pngjs");
  const lib = await import("./rendered-contrast.merged-candidate.mjs");
  const { inspectContrastCapture } = await import("./contrast-capture-inspection.mjs");
  const root = mkdtempSync(join(tmpdir(), "dmr-reconciliation-tamper-"));
  const makeSnapshot = count => ({
    scroll: 0, width: 100, height: 50, end: true,
    boxes: Array.from({ length: count }, (_, id) => {
      const x = id ? 30 : 10;
      return { id, version: 0, line: 0,
        rect: { x, y: 10, width: 10, height: 10, right: x + 10, bottom: 20 },
        rowOrigin: 10, occluded: Array(10).fill(false), foreground: [255, 255, 255, 1],
        color: "rgb(255, 255, 255)", threshold: 4.5, settling: false, backgroundExplainable: false };
    }),
  });
  const frame = (alphaDefect = false, opaqueLeak = false) => {
    const image = new PNG({ width: 100, height: 50 });
    for (let offset = 0; offset < image.data.length; offset += 4) image.data.set([0, 0, 0, 255], offset);
    if (alphaDefect) image.data[(11 * image.width + 11) * 4 + 3] = 254;
    if (opaqueLeak) for (let y = 10; y < 20; y++) for (let x = 30; x < 40; x++) {
      image.data.set([255, 255, 255, 255], (y * image.width + x) * 4);
    }
    return PNG.sync.write(image);
  };
  const directory = join(root, "tamper");
  try {
    // Produce a legitimate mixed run: attempt-0 leaks box 1 (white sample).
    const fixture = createRenderedContrastPageFixture(lib, makeSnapshot(2), [frame(), frame(true, true), frame()]);
    await lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "tamper");
    const manifestPath = join(directory, "tamper-0-capture.json");
    const pristine = inspectContrastCapture(manifestPath);
    assert.equal(pristine.captureIntegrityPassed, true, "the untampered manifest passes");
    assert.equal(pristine.captureAttempts[0].supersededJustified, true);
    assert.deepEqual(pristine.captureAttempts[0].leakedBoxIds, [1]);
    // SPECTRUM's three demonstrated mutations, each must now fail integrity.
    for (const [label, list, expectation] of [
      ["empty justification", [], "supersededJustified"],
      ["unknown id", [999], "unknownLeakedBoxIds"],
      ["unsupported attribution", [0], "unsupportedLeakedBoxIds"],
    ]) {
      const tampered = JSON.parse(readFileSync(manifestPath, "utf8"));
      tampered.captureAttempts[0].leakedBoxIds = list;
      writeFileSync(manifestPath, JSON.stringify(tampered));
      const inspected = inspectContrastCapture(manifestPath);
      assert.equal(inspected.captureIntegrityPassed, false, `${label} must fail capture integrity`);
      assert.equal(inspected.captureAttempts[0].supersededJustified, false, `${label}: ${expectation}`);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
