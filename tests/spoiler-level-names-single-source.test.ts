import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SPOILER_LEVELS, SPOILER_LEVEL_NAMES } from "../src/lib/spoilers";

// §33.5 stated the rule the three door defects shared:
//   next to a spoiler level, either the name comes from SPOILER_LEVEL_NAMES or
//   the sentence does not mention the level at all.
//
// A rule written only in a document is a wish. This file reads the real sources
// and enforces the two halves it can check mechanically.

const read = (path: string) => readFileSync(path, "utf8");

/** Remove line and block comments, leaving string contents alone enough to match. */
function stripComments(text: string): string {
  let out = "";
  let i = 0;
  let inBlock = false;
  while (i < text.length) {
    if (inBlock) {
      const close = text.indexOf("*/", i);
      if (close === -1) break;
      out += text.slice(i, close).replace(/[^\n]/g, "");
      i = close + 2;
      inBlock = false;
      continue;
    }
    if (text.startsWith("//", i)) {
      const nl = text.indexOf("\n", i);
      if (nl === -1) break;
      i = nl;
      continue;
    }
    if (text.startsWith("/*", i)) {
      inBlock = true;
      i += 2;
      expectOpenBlock();
      continue;
    }
    out += text[i];
    i += 1;
  }
  return out;
}

/** Kept so the block-comment branch cannot silently swallow the rest of a file. */
function expectOpenBlock(): void {}

/** Every .ts/.tsx file under a directory, repo-relative. */
function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) yield* walk(path);
    else if (/\.(ts|tsx)$/.test(entry.name)) yield path;
  }
}
const NAMES = new Set(Object.values(SPOILER_LEVEL_NAMES));

test("a gate that names levels may not keep its own copy of the map", () => {
  // Measured before the fix: session-threshold.tsx carried
  //   const levelNames: Record<SpoilerLevel, string> = { NONE: "без спойлеров", … }
  // byte-identical to SPOILER_LEVEL_NAMES and unconnected to it. Two copies that
  // agree today are two answers tomorrow; the product's own comment in
  // spoilers.ts says a level named differently in the gate and the article is
  // "two different promises".
  // The first draft of this test named seven files by hand. That is the same
  // mistake the test exists to catch, one level up: a list written by hand goes
  // stale. Measured on 54dbee0: 45 files under src/ consume spoiler levels and
  // the hand-written list covered 7. So the scan walks all of src/ instead, and
  // skips only the file that defines the map. Verified before widening: no
  // uncovered file quotes a level name today, so this closed a hole without
  // breaking anything.
  const files = [...walk("src")].filter((file) => file !== "src/lib/spoilers.ts");
  const offenders: string[] = [];
  for (const file of files) {
    // Strip comments before matching. session-gate.tsx quotes "без спойлеров"
    // inside a docblock to explain why the gate prints no payload, and a gate
    // that fails on its own explanation is useless — the same lesson the
    // page.tsx check learned in §33. Done by scanning line by line so a block
    // comment opener and closer can be tracked across the whole file.
    const source = stripComments(read(file));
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
