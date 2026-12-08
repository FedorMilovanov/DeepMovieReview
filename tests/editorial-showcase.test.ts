import assert from "node:assert/strict";
import test from "node:test";
import {
  getShowcaseFilms,
  planShowcaseSelection,
  projectShowcaseEntries,
  SHOWCASE_VISIBLE_LIMIT,
  type ShowcaseSource,
} from "../src/data/editorial-showcase";

function source(overrides: Partial<ShowcaseSource> = {}): ShowcaseSource {
  return {
    slug: "synthetic-film",
    title: "Синтетический фильм",
    year: 2000,
    director: "Режиссёр",
    genre: ["драма"],
    premise: "Завязка без спойлеров.",
    thesisQuestion: "Какой вопрос фильм оставляет зрителю?",
    status: "published",
    ...overrides,
  };
}

test("editorial showcase: public projection contains only published, with links", () => {
  const entries = projectShowcaseEntries(
    [
      source({ slug: "a-published", status: "published" }),
      source({ slug: "b-draft", status: "draft", title: "Черновик Секретный" }),
      source({ slug: "c-fixture", status: "fixture", title: "Фикстура Секретная" }),
    ],
    { preview: false },
  );
  assert.equal(entries.length, 1, "public must see exactly the published film");
  assert.equal(entries[0].slug, "a-published");
  assert.equal(entries[0].href, "/films/a-published");
  const payload = JSON.stringify(entries);
  assert.ok(!payload.includes("b-draft") && !payload.includes("Черновик Секретный"), "no draft marker may leak into a public payload");
  assert.ok(!payload.includes("c-fixture") && !payload.includes("Фикстура Секретная"), "no fixture marker may leak into any payload");
});

test("editorial showcase: preview shows drafts labelled but never linked; fixtures never appear", () => {
  const entries = projectShowcaseEntries(
    [
      source({ slug: "a-published", status: "published" }),
      source({ slug: "b-draft", status: "draft" }),
      source({ slug: "c-fixture", status: "fixture" }),
    ],
    { preview: true },
  );
  assert.equal(entries.length, 2, "preview adds the draft and still hides the fixture");
  const draft = entries.find((entry) => entry.slug === "b-draft");
  assert.ok(draft);
  assert.equal(draft.href, undefined, "a draft spread must not link into its 404 routes");
  assert.equal(draft.statusLabel, "В разработке");
  assert.ok(!JSON.stringify(entries).includes("c-fixture"), "fixtures are test data, never a homepage surface");
});

test("editorial showcase: a film without editorial art falls back to the platform master with honest credit", () => {
  const [withoutArt] = projectShowcaseEntries([source({ slug: "no-art-film" })], { preview: false });
  assert.equal(withoutArt.art.src, "/art/hero-master.jpg", "missing art must not drop the film from the showcase");
  assert.equal(withoutArt.art.credit, "platform");
  assert.ok(withoutArt.art.alt.includes("«Синтетический фильм»"));

  const [withArt] = projectShowcaseEntries([source({ slug: "the-truman-show", title: "Шоу Трумана" })], { preview: false });
  assert.equal(withArt.art.credit, "editorial", "the real registry art must resolve as editorial");
  assert.equal(withArt.art.src, "/art/truman-home-hero.jpg");
});

test("editorial showcase: long titles and unusual fields pass through unmodified", () => {
  const longTitle = "Очень длинное название фильма, которое не влезает в карточку и не должно быть обрезано данными, только оформлением";
  const [entry] = projectShowcaseEntries(
    [source({ title: longTitle, genre: [], director: "Двойное Имя Режиссёра-Полное" })],
    { preview: false },
  );
  assert.equal(entry.title, longTitle);
  assert.deepEqual(entry.genre, [], "empty genre list is honest and allowed");
});

test("editorial showcase: selection plan covers 0/1/2/5/20/100 entries", () => {
  assert.deepEqual(planShowcaseSelection(0), { mode: "prelaunch", visibleCount: 0, overflow: 0 });
  assert.deepEqual(planShowcaseSelection(1), { mode: "single", visibleCount: 1, overflow: 0 });
  for (const count of [2, 3, 5]) {
    assert.deepEqual(planShowcaseSelection(count), { mode: "simple", visibleCount: count, overflow: 0 }, `count ${count}`);
  }
  for (const count of [6, 20, 100]) {
    assert.deepEqual(
      planShowcaseSelection(count),
      { mode: "bounded", visibleCount: SHOWCASE_VISIBLE_LIMIT, overflow: count - SHOWCASE_VISIBLE_LIMIT },
      `count ${count} must stay a bounded window, never ${count} controls`,
    );
  }
});

test("editorial showcase: registry-backed projection carries the real published flagship", () => {
  const films = getShowcaseFilms();
  assert.ok(films.length >= 1, "the registry has at least the published flagship");
  const truman = films.find((film) => film.slug === "the-truman-show");
  assert.ok(truman, "the-truman-show must resolve from the validated registry");
  assert.equal(truman.status, "published");
  assert.equal(truman.href, "/films/the-truman-show");
  assert.ok(truman.premise.length > 0 && truman.thesisQuestion.length > 0, "premise and question come from the registry, never typed into prose");
  const fixture = films.find((film) => film.status !== "published" && film.status !== "draft");
  assert.equal(fixture, undefined, "fixture status can never project");
});
