import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * The threshold plate is a small video whose whole value is that it is cheap:
 * if a re-render quietly doubles it, the page still works and nothing warns.
 * It also has to stay a *still photograph with moving light* — the one thing
 * that would ruin it is a source that is not a photograph at all.
 */
const motion = resolve("public/brand/motion");
const component = readFileSync(resolve("src/components/threshold-plate.tsx"), "utf8");
const page = readFileSync(resolve("src/app/films/page.tsx"), "utf8");
const script = readFileSync(resolve("scripts/brand/render-threshold-loop.py"), "utf8");

const kb = (file) => statSync(join(motion, file)).size / 1024;

test("every plate file the component asks for exists", () => {
  const referenced = [...component.matchAll(/\/brand\/motion\/([\w.-]+\.(?:mp4|jpg))/g)].map((m) => m[1]);
  assert.ok(referenced.length >= 4, `expected full, lite and both posters, found ${referenced.length}`);
  for (const file of new Set(referenced)) {
    assert.ok(existsSync(join(motion, file)), `${file} is referenced but missing`);
  }
});

test("the loop stays light enough to be an entrance, not a second cover", () => {
  assert.ok(kb("threshold-full.mp4") < 1200, "full cut should stay under 1.2 MB");
  assert.ok(kb("threshold-lite.mp4") < 400, "lite cut should stay under 400 KB");
  assert.ok(kb("threshold-full.jpg") < 260, "full poster should stay under 260 KB");
  assert.ok(kb("threshold-lite.jpg") < 120, "lite poster should stay under 120 KB");
});

test("the plate only moves light", () => {
  // The source is a photograph and the renderer is analytic: no frame synthesis,
  // no model. If either changes, this guard should be revisited on purpose.
  assert.match(script, /sample\(base, dx, dy\)/, "frames must be the photograph, resampled");
  assert.doesNotMatch(script, /diffus|stable|huggingface|openai|replicate/i, "no generator belongs here");
  // Two plates share the renderer now, so the loop length is derived per preset
  // from the preset's own fps — but still derived, never a number typed twice.
  assert.match(script, /total = SECONDS \* fps/, "the loop length must stay derived, not typed twice");
  assert.match(script, /^SECONDS = 8$/m, "the loop is eight seconds, named once");
});

test("the plate is decoration with no controls", () => {
  assert.match(component, /aria-hidden/, "a background plate must stay out of the accessibility tree");
  assert.match(component, /preload="none"/, "the poster must be the first paint");
  assert.match(component, /reducedMotion/, "reduced motion must be honoured");
  assert.match(component, /saveData/, "Save-Data must be honoured");
  assert.match(component, /muted/, "autoplay is only ever attempted muted");
  assert.match(component, /playsInline/, "iOS must not take it fullscreen");
  assert.doesNotMatch(component, /autoPlay/, "an autoplay attribute would defeat the lazy boundary");
});

test("the film index actually opens with it", () => {
  assert.match(page, /<ThresholdPlate \/>/, "the plate must be mounted on the index");
  assert.match(page, /className="filmIndexHead"/, "the header needs its own column next to the plate");
});
