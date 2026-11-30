import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

/**
 * One first screen, and it is the cover.
 *
 * This is the smallest possible guard for the rule the owner keeps repeating:
 * the site has one front door. It is written because the rule already failed
 * once in a way no gate caught — a trial merge of nine live branches left three
 * hero components in one tree (`cover-hero`, the caustics cover, the
 * observatory hero), two of them mounted nowhere, and every test stayed green.
 * The page rendered; the standard did not.
 *
 * The guard is deliberately about structure, not taste: which component the
 * homepage imports, where a hero component is allowed to live, and how heavy
 * the first screen is in total. Renaming a plate or changing copy does not
 * touch it; adding a second front door does.
 *
 * Not checked here: whether the hero looks good, and the per-file budgets —
 * those live in the cover guard, where the failure text names the file.
 */
const home = readFileSync("src/app/page.tsx", "utf8");
const component = readFileSync("src/components/cover-hero.tsx", "utf8");

test("the homepage mounts exactly one hero, and it is the cover", () => {
  const imported = [...home.matchAll(/from "(@\/components\/[^"]+)"/g)]
    .map((match) => match[1])
    .filter((path) => /hero/i.test(path));

  assert.deepEqual(
    [...new Set(imported)],
    ["@/components/cover-hero"],
    "the homepage must import one hero component — the cover. Two heroes on one page is how three front doors happened.",
  );
});

test("no hero component lives in the homepage parts folder", () => {
  const strays = readdirSync("src/components/home").filter((name) => /hero/i.test(name));

  assert.deepEqual(
    strays,
    [],
    `a hero belongs to a route, not to the homepage parts: ${strays.join(", ")}. `
      + "Give it its own page instead of a second front door.",
  );
});

test("the first screen weighs less than three megabytes in total", () => {
  const files = new Set(
    [...component.matchAll(/\/brand\/motion\/([\w.-]+\.(?:mp4|webm|jpg|png))/g)]
      .map((match) => match[1]),
  );
  assert.ok(files.size >= 9, `the cover names ${files.size} media files, expected at least 9`);

  const bytes = [...files]
    .map((name) => statSync(resolve("public/brand/motion", name)).size)
    .reduce((sum, size) => sum + size, 0);

  assert.ok(
    bytes <= 3 * 1024 * 1024,
    `all three plates together weigh ${(bytes / 1024 / 1024).toFixed(2)} MB; the whole first screen is capped at 3 MB`,
  );
});
