import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StudyEntry } from "../src/components/film-study/study-entry";
import { sceneStudyDoor, type SceneStudyConfig } from "../src/lib/scene-study";
import type { SpoilerLevel } from "../src/lib/spoilers";

// LUMEN `7532725432`, addressed to LOGOS: on the canonical candidate the door
// to the scene study is built unconditionally in
// `src/app/films/[slug]/page.tsx` (which renders <FilmArticleReading>), so
// `sceneStudyDoor` — which the article component uses on the LOGOS branch —
// is exported and never called, and the door never states its price.
//
// Measured on canonical 273ead87 at ?spoilers=none: the film page prints
// «Исследовать сцену →» with no level notice; the price («Открыть исследование
// · значительные спойлеры») appears only on the study's own threshold page,
// AFTER the click.
//
// Two rules, and this file holds both:
//   1. the door is decided by the study's own gate (`sceneStudyDoor`), so a
//      study above the reader's level can never be linked as if it were open;
//   2. when the door rises, the price is printed where the door is, before the
//      click — not only on the page the click leads to.

const study = (minimumSpoilerLevel: SpoilerLevel): Pick<SceneStudyConfig, "minimumSpoilerLevel"> => ({
  minimumSpoilerLevel,
});

const hrefForLevel = (level: SpoilerLevel) => `/films/the-truman-show/study/kitchen?spoilers=${level.toLowerCase()}`;

test("a study above the reader's level is a rising door, and it names the level", () => {
  const door = sceneStudyDoor(study("MAJOR"), "NONE", { allowRise: true, hrefForLevel });
  assert.equal(door.state, "rises", "MAJOR study read at NONE must rise, not pretend to be open");
  if (door.state !== "rises") throw new Error("unreachable");
  assert.equal(door.requiredLevel, "MAJOR", "the door must carry the level the study actually requires");
  assert.equal(
    door.href,
    "/films/the-truman-show/study/kitchen?spoilers=none",
    "the door leads to the threshold page at the READER's level — the raise happens there, on a click",
  );
});

test("a study at or below the reader's level is an open door with no price", () => {
  const door = sceneStudyDoor(study("MINOR"), "MAJOR", { allowRise: true, hrefForLevel });
  assert.equal(door.state, "open");
  assert.equal(door.href, "/films/the-truman-show/study/kitchen?spoilers=major");
});

test("without allowRise a rising study is hidden, never silently linked", () => {
  // The reading layer may choose to hide instead of disclose, but it may not
  // hand the reader a link that raises the level without saying so.
  const door = sceneStudyDoor(study("MAJOR"), "NONE", { allowRise: false, hrefForLevel });
  assert.equal(door.state, "hidden");
});

test("the visible door prints the price when it rises, and only then", () => {
  const rising = renderToStaticMarkup(
    createElement(StudyEntry, {
      href: "/films/the-truman-show/study/kitchen?spoilers=none",
      title: "Кухня: одна сцена — два фильма",
      standfirst: "Сцена, которая раскрывает поворот.",
      requiredLabel: "значительные спойлеры",
    }),
  );
  assert.ok(
    rising.includes("откроется на уровне"),
    "a rising door must state the level before the click, not only after it",
  );
  assert.ok(rising.includes("это ваш выбор"), "the raise must read as the reader's choice, not a default");

  const open = renderToStaticMarkup(
    createElement(StudyEntry, {
      href: "/films/the-truman-show/study/kitchen?spoilers=major",
      title: "Кухня: одна сцена — два фильма",
      standfirst: "Сцена, которая раскрывает поворот.",
    }),
  );
  assert.ok(!open.includes("откроется на уровне"), "an open door must not warn about a raise that is not happening");
});
