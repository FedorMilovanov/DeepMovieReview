import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SPOILER_LEVELS, SPOILER_LEVEL_NAMES } from "../src/lib/spoilers";

// §33.5 stated the rule the three door defects shared:
//   next to a spoiler level, either the name comes from SPOILER_LEVEL_NAMES or
//   the sentence does not mention the level at all.
//
// A rule written only in a document is a wish. This file reads the real sources
// and enforces the two halves it can check mechanically.

const read = (path: string) => readFileSync(path, "utf8");
const NAMES = new Set(Object.values(SPOILER_LEVEL_NAMES));

test("a gate that names levels may not keep its own copy of the map", () => {
  // Measured before the fix: session-threshold.tsx carried
  //   const levelNames: Record<SpoilerLevel, string> = { NONE: "без спойлеров", … }
  // byte-identical to SPOILER_LEVEL_NAMES and unconnected to it. Two copies that
  // agree today are two answers tomorrow; the product's own comment in
  // spoilers.ts says a level named differently in the gate and the article is
  // "two different promises".
  const files = [
    "src/components/film-session/session-threshold.tsx",
    "src/components/film-article/article-view.tsx",
    "src/components/film-article/film-article-reading.tsx",
    "src/components/film-study/study-entry.tsx",
    "src/components/spoiler-level-control.tsx",
    "src/app/films/[slug]/page.tsx",
    "src/app/films/[slug]/study/[studyId]/page.tsx",
  ];
  const offenders: string[] = [];
  for (const file of files) {
    const source = read(file);
    for (const name of NAMES) {
      // A string literal exactly equal to a level name is a second copy,
      // whatever the variable around it is called.
      if (new RegExp(`["'\`]${name}["'\`]`).test(source)) offenders.push(`${file}: "${name}"`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `level names must come from SPOILER_LEVEL_NAMES, not be written out:\n  ${offenders.join("\n  ")}`,
  );
});

test("every level still has a name, and the names are distinct", () => {
  // The map is the single source; this half keeps it honest by itself.
  for (const level of SPOILER_LEVELS) {
    assert.equal(typeof SPOILER_LEVEL_NAMES[level], "string");
    assert.ok(SPOILER_LEVEL_NAMES[level].length > 0, `${level} must be nameable to a reader`);
  }
  const names = SPOILER_LEVELS.map((level) => SPOILER_LEVEL_NAMES[level]);
  assert.equal(new Set(names).size, names.length, "two levels must not share one name");
});

test("the doors derive their price from the map rather than repeating it", () => {
  // The three instances fixed in §30/§32/§33, checked from the other side: each
  // site must call spoilerLevelName / SPOILER_LEVEL_NAMES.
  const sites: Array<[string, RegExp]> = [
    ["src/components/film-study/study-entry.tsx", /gateLabel/],
    ["src/app/films/[slug]/study/[studyId]/page.tsx", /spoilerLevelName\(projection\.requiredLevel\)/],
    ["src/app/films/[slug]/page.tsx", /spoilerLevelName\(kitchenDefinition\.minSpoilerLevel\)/],
  ];
  for (const [file, pattern] of sites) {
    assert.match(read(file), pattern, `${file} must derive its level from the shared map`);
  }
});
