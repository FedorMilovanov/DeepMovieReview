# SEXTANT · матрица визуальной и браузерной приёмки

Инструмент: `harness/accept.mjs` (Playwright 1.64.1 + Chromium 153.0.8010.0, axe-core 4.11.0, собственный rendered-contrast с калибровкой на контрольной странице). Вьюпорты: desktop 1440×900, mobile 390×844. Режимы: screen (метрики, скриншоты, rendered contrast WCAG AA, axe wcag2a/2aa/21aa/22aa, Tab-обход), reduced (prefers-reduced-motion), forced (forced-colors: active), no-JS, print (print-media эмуляция, только desktop).

Окружение сборок: `DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`, Node 22.22.3, Turbopack (`next build`), `next start` локально. Все SHA — актуальные HEAD исходных веток на момент прогона (проверены `git ls-remote`).

## Как воспроизвести

```
# инструменты (вне репозитория): Chromium 153.0.8010.0 (@sparticuz/chromium@153.0.0), Playwright 1.64.1, axe-core 4.11.0, pngjs
npm install --prefix /tmp/arena-browser --no-audit --no-fund @sparticuz/chromium@153.0.0 playwright@1.64.1 axe-core@4.11.0 pngjs@7.0.0
# bin/al2023.tar.br → brotli → tar → /tmp/arena-browser/libs/lib; перед запуском удалить старый /tmp/chromium (иначе sparticuz переиспользует чужой бинарник)
export LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/accept.mjs --base=http://127.0.0.1:<port> --label=<name>@<sha> --out=/tmp/acc/<name>
# кропы провалов контраста accept.mjs пишет сам: <surface>.<vp>.screen.failNN.png (из того же тайла, в котором измерен узел)
node docs/supermax/ACCEPTANCE/SEXTANT/harness/report.mjs --in=/tmp/acc/<name> --out=docs/supermax/ACCEPTANCE/SEXTANT/MATRIX.md
node docs/supermax/ACCEPTANCE/SEXTANT/harness/shots.mjs --in=/tmp/acc/<name> --out=docs/supermax/ACCEPTANCE/SEXTANT/baseline/<name>
```

Сервер: сборка `next build` (Turbopack) из `git archive <sha>` в /tmp/wt, `next start -p <port>`, env см. выше. Калибровка детектора: `harness/control.html` (заведомо плохие/хорошие контрасты) — ожидается ровно 3 провала.

## NOT RUN — не подменять PASS

- Firefox, WebKit (Safari), NVDA, JAWS, VoiceOver, TalkBack — нет в sandbox.
- Физические устройства (iPhone/Android), реальный Windows High Contrast (проверена только эмуляция `forced-colors: active` в Chromium).
- Zoom 200 %/400 %, reflow 320 CSS px (отдельно не прогонялось).
- Печать в PDF (проверена только print-media эмуляция; разрывы страниц не оценивались).
- Node 24 (как в CI) — сборки и прогоны на Node 22.
- Визуальное сравнение «до/после» будет выполнено на candidate SHA IRIS; ниже — baseline «до».

## main@4fc661b · `4fc661bfb564318bee37c0df771a5e32c9069dd6`

Прогон: 2026-12-01T00:21:46.916Z → 2026-12-01T00:25:50.108Z · base `http://127.0.0.1:4106` · results: `main/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/109 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | ✅ words 567 vs 567 (JS) | 565 words vs 567 (screen) | 200 | 0/107 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | нет |
| Каталог | `/films` | 200 | 0/31 | 0 | 12 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 134 vs 134 (JS) | 132 words vs 134 (screen) | 200 | 0/28 | 0 | 12 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/325 | 0 | 49 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 2077 vs 2077 (JS) | 2075 words vs 2077 (screen) | 200 | 0/310 | 0 | 50 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` | 200 | 0/56 | 0 | 21 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 457 vs 452 (JS) | 369 words vs 452 (screen) | 200 | 0/54 | 0 | 21 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Study | — | нет на этом SHA (/films/the-truman-show/study/kitchen→404, /study/kitchen→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| DIVE | — | нет на этом SHA (/films/the-truman-show/dive→404, /dive→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Session (индекс) | — | нет на этом SHA (/films/the-truman-show/session→404, /session→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Session (вход) | — | нет на этом SHA (discover source /films/the-truman-show/session → 404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |

### Находки (14)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · nojs: без JS слов 457 vs 452 с JS (Δ5)
- ⚠ Reader · desktop · print: print скрывает часть контента — 369 слов vs 452 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## gm02@73ee7ab · `73ee7aba4686eac16ae83332d344929de15a305c`

Прогон: 2026-12-01T00:25:50.727Z → 2026-12-01T00:30:39.143Z · base `http://127.0.0.1:4107` · results: `gm02/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 147 vs 139 (JS) | 147 words vs 139 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | ❌ 1/66 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | ❌ 1/66 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 760 vs 742 (JS) | 742 words vs 742 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (индекс) | — | нет на этом SHA (/films/the-truman-show/session→404, /session→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Session (вход) | — | нет на этом SHA (discover source /films/the-truman-show/session → 404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |

### Находки (25)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Каталог · desktop · nojs: без JS слов 147 vs 139 с JS (Δ8)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 66 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Reader · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 66 проверенных (1 уникальных сочетаний); кропы: `reader.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 760 vs 742 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 758 vs 740 с JS (Δ18)

## e81@20f7c51 · `20f7c51d7b525db64d548a0d881a6073b383ef38`

Прогон: 2026-12-01T00:30:39.796Z → 2026-12-01T00:34:55.993Z · base `http://127.0.0.1:4108` · results: `e81/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/73 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 353 vs 353 (JS) | 353 words vs 353 (screen) | 200 | 0/69 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 149 vs 149 (JS) | 149 words vs 149 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 561 vs 561 (JS) | 769 words vs 561 (screen) | 200 | ❌ 1/72 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` | 200 | 0/74 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 561 vs 561 (JS) | 769 words vs 561 (screen) | 200 | ❌ 1/72 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Study | — | нет на этом SHA (/films/the-truman-show/study/kitchen→404, /study/kitchen→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 761 vs 743 (JS) | 743 words vs 743 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (индекс) | — | нет на этом SHA (/films/the-truman-show/session→404, /session→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Session (вход) | — | нет на этом SHA (discover source /films/the-truman-show/session → 404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |

### Находки (67)

- ⚠ Главная · desktop · screen: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · reduced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Главная · desktop · forced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
- ⚠ Главная · desktop · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Главная · desktop · print: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Главная · mobile · screen: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · reduced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Главная · mobile · forced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
- ⚠ Главная · mobile · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · desktop · screen: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Каталог · desktop · reduced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · desktop · forced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · desktop · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · desktop · print: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · mobile · screen: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Каталог · mobile · reduced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · mobile · forced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Каталог · mobile · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · desktop · screen: console errors — 3 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · reduced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · desktop · forced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ⚠ Фильм · desktop · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · desktop · print: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · mobile · screen: console errors — 3 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · reduced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · mobile · forced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
- ⚠ Фильм · mobile · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · desktop · screen: console errors — 3 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · reduced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · desktop · forced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
- ⚠ Reader · desktop · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · desktop · print: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · mobile · screen: console errors — 3 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ❌ Reader · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `reader.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · reduced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · mobile · forced: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
- ⚠ Reader · mobile · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · desktop · screen: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · reduced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · desktop · forced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · desktop · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · desktop · nojs: без JS слов 761 vs 743 с JS (Δ18)
- ⚠ DIVE · desktop · print: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · mobile · screen: console errors — 2 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · reduced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · mobile · forced: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · mobile · nojs: console errors — 1 (первое: `Failed to load resource: the server responded with a status of 404 (Not Found)`)
- ⚠ DIVE · mobile · nojs: без JS слов 759 vs 741 с JS (Δ18)

## gm04@6380bc3 · `6380bc3`

Прогон: 2026-12-01T00:35:37.636Z → 2026-12-01T00:39:27.438Z · base `http://127.0.0.1:4109` · results: `gm04/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/35 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | ✅ words 171 vs 171 (JS) | 171 words vs 171 (screen) | 200 | 0/33 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | нет |
| Каталог | `/films` | 200 | 0/37 | 0 | 12 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 149 vs 141 (JS) | 145 words vs 141 (screen) | 200 | 0/34 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/63 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 520 vs 520 (JS) | 736 words vs 520 (screen) | 200 | 0/60 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` | 200 | 0/63 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 520 vs 520 (JS) | 736 words vs 520 (screen) | 200 | 0/60 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Study | — | нет на этом SHA (/films/the-truman-show/study/kitchen→404, /study/kitchen→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/105 | 0 | 44 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 762 vs 744 (JS) | 740 words vs 744 (screen) | 200 | 0/101 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (индекс) | `/films/the-truman-show/session` | 200 | 0/26 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 154 vs 154 (JS) | 97 words vs 154 (screen) | 200 | 0/23 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (вход) | `/films/the-truman-show/session/truman-session-02` | 200 | 0/26 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 154 vs 154 (JS) | 97 words vs 154 (screen) | 200 | 0/23 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |

### Находки (25)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Каталог · desktop · nojs: без JS слов 149 vs 141 с JS (Δ8)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 762 vs 744 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 756 vs 738 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (индекс) · desktop · print: print скрывает часть контента — 97 слов vs 154 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (вход) · desktop · print: print скрывает часть контента — 97 слов vs 154 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## Легенда

- contrast: провалы/проверено по WCAG 2.x AA (4.5:1 обычный текст, 3:1 крупный ≥24 px или ≥18.66 px bold); фон берётся из пикселей отрендеренного полного скриншота после прокрутки (reveal сработал), цвет текста — computed (через canvas, с учётом opacity предков). Детектор откалиброван (harness/control.html: ровно 3 ожидаемых провала) и измеряет покадрово: текстовые узлы, целиком входящие в тайл реального вьюпорта (учёт обрезки overflow-предками, закрытых <details>, opacity < 0.1), фон — пиксели этого же тайла; для текста поверх фото/градиента считается доля площади ниже нормы (>50 % — провал, 20–50 % — partial).
- axe: нарушения тегов wcag2a/wcag2aa/wcag21aa/wcag22aa.
- keyboard/focus: Tab × 60; visibleFocus = outline или box-shadow на активном элементе; lost = фокус ушёл из документа (цикл завершён).
- reduced-motion: running@load — число анимаций через 300 мс после load; max — максимум во время прокрутки; stuck — текстовые узлы с эффективной opacity < 0.1 после прокрутки.
- forced-colors: background-clip:text и text-fill-color: transparent ломают текст в системной палитре.
