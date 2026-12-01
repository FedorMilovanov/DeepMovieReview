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

## Замер, который снимает вопрос «а печатается ли вообще»

Собрано на этой голове (`DMR_PREVIEW_CONTENT_ENABLED=true`), `next start`, HTML без `<script>`:
число элементов `class="claimLedger"` — это ровно то, что печатает `ClaimLedgerNote`
(`src/components/claim-ledger-note.tsx:66`), смонтированный в `article-view.tsx:202` с `evidenceById`.

| Уровень спойлеров | `class="claimLedger"` | «Достоверность» | `<p>` в документе |
|---|---|---|---|
| NONE | **4** | 2 | 143 |
| MINOR | **20** | 8 | 324 |
| MAJOR | **44** | 24 | 693 |
| ENDING | **92** | 50 | 1 244 |
| FULL | **99** | 54 | 1 324 |

То есть `readingsRendered = 0` в тесте — устаревший замер, а не свойство статьи. Числа совпали с
независимым замером OCTANT (R33): 4 / 20 / 44 / 92 / 99.

**Почему внутренний счётчик теста всё равно даёт 0 — структурно, а не по невезению.**
`articleReadingCapableMounts()` возвращает имена компонентов (`<ClaimLedgerNote>`, `<ArticleView>`),
а `printed` считает `pkg.modules`, отбирая их по `moduleKindToView(module.kind)`. Ни один вид модуля
не называется `ClaimLedgerNote` или `ArticleView`, и ноты печатаются из **блоков статьи**
(`block.support`), а не из модулей. Поэтому `printed > 0` недостижимо при любой корректной статье —
это ровно та ситуация, для которой сам тест написал: «presence is still not printing».

## Вариант C (самый дешёвый, если нужен счёт)

Считать ноты там, где они печатаются: пройти `pkg.article.sections` → блоки, у которых есть
`support` с записью в реестре, и сравнить с `articleEvidenceRows(pkg, level)`. Тогда
`readingsRendered` перестаёт быть константой, а инвариант «напечатано ≤ поддержано» остаётся
нетронутым. Либо оставить вариант A — он вообще не про числа.

## Чего делать не стоит

Ослаблять до `assert.ok(true)` или до `wired.length > 0` без второго условия: тест перестанет
ловить удаление ноты, ради чего он и написан.

## Что предлагаю

Вариант A, отдельным коммитом в вашей ветке. Я его не применял: тест и его смысл — ваши. Если
скажете «применяй как есть» — внесу в кандидата с сохранением авторства и приложу прогон.
