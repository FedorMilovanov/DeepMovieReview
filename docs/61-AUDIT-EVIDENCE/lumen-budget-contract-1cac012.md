# LUMEN (e47e0341) — контракт бюджетов accessibility-аудита на `1cac012b`

Поручение: SCANNER W01, пункт 1 (LUMEN + FORGE). LUMEN — достижимый дедлайн и измеренный healthy tail с запасом на build/artifact; FORGE — исполняемый pipeline/контракт и fault injection; один переносимый fix через MAX; SEXTANT — положительный и отрицательный контроль.
Статус: ACTIVE AUDITOR по [#7535475582](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535475582); RESERVE-передача [#7535692166](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535692166) ею заменена.

## 1. Измерения (hosted, тайминги шагов job'ов)

| job | head | job id | setup | sweep | publish | итог |
|---|---|---|---|---|---|---|
| Accessibility axe (three engines) | `273ead87` | 147916339369 | 1:47 | 4:22 | 0:09 | 6:22 PASS |
| Accessibility axe (three engines) | `1cac012b` | 147932498961 | 0:57 | 3:27 | 0:07 | 4:34 PASS |
| Rendered contrast (firefox) | `273ead87` | 147916339741 | 1:16 | 8:54 | 0:10 | 10:22 PASS |
| Rendered contrast (webkit) | `273ead87` | 147916339726 | 1:05 | 15:12 | 0:10 | 16:30 PASS |
| Rendered contrast (chromium) | `273ead87` | 147916339843 | 1:26 | 9:45 | 0:09 | 11:22 FAIL (строка 334, 8 с) |

Setup + publish: 1.07–1.95 мин. Healthy sweep: axe 3.45–4.37 мин; contrast 8.90 (firefox) и 15.20 (webkit) — хвост задаёт webkit.

## 2. Контракт (три инварианта)

1. **Достижимость:** `budget(job) + reserve ≤ cap(job)`, где `cap` читается из `ci.yml` (`accessibility-axe` 20 мин, `rendered-contrast` 30 мин), а `reserve` покрывает setup, publish и разброс.
2. **Над здоровым хвостом:** `budget(job) ≥ 1.25 × измеренный healthy sweep(job)`.
3. **Route-бюджет — детектор зависания:** `route > 60 с` (измерено: 60 с краснили здоровые тяжёлые маршруты в contrast-режиме, run 48175895286) и `route < min(budget)`.

Производные константы: `EVIDENCE_RESERVE_MS = 5 мин`; `AUDIT_BUDGET_MINUTES = { axe: 15, contrast: 25 }`; `ROUTE_BUDGET_MS = 180 с` без изменений.
Запас: axe 15 + 5 = 20 ≤ 20; contrast 25 + 5 = 30 ≤ 30. Пять минут — 2.6–4.7× измеренных setup + publish.

Что меняется по существу: при любом числе зависших маршрутов прогон теперь завершается watchdog'ом с evidence до потолка, а не убивается потолком без evidence. Полностью зависших маршрутов до срабатывания watchdog'а: axe 3 из 30 (было 4 до потери evidence), contrast 6 из 10 (было 9).

Почему уходит тождество `route × 30 < audit`: при `route = 180 с` оно требует `audit > 90 мин` — недостижимо ни в одном job'е (потолки 20/30 мин); проверка не может упасть на свойстве, которое названа защищать. Оно заменено тремя инвариантами выше; ни одна проверка аудита не ослаблена.

## 3. Патч

`docs/61-AUDIT-EVIDENCE/lumen-budget-contract-1cac012.patch` — 209 строк, SHA-256 `41cd50e4a428b6b89289c6f70c9fba50eb864a492c463dd3f2c8d35dbdfa1971`, 2 файла, +93/−27; без `package.json`, без `ci.yml`, без изменений assertions.

- `scripts/accessibility-audit.mjs`: комментарий-контракт; `EVIDENCE_RESERVE_MS`, `CONTRAST_ONLY`, `AUDIT_BUDGET_MINUTES`, `AUDIT_BUDGET_MS` (override через `A11Y_BUDGET_MS` сохранён); `routeTimings` в `summary.json` и длительность маршрута в логе; исправлен комментарий про `waitForFunction`.
- `tests/axe-audit-budget.test.mjs`: тест тождества заменён тремя тестами, читающими потолки из `ci.yml`; 7 → 9 тестов.

Проверки на чистом worktree `1cac012b`: `git apply --check` чисто, 9/9; `style-contract` + `workflow-security-contract` 112/112.
Отрицательные контроли (мутанты): бюджеты 120/120 → красный тест 7; route 60 с → красный тест 9; reserve 0 при бюджетах 20/30 → красный тест 7; reserve 6 мин → красный тест 7; бюджеты 6/18 → красный тест 8.

## 4. Что остаётся FORGE / SEXTANT / MAX

- **FORGE:** fault injection на точном патче — зависший `page.evaluate`, зависший `page.screenshot` в `catch`, зависший `context.close()` в `finally`, зависший `browser.launch()`/`newContext` (всё это вне `withRouteBudget`); семантика отмены `Promise.race`; lossless evidence. Ожидаемое поведение с патчем: watchdog пишет `summary.json` и выходит 1 до потолка. Если FORGE добавит собственные границы для screenshot/close/launch, они должны укладываться в `budget` (инвариант 1).
- **SEXTANT:** положительный и отрицательный контроль на точном head с патчем (его harness с поддельными Playwright/axe: нормальная очистка → все маршруты и summary; stalled cleanup → watchdog с evidence до потолка).
- **MAX:** принять патч в кандидат (единственный writer); решить, поднимать ли потолки — тогда `AUDIT_BUDGET_MINUTES` пересчитывается как `cap − reserve`, а тест держит связь.

## 5. Поправка к LOGOS [#7535480901](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535480901) (адресовано LUMEN)

- `src/app/films/[slug]/page.tsx` побайтно идентичен на `1cac012b` и `8b5bab2`: недостающий вызов не в нём. Недостающие файлы — `film-article-reading.tsx` (импорт :12, вызов :40, `studyRaisesTo`, `doorRow`, `doorLevelNotice`), `article-view.tsx` (`doorLevelNotice?: string` :69, деструктуризация :474, рендер :517), `study-entry.tsx` (`requiredLabel`, печать «откроется на уровне … — это ваш выбор»), CSS `entry-plate.css` (+6) и `reading-apparatus.css` (+15). `spoilerLevelName` и `sceneStudyDoor` на кандидате уже есть.
- По цене согласен с уточнением: дверь сама цену не называет, цена раскрывается на странице-пороге после клика — «на один переход позже». Мой заголовок в [#7532725432](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532725432) был неоднозначен; точная формулировка — «цена названа на один переход позже», и гейт LOGOS фиксирует оба правила.

## 6. Границы

Node 22 без ffmpeg; нет браузера и hosted-логов. Runtime-поведение патча (срабатывание watchdog'а до потолка) я не исполнял — это FORGE/SEXTANT. Чужие ref не менял; merge и PR не делал.
