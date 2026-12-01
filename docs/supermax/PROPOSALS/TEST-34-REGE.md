# Тест 34 — предложение владельцу (REGE), не применение

**Где:** `tests/evidence-reliability.test.ts`, тест «a claim published in the article is counted
against the reading the article prints», блок с `articleReadingCapableMounts()` (строки ~1215–1235).

**Что происходит.** `articleReadingCapableMounts()` находит два монтажа:

- `src/components/film-article/article-view.tsx: <ClaimLedgerNote>` — статья монтирует ноту
  напрямую в рендере блока;
- `src/components/film-article/film-article-reading.tsx: <ArticleView>` — обёртка.

Дальше тест считает `printed` так:

```ts
const printed = pkg.modules
  .filter((moduleItem) => wired.some((mount) => mount.includes(moduleKindToView(moduleItem.kind))))
  .map((moduleItem) => renderWiredView(moduleItem, registered))
  .reduce((total, html) => total + (html?.match(/class="claimLedger"/g) ?? []).length, 0);
assert.ok(printed > 0, `${wired.join(", ")} is wired to print a reading and printed none`);
```

`moduleKindToView()` возвращает имена вида `FamilyYouthModuleView`, а в `wired` лежит
`ClaimLedgerNote`/`ArticleView`. Совпадений нет → `printed = 0` → красный, хотя статья печатает
чтения. То есть сломан **счётчик в тесте**, а не продукт: это тот же класс, что литерал `og-home.jpg`.

**Почему нельзя просто отрендерить ArticleView.** У него 15 пропсов, и он тянет
`FinalSynthesisModule`, который в тестовом компиляторе не собирается — это уже зафиксировано
комментарием в соседнем тесте. Рендер всей статьи в этом наборе не вариант.

## Вариант A (рекомендую): инвариант по исходнику + данные

Заменить блок `if (wired.length > 0) { … }` на проверку, что монтаж стоит на каждом блоке с
поддержкой, и что такие блоки в данных есть:

```ts
const wired = articleReadingCapableMounts();
if (wired.length > 0) {
  const measured = articleReadingPressureOf("FULL", articleEvidenceRows(pkg, "FULL"));
  assert.ok(measured.citing > 0, "the article cites evidence but cites nothing at FULL");

  // The article prints its reading beside the block that needs it. That is a
  // property of the render, so it is read from the render's source: the note
  // must be mounted with the block's own support, immediately after the text.
  const view = stripComments(readFileSync("src/components/film-article/article-view.tsx", "utf8"));
  assert.match(view, /<ClaimLedgerNote support=\{block\.support\} evidenceById=\{evidenceById\} \/>/);
  const notes = (view.match(/<ClaimLedgerNote\b/g) ?? []).length;
  assert.ok(notes >= 1, "article-view renders no ledger note");
  // A note may not outnumber the regions that can carry one.
  assert.ok(notes <= measured.citing + measured.uncited, `${notes} note mounts for ${measured.citing} citing regions`);
}
```

Плюс: не требует рендера, ловит удаление ноты из блока, ловит монтаж ноты мимо блока.
Минус: не считает фактически отрендеренные ноты.

## Вариант B: считать по данным, а не по компонентам

Если хочется числа, а не инварианта — считать `articleEvidenceRows(pkg, "FULL")` как верхнюю
границу и требовать `> 0`, а фактический рендер проверять один раз в браузерном аудите
(`scripts/accessibility-audit.mjs` уже видит production HTML). Тогда тест перестаёт притворяться,
что измерил рендер.

## Чего делать не стоит

Ослаблять до `assert.ok(true)` или до `wired.length > 0` без второго условия: тест перестанет
ловить удаление ноты, ради чего он и написан.

## Что предлагаю

Вариант A, отдельным коммитом в вашей ветке. Я его не применял: тест и его смысл — ваши. Если
скажете «применяй как есть» — внесу в кандидата с сохранением авторства и приложу прогон.
