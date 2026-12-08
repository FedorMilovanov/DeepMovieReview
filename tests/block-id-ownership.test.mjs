import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner report (PR #153 comment 7506066722, ASTRO W01 -> LOGOS):
//   article-view.tsx:435 attaches the "Sirius / radio message" diagram to any
//   paragraph whose block id is "truman-article-method-3", without binding it
//   to the film package. Another film that reused that local id would receive
//   Truman's authored diagram.
//
// The id space is per package. A block id is a LOCAL name inside one film's
// article; it is not a global key. Every place where the article renderer
// branches on a literal block id is a place where a second package can inherit
// the first film's authored material.

const source = readFileSync("src/components/film-article/article-view.tsx", "utf8");

// Blocks the renderer decorates with film-authored material (diagram, dive
// entry, session invitation).
const DECORATED_BLOCK_IDS = [
  "truman-article-method-3",
  "truman-article-method-4",
  "truman-article-bonds-anchors",
  "truman-article-machine-5",
];

function offencesIn(text) {
  const offences = [];
  for (const id of DECORATED_BLOCK_IDS) {
    const pattern = new RegExp(`block\\.id\\s*===\\s*"${id}"`, "g");
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const lineStart = text.lastIndexOf("\n", match.index) + 1;
      const lineEnd = text.indexOf("\n", match.index);
      const line = text.slice(lineStart, lineEnd);
      // An exemption is only valid when the comparison is guarded by the film
      // slug in the SAME expression:
      //   block.id === "x" && filmSlug === "the-truman-show"
      const guardedBySlug = /filmSlug\s*===\s*"/.test(line);
      if (!guardedBySlug) {
        const lineNumber = text.slice(0, match.index).split("\n").length;
        offences.push(`line ${lineNumber} decorates "${id}" without filmSlug`);
      }
    }
  }
  return offences;
}

test("the article renderer does not branch on a film-local block id without the film slug", () => {
  const offences = offencesIn(source);
  assert.deepEqual(
    offences,
    [],
    `a film-local block id decides which film's authored block is rendered:\n  ${offences.join("\n  ")}`,
  );
});

test("the check is not vacuous: an unguarded comparison would be reported", () => {
  // Negative control. If the pattern or the exemption logic were broken, the
  // test above would pass on any source at all.
  const unguarded = 'return <>{props.block.id === "truman-article-method-3" ? <Diagram /> : null}</>;';
  const guarded =
    'return <>{props.block.id === "truman-article-method-3" && props.filmSlug === "the-truman-show" ? <Diagram /> : null}</>;';

  assert.equal(offencesIn(unguarded).length, 1, "unguarded form must be reported");
  assert.equal(offencesIn(guarded).length, 0, "guarded form must pass");
});
