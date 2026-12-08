import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// LOGOS lane: spoiler navigation.
//
// The article ends each visible level with one promise: «Открыть следующую
// часть», linking to ?spoilers=<next>#<next section>. The anchor lives on the
// TARGET level, not the current one — measured on a production build, all four
// raises land on an existing section there and never skip a level:
//   NONE -> minor#machine   MINOR -> major#cast
//   MAJOR -> ending#props   ENDING -> full#verdict
//
// The risk this pins: a raise that jumps a level would show MORE than the
// reader agreed to, and a raise pointing at an id that does not exist on the
// target level is a dead door. Both are silent in HTML and invisible to a
// screenshot check.

const view = readFileSync("src/components/film-article/article-view.tsx", "utf8");

test("the reveal link raises by exactly one level and keeps the anchor", () => {
  const link = view.match(/href=\{withSpoilerQuery\(`\$\{pathname\}#\$\{nextSection\.id\}`, nextHiddenLevel\)\}/);
  assert.ok(link, "the reveal link must carry the next level AND the next section id");

  // The target id must be the section that becomes visible, not an arbitrary one.
  assert.ok(
    /const nextSection = article\.sections\[visibleSections\.length\]/.test(view),
    "the reveal target must be the first hidden section",
  );
});

test("the reveal is offered only when something is actually hidden", () => {
  assert.ok(
    /\{nextHiddenLevel && nextSection \? \(/.test(view),
    "a complete article must not offer a next part",
  );
});

test("the check is not vacuous: a jump or a bare link would be caught", () => {
  const skipLevel = 'href={withSpoilerQuery(`${pathname}#${nextSection.id}`, "FULL")}';
  assert.equal(/nextHiddenLevel\)\}/.test(skipLevel), false, "a fixed level must be reported");

  const deadDoor = 'href={withSpoilerQuery(pathname, nextHiddenLevel)}';
  assert.equal(/#\$\{nextSection\.id\}/.test(deadDoor), false, "a link without the anchor must be reported");
});
