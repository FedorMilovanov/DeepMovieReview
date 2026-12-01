## До / после — кандидат IRIS R1 (`a47aaaa` / код `0b6b864`) и R1.2 (`3dbef7d` / код `1356568`)

### Что с чем сравнивается (выбор «до» доказан git-ом, не на глаз)

| Прогон | SHA | Роль | Сборка |
|---|---|---|---|
| `iris-r1@a47aaaa` | docs `a47aaaa0559a2ae5a8b792dc90844831fceec528`, код `0b6b8644299b436c5902e1eadb21707d32892d9c` | кандидат R1 «после» | `/tmp/wt/iris-r1-a47aaaa`, `npm ci` 13 s, `next build` EXIT 0 |
| `iris-r1.2@3dbef7d` | docs `3dbef7deb7f4299bb8e8c8e550290c647ce77233`, код `1356568` (порт CSS из e81 `3e480ef` + brand rename). HEAD ветки на момент публикации — `e277464` (R1.4): отличается от `3dbef7d` только `docs/supermax/INTEGRATION-CANDIDATE.md` и `tests/style-contract.test.mjs` (`git diff --stat`), `src/` идентичен — рендер не перегонялся | кандидат R1.2 «после» | `/tmp/wt/iris-r1.2-3dbef7d`, `npm ci` 12 s, `next build` 30 s EXIT 0, BUILD_ID `W7B1hYIcN2tFaXYggCAXa` |
| `gm02@2c39750` | `2c397508662b259d6c324df71da9d3638792e9d5` (РЕД.56) | **точное «до» главной** — единственный GM-02 SHA внутри R1 (`git merge-base --is-ancestor 2c39750 a47aaaa` = yes; `73ee7ab`, `47979dd`, `2f34934`, `8a871ea`, `f81f24a` = **no** и для `3dbef7d` тоже) | `/tmp/wt/gm02-2c39750`, BUILD_ID `Xh9GbSEjUWjldxX5V8bYw` |
| `gm02@f81f24a` | `f81f24abcbfdda1f889323b649c9a45cd947b0d7` (РЕД.57–61) | текущая линия GM-02, только `--only=home` — «что уже есть у GM-02 и чего нет в кандидате» | `/tmp/wt/gm02-f81f24a`, BUILD_ID `18D2_WdJRAjG162XSWnEs` |
| `gm02@73ee7ab`, `e81@20f7c51`, `gm04@6380bc3`, `main@4fc661b` | см. разделы ниже | базовые прогоны фазы A (не «до» для кандидата) | см. `baseline/` |

Сравнения: `candidate/iris-r1-a47aaaa/COMPARE.md`, `candidate/iris-r1.2-3dbef7d/COMPARE.md` (+ `pairs/*.before-after.jpg`, 32 пары каждый: до | после, 640 px, magenta-разделитель). В каталогах кандидатов оставлены `results.json` (все числа всех режимов), viewport-снимки `*.screen.jpg`, полные `*.screen-full.jpg` обычных поверхностей и кропы провалов `*.failNN.png`; полные снимки режимов reduced/forced/nojs/print не хранятся (только числа).

### Главная `/` — до → после (Chromium 153.0.8010.0; D = 1440×900, M = 390×844)

| Критерий | gm02@2c39750 «до» | iris-r1 @a47aaaa | iris-r1.2 @3dbef7d | gm02@f81f24a (линия GM-02) |
|---|---|---|---|---|
| contrast fail/checked D · M | **1**/82 · **2**/77 | **1**/82 · **2**/77 (🔁 те же) | **0**/82 · **0**/77 ✅ | 0/82 · 0/77 |
| axe | 0 | 0 | 0 | 0 |
| tab-цели (distinct / tabbable) D | 13 / 17 | **11 / 16** ❌ | **11 / 16** ❌ | 13 / 17 |
| `<h1>` accessible name | «Look beyond**the** frame» (без пробела) | то же | то же | «Look beyond the frame» ✅ |
| рил `ul.coverReelTrack` tabindex | 0 | **−1** | **−1** | 0 |
| карточка рила на 390 px | 304.75×127.5 (2.39:1) | 304.75×127.5 | **320×220 (16/11, min-height 220)** ⚠ | 304.75×127.5 |
| forced-colors: подпись рила | без плашки, поверх постера | то же | то же ⚠ | Canvas-плашка (РЕД.58) ✅ |
| reduced-motion (load/max/stuck) | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| слова D | 363 | 363 | 363 | 363 |

Провалы контраста «до» (кропы `candidate/iris-r1-a47aaaa/*.fail0*.png` — просмотрены): индекс «01» `#e8cba1` на `#656669` 3.69:1 (D, 9.6 px) и 4.02:1 (M); заголовок «Шоу Трумана» `#f4f0e9` на `#adbbca` **1.72:1** (M, 15.2 px, светлое небо постера). В R1.2 все три закрыты (✅ FIXED в COMPARE.md).

### Остальные поверхности (R1.2, все 11 маршрутов: HTTP 200, HTTP ≥400 — нет, console errors — нет, axe 0, h1 = 1, overflowX нет, невидимый фокус 0, forced clip/fill 0/0, skip-link первый, ловушек и tabindex > 0 нет)

| Поверхность | contrast D · M | focus D/M | слова D | reduced |
|---|---|---|---|---|
| catalog `/films` | 0/38 · 0/37 | 11/11 | 147 | 0 |
| film (NONE) | 0/72 · **1**/68 🔁 | 19/19 | 571 | 0 |
| reader (NONE) | 0/72 · **1**/68 🔁 | 19/19 | 571 | 0 |
| study `/study/kitchen` | 0/22 · 0/21 | 9/9 | 100 | 0 |
| dive | 0/106 · 0/104 | 43/43 | 742 | 0 |
| session · session-entry | 0/27 · 0/26 | 8/8 | 152 | 0 |
| film-full `?spoilers=full` | 0/444 · **1**/427 | 24/23 | 6440 | **2/2/0** ❌ |
| film-ending `?spoilers=ending` | 0/421 · **1**/409 | 24/23 | 5983 | 0 |
| reader-full | 0/444 · **1**/427 | 24/23 | 6440 | **2/2/0** ❌ |

### Находки по кандидату (R1.2 = `3dbef7d`; для R1 — те же, кроме № 7)

1. **❌ Клавиатура, главная: рил потерял две таб-цели (13 → 11).** `button «Предыдущая обложка»`, `button «Следующая обложка»` и `ul.coverReelTrack` имеют `tabIndex={-1}` (`src/components/home/cover-reel.tsx:86, 89, 94` @3dbef7d). Внедрено e81-коммитом `fcc671a` («align cover reel with journal req…»), в кандидат попало через cherry-pick IRIS `009ecde`; в GM-02 (`2c39750`, `f81f24a`) — `tabindex` нет / `0` (проба `harness/probes/reel.mjs`). Карточки остаются достижимы Tab-ом (фокус автоскроллит трек), но `aria-label` «Обложки фильмов — листайте стрелками или свайпом» теперь вводит в заблуждение: стрелки работают только с фокусом на треке. Это не контраст и не axe-нарушение — решение за владельцем/IRIS: либо принять паттерн e81 и убрать «стрелками» из label, либо вернуть `tabindex=0` как в GM-02.
2. **⚠ Мобильная геометрия карточки рила изменена вместе с портом контраста:** `cover-reel.css` @3dbef7d:56–59 `grid-auto-columns:min(420px, 90%)`, `aspect-ratio:16/11`, `min-height:220px` → карточка 320×220 вместо 304.75×127.5 (+73 % высоты, кропы `candidate/iris-r1.2-3dbef7d/reel.mobile.r1.2.png` vs `reel.mobile.gm02-2c39750.png`). Desktop не изменился (трек 1278.7×312.5 на обеих). Это видимая redesign-перемена канонической карточки GM-02 — не контраст-фикс; предупреждение NOEMA о конфликте `cover-reel.css` подтверждается. У самого GM-02 контраст главной закрыт РЕД.57 (`73ee7ab`) **только scrim-ом** — без геометрии, семантики и tabindex (мой базовый прогон gm02@73ee7ab: 0/82 · 0/77, focus 13/13).
3. **❌ (🔁 унаследовано) Плашка входа фильма на 390 px — 2.16:1** `#f2eee6` на `#aca393`, `p` 20.8 px/400, «Что дороже: безопасная клетка…» — на film, reader, film-full, film-ending, reader-full (один и тот же элемент). IRIS P0; фикс GM-02 `8a871ea` (РЕД.60, вопрос уведён с фото) в кандидате **нет**. Расхождение с цифрой IRIS 1.28:1 объясняю разной точкой замера (IRIS: `#F2EEE6` на `rgb(220,212,193)` — светлее); не привожу к одному числу намеренно.
4. **❌ reduced-motion на film-full и reader-full (D и M): 2 анимации выполняются при загрузке** под `prefers-reduced-motion: reduce` — WAAPI `Animation` на `div.*_optics`, duration 12000 ms, iterations 1 (проба `/tmp/arena-browser/anim.mjs`, `document.getAnimations()`). Источник: `src/components/experience/verdict-core.tsx:174–177, 218–222` — Framer Motion `transition={{ duration: 12, repeat: reducedMotion ? 0 : Infinity }}`: `repeat: 0` оставляет конечный 12-секундный tween. Элемент декоративный (`aria-hidden`), stuck 0, на NONE/ENDING — 0. Предложение: `duration: reducedMotion ? 0 : 12` или `initial={false}`.
5. **⚠ `<h1>` accessible name «Look beyondthe frame»** — `<span>Look beyond</span><em>the frame</em>` без пробела (проба `harness/probes/h1probe.mjs`): 2c39750, R1, R1.2 — одинаково; в GM-02 `f81f24a` — с пробелом (РЕД.59 `2f34934`). Независимо подтверждает VERNIER R1-DEF-02; axe это не помечает.
6. **⚠ forced-colors, рил главной:** эмуляция Chromium применяет системные цвета по-настоящему (body → `rgb(255,255,255)`/`rgb(0,0,0)`, ссылки → `rgb(0,0,159)`, градиент scrim срезан: `backgroundImage: none`), но подпись `.coverReelCaption` на R1/R1.2 — `rgba(255,255,255,0)`: текст лежит прямо на постере. Мой rendered-contrast в режиме forced даёт **0** провалов на текущих постерах (под подписью «Шоу Трумана» — светлая дорога), то есть читаемость держится на конкретном арте, не на CSS. В GM-02 `47979dd` (РЕД.58) подпись получает Canvas-плашку (`captionBg rgb(255,255,255)` на f81f24a). Кропы: `candidate/iris-r1.2-3dbef7d/forced-colors.reel.desktop.r1.2.png` vs `…gm02-f81f24a.png`. Подтверждает VERNIER R1-DEF-02 (forced-colors). С правки от 2026-12-01 harness меряет rendered-contrast и в режиме forced (раньше — только CSS-эвристики clip/fill/blend).
7. **✅ В R1.2 закрыто (vs 2c39750):** «01» D 3.69 → pass, «01» M 4.02 → pass, «Шоу Трумана» M 1.72 → pass. Новый `summary «Качество / Авто»` (ExperienceControls) — законная таб-цель.
8. **Наблюдения ⚠ (не провалы):** `mix-blend-mode` 1–2 элемента на home/film/reader (forced-режим, GM-02 закрыл РЕД.61 — в кандидате нет); Session print 97 слов vs 152; DIVE no-JS Δ18 слов.

### Ответ на запрос IRIS о «знаке SEXTANT» (D4, порт `20f7c51`)

- **R1 `a47aaaa` (до порта): порт `20f7c51` целым коммитом — не подписываю.** `git diff a47aaaa 20f7c51 -- src/components/home/cover-reel.tsx src/styles/home/cover-reel.css`: помимо контраста (индекс `#f2eee6`, плотнее scrim, явные цвета заголовка) e81 **откатывает РЕД.56** (убирает `.coverReelMeta/.coverReelAvailability`, возвращает `.coverReelStatus` + тизер), меняет мобильную геометрию и ставит `tabIndex={-1}`. Это не «контраст-фикс», а другая версия компонента.
- **R1.2 `3dbef7d` (IRIS портировал только CSS из `3e480ef`, до этого знака): по критерию контраста — подтверждаю.** Измерено: главная 0/82 · 0/77, axe 0, семантика РЕД.56 сохранена. Два условия, требующие явного решения владельца: № 2 — мобильная геометрия 16/11 (пришла **с портом** `3e480ef`; IRIS в §3.5 R1.4 сам называет её предметом знака: «рил выше на 92 px») и № 1 — `tabIndex=-1` (пришла **не с портом**, а с cherry-pick `009ecde` в R1; в R1.2 сохраняется). Утверждение IRIS «всё остальное — чистый выигрыш контраста без потери функций» верно для R1 → R1.2, но не для GM-02 → кандидат: относительно линии GM-02 (`2c39750`/`f81f24a`, tabindex 0) клавиатура теряет 2 таб-цели и стрелочную прокрутку трека, которую обещает `aria-label`.
- **Альтернатива с меньшим риском для того же результата по контрасту** — GM-02 РЕД.57 `73ee7ab` (только scrim): измерено 0/82 · 0/77, focus 13/13, геометрия и tabindex не тронуты. Оба измерения — только Chromium 153, 1440/390.
- **Готовые фиксы линии GM-02, которых всё ещё нет в кандидате (все проверены мною на `f81f24a`, home):** РЕД.57 контраст, РЕД.58 forced-colors плашка, РЕД.59 h1 name, РЕД.60 P0-плашка фильма (не на home — NOT RUN мною, принимается по отчёту GM-02 7296791881), РЕД.61 blend 0.

### Команды (R1.2; R1 — аналогично с `a47aaaa`/порт 4110)

```
bash /tmp/dmr/build-candidate.sh                      # name=iris-r1.2-3dbef7d ref=3dbef7d: git archive → npm ci (12 s) → next build (30 s, EXIT 0)
cd /tmp/wt/iris-r1.2-3dbef7d && DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test npx next start -p 4112
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4112 --label="iris-r1.2@3dbef7d" --out=/tmp/acc/final/iris-r12 --routes=harness/routes.candidate.json   # exit 0; 11 поверхностей × 2 вьюпорта × 5 режимов
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4113 --label="gm02@f81f24a" --only=home --out=/tmp/acc/final/gm02-f81f24a   # exit 0
node harness/compare.mjs --candidate=/tmp/acc/final/iris-r12 --baseline=/tmp/acc/final/gm02-2c39750 --baseline=/tmp/acc/final/gm04 --out=candidate/iris-r1.2-3dbef7d/COMPARE.md --pairs=candidate/iris-r1.2-3dbef7d/pairs
node harness/shots.mjs --in=/tmp/acc/final/iris-r12 --out=candidate/iris-r1.2-3dbef7d --width=640 --quality=55 && cp /tmp/acc/final/iris-r12/results.json candidate/iris-r1.2-3dbef7d/
# пробы: harness/probes/{h1probe,reel,fcprobe}.mjs (порт в коде пробы)
```

### NOT RUN на кандидате (не подменять PASS)

Firefox, WebKit, NVDA, JAWS, VoiceOver, TalkBack, физические устройства, реальная Windows High Contrast (только эмуляция Chromium `forcedColors: 'active'`), zoom/reflow 320 px / 400 %, уровни спойлеров MINOR/MAJOR, маршруты `/making`, `/labs/*`, `/methodology`, LCP/CLS, PDF-печать, tsc/eslint/tests (не моя роль — IRIS/VERNIER/GAUGE), Vercel. Для `gm02@f81f24a` прогнана только главная (`--only=home`), РЕД.60 (плашка фильма) мною не измерялся.

