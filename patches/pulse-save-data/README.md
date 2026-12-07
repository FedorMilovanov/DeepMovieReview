# PULSE — Save-Data: один владелец решения об ambient media

**Позывной:** PULSE · **ветка:** `arena/137d576f-deepmoviereview` · **BASE:** exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` (main `4fc661bfb564318bee37c0df771a5e32c9069dd6`).

Эта ветка отведена от `main`, где нет `observatory-hero`/`cover-reel`/`seamless-loop`, поэтому продуктовая дельта доставлена **переносимым патчем** против точной головы #160, а не как изменение исходников этой ветки. Патч подготовлен и проверен на scratch-checkout `34daf42` (локальный коммит `e39af442779227f35ef05c5aa13ce406bc73b3e9`, никуда не пушился); `git apply --check` на чистом `34daf42` проходит.

## Что меняет `0001-ambient-media-single-owner.patch` (6 файлов, +126/−12)

| Файл | Изменение |
|---|---|
| `src/lib/experience-quality.ts` | `readDataSaver(connection)` — `saveData === true` или `effectiveType ∈ {slow-2g, 2g}`; `ambientMediaAllowed(inputs)` — единственное решение «можно ли optional video прикреплять источник»: `dataSaver` должен быть **измерен и равен false**, плюс reduced motion / forced colors / Lite / видимость. `ExperienceQualityState.dataSaver: boolean \| null` (null = ещё не прочитано → закрыто). |
| `experience-quality-provider.tsx` | Читает `navigator.connection` синхронно в mount-эффекте (не в capability-RAF), подписывается на `change`, публикует `ambientMedia` в контексте и `data-data-saver` на `<html>`. |
| `observatory-hero.tsx` | `motion = hydrated && ambientMedia` вместо локальной формулы из четырёх флагов; reel получает тот же `motion`. |
| `site-header.tsx` | Эмблема использует `ambientMedia`; собственное чтение `navigator.connection` удалено — у решения один владелец. |
| `seamless-loop.tsx` | При `playing=false` копии не только паузятся, но и снимают `src` (`removeAttribute` + `load()`): приостановленный элемент с источником продолжал бы заполнять буфер. |
| `experience-diagnostics.tsx` (dev only) | Показ `save-data / full data / connection ?` и `ambient media / posters only`. |
| `tests/regression.test.ts` | Новый тест: fail-closed до измерения, положительный контроль, приоритет Save-Data, независимость каждого прежнего ограничения, разбор Network Information API (3g **не** считается ограничением). |

## Воспроизводимые проверки (Chromium 1280×800, production build, `DMR_PREVIEW_CONTENT_ENABLED=true` как у исходного прогона)

`scripts/pulse-save-data-ab.mjs` внедряет Network Information API и считает все `.mp4` запросы и байты тел ответов. Полные результаты: `ab-unpatched.json` (чистый `34daf42`) и `ab-patched.json`.

| Сценарий | 34daf42 | + патч |
|---|---:|---:|
| Обычный режим (положительный контроль, первый экран) | 1 MP4 / 1 757 847 B | 1 MP4 / 1 757 847 B |
| Обычный режим, reel прокручен в вид (положительный контроль reel) | — | 3 MP4 / 9 207 094 B, 4 reel-видео с `src` |
| `saveData=true, effectiveType=2g` | 1 / 1 757 847 | **0 / 0** |
| `saveData=true, effectiveType=4g` | 1 / 1 757 847 | **0 / 0** |
| `saveData=false, effectiveType=slow-2g` | 1 / 1 757 847 | **0 / 0** |
| `saveData=false, effectiveType=4g` (API есть, контроль) | 1 / 1 757 847 | 1 / 1 757 847 |
| `saveData=true`, reel прокручен в вид | — | **0 / 0**, 0 reel-видео с `src` |
| `prefers-reduced-motion: reduce` | 0 / 0 | 0 / 0 |
| Ручной Lite | 0 / 0 | 0 / 0 |
| Ручное «уменьшенное движение» | 0 / 0 | 0 / 0 |
| Живой переключатель: обычный → `change` с `saveData=true` | `src` остаётся у 2 видео, motion on | **`src` снят у всех, `data-motion=off`, `data-data-saver=true`** |

Исходный harness аудита `scripts/pr160-audit-repro.mjs --browser-check` на патченном кандидате: `save-data-suppresses-homepage-video` → **PASS** (0 запросов, 0 байт) при неизменных `deep-link-initial-focus` PASS; `observer` и `pre-hydration keyboard focus` остаются FAIL — это лейн NEXUS/SEXTANT, намеренно не тронут (`browser-check-patched.json`).

Локальные гейты на патченном кандидате: `tsc --noEmit` — чисто; `scripts/run-regression-tests.mjs` — **266/266**; `tests/regression.test.ts` — 208/208 (в том числе новый тест); ESLint + oxlint по затронутым файлам — 0/0; `style-contract` — PASS. `npm test` целиком падает только на `bundle-tools` (`spawnSync ffmpeg ENOENT`, средовое; то же на чистом `34daf42`).

## Ограничения

- Save-Data внедрён в Chromium через `navigator.connection`; это не физическое устройство, не Safari/Firefox (там API нет → `readDataSaver` даёт `false`, и читатель остаётся с reduced-motion/Lite-контролями) и не сотовая сеть.
- Байты — размер тел ответов `next start` локально, не carrier transfer.
- Hosted CI на патче не запускался: продуктовые файлы на этой ветке не меняются. Проверка CI передаётся MAX вместе с патчем.
- `seamless-loop` при любом `playing=false` (в т.ч. уход карточки из viewport) теперь снимает `src`; возврат в viewport прикрепляет его заново (обычно из HTTP-кэша). Это сознательное усиление контракта «нет разрешения — нет источника».
