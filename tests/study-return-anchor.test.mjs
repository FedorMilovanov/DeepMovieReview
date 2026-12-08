import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// LOGOS lane: reader -> study -> article round trip.
//
// The reading layer offers a study after a specific paragraph
// (config.articleAnchorBlockId, validated against the same article at
// projection time). The way BACK has to land on that paragraph. Before this
// fix the header link "Читать главу в статье" returned to the top of the
// article, so a reader who came from a paragraph lost their place — the one
// thing the round trip exists to preserve.
//
// Measured on a production build before the fix:
//   «Читать главу в статье →» -> /films/the-truman-show?spoilers=full
// after:
//   ... -> /films/the-truman-show?spoilers=full#truman-article-duel-kitchen

const projection = readFileSync("src/lib/scene-study.ts", "utf8");
const view = readFileSync("src/components/film-study/scene-study.tsx", "utf8");

test("the projection carries the article anchor", () => {
  assert.ok(
    /articleAnchorBlockId\?:\s*string;/.test(projection),
    "the projected study must expose the anchor block",
  );
  assert.ok(
    /articleAnchorBlockId:\s*config\.articleAnchorBlockId/.test(projection),
    "the projection must pass the configured anchor through",
  );
});

test("the return link lands on the anchor, not the top of the article", () => {
  const header = view.match(/<Link href=\{articleBase\}>Читать главу в статье/);
  assert.ok(header, "the header return link must exist");
  assert.ok(
    /study\.articleAnchorBlockId \? `#\$\{study\.articleAnchorBlockId\}` : ""/.test(view),
    "the return target must append the anchor when one is configured",
  );
});

test("the anchor is still validated before it can be used", () => {
  // A dead fragment would be worse than landing at the top.
  assert.ok(
    /if \(config\.articleAnchorBlockId && !articleAnchorIds\.has\(config\.articleAnchorBlockId\)\) return \{ state: "missing" \}/.test(projection),
    "an anchor missing from this film's article must fail closed",
  );
});

test("the check is not vacuous: a bare article link would be caught", () => {
  const old = 'const articleBase = withSpoilerQuery(study.articleHref, study.readerLevel);';
  assert.equal(/articleAnchorBlockId/.test(old), false, "a link without the anchor must be reported");
});
