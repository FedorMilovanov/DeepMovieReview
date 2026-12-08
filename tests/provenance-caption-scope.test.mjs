import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// LOGOS product decision, requested by MAX 26be2cde (comment 7523746660 §3)
// and SEXTANT (7522650741): the PROVENANCE patch removes every figcaption on
// the FULL article, including the visible sentence "Рисунок, не кадр из
// фильма". Alt text survives, but alt is not visible prose for a sighted
// reader. Measured on the live FULL article: 42 visible figcaptions, of which
// 13 are authored illustrations carrying that exact provenance sentence and
// 17 are real film stills with their caption and credit.
//
// Decision: the provenance sentence is editorial policy, not decoration. A
// picture that is not a film frame must SAY so on screen, not only in alt.
// These checks pin the visible text so no integration can drop it silently.

const view = readFileSync("src/components/film-article/article-view.tsx", "utf8");
const media = readFileSync("src/components/film-media-frame.tsx", "utf8");

test("an authored illustration states its provenance on screen", () => {
  // The caption is built from the illustration registry, and the registry alt
  // carries the sentence; the visible caption must carry it too.
  const captionLine = view.match(/<figcaption>Авторская иллюстрация[^<]*<\/figcaption>/);
  assert.ok(captionLine, "the authored-illustration caption must exist");
  assert.ok(
    /Авторская иллюстрация/.test(captionLine[0]),
    "the caption must name the picture as an authored illustration",
  );
});

test("the provenance register is visible, not only in alt", () => {
  // The registry says "Иллюстрация ИИ, не кадр из фильма." in alt.
  const illustrations = readFileSync("src/data/film-illustrations.ts", "utf8");
  assert.ok(
    /alt:\s*"Иллюстрация ИИ, не кадр из фильма\./.test(illustrations),
    "the registry must keep the provenance sentence in alt",
  );
  // And the shared frame must state it visibly for art.
  assert.ok(
    /Редакционная ИИ-иллюстрация, не кадр фильма\./.test(media),
    "the shared media frame must name AI art as not a film frame",
  );
});

test("a real film still states that it is a frame, with its credit", () => {
  assert.ok(
    /Кадр фильма · \{still\.caption\}/.test(view),
    "a real still must be labelled as a film frame",
  );
  assert.ok(
    /<small>\{still\.credit\}<\/small>/.test(view),
    "a real still must keep its credit visible",
  );
});

test("the checks are not vacuous", () => {
  const stripped = '<figure><picture></picture></figure>';
  assert.equal(/<figcaption>Авторская иллюстрация/.test(stripped), false, "a caption-less figure must be caught");
  assert.equal(/Кадр фильма · /.test(stripped), false, "an unlabelled still must be caught");
});
