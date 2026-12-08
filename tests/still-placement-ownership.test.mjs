import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// ASTRO W01 point 2 (PR #153 comment 7506066722), assigned to LOGOS:
//   article-view.tsx:427 also carries 16 frame layouts keyed by id. Another
//   film that reused an id would receive the first film's authored layout.
//
// trumanStillPlacement maps timeline item ids to the paragraph they hang under.
// readingBlocks() reads that table without ever asking which film it is
// rendering, so a second package reusing a local id gets Truman's stills
// arrangement. The table is one film's editorial layout, not a global rule.

const source = readFileSync("src/components/film-article/article-view.tsx", "utf8");

test("the still-placement table is applied only to the film that declared it", () => {
  // The function that consumes the table must take the film slug.
  const fn = source.match(/function readingBlocks\([^)]*\)/);
  assert.ok(fn, "readingBlocks must exist");
  assert.ok(
    /filmSlug/.test(fn[0]),
    `readingBlocks applies one film's still layout without knowing the film: ${fn[0]}`,
  );

  // And the placement itself must be guarded by the slug where it is looked up.
  const lookup = source.match(/const target = [^;\n]+/);
  assert.ok(lookup, "the placement lookup must exist");
  assert.ok(
    /filmSlug/.test(lookup[0]),
    `the still layout is looked up by block id alone: ${lookup[0].trim()}`,
  );
});

test("every call site passes the slug into the placement", () => {
  const calls = source.match(/readingBlocks\([^)]*\)/g) ?? [];
  assert.ok(calls.length > 0, "readingBlocks must be called");
  for (const call of calls) {
    assert.ok(
      /filmSlug/.test(call),
      `a readingBlocks call renders stills without the film: ${call}`,
    );
  }
});

test("the check is not vacuous: the old signature would be caught", () => {
  // Negative control against the exact shapes that were shipped.
  const old = "function readingBlocks(section: ArticleSection): ArticleBlock[] {";
  const oldFn = old.match(/function readingBlocks\([^)]*\)/)[0];
  assert.equal(/filmSlug/.test(oldFn), false, "the old signature names no film");

  const oldLookup = "const target = trumanStillPlacement[item.id];";
  assert.equal(/filmSlug/.test(oldLookup), false, "the old lookup names no film");

  const oldCall = "readingBlocks(section)";
  assert.equal(/filmSlug/.test(oldCall), false, "the old call passes no film");
});
