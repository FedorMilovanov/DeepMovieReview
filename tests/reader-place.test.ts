import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  READER_PLACE_MAX_AGE_MS,
  READER_PLACE_VERSION,
  browserReaderPlaceStore,
  parseReaderPlace,
  placeForChapter,
  readReaderPlace,
  readerPlaceKey,
  resumeOffer,
  serializeReaderPlace,
  writeReaderPlace,
  type ReaderPlace,
} from "../src/lib/reader-place";
import { ReadingOutline } from "../src/components/film-article/reading-outline";

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

function stored(overrides: Partial<Record<string, unknown>> = {}): string {
  return JSON.stringify({
    version: READER_PLACE_VERSION,
    level: "MAJOR",
    chapterId: "truman-article-cast",
    number: 4,
    updatedAt: NOW,
    ...overrides,
  });
}

function memoryStore(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(readerPlaceKey("the-truman-show"), initial);
  return {
    data,
    getItem: (key: string) =>data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

test("a place round-trips through one key per film", () => {
  const store = memoryStore();
  const place = placeForChapter([{ id: "truman-article-cast", number: 4 }], "truman-article-cast", "MAJOR", NOW);
  assert.ok(place);
  assert.equal(writeReaderPlace(store, "the-truman-show", place), true);
  assert.equal(store.data.has(readerPlaceKey("the-truman-show")), true);
  assert.equal(store.data.has(readerPlaceKey("another-film")), false, "two films are two histories");

  const read = readReaderPlace(store, "the-truman-show", NOW);
  assert.deepEqual(read, place);
  assert.equal(parseReaderPlace(serializeReaderPlace(place), NOW + 1000)?.level, "MAJOR");
  assert.equal(readReaderPlace(store, "another-film", NOW), null);
});

test("the stored ordinal is the printed chapter number, not an index into a filtered list", () => {
  const place = placeForChapter([{ id: "a", number: 7 }], "a", "MAJOR", NOW);
  assert.equal(place?.number, 7);
  assert.equal(placeForChapter([{ id: "a", number: 7 }], "b", "MAJOR", NOW), null);
});

test("a value that does not typecheck is dropped, not repaired", () => {
  const cases: unknown[] = [
    stored({ version: READER_PLACE_VERSION + 1 }),
    stored({ level: "DIRECTOR" }),
    stored({ chapterId: "../etc/passwd" }),
    stored({ chapterId: "" }),
    stored({ number: 0 }),
    stored({ number: 2.5 }),
    stored({ updatedAt: "yesterday" }),
    stored({ updatedAt: NOW + 10 * 60 * 1000 }),
    stored({ updatedAt: NOW - READER_PLACE_MAX_AGE_MS - 1 }),
  ];
  for (const value of cases) {
    assert.equal(parseReaderPlace(JSON.stringify(value), NOW), null, JSON.stringify(value));
  }
  for (const raw of ["", "null", "[]", "{\"version\":1}", "not json", "x".repeat(600)]) {
    assert.equal(parseReaderPlace(raw, NOW), null, raw.slice(0, 20));
  }
  assert.equal(parseReaderPlace(undefined, NOW), null);
  // A slightly fast clock is skew, not forgery.
  assert.equal(parseReaderPlace(stored({ updatedAt: NOW + 30_000 }), NOW)?.level, "MAJOR");
});

test("a blocked or absent store loses a shortcut, never the article", () => {
  assert.equal(readReaderPlace(null, "the-truman-show", NOW), null);
  assert.equal(writeReaderPlace(undefined, "the-truman-show", {
    version: READER_PLACE_VERSION, level: "MAJOR", chapterId: "a", number: 2, updatedAt: NOW,
  }), false);
  const hostile = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("QuotaExceededError"); },
  };
  assert.equal(readReaderPlace(hostile, "the-truman-show", NOW), null);
  assert.equal(writeReaderPlace(hostile, "the-truman-show", {
    version: READER_PLACE_VERSION, level: "MAJOR", chapterId: "a", number: 2, updatedAt: NOW,
  }), false);
  const browser = browserReaderPlaceStore();
  assert.ok(browser === null || typeof browser.getItem === "function", "lookup may fail, but never throw");
});

test("resume names the level and the chapter number, never a chapter title", () => {
  const place = parseReaderPlace(stored(), NOW);
  assert.ok(place);
  const offer = resumeOffer(place, { level: "NONE", sections: [{ id: "truman-article-light", number: 1 }] }, "/films/the-truman-show");
  assert.ok(offer);
  assert.equal(offer.label, "Продолжить: глава 4 · середина фильма");
  assert.equal(offer.href, "/films/the-truman-show?spoilers=major#truman-article-cast");
  // The promise the label makes is the promise the link keeps.
  assert.ok(!offer.label.includes(place.chapterId));

  const finale = parseReaderPlace(stored({ level: "ENDING", chapterId: "truman-article-props", number: 6 }), NOW);
  assert.equal(
    resumeOffer(finale, { level: "NONE", sections: [{ id: "truman-article-light", number: 1 }] }, "/films/the-truman-show")?.label,
    "Продолжить: глава 6 · финал",
  );
  const whole = parseReaderPlace(stored({ level: "FULL", chapterId: "truman-article-verdict", number: 12 }), NOW);
  assert.equal(
    resumeOffer(whole, { level: "NONE", sections: [{ id: "truman-article-light", number: 1 }] }, "/films/the-truman-show")?.href,
    "/films/the-truman-show?spoilers=full#truman-article-verdict",
  );
});

test("the first chapter of an unspoiled read is the top of the page, not a place", () => {
  const first = parseReaderPlace(stored({ level: "NONE", chapterId: "truman-article-light", number: 1 }), NOW);
  assert.equal(resumeOffer(first, { level: "NONE", sections: [{ id: "truman-article-light", number: 1 }] }, "/films/the-truman-show"), null);

  // The same chapter reached at a deeper level is a different promise, and is kept.
  const deeperSameChapter = parseReaderPlace(stored({ level: "MINOR", chapterId: "truman-article-light", number: 1 }), NOW);
  assert.equal(
    resumeOffer(deeperSameChapter, { level: "NONE", sections: [{ id: "truman-article-light", number: 1 }] }, "/films/the-truman-show")?.href,
    "/films/the-truman-show?spoilers=minor#truman-article-light",
  );

  // A chapter this view cannot show is offered at its own level, never merged into this one.
  const hidden = parseReaderPlace(stored({ level: "MAJOR", chapterId: "truman-article-cast", number: 4 }), NOW);
  const sameLevel = resumeOffer(hidden, { level: "MAJOR", sections: [{ id: "truman-article-light", number: 1 }] }, "/films/the-truman-show");
  assert.equal(sameLevel?.href, "/films/the-truman-show?spoilers=major#truman-article-cast");

  const deeper = parseReaderPlace(stored({ level: "MAJOR", chapterId: "truman-article-cast", number: 4 }), NOW);
  assert.equal(
    resumeOffer(deeper, { level: "MAJOR", sections: [{ id: "truman-article-cast", number: 4 }, { id: "truman-article-bonds", number: 5 }] }, "/films/the-truman-show")?.label,
    "Продолжить: глава 4 · середина фильма",
  );
  assert.equal(resumeOffer(null, { level: "NONE", sections: [] }, "/films/the-truman-show"), null);
});

test("the outline reports the article's real length, not the length of what is unlocked", () => {
  const sections = [{ id: "truman-article-light", number: 1, heading: "Звезда на тротуаре" }];
  const gated = renderToStaticMarkup(createElement(ReadingOutline, { sections, total: 9, fullHref: "/films/the-truman-show?spoilers=full" }));
  assert.match(gated, /<div class="readingOutlineHeading">В этом разборе <span>1 \/ 9<\/span><\/div>/);
  assert.match(gated, /href="#truman-article-light"/, "the unlocked chapter is still the only row");
  assert.match(gated, /Дальше ещё 8 глав — по ходу чтения откроются\./, "the gate is counted, and no title is named");

  const twoLeft = renderToStaticMarkup(createElement(ReadingOutline, { sections, total: 3 }));
  assert.match(twoLeft, /Дальше ещё 2 главы — по ходу чтения откроются\./);

  const complete = renderToStaticMarkup(createElement(ReadingOutline, { sections, fullHref: undefined }));
  assert.match(complete, /<span>1 \/ 1<\/span>/, "without a total the visible count is the truth");

  // Nothing about a stored place may reach the server render: no place, no promise.
  assert.doesNotMatch(gated, /Продолжить:/);
  assert.doesNotMatch(gated, /readingOutlineResume/);
});

test("a place the reader can see is still offered by name, so the memory is not lost silently", () => {
  const place: ReaderPlace = {
    version: READER_PLACE_VERSION, level: "MINOR", chapterId: "truman-article-machine", number: 2, updatedAt: NOW,
  };
  const offer = resumeOffer(place, { level: "MINOR", sections: [{ id: "truman-article-machine", number: 2 }] }, "/films/the-truman-show");
  assert.equal(offer?.label, "Продолжить: глава 2 · ранние повороты");
  assert.equal(offer?.href, "/films/the-truman-show?spoilers=minor#truman-article-machine");
});
