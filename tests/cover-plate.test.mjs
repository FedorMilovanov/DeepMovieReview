import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * The cover plate is a 6 MB video that loads on the homepage. Two things about
 * it are easy to lose silently: the light cut that phones depend on, and the
 * ceiling on size. Both are checked here rather than trusted.
 */
const motion = resolve("public/brand/motion");
const component = readFileSync(resolve("src/components/caustics-plate.tsx"), "utf8");

function megabytes(path) {
  return statSync(join(motion, path)).size / (1024 * 1024);
}

test("every cover weight referenced by the plate exists", () => {
  const referenced = [...component.matchAll(/\/brand\/motion\/([\w.-]+\.(?:mp4|webm|jpg))/g)].map((match) => match[1]);
  assert.ok(referenced.length >= 6, `expected full, lite and poster references, found ${referenced.length}`);
  for (const file of new Set(referenced)) {
    assert.ok(statSync(join(motion, file)).isFile(), `${file} is referenced but missing`);
  }
});

test("the phone cut exists and stays small", () => {
  assert.ok(megabytes("cover-v6-lite.mp4") < 1, "lite mp4 should stay under 1 MB");
  assert.ok(megabytes("cover-v6-lite.webm") < 1, "lite webm should stay under 1 MB");
  assert.match(component, /LITE_SOURCES/, "the light cut must stay wired to the component");
});

test("the desktop cut stays inside a weight the page can carry", () => {
  // Not a quality ceiling — a guard against a re-encode quietly doubling the page.
  assert.ok(megabytes("cover-v6.mp4") < 8, "full mp4 should stay under 8 MB");
  assert.ok(megabytes("cover-v6.webm") < 5, "full webm should stay under 5 MB");
  assert.ok(statSync(join(motion, "cover-v6.jpg")).size < 400 * 1024, "poster should stay under 400 KB");
});

test("the plate never plays without permission", () => {
  assert.match(component, /preload="none"/, "the poster must be the first paint, not the video");
  assert.match(component, /reducedMotion/, "reduced motion must be honoured");
  assert.match(component, /saveData/, "Save-Data must be honoured");
  assert.doesNotMatch(component, /autoPlay/, "autoplay would defeat the lazy boundary");
});
