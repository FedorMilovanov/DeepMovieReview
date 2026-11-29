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
// The band moved into its own sheet when it grew a second plate; the guard
// follows the rules, not the file name it used to live in.
const coverCss = readFileSync(resolve("src/styles/home/cover.css"), "utf8");
const page = readFileSync(resolve("src/app/page.tsx"), "utf8");

function megabytes(path) {
  return statSync(join(motion, path)).size / (1024 * 1024);
}

function kilobytes(path) {
  return statSync(join(motion, path)).size / 1024;
}

/**
 * The plates the hero can show, read out of the component's own list rather
 * than spelled out here: the switch was added so a plate could be judged
 * against another, and a test that has to be edited every time a plate is
 * swapped guards the editor instead of the page.
 */
function plates() {
  const list = component.match(/const PLATES: Plate\[\] = \[([\s\S]*?)\n\];/);
  assert.ok(list, "the hero must declare its plates in one list");
  return [...list[1].matchAll(/\{\s*id:[\s\S]*?poster:[\s\S]*?\},/g)].map((match) => {
    const block = match[0];
    const sources = (key) =>
      [...(block.match(new RegExp(`${key}:\\s*\\[([\\s\\S]*?)\\]`))?.[1] ?? "").matchAll(
        /\/brand\/motion\/([\w.-]+\.(?:mp4|webm))/g,
      )].map((hit) => hit[1]);
    return {
      id: block.match(/id:\s*"([\w-]+)"/)?.[1] ?? "",
      seconds: Number(block.match(/seconds:\s*(\d+)/)?.[1] ?? 0),
      full: sources("full"),
      lite: sources("lite"),
      poster: block.match(/poster:\s*"(\/brand\/motion\/[^"]+)"/)?.[1] ?? "",
    };
  });
}

const plateList = () => plates();

/** Every file the component names, whatever plate it belongs to. */
function referencedFiles() {
  return [...component.matchAll(/\/brand\/motion\/([\w.-]+\.(?:mp4|webm|jpg))/g)].map(
    (match) => match[1],
  );
}

test("every cover weight the hero asks for exists", () => {
  const all = plateList();
  assert.ok(all.length >= 2, `the hero should carry both plates, found ${all.length}`);
  for (const plate of all) {
    assert.ok(plate.id, "every plate needs an id");
    assert.ok(plate.seconds > 0, `plate ${plate.id} must print its loop length`);
    assert.ok(plate.full.length >= 1, `plate ${plate.id} must name its desktop cut`);
    assert.ok(plate.lite.length >= 1, `plate ${plate.id} must name its phone cut`);
    assert.notDeepEqual(plate.full, plate.lite, `plate ${plate.id} needs two different cuts`);
    assert.ok(plate.poster, `plate ${plate.id} must name its poster`);
  }
  for (const file of new Set(referencedFiles())) {
    assert.ok(statSync(join(motion, file)).isFile(), `${file} is referenced but missing`);
  }
});

test("both plates stay inside the budgets the first screen can carry", () => {
  // The ceiling follows the file name, not the plate, so a new plate cannot
  // arrive without a weight: a full cut under 1.5 MB, a phone cut under
  // 0.5 MB, a poster under 250 KB. The second plate is a poster and nothing
  // else until someone presses the switch — the video behind it is never
  // requested, so the two posters together are the whole standing cost.
  for (const file of new Set(referencedFiles())) {
    if (file.endsWith("-full.mp4") || file.endsWith("-full.webm")) {
      assert.ok(megabytes(file) < 1.5, `${file} should stay under 1.5 MB`);
    }
    if (file.endsWith("-lite.mp4") || file.endsWith("-lite.webm")) {
      assert.ok(megabytes(file) < 0.5, `${file} should stay under 0.5 MB`);
    }
    if (file.endsWith(".jpg")) {
      assert.ok(kilobytes(file) < 250, `${file} should stay under 250 KB`);
    }
  }
  // Every poster ships, because a plate nobody has pressed is a poster and
  // nothing else. That is the standing cost of the reel, and it is the number
  // that has to stay honest as plates are added: 225 KB for three.
  const posters = new Set(plateList().map((plate) => plate.poster.replace("/brand/motion/", "")));
  const posterBytes = [...posters].reduce((sum, file) => sum + kilobytes(file), 0);
  assert.ok(posterBytes < 300, `the plates' posters together should stay under 300 KB, now ${posterBytes}`);
});

test("a plate can be re-made from something that is actually here", () => {
  const renderer = readFileSync(resolve("scripts/brand/render-threshold-loop.py"), "utf8");
  const docs = readFileSync(resolve("docs/80-COVER-PLATE.md"), "utf8");
  for (const plate of plateList()) {
    const base = plate.full[0].replace(/-full\.(mp4|webm)$/, "");
    // One of two honest provenances: our own renderer builds it from a master in
    // the repository, or it was filmed outside and the clip it came from is
    // recorded — which commit, which blob, and by which command.
    const drawn = new RegExp(`"name": "${base}"`).test(renderer);
    const filmed = docs.includes(base) && docs.includes("loop-from-video.py");
    assert.ok(drawn || filmed, `${base} has neither a renderer preset nor a recorded source`);
    if (drawn) {
      const preset = renderer.match(new RegExp(`"name": "${base}"`));
      const block = renderer.slice(renderer.lastIndexOf("{", preset.index), renderer.indexOf("}", preset.index));
      const master = block.match(/images\/art\/[\w.-]+\.(?:png|jpg)/)?.[0];
      assert.ok(master, `the preset for ${base} must name its master`);
      assert.ok(existsSync(resolve(master)), `${master} must be in the repository`);
    }
  }
});

test("the switch shows one plate at a time and says which", () => {
  const all = plateList();
  assert.equal(new Set(all.map((plate) => plate.id)).size, all.length, "plate ids must be unique");
  assert.match(component, /role="group"/, "the pair is a group, not two loose buttons");
  assert.match(component, /aria-label="Фон обложки"/, "the group needs a name");
  assert.match(component, /aria-pressed=\{plate\.id === active\.id\}/, "each plate reports pressed state");
  assert.match(component, /data-active=\{plate\.id === active\.id \|\| undefined\}/, "one plate is active");
  assert.match(component, /OPENING_PLATE/, "the plate a first visit shows is a named decision");
  assert.match(component, /Свет движется · \{active\.seconds\} секунд/, "the printed length follows the plate");
  // The outgoing plate must not freeze mid-motion through the crossfade.
  assert.match(component, /CROSSFADE_MS/, "the handover needs a length");
  // The reel is a shutter: the band dips, the plate is swapped at the darkest
  // point, the light comes back. A crossfade alone reads as a glitch on a plate
  // whose whole value is that nothing moves.
  assert.match(component, /SHUTTER_MS/, "the swap needs a shutter");
  assert.match(
    component,
    /setCut\(true\)[\s\S]*setTimeout\([\s\S]*setActiveId\(id\)[\s\S]*setCut\(false\)/,
    "the plate must change while the band is dark",
  );
  assert.match(component, /reducedMotion\) {\s*setActiveId\(id\)/, "no shutter for reduced motion");
  assert.match(component, /ArrowRight/, "the reel must be walkable from the keyboard");
  assert.match(coverCss, /\.coverHeroShutter\[data-cut\]/, "the shutter needs its dark state");
  // The fade is CSS, and the incoming plate must be above the outgoing one or
  // the switch would look like a cut. Reduced motion keeps it a cut, on purpose.
  assert.match(coverCss, /\.coverHeroMedia\[data-active\][^{]*{[^}]*opacity: 1/, "the active plate must be drawn");
  assert.match(coverCss, /\.coverHeroMedia\s*{[^}]*transition: opacity/, "the switch is a fade");
  assert.match(coverCss, /prefers-reduced-motion: reduce[\s\S]*transition: none/, "reduced motion gets a cut");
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
  assert.match(coverCss, /\.coverHeroMedia\s*{[^}]*object-fit: cover/, "the band needs object-fit: cover");
  assert.match(coverCss, /\.coverHero\s*{[^}]*min-height/, "the band needs a hero height");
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
