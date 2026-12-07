# PR #160 — точечный runtime-аудит точной головы

**Репозиторий:** `FedorMilovanov/DeepMovieReview`

**PR:** [#160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160)

**Base:** `main` / `4fc661bfb564318bee37c0df771a5e32c9069dd6`

**Проверяемая голова:** [`34daf42a174e0e5bccaf9e90be41262a026207b6`](https://github.com/FedorMilovanov/DeepMovieReview/commit/34daf42a174e0e5bccaf9e90be41262a026207b6), ветка PR `arena/79915da1-deepmoviereview`

**Дата снимка PR/CI:** 2026-12-06 UTC (`pr160-refs.json`, `pr160-checks.json`)

**Рабочая ветка этого аудита:** `arena/137d576f-deepmoviereview`; PR #160 и его ветка не изменялись.

## Вывод

На точной голове PR воспроизводятся три проблемы взаимодействия/жизненного цикла:

1. **Сигнал Save-Data игнорируется для видео первого экрана.** При `navigator.connection.saveData === true` и `effectiveType === "2g"` Chromium всё равно получил три полных MP4-ответа — **9 207 094 байта суммарно**. Это локальный Chromium-прогон с внедрённым Network Information API, не тест реального оператора/устройства.
2. **Отмена начального якорного удержания не отключает `MutationObserver`.** Пробник подтвердил вызов `stop()` после пользовательского колеса, удаление всех пяти соответствующих window-listeners и callback того же observer после последующей DOM-мутации. Наблюдатель остаётся привязан к `body` до размонтирования компонента. Наличие лишнего callback доказано; пользовательское замедление или значимый расход CPU **не измерялись**.
3. **Гидратация перехватывает уже установленный клавиатурой фокус.** В сценарии с задержкой JS и тремя нажатиями Tab активным до гидратации стал нативный `SUMMARY` («Таймкод и основание»); после гидратации `HashTarget` переместил фокус на родительский `SECTION#truman-article-bonds` с `tabindex=-1`. Это подтверждённое изменение `activeElement` после пользовательского ввода, хотя прокрутка к секции остаётся правильно выровненной.

Контрольный сценарий прямого deep link **без ввода пользователя** прошёл на кандидате: после гидратации фокус на `#truman-article-bonds`, ошибка положения относительно CSS scroll offset — `0.25125 px` при допуске `2 px`. Проверки focus candidate-only: базовая страница по каноническому URL не содержит этот article anchor, поэтому A/B-вывода нет.

У HTML маршрута `?spoilers=full` gzip-оценка локального повторного сжатия выросла с **175 043 B** на baseline до **292 212 B** на кандидате (`+117 169 B`, около `+67%`). Это **сигнал для бюджетного/performance follow-up, не доказанный дефект**: страницы содержат разный объём и набор контента, репозиторный предел для данного HTML-маршрута не найден, фактические wire bytes и LCP здесь не измерялись.

**PR не готов к признанию merge-ready:** exact-head CI показывает `Native iOS Safari` и `Rendered contrast (webkit)` как `FAILURE`; общий merge state — `UNSTABLE`. Полученные через GitHub check-run annotations уточняют, но не закрывают причины: iOS annotations содержат `spawnSync xcrun ETIMEDOUT` в независимом XCTest cleanup и в захвате снимка Simulator; это инфраструктурно-диагностические ошибки, но без полных логов нельзя доказать, что до них не было другой первичной ошибки. WebKit упал на предусловии измерителя: sampled Background PNG имел alpha `254`, тогда как `contrast-pixels.mjs:33` требует `255`; ratio для этого tile не был измерен. Сама `contrast-pixels.mjs` побайтно совпадает с baseline, но почему WebKit-снимок отдал `254` — не установлено. Полные Actions logs/artifacts недоступны (EOF); сохранены сами annotations в `failure-annotations.json`. Ни один результат не превращается в PASS или в доказательство продуктового контраст-дефекта. Локальный Chromium-прогон не заменяет нативный iOS/WebKit.

## Подтверждённые runtime-наблюдения

### 1. Видео вопреки Save-Data

Проба установила `saveData: true`, `effectiveType: "2g"`, затем зафиксировала такие ответы браузера:

| Ресурс | Статус | Тело ответа | Content-Range |
|---|---:|---:|---|
| `kling-hypnotic-motion.mp4` | 206 | 1 757 847 B | `bytes 0-1757846/1757847` |
| `truman-show-motion.mp4` | 206 | 4 547 607 B | `bytes 0-4547606/4547607` |
| `cinematic-nocturnal-light.mp4` | 206 | 2 901 640 B | `bytes 0-2901639/2901640` |
| **Итого** |  | **9 207 094 B** | полные диапазоны всех трёх файлов |

В кандидатских `src/components/home/observatory-hero.tsx:24–27, 61–62` движение определяется гидратацией, reduced motion, Lite mode, forced colors и видимостью; `src/components/home/cover-reel.tsx:8–11, 28–29` заявляет, что Save-Data читатели остаются на постере, но условие передачи `playing` проверяет только motion и IntersectionObserver. В этих путях нет чтения Save-Data/effectiveType; положительный сигнал, внедрённый в Chromium, не препятствует прикреплению media source.

**Рекомендуемое исправление для автора PR:** подать data-saver state в единый quality decision до включения обоих циклов и не прикреплять `src` видео при активном ограничении данных; оставить статические постеры. Регрессионное условие уже есть в harness: ноль MP4-запросов (и, следовательно, ноль response-body bytes) при активном Save-Data.

### 2. Observer остаётся активным после пользовательской отмены

В кандидатском `src/components/reader-initial-anchor.tsx:59–66` `stop()` отменяет RAF, восстанавливает scroll behavior и удаляет listeners; он не вызывает `mutations.disconnect()`. В `:137–140` отключение есть только в cleanup при размонтировании эффекта.

Браузерная инструментализация установила, что `stop()` действительно был вызван (удалены `wheel`, `touchstart`, `pointerdown`, `keydown`, `hashchange`). После этого пробник добавил один DOM-узел в `body`; счётчики observer изменились `callbacks: 2 → 3`, `records: 10 → 11`, `disconnects: 0`. Это подтверждает lifecycle/cleanup gap, но не измеряет его долгосрочную стоимость.

**Рекомендуемое исправление для автора PR:** сделать отключение observer частью идемпотентного пути `stop()`, сохранив безопасный cleanup при размонтировании; оставить проверку callback-after-stop.

### 3. Автофокус меняется после клавиатурного ввода во время гидратации

Candidate-only проба задержала загрузку JS на `1 200 ms`, затем пользователь трижды нажал Tab до гидратации. До гидратации активным был фокусируемый `<summary>` с текстом «Таймкод и основание» внутри целевой секции. После гидратации активным стал родительский `SECTION#truman-article-bonds`; его можно фокусировать программно, но он не является обычной Tab-целью. Положение секции при этом осталось корректным (`0.25125 px` от расчётной линии).

Причина видна в кандидатском `src/components/hash-target.tsx:10–22`: эффект безусловно вызывает `focusTarget()` при монтировании и фокусирует fragment target, если тот ещё не `document.activeElement`. Обработчик `keydown` в `ReaderInitialAnchor` (`src/components/reader-initial-anchor.tsx:57–66`) останавливает отложенную прокрутку, но не сообщает `HashTarget`, что читатель уже взаимодействовал с документом. Это подтверждённый focus override в Chromium, не доказательство поведения VoiceOver/Safari.

**Рекомендуемое исправление для автора PR:** сохранять первоначальный перевод фокуса при отсутствии взаимодействия, но пропускать отложенный autofocus после пользовательского ввода; регрессия должна подтвердить, что активный `<summary>` остаётся активным после гидратации.

## WebKit contrast: что отличает кандидата на упавшем tile (гипотеза, не проверка)

Падение `Rendered contrast (webkit)` локализовано annotation как `webkit-390-0 /` — первый tile главной страницы при ширине 390, то есть новый hero. Измеритель (`scripts/lib/contrast-pixels.mjs:33`) требует alpha `255` у каждого пикселя фонового PNG, и в WebKit один пиксель дал `254`. Локально WebKit недоступен, поэтому воспроизвести нельзя; ниже только то, что видно в diff base→candidate для этого экрана:

- На base главная не содержала `<video>` и `mix-blend-mode` в home-стилях. Candidate добавляет `.heroGrain { opacity:.05; mix-blend-mode:overlay }` поверх hero (`src/styles/home/observatory.css:31`, `observatory-hero.tsx:70`), два наложенных `<video>` с кроссфейдом по `opacity` (`seamless-loop.tsx`, `.heroDepthVideo` 0→1 за `.8s`) и `.heroScene` с `opacity` transition. Контейнер при этом имеет `isolation:isolate` и непрозрачный `background:#141414`.
- Chromium и Firefox на том же tile прошли; `contrast-pixels.mjs` побайтно совпадает с base. Следовательно, отличие — в том, как WebKit композитит именно этот новый слой, а не в измерителе.

Это **гипотеза о месте**, не установленная причина: нужен WebKit-прогон с поочерёдным отключением `.heroGrain` blend и видео-слоёв (или сам артефакт PNG из Actions, который недоступен — EOF). Для автора PR разумный первый шаг — повторить job с `mix-blend-mode` снятым под измерителем и посмотреть, уйдёт ли `254`.

## Измерения, которые не следует переинтерпретировать

- HTTP harness декодирует тело через `fetch`, отдельно фиксирует `Content-Encoding: gzip`, затем считает размер `gzipSync` локально. Поле `gzipBytes` — **оценка повторного сжатия**, не точный размер байтов на проводе.
- Для одинакового канонического URL `...?spoilers=full`: baseline — `1 563 641 B` декодированного HTML / `175 043 B` локальной gzip-оценки; candidate — `2 330 726 B` / `292 212 B`. Само различие не доказывает регрессию: контент и шаблоны изменены; LCP и серверный wire-byte budget не исследовались.
- На `/films/the-truman-show/article?spoilers=full` baseline отдаёт 200, а candidate — 308 на `/films/the-truman-show?spoilers=full`. Эти ответы и DOM неэквивалентны; сравнивать их размеры как одного маршрута нельзя. Редирект сам по себе не объявляется дефектом.
- Focus-проверка проводится только на candidate: baseline canonical route не отрисовывает целевой article anchor. Внутри candidate отдельно проверены прямой вход без взаимодействия и keyboard interruption; это не A/B-сравнение с baseline.
- Save-Data API внедрён только в Chromium; это не Safari, не физическое iOS-устройство и не сотовая сеть. Полные локальные media response bodies — точное наблюдение данного прогона, а не оценка реального carrier transfer.

## Перепроверка отчёта о заявленной уверенности

Повторено на detached checkout точного candidate `34daf42a174e0e5bccaf9e90be41262a026207b6`; его файлы не менялись. Команды: `node scripts/evidence-confidence-report.mjs`, `node scripts/evidence-confidence-report.mjs --json` и `node scripts/evidence-confidence-report.mjs --strict`. Сырые JSON-результаты сохранены в `evidence-confidence-report.json`, сверка вывода с рендером — в `evidence-confidence-surface.json`.

| Package | Status | Claims | Результат | Реестр |
|---|---|---:|---|---|
| `the-truman-show` | published | 44 | 43 overstated, 1 agrees; 25 HIGH→LOW, 15 HIGH→MEDIUM, 3 MEDIUM→LOW | 53/53 с basis; 0 basis findings, 0 dangling, 0 uncited по обходу пакета |
| `the-fast-and-the-furious` | draft | 44 | 44 ungradable | 0/32 с basis; 2 uncited |
| `pilot-film` | fixture | 17 | 17 ungradable | 0/6 с basis |
| `second-fixture` | fixture | 1 | 1 ungradable | нет реестра |

Число 43 воспроизводится по **внутреннему правилу самого candidate** (минимальная опора, штраф за неподписанную проверку, LOW-ceiling для approximate anchor) и уже описано в `docs/73`; это не независимая проверка истинности кинокритических утверждений. Для опубликованного фильма новых противоречий review-basis скрипт не нашёл: `basisFindings=[]`, все 53 записи имеют basis. Fixture и draft-результаты не являются опубликованными дефектами.

### Новый воспроизводимый дефект самого отчёта: нулевое число readings на статье

Человеческий отчёт утверждает, что на article surface все **119/119** citing regions лишены reading, а на каждом spoiler level число `unaccompanied` равно числу поддержанных регионов. Это значение не измерено: в `scripts/evidence-confidence-report.mjs:150` захардкожено `articleReadingsRendered = 0`, хотя комментарий ссылается на тест, который якобы удерживает ноль.

На точной голове кандидатский `ArticleBlockView` уже монтирует `<ClaimLedgerNote support={block.support} evidenceById={evidenceById} />` после абзаца (`src/components/film-article/article-view.tsx:201–202`), а `ClaimLedgerNote` выводит вычисленную оценку, например `проверки дают: низкая` (`src/components/claim-ledger-note.tsx:65–73`). Текущий `tests/evidence-reliability.test.ts:1138–1155` сам рендерит этот компонент по видимым paragraph-блокам. Его прогон на candidate прошёл: **25/25 PASS** (`node node_modules/@typescript/native/bin/tsc -p tsconfig.tests.json`, затем `node --require ./scripts/test-path-alias.cjs --test .test-build/tests/evidence-reliability.test.js`). Независимый SSR-повтор той же процедуры дал:

| Уровень | Citing regions | Reading у paragraph-блоков | Unaccompanied в paragraph-only подсчёте | Что печатает отчёт как unaccompanied |
|---|---:|---:|---:|---:|
| NONE | 6 | 3 | 3 | 6 |
| MINOR | 21 | 13 | 8 | 21 |
| MAJOR | 53 | 27 | 26 | 53 |
| ENDING | 107 | 59 | 48 | 107 |
| FULL | 119 | 62 | 57 | 119 |

Последний столбец ложен: на FULL уже воспроизводятся 62 readings рядом с абзацами. Кандидатский тест называет 62 нижней границей полного page render, поскольку дополнительные компоненты также печатают notes; поэтому 57 — результат именно paragraph-only подсчёта, а не заявление о каждом HTML-узле маршрута. Вывод «0 на статье» опровергнут в любом случае. `--strict` завершился кодом **0** и не проверяет это число.

Это **дефект audit/report-кода**, не доказательство дефекта контента фильма. При этом видимое поведение candidate расходится с более ранним редакционным ответом в `docs/73` («статья не несёт grades» и 0 readings). Комментарий [7258619791 в issue #152](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7258619791) уточняет: статья — основная читательская поверхность, но это само по себе не выполняет требование оговорки рядом с тезисом; владелец не выбирал ни открытие всего досье, ни оценки в прозе статьи и запросил контракт MAX1/SUPER «без баллов». Текущие тесты тоже называют решение о neutral notes открытым. Следовательно, вывод производной оценки в статье подтверждён и конфликтует с ранее зафиксированной границей «reader без баллов»; считать это окончательно adjudicated продуктовым дефектом до решения владельца editorial contract преждевременно.

### Дополнительные расхождения с документацией candidate

Числа теперь сверены по областям пакета. В сохранённом JSON точной головы отчёт насчитывает **248** ungraded statements (179 LOW, 68 MEDIUM, 1 unreadable); `docs/73` приводит прежние **194** (131 LOW, 62 MEDIUM, 1 unreadable) и article inventory 4/18/49/103/115. На текущей голове дерево отчёта разбивается так:

| Корень `FilmPackage` | Текущий отчёт | Основание расхождения с `docs/73` |
|---|---:|---|
| `article` | 119 | Было 115; четыре добавленных ID: `truman-article-method-1`, `truman-article-method-2`, `truman-article-machine-5`, `truman-article-duel-promise-ethics` (нет удалённых; test inventory и отчёт дают 115 → 119). |
| `modules` | 59 | Без изменения: 15 relationship events, 15 decision facts/goods, 12 character profiles, 9 story beats, 4 autopsy anchors и 4 прочих module-level citation rows (то, что `docs/73` называет «scattering of module summaries»). |
| `scenes` | 24 | Было 6: исходные шесть spotlight readings плюс ещё по шесть для трёх сцен — `paranoia`, `mococoa`, `final-act` (`src/data/films/the-truman-show-canonical.ts:140–225, 263`). Итого +18. |
| `investigation` | 32 | Это package-wide citation-bearing act/counterpoint/mechanic nodes, добавленные в canonical `FilmPackage` (`the-truman-show-canonical.ts:15, 288`). DIVE visibility не равна этому полному числу; уточнение ниже. |
| `comparison` | 14 | Без изменения. |
| **Всего** | **248** | Старые 194 + 4 article + 18 scene + 32 investigation = **248**. |

Итак, расхождение **194 → 248 (ровно +54)** объясняется добавленными данными и сменой области пакета, а не ошибкой арифметики текущего total. Это **устаревшая документация candidate**, не новый дефект отчёта. `docs/73` также приводит старые уровневые article counts 4/18/49/103/115; текущие 6/21/53/107/119 отличаются ровно четырьмя названными регионами. Эти числа не включают чтения рядом с прозой: ошибка `articleReadingsRendered = 0` рассмотрена отдельно выше.

### DIVE: пакетная цитата не равна видимой карточке

Число **32** — результат рекурсивного обхода всего `FilmPackage`; это не число отдельных читательских цитат на любом одном spoiler level. На точной голове сопоставил эти строки с `projectFilmInvestigation` и `visibleActs`:

| Уровень | Доступно актов | Citation-bearing nodes в доступных актах | В том числе: act-pool rows + вложенные rows |
|---|---:|---:|---:|
| NONE | 1 | 9 | 1 + 8 |
| MINOR | 2 | 15 | 2 + 13 |
| MAJOR | 3 | 18 | 3 + 15 |
| ENDING | 5 | 29 | 5 + 24 |
| FULL | 6 | 32 | 6 + 26 |

В каждом из шести корневых `investigation.acts[i]` находится общий `evidenceIds`-пул акта. Projection превращает его в `act.evidence` (`src/lib/film-investigation.ts:1142–1145`), а `FilmQuestEngine` использует эти карточки как lookup для `evidence(ids)` (`src/components/investigation/film-quest-engine.tsx:114–140`); сам пул отдельным списком в DOM не выводится. Вложенные механики и контрдоводы вызывают `evidence(...)` из своих disclosure/controls (там же `:382, 431, 486`; `src/components/investigation/act-mechanic.tsx:75, 118, 154, 217, 448, 467`). Навигация между доступными актами находится в отдельном `<details>` (`film-quest-engine.tsx:217–247`), а в основном содержимом показан выбранный акт. Поэтому 32 — **package-wide citation-bearing nodes**, не 32 одновременно видимых controls и не 32 самостоятельных тезиса. Мы не вычитаем шесть pool-строк без отдельного определения метрики.

Это **ограничение области/названия метрики**, а не доказанная ошибка суммы. Соответственно, package-wide `0 uncited` не доказывает видимость каждой ссылки на каждом уровне. Для `truman-ev-ferry` видимость проверена отдельно: в MINOR `craft-fear` он вложен в environment factor, который сам рендерит `evidence(factor.evidenceIds)`, поэтому это не только pool-reference.

Расхождение по `truman-ev-ferry` удалось проверить по поверхности. В `src/data/films/the-truman-show-investigation.ts:370–377` он входит в evidence act `craft-fear` уровня MINOR, а в `:567–570` — в фактор `factor-water-fear`. Точная проекция `projectFilmInvestigationForSlug("the-truman-show", "MINOR", { requestedActSlug: "craft-fear" })` возвращает карточку «Трап парома», `00:07:39`, с basis `frames / seen`. `/films/[slug]/dive` передаёт её в `FilmQuestEngine` (`src/app/films/[slug]/dive/page.tsx:67–76`); evidence id становится кнопкой, а `EvidencePanel` показывает наблюдение и основание. Статья содержит явную ссылку «Начать погружение →» (`src/components/film-article/article-view.tsx:461–463, 492`); маршрут `noindex`, но остаётся доступным читателю. Следовательно, `truman-ev-ferry` действительно используется на опубликованной интерактивной DIVE-поверхности, и `--strict` с 0 uncited здесь не является подтверждённым false negative. Старое утверждение `docs/73` «cited by nobody» не соответствует текущему reader-reachable DIVE use; для будущей документации следует явно разграничить статью/досье и DIVE, а сам PR-кандидат в рамках аудита не редактировался.

### DIVE: fallback-ссылка в реестр действительно приземляется в закрытом приложении

`FilmQuestEngine.evidence(ids)` (`film-quest-engine.tsx:114–141`) ищет карточку только в `act.evidence`/`act.counterevidence` активного акта; остальные ID превращаются в `Link` на `…/films/the-truman-show?spoilers=<level>#evidence-<id>` с текстом «Основание N в реестре →». Реестр на целевой странице лежит внутри закрытого `<details id="film-evidence-appendix">`, поэтому data-level наличие записи не гарантировало видимого приземления. Проверено в Chromium на production build точной головы: `/films/the-truman-show/dive?spoilers=minor&act=craft-fear`, ссылка на `truman-ev-routine` в наблюдении «В интервью American Cinematographer…» (вложенный `<details>` открыт пробником, затем клик). Результат: URL `…?spoilers=minor#evidence-truman-ev-routine`, `#film-evidence-appendix.open === true`, строка «Жизнь по расписанию» существует, `document.activeElement.id === "evidence-truman-ev-routine"`, через 4 с цель находится на `147.5 px` от верха viewport. Трассировка показала порядок: нативная навигация по фрагменту → `scrollIntoView` Next.js по ещё закрытому приложению → `SpoilerDeepLinkGuard` (`spoiler-deep-link-guard.tsx:38–45`) открывает `details` и повторяет `scrollIntoView({block:"start"})`. Клавиатурный сценарий в том же Chromium: `<summary>` наблюдения открыт через Enter, один Tab ставит фокус на ссылку (`:focus-visible`), Enter — приземление идентично мышиному: приложение открыто, `activeElement` — строка реестра с `tabindex="-1"` и видимым фокусом, следующий Tab уходит на первую ссылку внутри строки («День 10 909»), а не назад в начало документа. Это один маршрут, один уровень и один ID; поведение остальных fallback-ссылок выводится из того же кода, а не измерено. Скринридеры не проверялись.

### DIVE: два проецируемых поля не имеют рендера в акте

- `sceneContextEvidenceIds` (SIRIUS, `evidence-triangulation`): projection фильтрует список по видимым записям (`film-investigation.ts:884`), на NONE и FULL он содержит `truman-ev-interviews`, `truman-ev-daycount`, `truman-ev-greeting`, `truman-ev-routine`, `truman-ev-kaiser`, и все пять входят в пул акта. Но ни `film-quest-engine.tsx`, ни `act-mechanic.tsx` это поле не читают. Именно поэтому `truman-ev-daycount` и `truman-ev-greeting` — единственные ID пула SIRIUS без helper-пути: их DIVE-привязка существует только в данных. Это не «uncited» в смысле package census (статья/досье их цитируют) и не утечка; это ограничение видимости в DIVE.
- `pressureAssessments` (`craft-telemetry`): projection переносит в клиентский payload оценки давления из craft-модуля (`film-investigation.ts:905`), `ActMechanic` их не рендерит; они видны только в `CraftModuleView` досье (`module-components.tsx:378–387`). Spoiler-фильтр при этом соблюдён: MINOR/MAJOR — пусто, ENDING — `truman-craft-imitation`, FULL — плюс `truman-craft-empathy`; утечки нет.

Оба случая — несоответствие объёма проекции и объёма рендера, а не продуктовый дефект, подтверждённый владельцем; для автора PR это кандидаты либо на рендер, либо на удаление из клиентского payload.

**Классификация этой линии:** 43 overstatements — известная и воспроизводимая внутренняя сверка, не новый внешний фактчек; ноль `basisFindings` — ограниченный отрицательный результат; нулевая article-reading метрика — подтверждённая ошибка отчёта; наличие article notes и расхождение с редакционной документацией — подтверждённое поведение с открытым решением по контракту. Никаких изменений PR-кандидата не вносилось. Это не меняет ранее зафиксированные три runtime finding и два exact-head CI failure; PR не объявляется merge-ready.

## Повторение

Сначала поднимите production servers для заданных ревизий: baseline на `127.0.0.1:3240`, candidate на `127.0.0.1:3243`. Затем:

```bash
BASELINE_SHA=4fc661bfb564318bee37c0df771a5e32c9069dd6 \
CANDIDATE_SHA=34daf42a174e0e5bccaf9e90be41262a026207b6 \
BASELINE_URL=http://127.0.0.1:3240 CANDIDATE_URL=http://127.0.0.1:3243 \
node scripts/pr160-audit-repro.mjs --http
```

Для браузерной проверки задайте `PLAYWRIGHT_CORE_PATH` и при необходимости `CHROME_BIN`, `LD_LIBRARY_PATH`, `FONTCONFIG_PATH`, затем запустите `--browser-check`. Команда сохраняет JSON со всеми фактами и возвращает ненулевой код, пока хотя бы один проверяемый контракт не проходит. На exact-head evidence этот код — **1**: три FAIL (Save-Data, observer cleanup и сохранение keyboard focus), один PASS (первоначальный focus/hash landing без пользовательского ввода).

`browser-repro.json` и `http-metrics.json` — исходные результаты проб; `pr160-refs.json` и `pr160-checks.json` — GitHub snapshot ревизий и CI; `failure-annotations.json` — сырые annotations двух падающих exact-head checks. В `tests/pr160-audit-repro.test.mjs` находятся четыре быстрых unit/regression-теста интерпретатора проб; они включены в `npm test`. Эти unit-тесты проходят и при этом корректно классифицируют три наблюдённые проблемы кандидата как FAIL, сохраняя direct-link контроль как PASS — они не означают, что PR-кандидат исправлен.

## Проверки этого аудиторского изменения

- `node --test tests/pr160-audit-repro.test.mjs` — **4/4 PASS**.
- ESLint на новом harness и тестах — **0 ошибок / 0 предупреждений**.
- Oxlint на тех же файлах — **0 ошибок / 0 предупреждений**.
- Node syntax check и `git diff --check` — PASS.
- `--http` — завершился успешно для обоих серверов.
- `--browser-check` — ожидаемо завершился кодом **1** на candidate: Save-Data **FAIL**, observer cleanup **FAIL**, keyboard focus preservation **FAIL**, direct deep-link focus **PASS**.
- Это не полный повтор `npm test`, typecheck, build или всех браузерных/AT gates на персональной ветке. Полный merge readiness по `AGENTS.md` не заявляется.
