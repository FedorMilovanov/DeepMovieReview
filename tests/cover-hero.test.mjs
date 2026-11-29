import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * The cover hero is a video at the very top of the homepage, which makes every
 * one of its boundaries load-bearing: the light cut phones depend on, the weight
 * ceiling, and the rule that nothing plays unless the reader's settings allow
 * it. Each of those is silent when it breaks — the page still renders, just
 * heavier and less kind — so they are checked here.
 *
 * None of the file names below are spelled out: the plate has changed twice
 * already, and a test that has to be edited for every new plate guards the
 * editor, not the page. The names come from the component, the ceilings apply to
 * whatever it names.
 */
const motion = resolve("public/brand/motion");
const component = readFileSync(resolve("src/components/cover-hero.tsx"), "utf8");
// The visibility observer moved to a shared hook when the film index needed the
// same boundary; the guard follows the code instead of the file name.
const nearViewport = readFileSync(resolve("src/lib/use-near-viewport.ts"), "utf8");
const heroCss = readFileSync(resolve("src/styles/home/hero.css"), "utf8");
const page = readFileSync(resolve("src/app/page.tsx"), "utf8");

function megabytes(path) {
  return statSync(join(motion, path)).size / (1024 * 1024);
}

function kilobytes(path) {
  return statSync(join(motion, path)).size / 1024;
}

function sourceNames(constant) {
  const line = component.match(new RegExp(`const ${constant}[^=]*=([^;]+);`));
  assert.ok(line, `${constant} must exist in the component`);
  return [...line[1].matchAll(/\/([\w.-]+\.(?:mp4|webm))/g)].map((match) => match[1]);
}

const fullSources = sourceNames("FULL_SOURCES");
const liteSources = sourceNames("LITE_SOURCES");
const fullPoster = component.match(/FULL_POSTER\s*=\s*"(\/[^"]+)"/)?.[1] ?? "";

test("every cover weight the hero asks for exists", () => {
  const referenced = [...component.matchAll(/\/brand\/motion\/([\w.-]+\.(?:mp4|webm|jpg))/g)].map(
    (match) => match[1],
  );
  assert.ok(referenced.length >= 3, `expected full, lite and poster references, found ${referenced.length}`);
  assert.ok(fullSources.length >= 1, "the desktop cut must be named");
  assert.ok(liteSources.length >= 1, "the phone cut must be named");
  assert.notDeepEqual(fullSources, liteSources, "the two cuts must not be the same file");
  for (const file of new Set(referenced)) {
    assert.ok(statSync(join(motion, file)).isFile(), `${file} is referenced but missing`);
  }
});

test("the phone cut exists and stays small", () => {
  for (const file of liteSources) {
    assert.ok(megabytes(file) < 0.5, `${file} should stay under 0.5 MB`);
  }
  assert.ok(fullPoster, "the component must name its poster");
  assert.ok(kilobytes(fullPoster.replace("/brand/motion/", "")) < 250, "the poster should stay under 250 KB");
});

test("the desktop cut stays inside a weight the first screen can carry", () => {
  // The plate is a still with displaced light, and that is ten times cheaper
  // than the computed one. The ceiling is tightened to hold it that way: a
  // re-encode that doubles it should fail here, not on someone's phone.
  for (const file of fullSources) {
    assert.ok(megabytes(file) < 1.5, `${file} should stay under 1.5 MB`);
  }
  assert.ok(kilobytes(fullPoster.replace("/brand/motion/", "")) < 250, "poster should stay under 250 KB");
});

test("the cover plate is reproducible from its master", () => {
  const renderer = readFileSync(resolve("scripts/brand/render-threshold-loop.py"), "utf8");
  // Whatever plate the hero points at, some preset must build it from a master
  // that is actually in the repository — otherwise the cover cannot be re-made.
  const plate = fullSources[0].replace("public/brand/motion/", "").replace(/-full\.(mp4|webm)$/, "");
  const preset = renderer.match(new RegExp(`"name": "${plate}"`));
  assert.ok(preset, `no renderer preset produces ${plate}`);
  const block = renderer.slice(renderer.lastIndexOf("{", preset.index), renderer.indexOf("}", preset.index));
  const master = block.match(/images\/art\/[\w.-]+\.(?:png|jpg)/)?.[0];
  assert.ok(master, "the preset must name its master");
  assert.ok(existsSync(resolve(master)), `${master} must be in the repository`);
});

test("a phone gets the light cut by width, not only by tier", () => {
  // The quality ladder reports MEDIUM on mobile WebGPU, so tier alone cannot
  // tell a phone from a laptop. Width has to stay part of the decision.
  assert.match(component, /NARROW_VIEWPORT = 760/);
  assert.match(component, /viewportWidth < NARROW_VIEWPORT/);
});

test("the hero never plays without permission", () => {
  assert.match(component, /preload="none"/, "the poster must be the first paint, not the video");
  assert.match(component, /reducedMotion/, "reduced motion must be honoured");
  assert.match(component, /saveData/, "Save-Data must be honoured");
  assert.match(component, /visibilitychange/, "an unfocused tab must not keep decoding video");
  assert.match(component + nearViewport, /IntersectionObserver/, "sources are attached only near the viewport");
  assert.match(component, /aria-pressed/, "the pause control must report its state");
  assert.match(component, /muted/, "autoplay is only ever attempted muted");
  assert.match(component, /playsInline/, "iOS must not take the video fullscreen");
  assert.doesNotMatch(component, /autoPlay/, "an autoplay attribute would defeat the lazy boundary");
});

test("the video still covers the band if the stylesheet drifts", () => {
  assert.match(heroCss, /\.coverHeroMedia\s*{[^}]*object-fit: cover/, "the band needs object-fit: cover");
  assert.match(heroCss, /\.coverHero\s*{[^}]*min-height/, "the band needs a hero height");
});

test("the cover is the page's opening, and the old plate is gone", () => {
  const mounts = page.match(/<CoverHero \/>/g) ?? [];
  assert.equal(mounts.length, 2, "both homepage branches should open with the cover once");
  assert.equal(page.indexOf("<CoverHero />") < page.indexOf("<FilmHero"), true);
  assert.doesNotMatch(page, /CausticsPlate/, "the second player must not come back");
  assert.equal(
    existsSync(resolve("src/components/caustics-plate.tsx")),
    false,
    "the old plate component was replaced by the hero",
  );
});

test("the drawn plate survives as the share card", () => {
  // The painted typography is no longer on the page; it is still what a link
  // preview shows, so the file it points at has to keep existing.
  assert.ok(existsSync(resolve("public/og-home.jpg")), "the social card image must stay");
});
