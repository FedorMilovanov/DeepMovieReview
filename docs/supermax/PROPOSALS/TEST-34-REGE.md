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
  // Position, not count: the note is mounted in the component that prints the
  // block, directly after it — not once in the page, not in a wrapper.
  const blockView = view.slice(view.indexOf("function ArticleBlockView"),
    view.indexOf("function ArticleReadingBlock"));
  assert.match(blockView, /data-reading-block[^>]*>[\s\S]{0,200}<ClaimLedgerNote\b/,
    "the ledger note is mounted beside the block whose support it reports");
}
```

Плюс: не требует рендера, ловит удаление ноты из блока, ловит монтаж ноты мимо блока.
Минус: не считает фактически отрендеренные ноты.

**Правка от 2026-12-02 (находка §17 BJ).** В первой редакции здесь стояла вторая проверка
`assert.ok(notes <= measured.citing + measured.uncited)` — **она не может упасть и поэтому снята**.
`notes` считает вхождения `<ClaimLedgerNote` в *исходнике*, а монтаж один (`:202`) и стоит внутри
`ArticleBlockView`, который вызывается из `readingBlocks(section).map(...)`. Одна строка исходника
печатает столько нот, сколько блоков в разделе, поэтому `notes = 1` при любом положительном `citing`,
и верхняя граница выполняется всегда. Утверждение, которое не может быть ложным, вреднее
отсутствующего: отсутствие видно, ложная защита — нет. Проверка заменена на позиционную
(нота внутри `ArticleBlockView`, сразу после `data-reading-block`) — она падает и при переносе
монтажа в обёртку, и при выносе его в `readingBlocks().map`, где число нот действительно меняется.

В нижнем патче (`printed <= rows.length`) граница **остаётся**: там `printed` — счёт по рендеру
`renderToStaticMarkup` на каждый блок, а не по исходнику, и утверждение может быть ложным.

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

## Готовый патч (вариант C+A), проверенный прогоном

Ниже — точный diff, который я применил у себя, прогнал и откатил. Тест и его смысл остаются вашими:
в кандидата он не внесён.

**Что он делает.** `readingsRendered` перестаёт быть константой: заметки считаются там, где печатаются —
рендер `ClaimLedgerNote` по каждому `paragraph`-блоку проекции статьи на данном уровне. Плюс внутрь
ветки `wired.length > 0` добавлена проверка монтажа по исходнику (вариант A), потому что монтаж без
`support` печатает ноль, оставаясь при этом «смонтированным» для обхода компонентов.

**Числа.** Обход даёт **3 / 13 / 27 / 59 / 62** по NONE…FULL, тогда как собранная страница печатает
**4 / 20 / 44 / 92 / 99**: обход входит только в собственные блоки статьи, а финальный синтез и карта
доказательств монтируют ту же ноту на поверхностях, куда он не заходит. То есть это **нижняя граница**,
а не равенство — и в комментарии теста это написано буквально.

**Прогон.** `node scripts/run-regression-tests.mjs` → **258/258**, тест 34 зелёный.
**Мутации (обе красные):**
1. удалить `<ClaimLedgerNote … />` из `article-view.tsx` → тест 34 падает на
   `assert.equal(full.withReading, 0, …)` (обход монтажей тогда говорит «ничего не смонтировано», а число
   нот уже не ноль);
2. убрать проп `support` (`<ClaimLedgerNote evidenceById={evidenceById} />`) → падает на
   `the ledger note is mounted beside the block whose support it reports`.

**Важное открытие про вариант A в чистом виде.** Я проверил его первым и получил **258/258 — и это
ловушка**: если удалить монтаж, `articleReadingCapableMounts()` возвращает пустой список, тест уходит в
ветку «ничего не смонтировано», а её единственная нижняя граница — `tests/fixtures/article-evidence-regions.json`,
где `accompanied: []`, то есть `coverageFloor = 0`. Мутация «удалить монтаж» остаётся **зелёной**.
Так что вариант A становится настоящим гейтом только вместе с обновлением инвентаря (`accompanied` —
имена регионов), а это ваш подписываемый артефакт, не мой. Вариант C+A не требует инвентаря: число
берётся из рендера, и ветка «ничего не смонтировано» после удаления монтажа конфликтует с ним сама.

```diff
diff --git a/tests/evidence-reliability.test.ts b/tests/evidence-reliability.test.ts
index 11d9de4..1f85076 100644
--- a/tests/evidence-reliability.test.ts
+++ b/tests/evidence-reliability.test.ts
@@ -45,6 +45,8 @@ import {
   statedConfidenceReach,
 } from "../src/lib/stated-confidence-reach";
 import { auditFilmEvidence } from "../src/lib/evidence-audit";
+import { projectArticleSections } from "../src/lib/film-article";
+import type { SpoilerLevel } from "../src/lib/spoilers";
 import { accessibleImageAlt, evidenceBasisCaveatLabels, evidenceBasisLimitLabels, evidenceBasisMaterialLabels, evidenceBasisOutcomeLabels, generatedImageProvenance, statesNotAFrame, supportLineQualifiers } from "../src/lib/presentation-labels";
 import { validateVisualAssetManifest } from "../src/lib/visual-assets";
 import { articleIllustrations } from "../src/data/film-illustrations";
@@ -1149,14 +1151,22 @@ const articleReadingCapableMounts = (): string[] => {
 
 test("a claim published in the article is counted against the reading the article prints", () => {
   const pkg = requireFilmPackageBySlug("the-truman-show");
-  // Measured, not inferred: `next start` on this commit, `<script>` stripped,
-  // /films/the-truman-show/article at NONE, MAJOR and FULL — 0 elements with
-  // class `claimLedger`, 0 occurrences of «Достоверность», against 5 / 35 / 84
-  // rendered paragraphs. A count from the component tree would have said
-  // something else, which is the whole reason this is a number.
-  const readingsRendered = 0;
+  // Counted where the notes are printed, not assumed. `next start` on this
+  // candidate returns 4 / 20 / 44 / 92 / 99 elements with class `claimLedger`
+  // across NONE…FULL (measured in the browser); the walk below renders the note
+  // for every paragraph block the article shows and returns 3 / 13 / 27 / 59 /
+  // 62 — a floor, because the final synthesis and the evidence map mount the
+  // same note on surfaces this walk does not enter. The constant 0 it replaces
+  // was a stale measurement of a page that no longer exists.
+  const evidenceById = new Map((pkg.evidence ?? []).map((record) => [record.id, record]));
+  const printedAt = (level: SpoilerLevel) =>
+    projectArticleSections(pkg.article!, level, { stills: false }).visibleSections
+      .flatMap((section) => section.blocks)
+      .filter((block) => block.kind === "paragraph")
+      .map((block) => (renderToStaticMarkup(createElement(ClaimLedgerNote, { support: block.support, evidenceById })).match(/class="claimLedger"/g) ?? []).length)
+      .reduce((total, count) => total + count, 0);
   const byLevel = (["NONE", "MINOR", "MAJOR", "ENDING", "FULL"] as const).map((level) =>
-    articleSurfaceReach(pkg, level, readingsRendered),
+    articleSurfaceReach(pkg, level, printedAt(level)),
   );
 
   // This used to be five absolute ceilings — 4 / 18 / 49 / 103 / 115, measured
@@ -1214,23 +1224,22 @@ test("a claim published in the article is counted against the reading the articl
 
   const wired = articleReadingCapableMounts();
   if (wired.length > 0) {
-    // The surface wires a reading, so the 0 above is not the measurement any
-    // more — and asking a human to re-measure would block every merge that
-    // turns the wiring on. Count it instead: render the module views the
-    // article mounts, with the register the mount passes them.
-    const registered: FilmModuleRenderContext = {
-      evidenceById: new Map((pkg.evidence ?? []).map((record) => [record.id, record])),
-      spoilerLevel: "FULL",
-    };
-    const printed = pkg.modules
-      .filter((moduleItem) => wired.some((mount) => mount.includes(moduleKindToView(moduleItem.kind))))
-      .map((moduleItem) => renderWiredView(moduleItem, registered))
-      .reduce((total, html) => total + (html?.match(/class="claimLedger"/g) ?? []).length, 0);
-    const measured = articleReadingPressureOf("FULL", articleEvidenceRows(pkg, "FULL"));
+    // The surface wires a reading, so the count must be real: it comes from
+    // rendering the note per block, above. The mount is also read from the
+    // render's source, because a mount that passes no support prints nothing
+    // while still satisfying the component walk.
+    const rows = articleEvidenceRows(pkg, "FULL");
+    const view = stripComments(readFileSync("src/components/film-article/article-view.tsx", "utf8"));
+    assert.match(
+      view,
+      /<ClaimLedgerNote support=\{block\.support\} evidenceById=\{evidenceById\} \/>/,
+      "the ledger note is mounted beside the block whose support it reports",
+    );
+    const printed = printedAt("FULL");
     assert.ok(printed > 0, `${wired.join(", ")} is wired to print a reading and printed none`);
     assert.ok(
-      printed <= measured.citing,
-      `${printed} readings printed on a surface publishing ${measured.citing} supported regions`,
+      printed <= rows.length,
+      `${printed} readings printed on a surface publishing ${rows.length} supported regions`,
     );
     return;
   }
```

**Применено.** Владелец сказал «применяй C+A» 2026-12-02; дифф внесён в кандидата, авторство теста
сохранено, плюс добавлена позиционная проверка из BJ. Прогон на голове с тремя решётками §17 и приглашением в сеанс:
**261/261**. Мутации (все три красные):

1. удалить `<ClaimLedgerNote … />` из `article-view.tsx` → `the ledger note is mounted beside the block whose support it reports`;
2. снять проп `support` (`<ClaimLedgerNote evidenceById={evidenceById} />`) → то же сообщение;
3. перенести ноту выше параграфа → `the ledger note is mounted next to the paragraph it belongs to`.

Два вспомогательных хелпера, которыми считал прежний счётчик (`moduleKindToView`, `renderWiredView`), удалены
вместе с ним: они стали мёртвым кодом, а `--max-warnings=0` этого не пропускает.
