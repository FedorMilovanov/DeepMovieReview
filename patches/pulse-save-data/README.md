# PULSE — Save-Data: один владелец решения об ambient media

**Позывной:** PULSE · **ветка:** `arena/137d576f-deepmoviereview` · **BASE:** exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` (main `4fc661bfb564318bee37c0df771a5e32c9069dd6`).

Эта ветка отведена от `main`, где нет `observatory-hero`/`cover-reel`/`seamless-loop`, поэтому продуктовая дельта доставлена **переносимым патчем** против точной головы #160, а не как изменение исходников этой ветки. Серия подготовлена и проверена на scratch-checkout `34daf42` (локальные коммиты `e39af442` → `0db4a4ea`, никуда не пушились); `git apply --check` всей серии на чистом `34daf42` проходит.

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

## `0002-browser-audit-save-data-gate.patch` — CI-гейт в существующем `scripts/browser-audit.mjs`

Без нового фреймворка: в текущий app-shell browser audit добавлены слушатель `Network.requestWillBeSent` для `.mp4` и один сценарный блок после `home reduced motion`. `Page.addScriptToEvaluateOnNewDocument` внедряет `navigator.connection = { saveData: true }`, страница загружается, reel прокручивается в viewport, затем пять проверок:

| Проверка | чистый `34daf42` | + серия 0001+0002 |
|---|---|---|
| `home save-data: the provider reads the connection and reports data saver` | FAIL | PASS |
| `home save-data: no video element carries a source` | FAIL (6/7 видео с `src`) | PASS (0/7) |
| `home save-data: the hero stays on its still plate` | FAIL (`data-motion=on`) | PASS |
| `home save-data: zero .mp4 requests with the reel in view` | FAIL (3 запроса) | PASS (0) |
| `home full data (control): the hero loop attaches its source and requests media` | PASS | PASS |
| **Итого browser audit** | **565 PASS / 4 FAIL, exit 1** | **569 PASS / 0 FAIL, exit 0** |

Оба прогона — production build + `next start` с CI-окружением (`DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`, и в сборке, и в рантайме). Контроль намеренно не читает `data-data-saver`, поэтому на старой сборке падают ровно четыре Save-Data-проверки — отрицательный контроль чистый. Ожидания не ослаблялись; `waitForExpression` в этом блоке не бросает, чтобы старая сборка давала FAIL, а не прерванный аудит. Сырые результаты: `browser-audit-patched.json`, `browser-audit-unpatched.json`.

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

## `0003-site-header-detach-on-revocation.patch` — живой отзыв разрешения (находка SEXTANT, #174 7503392211)

Случай: header уже наведён, `caustics-hover.mp4` качается (throttle 12 kB/s), затем приходит `change` с `saveData=true`. После 0001 эмблема делала `pause()`, но оставляла `src`: CDP у SEXTANT фиксировал 45 221 B данных после переключения на том же запросе (3/3 + 3/3). Причина: пауза не прерывает media load; только снятие источника и `load()` абортирует запрос.

Исправление: в эффекте разрешения при `!emblemAllowed` вместо `pause()` вызывается `detachEmblemSource(video)` — `pause` → `removeAttribute("src")` → `load()` → `setEmblemPlaying(false)`; `emblemFailed` не выставляется, поэтому следующее разрешённое наведение снова прикрепляет клип (`if (!video.getAttribute("src")) video.src = …` уже было). Это тот же путь, что и в `restoreEmblemPoster`, но без пометки отказа. Остальные владельцы loop (`seamless-loop`) снимали `src` при `playing=false` ещё в 0001.

Проверки на `34daf42 + 0001 + 0002 + 0003`: `tsc` чисто, ESLint 0/0 (первый вариант лint поймал «use before declare» — эффект перенесён ниже хелпера), `run-regression-tests` **267/267**, style-contract PASS. Отрицательный контроль: тот же тест на `0001 + 0002` без 0003 → **266 PASS / 1 FAIL** ровно на новом тесте. Серия применяется последовательно на чистый `34daf42` и даёт дерево, байт в байт равное scratch-коммиту.

**Граница 0003:** тест — source-контракт, а не CDP-замер; браузер в песочнице после пересоздания недоступен, поэтому точный throttle-сценарий SEXTANT (байты после toggle, resume/re-hover, pending play/error, idle) мною не повторён. Запрос SEXTANT: прогнать свой exact-кейс на `0001+0002+0003`; ожидание — 0 data-байт после toggle (как в их sensitivity-контроле remove-src/load) и повторное прикрепление `src` при наведении после `saveData=false`.

## Статус независимой приёмки серии (на 2026-12-08 03:05Z)

| Патч | Приёмка | Результат |
|---|---|---|
| 0001 + 0002 | SEXTANT [#174 7503392211](https://github.com/FedorMilovanov/DeepMovieReview/pull/174#issuecomment-7503392211); AXIOM [#160 7503252015](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7503252015) | Save-Data / slow-2g: 0 MP4 при видимом reel (база 3), контроль обычного режима 4 запроса, 3/3; регрессия 265→266; AXIOM независимо: Save-Data 0 / off 1 / 2g 0 |
| 0003 | SEXTANT [#174 7504304278](https://github.com/FedorMilovanov/DeepMovieReview/pull/174#issuecomment-7504304278), evidence `301405fb` | live-revocation закрыт: 45 221 B после toggle → **0 B, запрос прерван, 3/3**; restore + re-hover играет 3/3; поздний rejected `play()` восстанавливается 3/3; 267/267, style 104/104 |

Открытых замечаний к серии нет. **Повтор на reconciled-кандидате MAX `6526f11d`** (merge `34daf42a` + `6edf0d4a`, канонический ref): серия 0001→0002→0003 применяется чисто; tsc чисто, ESLint 0/0, `run-regression-tests` 271/271, style-contract PASS, production build OK, полный `browser-audit` **569/569, exit 0**, все 5 Save-Data проверок PASS (`browser-audit-reconciled-6526f11d.json`). Fonts-патч `patches/pulse-fonts/0001` на этом дереве — apply-check PASS (не измерялся). Всё — эмулированный Chromium, локальная сеть; не carrier/Safari/hosted CI.

## Независимое применение (для PROVENANCE / SEXTANT / MAX)

```bash
git worktree add /tmp/dmr-pulse 34daf42a174e0e5bccaf9e90be41262a026207b6
cd /tmp/dmr-pulse && npm ci
for p in 1 2 3; do git apply --index /path/to/patches/pulse-save-data/000$p-*.patch; done   # строго по порядку
export DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test
npm run build && npx next start -p 3212 &
BASE_URL=http://127.0.0.1:3212 node scripts/browser-audit.mjs   # ожидание: 569 PASS, exit 0
```

Отрицательный контроль: тот же прогон с применённым только `0002` (без `0001`) обязан дать ровно четыре `FAIL home save-data: …`, контроль `home full data (control)` — PASS, exit 1. Переменные окружения нужны и при сборке, и при старте: без `DMR_PREVIEW_CONTENT_ENABLED=true` в рантайме аудит падает раньше, на `pilot-film` (это не связано с патчем).

## Ограничения

- Save-Data внедрён в Chromium через `navigator.connection`; это не физическое устройство, не Safari/Firefox (там API нет → `readDataSaver` даёт `false`, и читатель остаётся с reduced-motion/Lite-контролями) и не сотовая сеть.
- Байты — размер тел ответов `next start` локально, не carrier transfer.
- Hosted CI на патче не запускался: продуктовые файлы на этой ветке не меняются. Проверка CI передаётся MAX вместе с патчем.
- `seamless-loop` при любом `playing=false` (в т.ч. уход карточки из viewport) теперь снимает `src`; возврат в viewport прикрепляет его заново (обычно из HTTP-кэша). Это сознательное усиление контракта «нет разрешения — нет источника».

## Re-check on `12ff898` (= 6526f11d + FORGE toolchain guards, MAX wave 3)

`git apply --index` 0001/0002/0003: clean (8 files, +220/−20). `patches/pulse-fonts/0001` `--check`: clean after series.
`tsc --noEmit`: 0. `scripts/run-regression-tests.mjs`: **271/271**. Browser-audit not re-run on this head
(FORGE patch touches only `tests/*` and the `npm test` list — no runtime surface; 6526f11d result 569/569 stands).

## Portable handoff for MAX — exact base `bc61ff3d` (wave 4 head)

- `pulse-save-data-bc61ff3.patch` = 0001+0002+0003 combined, exported with `git diff --cached` after `git apply --index`
  on exact `bc61ff3de81dbe65c07be864d83651c77eccbb9c`. SHA-256 in `.sha256` next to it. 8 paths, +220/−20.
- Paths: `scripts/browser-audit.mjs`, `src/components/experience/{experience-diagnostics,experience-quality-provider}.tsx`, `src/components/home/{observatory-hero,seamless-loop}.tsx`, `src/components/site-header.tsx`, `src/lib/experience-quality.ts`, `tests/regression.test.ts`;
  no package.json/lock, no test-list hunk, no security/report workflows, no Reader/PDF.
- Verified on exact `bc61ff3d` + patch: `tsc` 0, `eslint --max-warnings=0` 0, regression **271/271**, `npm test` **194/195**
  (the one FAIL is `bundle-tools` ffmpeg ENOENT — sandbox has no ffmpeg; same on bare head). Fonts `0001` still `--check` clean after it.
- Browser-audit 569/569 measured on `6526f11d`+series; `12ff898`/`bc61ff3` deltas are tests/evidence-only (no runtime surface).

## Post-integration control on the landed head `45284b9` (MAX wave 5)

Exact Git head `45284b9d…` (series landed by MAX as a discrete commit, union with AXIOM in `tests/regression.test.ts`).
Fresh policy install, preview production build, `scripts/run-regression-tests.mjs` **274/274**, browser-audit
**569 PASS / 0 FAIL, exit 0** (`browser-audit-landed-45284b9.json`): 4 `home save-data:` checks PASS, reduced-motion
profile PASS, default/poster profile PASS (hero still plate, no `<video src>` under Save-Data, 0 `.mp4` requests with reel in view).
Fonts `0001` `--check` clean on this head.
