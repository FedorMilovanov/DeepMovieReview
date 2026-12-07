import test from "node:test";
import assert from "node:assert/strict";
import { SPOILER_LEVELS, isSpoilerLevel, parseSpoilerLevel, canRevealSpoiler, type SpoilerLevel } from "../src/lib/spoilers";
import { validateFilmPackage } from "../src/lib/film-package-integrity";
import { projectFilmModules } from "../src/lib/film-module-projection";
import type { FilmPackage } from "../src/lib/film-package";

function fixture(): FilmPackage {
  return {
    schemaVersion: 1,
    film: { slug: "spoiler-fixture", title: "Fixture", year: 2026, director: "Fixture", runtime: "—", genre: ["Drama"], premise: "Fixture", thesisQuestion: "Fixture?", status: "fixture" },
    modules: [{ id: "story", kind: "story", heading: "Story", spoilerLevel: "NONE", summary: "Fixture", beats: [{ id: "beat", label: "Beat", summary: "Fixture", spoilerLevel: "MINOR" }] }, {
      id: "sources", kind: "sources-method", heading: "Sources", spoilerLevel: "NONE", methodologyVersion: "fixture", editorialRevision: "fixture", analyzedEdition: "fixture",
      sources: [{ id: "source", label: "Source", kind: "reference", href: "/methodology" }],
    }],
  };
}

// Simulate runtime/imported data, where TypeScript's static annotation cannot enforce a value.
function runtimeLevel(value: unknown): SpoilerLevel { return value as SpoilerLevel; }

test("canonical spoiler guard never narrows lowercase or unknown data to an uppercase union", () => {
  for (const level of SPOILER_LEVELS) {
    assert.equal(isSpoilerLevel(level), true);
    assert.equal(isSpoilerLevel(level.toLowerCase()), false);
  }
  for (const value of [null, undefined, 0, {}, "", "UNKNOWN", " NONE ", "constructor", "__proto__"]) assert.equal(isSpoilerLevel(value), false);
});

test("query parsing remains case-insensitive and fail-closed, separately from authoring", () => {
  for (const level of SPOILER_LEVELS) assert.equal(parseSpoilerLevel(level.toLowerCase()), level);
  assert.equal(parseSpoilerLevel(["minor", "full"]), "MINOR");
  for (const value of ["", " NONE ", "unknown", "constructor"]) assert.equal(parseSpoilerLevel(value), "NONE");
});

test("every canonical rank pair retains its reveal ordering", () => {
  for (const [currentRank, current] of SPOILER_LEVELS.entries()) {
    for (const [requiredRank, required] of SPOILER_LEVELS.entries()) assert.equal(canRevealSpoiler(current, required), currentRank >= requiredRank);
  }
});

test("invalid runtime ranks fail closed, including coercible objects", () => {
  const values: unknown[] = ["none", "full", "UNKNOWN", "constructor", null, undefined, { toString: () => "FULL" }];
  for (const value of values) {
    assert.equal(canRevealSpoiler(runtimeLevel(value), "NONE"), false);
    assert.equal(canRevealSpoiler("FULL", runtimeLevel(value)), false);
  }
});

test("valid package and absent optional source levels retain the FULL-only default", () => {
  const film = fixture();
  assert.deepEqual(validateFilmPackage(film), []);
  const safe = projectFilmModules(film.modules, "NONE");
  assert.equal(safe.find((module) => module.kind === "sources-method")?.sources.length, 0);
  assert.equal(projectFilmModules(film.modules, "FULL").find((module) => module.kind === "sources-method")?.sources.length, 1);
});

test("package gate rejects malformed declared levels rather than silently losing FULL content", () => {
  const undetected: string[] = [];
  for (const value of ["none", "UNKNOWN", "", null, 17]) {
    const film = fixture();
    film.modules[0]!.spoilerLevel = runtimeLevel(value);
    assert.equal(projectFilmModules(film.modules, "FULL").some((module) => module.id === "story"), false);
    if (!validateFilmPackage(film).some((error) => error.includes("modules/0/spoilerLevel: canonical spoiler level is required"))) undetected.push(JSON.stringify(value));
  }
  assert.deepEqual(undetected, []);
});

test("package gate covers nested beats and optional source levels without normalizing authored data", () => {
  const film = fixture();
  const story = film.modules[0]!;
  const sources = film.modules[1]!;
  assert.equal(story.kind, "story"); assert.equal(sources.kind, "sources-method");
  story.beats[0]!.spoilerLevel = runtimeLevel("minor");
  sources.sources[0]!.spoilerLevel = runtimeLevel("ending");
  const errors = validateFilmPackage(film);
  assert.ok(errors.some((error) => error.includes("modules/0/beats/0/spoilerLevel: canonical spoiler level is required")), errors.join("\n"));
  assert.ok(errors.some((error) => error.includes("modules/1/sources/0/spoilerLevel: canonical spoiler level is required")), errors.join("\n"));
  assert.equal(story.beats[0]!.spoilerLevel, "minor");
});

import { validateDeclaredSpoilerLevels } from "../src/lib/spoiler-integrity";
import { validateFilmArticle } from "../src/lib/film-article-integrity";
import { requireFilmPackageBySlug } from "../src/data/film-registry";

test("declared metadata traversal covers character layers, visuals, scenes and comparisons", () => {
  const object = {
    characters: [{ profileSpoilerLevel: "minor", interpretiveSpoilerLevel: "major", visual: { spoilerLevel: "ending" } }],
    scenes: [{ spoilerLevel: null }], comparison: { spoilerLevel: 4 },
    source: { spoilerLevel: undefined }, prose: "spoilerLevel: lowercase is discussed here",
  };
  assert.deepEqual(validateDeclaredSpoilerLevels(object).map((error) => error.split(":")[0]), [
    "characters/0/profileSpoilerLevel", "characters/0/interpretiveSpoilerLevel", "characters/0/visual/spoilerLevel", "scenes/0/spoilerLevel", "comparison/spoilerLevel",
  ]);
});

test("standalone article validation rejects uniformly invalid section levels", () => {
  const film = requireFilmPackageBySlug("the-truman-show");
  for (const value of ["none", "UNKNOWN"]) {
    const article = structuredClone(film.article!);
    for (const section of article.sections) section.spoilerLevel = runtimeLevel(value);
    const errors = validateFilmArticle(article, { evidenceById: new Map(), sceneById: new Map(), realFilm: false, published: false });
    for (const index of article.sections.keys()) assert.ok(errors.some((error) => error.includes(`article/sections/${index}/spoilerLevel: canonical spoiler level is required`)), errors.join("\n"));
  }
});

test("malformed record is never revealed through property-key coercion", () => {
  const film = fixture();
  film.modules[0]!.spoilerLevel = runtimeLevel({ toString: () => "NONE" });
  assert.equal(projectFilmModules(film.modules, "NONE").some((module) => module.id === "story"), false);
  assert.ok(validateFilmPackage(film).some((error) => error.includes("modules/0/spoilerLevel: canonical spoiler level is required")));
});
