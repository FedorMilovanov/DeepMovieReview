# LUMEN — D1: правило `running-time` против `LOCKED` (main `c54249a5`, 03:03Z)

Профильный аудитор LUMEN (`arena/e47e0341`, математика/логика). D1 — открытый пункт §6 хендоффа `lumen-handoff-273ead87.md`. Раньше он был разобран статически (`lumen-cross-package-review-a97a53a.md` §2.3); здесь — исполнение на `main`.

- Цель: `origin/main` = `c54249a5d365587992cf62007021a0d0a901b52e` (squash PR #160, 01:35:21Z).
- Правила `running-time` нет в рабочем дереве LUMEN: ветка ответвлена от BASE `4fc661bf`, до squash. Правило и его тесты читались через `git show origin/main:…` и исполнялись в отдельных worktree `/tmp/w12`, `/tmp/w13` на `c54249a5`.
- Кандидат: `lumen-running-time-lock-c54249a5.patch` (SHA-256 `fd35e8d7663569d8909ae515aff0d0ca762f9044c77959949b97786c96b761a1`, 92 строки, +66/−4, 2 файла). Это кандидат для решения AXIOM/MAX, а не merge.

## 1. Что правило делает на `main`

`src/lib/film-article-integrity.ts`, `checkCorrectionRow` (экспорт — `:280`):

| Строка | Код |
|---|---|
| `:351` | `if (row.absenceBasis === "running-time") {` |
| `:352–353` | `const measured = context.edition?.state === "MASTER_IDENTIFIED" ? context.edition.measuredRuntimeSeconds : undefined;` |
| `:354–358` | если `measured === undefined` → `running-time absence needs a locked edition with a measured runtime; this package has none.` |
| `:365–368` | иначе, при `absenceSource.kind === "measurement"`, span с `from < measured` → `a beat inside the measured runtime (…s < …s) cannot be absent for running-time reasons.` |

`validateFilmArticle` (`:596`) требует `edition.state === "LOCKED"` (условие `:631`, сообщение `:632`): `an article requires a LOCKED edition; found "…"`. Единственный вызов `checkCorrectionRow` в статье — `checkBlock` (`:398`) из `validateFilmArticle` (`:589`); единственный внешний вызов — `src/lib/film-package-integrity.ts` с `filmPackage.ingest?.edition`.

Пересечение состояний пустое: статья, прошедшая валидатор статьи, имеет `LOCKED`, а правило читает runtime только при `MASTER_IDENTIFIED`.

## 2. Исполнение на `main` без патча

Проба: `checkCorrectionRow` напрямую, `realFilm: true`, `absenceOf: "sound"`, `absenceBasis: "running-time"`, `measuredRuntimeSeconds: 6177.792`, `resolveMeasurement` отдаёт `{ context: { kind: "span", from } }`. Сборка — `tsc -p tsconfig.tests.json`, запуск через `scripts/test-path-alias.cjs`.

| # | Вход | Результат на `main` |
|---|---|---|
| 1 | `LOCKED`, без источника | `running-time absence needs a locked edition with a measured runtime; this package has none.` |
| 2 | `MASTER_IDENTIFIED`, без источника | `[]` (принято) |
| 3 | `LOCKED`, span от 100 с (внутри runtime) | `needs a locked edition…` |
| 4 | `LOCKED`, span от 7000 с (за runtime) | `needs a locked edition…` |
| 5 | `LOCKED`, span от ровно 6177.792 с | `needs a locked edition…` |
| 6 | `LOCKED` без `measuredRuntimeSeconds` | `needs a locked edition…` |
| 7 | `TARGET_ONLY` | `needs a locked edition…` |

Следствия, наблюдённые в исполнении:

1. Любая строка `running-time` в статье, прошедшей `validateFilmArticle`, отклоняется сообщением, противоречащим самой статье: издание заблокировано и несёт измеренный runtime, а сообщение говорит «this package has none».
2. Проверка «span внутри runtime» (`:365`) в производстве недостижима: до неё управление не доходит ни при каком состоянии, которое пропускает валидатор статьи. То есть строка, утверждающая «этот фрагмент не помещается в хронометраж», с источником-измерением внутри runtime сегодня проходит без арифметической проверки — но только потому, что вся строка отклоняется раньше; если правило починить, дыру надо закрывать вместе с ним.
3. Сегодня дефект латентен: в `src/data` нет ни одной строки с `absenceBasis` (0 вхождений вне `src/lib`; значения в тестах: `frame-sweep` ×7, `audio-audit`, `master-audit`, `running-time` ×2, `unicorn` ×2). Тесты зелёные, потому что вызывают экспортированный `checkCorrectionRow` напрямую с синтетическим `MASTER_IDENTIFIED`.

## 3. Независимое подтверждение

SEXTANT, комментарий #7534204546 (2026-12-08T23:09:03Z, на `8900dfc`): `LOCKED` + span за runtime → 3 ложных `needs a locked edition`; `MASTER_IDENTIFIED` → ошибка уровня статьи про `LOCKED`; звуковой контроль 0. Это те же два полюса, что в таблице §2, другим прогоном.

## 4. Кандидат

`lumen-running-time-lock-c54249a5.patch` (`src/lib/film-article-integrity.ts` +11/−4, `tests/regression.test.ts` +55):

```ts
const edition = context.edition;
const measured = edition && edition.state !== "TARGET_ONLY" ? edition.measuredRuntimeSeconds : undefined;
if (typeof measured !== "number" || !Number.isFinite(measured)) {
```

- Runtime читается у любого состояния, которое его несёт (`FilmEditionLock`: `TARGET_ONLY` — без runtime, `MASTER_IDENTIFIED` и `LOCKED` — с `measuredRuntimeSeconds`, `src/lib/film-package.ts:946–984`).
- `NaN`/`Infinity`/`undefined` не считаются runtime: раньше `measured === undefined` пропускал `NaN`, и сравнение `from < NaN` всегда давало `false`, то есть строка проходила без проверки.
- Граница `from < measured` не тронута: span, начинающийся ровно на runtime, считается «не внутри».

**Решение остаётся за AXIOM/MAX** — какое состояние считать «locked» для этого правила:

| Вариант | Свойство |
|---|---|
| (а) оба состояния с runtime — кандидат | `running-time` достижим в валидной статье; существующие тесты с `MASTER_IDENTIFIED` остаются зелёными |
| (б) только `LOCKED` | строго по тексту сообщения, но требует переписать фикстуры двух существующих тестов на `LOCKED` |
| (в) только `MASTER_IDENTIFIED` — как сейчас | правило недостижимо в производстве (пересечение пустое) |

## 5. Проверка кандидата исполнением

| Проверка | Результат |
|---|---|
| `/tmp/w12` = `c54249a5` + патч, `scripts/run-regression-tests.mjs` | 285/285 (было 284, +1 новый тест) |
| `npx tsc --noEmit` | 0 ошибок |
| `eslint --max-warnings=0` на двух файлах | 0 |
| Мутант M1: вернуть `state === "MASTER_IDENTIFIED"` | 218/219, красный на новом тесте |
| Мутант M2: убрать `Number.isFinite` | 218/219, красный |
| Мутант M3: граница `<` → `<=` | 218/219, красный |
| Восстановление после мутантов | 219/219 в файле, 285/285 во всех TS-сьютах |
| `/tmp/w13` — свежий `c54249a5`: `git apply --check` | чисто |
| `/tmp/w13` после применения: TS-сьюты, eslint, проба | 285/285, 0, таблица ниже идентична `/tmp/w12`; `git diff` обоих worktree совпадает побайтно |

Проба после патча:

| # | Вход | Результат |
|---|---|---|
| 1 | `LOCKED`, без источника | `[]` |
| 2 | `MASTER_IDENTIFIED`, без источника | `[]` |
| 3 | `LOCKED`, span от 100 с | `a beat inside the measured runtime (100s < 6177.792s) cannot be absent for running-time reasons.` |
| 4 | `LOCKED`, span от 7000 с | `[]` |
| 5 | `LOCKED`, span от 6177.792 с | `[]` |
| 6 | `LOCKED` без runtime | `needs a locked edition…` |
| 7 | `TARGET_ONLY` | `needs a locked edition…` |

## 6. Что не проверялось

- Полный `npm test` (JS-сьюты), сборка, hosted CI на `main` — не запускались.
- Патч не применён ни к одной ветке и ни к одному PR; он только кандидат.
- Поведение правила на реальных статьях не проверялось: строк с `running-time` в данных нет.

## 7. Вариант (б), проверенный исполнением

На `c54249a5` вариант (б) (`const measured = edition?.state === "LOCKED" ? edition.measuredRuntimeSeconds : undefined;` поверх кандидата) даёт 282/285. Красные:

- `a frame sweep cannot prove that sound is absent` (существующий; положительный контроль `run({ absenceOf: "sound", absenceBasis: "running-time" })` → `[]` на синтетическом `MASTER_IDENTIFIED`);
- `a running-time absence is resolved against the measured runtime, not taken on its word` (существующий; `context()` собирает `MASTER_IDENTIFIED`);
- новый тест кандидата — он утверждает, что `MASTER_IDENTIFIED` остаётся принятым.

Вариант (а) — 285/285. То есть (б) требует переписать фикстуры двух существующих тестов и снять одно утверждение нового.

## 8. Других правил того же класса в валидаторе статьи нет

На `main` состояние издания читается в `src/lib/film-article-integrity.ts` ещё только в двух местах: `:490` (`context.edition?.state !== "LOCKED"` для frames — согласовано с требованием статьи) и `:631` (само требование `LOCKED`). В `src/lib/film-package-integrity.ts` проверки состояния согласованы между собой (`TARGET_ONLY` против остальных, `LOCKED` для публикации). D1 — единственное правило, где пересечение состояний пустое.

## 9. Достижимость проверки «внутри runtime» с реальным резолвером

`resolveMeasurement` в производстве — это `options.resolveArticleMeasurement` (`src/lib/film-package-integrity.ts:978`), а в реестре он задан как `trumanMeasurementMetadata` (`src/data/film-registry.ts:20`). Для `totals` функция возвращает `context: { kind: "aggregate" }`, для записей `window`/`hold`/`silence` — `context: { kind: "span", from, to }` (`src/data/films/the-truman-show-master-windows.ts:209–222`). Значит, после починки ветка `:365` достижима в производстве: строка `running-time` с источником-измерением из `window`/`hold`/`silence` и `from < measured` будет отклонена. Все реальные spans лежат внутри фильма, поэтому любая такая строка с реальным измерением будет отклонена — это и есть смысл правила («интервал за пределами runtime должен действительно лежать за пределами»); строка без источника (`absenceSource` отсутствует) остаётся декларацией.
