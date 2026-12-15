// Stability must be about layout, not about float formatting.
//
// Measured on run 48404927038 (commit 4818a9d), job Native iOS Safari:
//
//   Native target did not settle or remained occluded
//     (obs=5, ready=true, stable=0,
//      conditions={documentComplete:true, fontsLoaded:true,
//                  elementPresent:true, visibleRect:true, hitContained:true})
//     at waitForStableNativeTarget (scripts/lib/native-safari.mjs:75)
//
// Every readiness condition was true on every one of the five samples. The
// target was ready and stable; the loop still failed, because its stability key
// was JSON.stringify(target) over sub-pixel geometry. WebKit reports the same box
// as 46 and 46.00000000000001 on consecutive samples, so two identical layouts
// never produced equal keys. Layout was ready the whole time and the gate said
// "did not settle".
//
// The fix compares one-CSS-pixel-rounded geometry instead. Rounding cannot hide a
// real change: any shift of a full pixel survives it, and a scroll change is
// invisible to rounding only if it is sub-pixel, i.e. not a change.
import test from "node:test";
import assert from "node:assert/strict";
import { stableGeometry, waitForStableNativeTarget } from "../scripts/lib/native-safari.mjs";

const target = (width, scrollY = 0) => ({
  ready: true, width: 390, height: 664.0000000000001, scroll: 390, scrollY,
  conditions: { documentComplete: true, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true },
  menuRect: { left: 340, top: 6, right: 386, bottom: 50, width, height: 44 },
});

test("sub-pixel noise from the same layout produces one stability key", () => {
  const samples = [46, 46 + 1e-14, 46 - 2e-14].map(width => target(width));
  const keys = new Set(samples.map(sample => JSON.stringify(stableGeometry(sample))));
  assert.equal(keys.size, 1, "identical layouts must not differ by float noise");
});

test("a real change still breaks stability", () => {
  const base = JSON.stringify(stableGeometry(target(46)));
  assert.notEqual(JSON.stringify(stableGeometry(target(47))), base,
    "a one-pixel width change is a real layout change and must break stability");
  assert.notEqual(JSON.stringify(stableGeometry({ ...target(46), scrollY: 40 })), base,
    "a scroll change must break stability");
});

test("the loop returns for a noisy but static layout", async () => {
  const sequence = [target(46), target(46 + 1e-14), target(46 - 1e-14), target(46)];
  let index = 0;
  const result = await waitForStableNativeTarget(
    async () => sequence[Math.min(index++, sequence.length - 1)],
    { timeout: 2000, pause: async () => {} });
  assert.equal(result?.ready, true, "a layout that is genuinely static must pass");
});

test("the loop still fails closed when the layout keeps moving", async () => {
  let step = 0;
  await assert.rejects(
    () => waitForStableNativeTarget(async () => target(46 + (step++ % 7)), { timeout: 300, pause: async () => {} }),
    /did not settle/,
    "a moving layout must still be rejected, or the guard is relaxed into uselessness");
});

test("stableGeometry keeps booleans and rounds only finite numbers", () => {
  // It must not coerce or drop anything that carries meaning, or the comparison
  // would start matching layouts that differ in readiness.
  assert.deepEqual(stableGeometry({ a: true, b: false, c: 1.6, d: "text" }),
    { a: true, b: false, c: 2, d: "text" });
  assert.deepEqual(stableGeometry([1.4, 2.6]), [1, 3]);
  assert.equal(stableGeometry(null), null);
});
