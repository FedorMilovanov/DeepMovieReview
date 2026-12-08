import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// LOGOS note, corrected: this file used to claim the scene-study anchor was
// matched by id alone. It is not. The study registry is keyed by film slug, the
// anchor is validated against THAT film's article, and an unknown anchor fails
// closed. These checks pin that property so a future change cannot quietly make
// the registry global.

const studies = readFileSync("src/data/scene-studies.ts", "utf8");
const sceneStudy = readFileSync("src/lib/scene-study.ts", "utf8");
const reading = readFileSync("src/components/film-article/film-article-reading.tsx", "utf8");

test("the scene-study registry is keyed by film slug, not shared", () => {
  // studiesBySlug[slug] — a lookup that cannot cross films.
  assert.ok(
    /studiesBySlug\[slug\]/.test(studies),
    "listSceneStudies must read its own film's entry",
  );
  assert.ok(
    /studiesBySlug\s*:\s*Readonly<Record<string,\s*readonly SceneStudyConfig\[\]>>/.test(studies),
    "the registry must be a Record keyed by slug",
  );
});

test("the anchor is validated against the article of the same package", () => {
  // projectSceneStudy takes the package and builds its anchor set from it.
  assert.ok(
    /const articleAnchorIds = new Set<string>\(\);\s*for \(const section of filmPackage\.article\?\.sections \?\? \[\]\)/.test(sceneStudy),
    "the anchor set must come from the package being projected",
  );
  assert.ok(
    /if \(config\.articleAnchorBlockId && !articleAnchorIds\.has\(config\.articleAnchorBlockId\)\) return \{ state: "missing" \}/.test(sceneStudy),
    "an anchor missing from this film's article must fail closed",
  );
});

test("the reader asks its own film for the study", () => {
  assert.ok(
    /listSceneStudies\(filmPackage\.film\.slug\)/.test(reading),
    "the reader must look up studies for the film it is rendering",
  );
});

test("the checks are not vacuous: a global registry would be caught", () => {
  const globalRegistry = "const studiesBySlug = trumanSceneStudies;";
  assert.equal(/studiesBySlug\[slug\]/.test(globalRegistry), false, "a shared table names no slug");
});
