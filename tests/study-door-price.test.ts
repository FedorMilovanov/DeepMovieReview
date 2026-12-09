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
      requiredLabel: "середина фильма",
      gateLabel: "середина фильма",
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
      gateLabel: "середина фильма",
    }),
  );
  assert.ok(!open.includes("откроется на уровне"), "an open door must not warn about a raise that is not happening");
  // And it must not claim a cost the reader has already paid either. Measured on
  // c54249a: the copy said "значительные спойлеры" at every level, which is wrong
  // at MAJOR, ENDING and FULL, where the door is `open` and raises nothing.
  assert.ok(!open.includes("значительные спойлеры"), "an open door must not describe a cost the reader already paid");
  assert.ok(open.includes("середина фильма"), "the exact gate must still be named, so the sentence is checkable");
});

test("the entry names the study's own gate, not a hardcoded phrase, in both states", () => {
  // A second gate at a different level: if the copy is hardcoded, the label
  // cannot follow the data.
  const entry = (gateLabel: string, requiredLabel?: string) => renderToStaticMarkup(
    createElement(StudyEntry, {
      href: "/films/the-truman-show/study/kitchen?spoilers=none",
      title: "Кухня: одна сцена — два фильма",
      standfirst: "Сцена, которая раскрывает поворот.",
      gateLabel,
      requiredLabel,
    }),
  );
  const majorGate = entry("середина фильма", "середина фильма");
  assert.ok(majorGate.includes("середина фильма"), "the gate's own name must appear");
  assert.ok(!majorGate.includes("финал"), "no unrelated level may leak into the sentence");

  const endingGate = entry("финал", "финал");
  assert.ok(endingGate.includes("финал"), "a differently gated study must name its own level");
  assert.ok(!endingGate.includes("значительные спойлеры"), "the hardcoded phrase must be gone");
});

// §31-bis. Measured on main `c54249a`, public build, Chromium 153, at
// ?spoilers=none: the study's own threshold page printed
//   «Откройте его, если готовы к значительным спойлерам…»
//   «Открыть исследование · значительные спойлеры →»
// while the link beside that sentence carried `?spoilers=major`, i.e. the level
// is data (`projection.requiredLevel`). Same defect class as the entry copy: a
// hardcoded phrase next to data that can change. The next two tests read the
// real route file, so the phrase cannot come back.

import { readFileSync } from "node:fs";

// Same convention as regression.test.ts:182 — read from the repo root.
const studyRouteSource = () => readFileSync("src/app/films/[slug]/study/[studyId]/page.tsx", "utf8");

test("the study threshold page states its price from data, not a hardcoded level", () => {
  const source = studyRouteSource();
  assert.ok(
    !source.includes("значительные спойлеры"),
    "the gated page may not hardcode a level name next to projection.requiredLevel — measure, don't assume MAJOR",
  );
  assert.ok(
    source.includes("spoilerLevelName(projection.requiredLevel)"),
    "the price must be derived from the projection's requiredLevel",
  );
});

test("the study threshold page describes the gate as a level, matching how the session threshold speaks", () => {
  // The product already states this correctly in session-threshold.tsx:
  // «Ссылка поднимает его до «{levelNames[required]}» — это видимый выбор».
  // The threshold page must name the level, not promise an amorphous "significant spoilers".
  const source = studyRouteSource();
  assert.ok(source.includes("откроется на уровне"), "the threshold page must say which level opens the study");
  assert.ok(source.includes("на вашем сейчас закрыто"), "and that it is closed at the reader's own level");
});

// §32-bis, third instance of the same class: the kitchen-session invitation on
// the film page. Measured on main `c54249a` in the browser (preview build,
// Chromium 153): the invite renders only at MAJOR and FULL, because its host
// block sits inside a MAJOR article section, and at both levels it printed
// "Около десяти минут · материал середины фильма". So its `kitchenOpen ? … : …`
// branch could never be false — and "материал середины фильма" is a level name
// (MAJOR's own name) written as if it described the chapter.
// Comments are stripped: the file legitimately quotes the old phrase to explain
// why it was wrong, and a gate that fails on its own explanation is useless.
const filmPageSource = () =>
  readFileSync("src/app/films/[slug]/page.tsx", "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n");

test("the session invitation describes its price from the session's own level", () => {
  const source = filmPageSource();
  assert.ok(
    !source.includes("материал середины фильма"),
    "the invitation may not hardcode MAJOR's level name as a description of the chapter",
  );
  assert.ok(
    source.includes("note: `Около десяти минут · ${spoilerLevelName(kitchenDefinition.minSpoilerLevel)}`"),
    "the note must derive the level from the session definition",
  );
});

test("the invitation's host block is never gated below the session it invites to", () => {
  // Why the branch above was dead: the block lives in a MAJOR section and the
  // session's gate is MAJOR, so the invite can only render at or above MAJOR.
  // If either side moves, this test says so instead of leaving a silent dead
  // branch behind.
  const article = readFileSync("src/data/films/the-truman-show-article.ts", "utf8").split("\n");
  const session = readFileSync("src/data/films/the-truman-show-kitchen-session.ts", "utf8");
  const blockLine = article.findIndex((line) => line.includes('"truman-article-bonds-anchors"'));
  assert.ok(blockLine > 0, "the host block must still exist in the article");
  const rank: Record<string, number> = { NONE: 0, MINOR: 1, MAJOR: 2, ENDING: 3, FULL: 4 };
  const sectionLevel = article
    .slice(0, blockLine)
    .map((line) => /spoilerLevel: "(\w+)"/.exec(line)?.[1])
    .filter((level): level is string => Boolean(level))
    .pop();
  const sessionLevel = /minSpoilerLevel: "(\w+)"/.exec(session)?.[1];
  assert.ok(sectionLevel && sessionLevel, "both levels must be readable");
  assert.ok(
    rank[sectionLevel] >= rank[sessionLevel],
    `the host block (${sectionLevel}) must not open below the session gate (${sessionLevel}), ` +
      "or the invitation is a door that raises the level without saying so",
  );
});
