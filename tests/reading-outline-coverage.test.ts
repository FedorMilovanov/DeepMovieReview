import test from "node:test";
import assert from "node:assert/strict";
import { projectArticleSections } from "../src/lib/film-article";
import { theTrumanShowCanonicalPackage } from "../src/data/films/the-truman-show-canonical";
import type { SpoilerLevel } from "../src/lib/spoilers";

// SEXTANT 7535527874: on canonical 273ead87 the chromium contrast job timed out
// at accessibility-audit.mjs:334 — after scrolling the last `.articleSection`,
// it waits for `aria-current="location"` on the LAST link of the reading
// outline. I could not reproduce it (no browser in this sandbox) and did not
// claim a cause.
//
// What can be pinned without a browser is the data-side precondition that makes
// that selector meaningful:
//
//   * the outline's last entry must be a real article section,
//   * the "read everything" link (which is also an <a> in the same panel, and
//     would become the last child) must exist exactly when the article is NOT
//     complete — at FULL it must be absent, or the audit's selector binds to
//     the wrong element,
//   * at FULL every section is visible, so the last outline entry is the
//     verdict section.
//
// If the article ever stops being complete at FULL, the audit's selector starts
// pointing at "read everything" and the job fails with a timeout that names the
// browser instead of the data. This test makes that failure name its cause.

const article = theTrumanShowCanonicalPackage.article;
if (!article) throw new Error("the canonical package must carry an article");
// Narrow once, so the helpers below are not typed against `FilmArticle | undefined`.
const canonicalArticle = article;

const LEVELS: SpoilerLevel[] = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"];

function projection(level: SpoilerLevel) {
  return projectArticleSections(canonicalArticle, level, { stills: false });
}

test("the article is complete at FULL, so the panel's last child is a section", () => {
  for (const level of LEVELS) {
    const projected = projection(level);
    const complete = projected.hiddenSections === 0;
    assert.equal(
      complete,
      level === "FULL",
      `${level}: only FULL may be complete; a partially hidden article that reports complete would drop the reveal door`,
    );
  }

  const full = projection("FULL");
  assert.ok(full.visibleSections.length > 0, "FULL must render sections");
  assert.equal(
    full.hiddenSections,
    0,
    "at FULL nothing is hidden — the audit's '.readingOutlinePanel a:last-child' must bind to a section link, not to 'read everything'",
  );
});

test("the reveal door exists exactly while something is still hidden", () => {
  // article-view renders the door when `nextHiddenLevel && nextSection`, and
  // `nextSection = article.sections[visibleSections.length]`. Both halves are
  // derived from the same projection, so the invariant is checkable here.
  for (const level of LEVELS) {
    const projected = projection(level);
    const hasHidden = projected.hiddenSections > 0;
    const nextSection: (typeof canonicalArticle.sections)[number] | undefined =
      canonicalArticle.sections[projected.visibleSections.length];
    assert.equal(
      Boolean(nextSection),
      hasHidden,
      `${level}: a hidden part without a next section (or the reverse) makes the door either a dead link or a missing one`,
    );
  }
});

test("the last visible section is the verdict, and the outline ends there", () => {
  const full = projection("FULL");
  const last = full.visibleSections.at(-1);
  assert.ok(last, "FULL must produce at least one section");
  // article-view appends the synthesis as an extra outline entry with this id.
  assert.equal(
    last!.id,
    article!.sections.at(-1)!.id,
    "the last visible section must be the article's last section",
  );
});

test("a hidden level hides a real suffix, never a hole in the middle", () => {
  // The outline lists visible sections in order and then optionally the
  // verdict. A gap would make the outline's numbering lie about where the
  // reader is.
  const full = projection("FULL").visibleSections.map(section => section.id);
  for (const level of LEVELS) {
    const visible = projection(level).visibleSections.map(section => section.id);
    assert.deepEqual(
      visible,
      full.slice(0, visible.length),
      `${level}: the visible sections must be a prefix of the full article, in order`,
    );
  }
});
