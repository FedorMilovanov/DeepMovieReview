# SEXTANT · матрица визуальной и браузерной приёмки

Инструмент: `harness/accept.mjs` (Playwright 1.64.1 + Chromium 153.0.8010.0, axe-core 4.11.0, собственный rendered-contrast с калибровкой на контрольной странице). Вьюпорты: desktop 1440×900, mobile 390×844. Режимы: screen (метрики, скриншоты, rendered contrast WCAG AA, axe wcag2a/2aa/21aa/22aa, Tab-обход), reduced (prefers-reduced-motion), forced (forced-colors: active), no-JS, print (print-media эмуляция, только desktop).

Окружение сборок: `DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`, Node 22.22.3, Turbopack (`next build`), `next start` локально. Все SHA — актуальные HEAD исходных веток на момент прогона (проверены `git ls-remote`).

## До / после — кандидат IRIS R1 (`a47aaaa` / код `0b6b864`) и R1.2 (`3dbef7d` / код `1356568`)

### Что с чем сравнивается (выбор «до» доказан git-ом, не на глаз)

| Прогон | SHA | Роль | Сборка |
|---|---|---|---|
| `iris-r1@a47aaaa` | docs `a47aaaa0559a2ae5a8b792dc90844831fceec528`, код `0b6b8644299b436c5902e1eadb21707d32892d9c` | кандидат R1 «после» | `/tmp/wt/iris-r1-a47aaaa`, `npm ci` 13 s, `next build` EXIT 0 |
| `iris-r1.2@3dbef7d` | docs `3dbef7deb7f4299bb8e8c8e550290c647ce77233`, код `1356568` (порт CSS из e81 `3e480ef` + brand rename). HEAD ветки на момент публикации — `e277464` (R1.4): отличается от `3dbef7d` только `docs/supermax/INTEGRATION-CANDIDATE.md` и `tests/style-contract.test.mjs` (`git diff --stat`), `src/` идентичен — рендер не перегонялся | кандидат R1.2 «после», 13 поверхностей | `/tmp/wt/iris-r1.2-3dbef7d`, `npm ci` 12 s, `next build` 30 s EXIT 0, BUILD_ID `W7B1hYIcN2tFaXYggCAXa` |
| `gm02@2c39750` | `2c397508662b259d6c324df71da9d3638792e9d5` (РЕД.56) | **точное «до» главной** — единственный GM-02 SHA внутри R1 (`git merge-base --is-ancestor 2c39750 a47aaaa` = yes; `73ee7ab`, `47979dd`, `2f34934`, `8a871ea`, `f81f24a` = **no** и для `3dbef7d` тоже) | `/tmp/wt/gm02-2c39750`, BUILD_ID `Xh9GbSEjUWjldxX5V8bYw` |
| `gm02@f81f24a` | `f81f24abcbfdda1f889323b649c9a45cd947b0d7` (РЕД.57–61) | текущая линия GM-02: `home`, `film`, `reader` (`--only`) — «что уже есть у GM-02 и чего нет в кандидате»; проверка РЕД.60 (P0) | `/tmp/wt/gm02-f81f24a`, BUILD_ID `18D2_WdJRAjG162XSWnEs` |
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
| кикер рила «Выбор фильма» | `<p>` 10.88 px, meta 500, box 146×14 | **`<h2>` 57.6 px Georgia, box 557×66** ⚠ | то же ⚠ | `<p>` 10.88 px |
| карточка рила на 390 px | 304.75×127.5 (2.39:1) | 304.75×127.5 | **320×220 (16/11, min-height 220)** ⚠ | 304.75×127.5 |
| 320 px + text-spacing (1.4.12) | чисто | **рил-хед 349 px, обрезан на 29 px** ⚠ | то же ⚠ | чисто |
| forced-colors: подпись рила | без плашки, поверх постера | то же | то же ⚠ | Canvas-плашка (РЕД.58) ✅ |
| reduced-motion (load/max/stuck) | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Back → film@FULL: CLS (scrollY) | **0.41** (1800 ✓) | **0.41** (1800 ✓) | **0.41** / **390: 0.84** (1800 ✓) | 0.41 (1800 ✓) → РЕД.63 `615b6d6`: **0.0009** / 390: **0** |
| Карточка рила на 390: карточка / колонка трека, px | 305 / 305 | 320 / 312 → наложение на соседа ≤375 (4/16/32 на 375/360/320) | 320 / 312 (то же) | 305 / 305; **+D: 312 / 312**, зазор 16 на 430–320 |
| слова D | 363 | 363 | 363 | 363 |

Провалы контраста «до» (кропы `candidate/iris-r1-a47aaaa/*.fail0*.png` — просмотрены): индекс «01» `#e8cba1` на `#656669` 3.69:1 (D, 9.6 px) и 4.02:1 (M); заголовок «Шоу Трумана» `#f4f0e9` на `#adbbca` **1.72:1** (M, 15.2 px, светлое небо постера). В R1.2 все три закрыты (✅ FIXED в COMPARE.md).

### Остальные поверхности (R1.2, все 14 маршрутов, `/methodology` добавлен 01.12 03:14Z; «Reader» = `/films/the-truman-show/article` → **308** на досье, отдельной страницы нет: HTTP 200, HTTP ≥400 — нет, console errors — нет, axe 0, h1 = 1, overflowX нет, невидимый фокус 0, forced clip/fill 0/0, skip-link первый, ловушек и tabindex > 0 нет)

| Поверхность | contrast D · M | focus D/M | слова D | reduced |
|---|---|---|---|---|
| catalog `/films` | 0/38 · 0/37 | 11/11 | 147 | 0 |
| film (NONE) | 0/72 · **1**/68 🔁 | 19/19 | 571 | 0 |
| reader (NONE) | 0/72 · **1**/68 🔁 | 19/19 | 571 | 0 |
| study `/study/kitchen` | 0/22 · 0/21 | 9/9 | 100 | 0 |
| dive | 0/106 · 0/104 | 43/43 | 742 | 0 |
| session · session-entry | 0/27 · 0/26 | 8/8 | 152 | 0 |
| film-full `?spoilers=full` | 0/444 · **1**/427 | 24/23 | 6440 | **2/2/0** ❌ |
| film-minor `?spoilers=minor` | 0/125 · **1**/121 | 20/20 | 1228 | 0 |
| film-major `?spoilers=major` | 0/229 · **1**/220 | 24/23 | 2847 | 0 |
| film-ending `?spoilers=ending` | 0/421 · **1**/409 | 24/23 | 5983 | 0 |
| reader-full | 0/444 · **1**/427 | 24/23 | 6440 | **2/2/0** ❌ |

Единственный мобильный провал на всех film/reader-поверхностях — один и тот же элемент (плашка входа, находка № 3). GM-02 `f81f24a` (home + film + reader): home 0/82 · 0/77, film 0/68 · **0/67**, reader 0/68 · **0/67**, axe 0, focus 13/18/18, reduced 0, forced clip/fill 0.

### Находки по кандидату (R1.2 = `3dbef7d`; для R1 — те же, кроме № 7)

1. **❌ Клавиатура, главная: рил потерял две таб-цели (13 → 11).** `button «Предыдущая обложка»`, `button «Следующая обложка»` и `ul.coverReelTrack` имеют `tabIndex={-1}` (`src/components/home/cover-reel.tsx:86, 89, 94` @3dbef7d). Внедрено e81-коммитом `fcc671a` («align cover reel with journal req…»), в кандидат попало через cherry-pick IRIS `009ecde`; в GM-02 (`2c39750`, `f81f24a`) — `tabindex` нет / `0` (проба `harness/probes/reel.mjs`). Карточки остаются достижимы Tab-ом (фокус автоскроллит трек), но `aria-label` «Обложки фильмов — листайте стрелками или свайпом» теперь вводит в заблуждение: стрелки работают только с фокуса на треке; axe это не ловит. Решение за владельцем/IRIS: либо принять паттерн e81 и убрать «стрелками» из label, либо вернуть `tabindex=0` как в GM-02.
2. **⚠ Мобильная геометрия карточки рила изменена вместе с портом контраста:** `cover-reel.css` @3dbef7d:56–59 `grid-auto-columns:min(420px, 90%)`, `aspect-ratio:16/11`, `min-height:220px` → карточка 320×220 вместо 304.75×127.5 (+73 % высоты, кропы `candidate/iris-r1.2-3dbef7d/reel.mobile.r1.2.png` vs `reel.mobile.gm02-2c39750.png`). Desktop не изменился (трек 1278.7×312.5 на обеих). Это видимая redesign-перемена канонической карточки GM-02 — не контраст-фикс; предупреждение NOEMA о конфликте `cover-reel.css` подтверждается. У самого GM-02 контраст главной закрыт РЕД.57 (`73ee7ab`) **только scrim-ом** — без геометрии, семантики и tabindex (мой базовый прогон gm02@73ee7ab: 0/82 · 0/77, focus 13/13).
3. **❌ (🔁 унаследовано) Плашка входа фильма на 390 px — 2.16:1** `#f2eee6` на `#aca393`, `p` 20.8 px/400, «Что дороже: безопасная клетка…» — на film, reader, film-full, film-minor, film-major, film-ending, reader-full (один и тот же элемент). IRIS P0. **Фикс GM-02 РЕД.60 `8a871ea` проверен мною на `f81f24a`: film/reader mobile 0/67 (было 1/66 @2c39750), desktop 0/68** — иллюстрация 16/10 сверху, весь текст на сплошной `--surface-1`-панели под ней (кроп `baseline/gm02-f81f24a/film.mobile.screen.jpg`), forced-colors: Canvas-плашка в CSS, reduced 0. В кандидате (`a47aaaa`, `3dbef7d`) РЕД.60 нет. Побочно РЕД.60 удаляет 4 файла `public/art/observatory-*.webp` (~255 КБ): `git grep` — 0 ссылок и на `2c39750`, и на `f81f24a` (мёртвые файлы РЕД.37); факт для владельца, не моя оценка. Расхождение с цифрой IRIS 1.28:1 — другая точка замера фона (`rgb(220,212,193)` светлее); свожу оба числа, не привожу к одному. **Статус на IRIS HEAD `aaccf74` (03:22Z): ✅ закрыто** — IRIS дал плашке собственный скрим под текстом (`entry-plate.css` +24, D11), геометрия не изменилась; мой прогон `aaccf74`: film **0/68**, film-full **0/427**, reader-full **0/427** @390, worst = null, 1440 — 0/72·0/444; знак и снимки до/после — `candidate/iris-head-aaccf74/PLATE-SIGN.md`. Альтернатива GM-02 РЕД.60 (текст под картинкой) тоже 0 — выбор дизайна за владельцем.
4. **❌ reduced-motion на film-full и reader-full (D и M): 2 анимации выполняются при загрузке** под `prefers-reduced-motion: reduce` — WAAPI `Animation` на `div.*_optics`, duration 12000 ms, iterations 1 (проба `document.getAnimations()`). Источник: `src/components/experience/verdict-core.tsx:174–177, 218–222` — Framer Motion `transition={{ duration: 12, repeat: reducedMotion ? 0 : Infinity }}`: `repeat: 0` оставляет конечный 12-секундный tween. Элемент декоративный (`aria-hidden`), stuck 0, на NONE/MINOR/MAJOR/ENDING — 0. Предложение: `duration: reducedMotion ? 0 : 12` или `initial={false}`. **Статус (04:50Z):** рецепт A (`transition={reducedMotion ? { duration: 0 } : { duration: 12, repeat: Infinity, ease: "easeInOut" }}`, без `initial={false}` — оно снимает mount-анимацию у всех) проверен на scratch и на моей сборке GM-02 HEAD `2595a87` (РЕД.67 `7802002c`): под reduce opticsFrames 3/3 (≈206/199 мс), finalRunning **0**; без reduce 171/180, finalRunning 69. **На линии GM-02 закрыто; в кандидате `aaccf74` порта нет — под reduce opticsFrames 174/178 (≈3 с), finalRunning 2 — открыто.** Лог `baseline/gm02-2595a87/firstframe-reduce-2595a87-vs-aaccf74.log`.
5. **⚠ `<h1>` accessible name «Look beyondthe frame»** — `<span>Look beyond</span><em>the frame</em>` без пробела (проба `harness/probes/h1probe.mjs`): 2c39750, R1, R1.2 — одинаково; в GM-02 `f81f24a` — с пробелом (РЕД.59 `2f34934`). Независимо подтверждает VERNIER R1-DEF-02; axe это не помечает.
6. **⚠ forced-colors, рил главной:** эмуляция Chromium применяет системные цвета по-настоящему (body → `rgb(255,255,255)`/`rgb(0,0,0)`, ссылки → `rgb(0,0,159)`, градиент scrim срезан: `backgroundImage: none`), но подпись `.coverReelCaption` на R1/R1.2 — `rgba(255,255,255,0)`: текст лежит прямо на постере. Мой rendered-contrast в режиме forced даёт **0** провалов на текущих постерах (под подписью «Шоу Трумана» — светлая дорога), то есть читаемость держится на конкретном арте, не на CSS. В GM-02 `47979dd` (РЕД.58) подпись получает Canvas-плашку (`captionBg rgb(255,255,255)` на f81f24a). Кропы: `candidate/iris-r1.2-3dbef7d/forced-colors.reel.desktop.r1.2.png` vs `…gm02-f81f24a.png`. Подтверждает VERNIER R1-DEF-02 (forced-colors). С правки от 2026-12-01 harness меряет rendered-contrast и в режиме forced (раньше — только CSS-эвристики clip/fill/blend).
7. **✅ В R1.2 закрыто (vs 2c39750):** «01» D 3.69 → pass, «01» M 4.02 → pass, «Шоу Трумана» M 1.72 → pass. Новый `summary «Качество / Авто»` (ExperienceControls) — законная таб-цель.
8. **Наблюдения ⚠ (не провалы):** `mix-blend-mode` 1–2 элемента на home/film/reader (forced-режим, GM-02 закрыл РЕД.61 — в кандидате нет); Session print 97 слов vs 152; DIVE no-JS Δ18 слов.
9. **⚠ Визуальное, не заявлено в A/B IRIS: типографика кикера рила «Выбор фильма».** GM-02: `<p class="coverReelKicker">` → правило `.coverReelKicker → 500 .68rem var(--font-meta)` → **10.88 px**, box 146×14. Кандидат (R1 и R1.2): тот же cherry-pick `009ecde` сделал кикер `<h2 class="coverReelKicker">`, и побеждает правило журнала `.journalFilms h2 → 400 clamp(2rem, 4vw, 3.8rem) / 1.15 Georgia, serif` (специфичность 0-1-1 > 0-1-0) → **57.6 px на 1440 (box 557×66), 32 px на 390 (box 242×74), letter-spacing −1.7 px** (проба `harness/probes/kicker.mjs` перечисляет победившие правила). В e81 `20f7c51` так же — это целостный дизайн e81 «journal» (крупный serif-заголовок + свои карточки с тизером); в кандидате получился гибрид: заголовок e81 поверх карточек GM-02 РЕД.56. Ни axe, ни контраст, ни клавиатура этого не видят. Кропы: `candidate/iris-r1.2-3dbef7d/reel-head.desktop.{r1.2,gm02-2c39750,e81-20f7c51}.jpg`. A/B-таблица IRIS (§3.5) называет единственным изменением композиции «рил выше на 92 px» — этот сдвиг в ней отсутствует. Решение владельца: принять заголовок журнала (тогда это надо внести в A/B) или вернуть кикеру его стиль при сохранении `<h2>` (селектор выше специфичностью).
10. **⚠ 320 CSS px + text-spacing (WCAG 1.4.12):** на кандидате под инъекцией `line-height 1.5 / letter-spacing .12em / word-spacing .16em` `div.coverReelHead` («Выбор фильма» + `div.coverReelNav` с кнопками) занимает 332–349 px внутри `div.appShell { overflow-x: clip }` → кнопка «Следующая обложка» обрезается на 29 px. Без text-spacing — чисто; у GM-02 (`2c39750`, `f81f24a`) чисто в обоих случаях. Следствие № 9 (32-px заголовок + nav не помещаются). Проба `harness/probes/wide320b.mjs` (порт внутри).
11. **✅ Reflow 320 px (WCAG 1.4.10), все 13 маршрутов кандидата:** горизонтального переполнения страницы нет (`scrollWidth = 320`), в т.ч. под text-spacing; обрезанного текста в `overflow:hidden`-контейнерах — 0 (единственный ⚠ — № 10). `candidate/iris-r1.2-3dbef7d/reflow-320.json`, проба `harness/probes/reflow.mjs`.

12. **❌ Back/forward и deep-link на film@FULL: CLS 0.41–0.47 на 1440, 0.84 на 390 (poor > 0.25) — маршрут «storage/back-navigation» по указанию владельца [7298572909](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7298572909).** Проба `harness/probes/backnav.mjs` (VERIFIED в сессии; детали и сырые данные — `candidate/iris-r1.2-3dbef7d/BACKNAV.md`): Back → film@FULL восстанавливает URL/слова/scrollY, но даёт **CLS 0.4113** (обычная загрузка 0.0009; **на 390 — 0.8435**), reload в глубокой прокрутке — 0.47 (390 — 0.84), deep-link `#truman-article-method` — 0.43 с уходом якоря на −627 px (= N10 VERNIER, первопричина — SSR-оглавление в потоке). Одинаково на R1, R1.2 и GM-02 `2c39750`/`f81f24a`; **GM-02 РЕД.63 `615b6d6` (11 строк) проверен мною: 0.0009 / 0.0009 / 0.028 и якорь +160 px** — в кандидате и в IRIS HEAD `7af99da` его нет. **Предусловие порта** (независимо воспроизвёл VERNIER [7298739219](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7298739219), `harness/probes/outlinenojs.mjs`): на `615b6d6` в режиме `scripts-blocked` (JS on, `.js` заблокированы) `nav.sectionShell.articleOutline` → `display:none`/0 px — оглавление исчезает и из AX; на кандидате и `2c39750` в этом режиме fallback на месте (grid 787 px), no-JS и JS режимы у всех в норме. **РЕД.65 `3e2224b` (03:29Z) проверен мною (сборка моя, :4117; `harness/probes/outline65.mjs`): в no-JS и `scripts-blocked` оглавление на месте — `details.sectionShell.articleOutlineFallback` «Разделы статьи» (28 px, свёрнут, в конце статьи), якорь deep-link +160 (1440) / +146 (390) во всех трёх режимах; backnav: Back → film@FULL CLS 0.0009 (1440) / 0 (390), reload в глубокой прокрутке 0.038 / 0.0193 — РЕД.63+65 вместе не регрессируют N10, предусловие закрыто.** Storage-часть маршрута чистая: режим «Lite» → `localStorage['dmr:experience-mode']`, переживает reload / навигацию / Back на всех 5 сборках; **DIVE** — «Зафиксировать исследование» → `localStorage['dmr:investigation:v1:the-truman-show']` (schemaVersion 1), переживает reload / главную / Back (кандидат и GM-02 `615b6d6`); **Session** — клик по зоне «1 Инструменты в руках» → `sessionStorage['dmr:session:truman-session-02:FULL']` = `{"marked":["k-tools"],…}`, `aria-pressed false→true`, после reload и Back — pressed=true, значение то же (на GM-02 маршрута `session/truman-session-02` нет — 404); при уровне NONE Session закрыт гейтом (104 слова, без кнопок) — `BACKNAV.md`, проба `storageroutes.mjs`. Попутные факты: контрол уровня спойлеров спрятан в свернутом `details#film-evidence-appendix` внизу страницы (пользователь должен открыть «Приложение»); **`/films/the-truman-show/article` → 308 на досье** — отдельной страницы Reader на этих линиях нет, строки «Reader» в матрице = досье после редиректа (колонка маршрута теперь это показывает); видимой ссылки film@FULL → Reader нет (= R1-DEF-03 VERNIER). **На IRIS HEAD `44c8a52` (`backnav.mjs`, 1440): Back → film FULL CLS 0.4113, reload в глубокой прокрутке 0.4719 — цифры те же, что на `aaccf74`; GM-02 `2595a87` — 0.0009 / 0.0388.**

12a. **❌ (под-пункт 12; найдено при перепроверке GM-02 РЕД.68 по прямому запросу) DIVE-подсказка «Интерактивные выборы и заметки требуют JavaScript…» на кандидате `aaccf74` лежит в `<noscript>` и не показывается, когда скрипты загружены, но заблокированы (scripts-blocked).** Проба `harness/probes/divehint.mjs` (`label:port …`, `/films/the-truman-show/dive?spoilers=full`, 1440 и 390, режимы nojs / scripts-blocked / js): на `aaccf74` и GM-02 `57104e4b` под nojs подсказка видна (источник — `<noscript>`), под scripts-blocked — **hintVisible=0, 742/741 слово, 26 disabled-контролов без объяснения**; на GM-02 `2595a87` (РЕД.68: `{!hydrated && <p className={styles.limit}>…</p>}`) подсказка видна в обоих режимах (760/758 слова, 26/27 disabled объяснены), под js — 742/740 слова, 0 disabled. → порт `film-quest-engine.tsx` (РЕД.68) в кандидат. CLS подсказки на `2595a87` я не измерял (0.0006 — цифра GM-02). Лог `baseline/gm02-2595a87/divehint-2595a87-57104e4b-aaccf74.log`.

12b. **❌ (под-пункт 12; класс тот же, что 12a; найдено VERNIER 7301157253 на GM-02 `2595a87`, подтверждено мною на кандидате и на e81 `c0f19fe` 06:14Z: `<noscript>`-версия на месте (5 статей, 673 слова в no-JS), но под scripts-blocked — 350 слов, fallback-`<details>` РЕД.70 в e81 не портирован). **Расширение (13:4xZ, `noscriptscan.mjs`):** тот же класс на кандидате `44c8a52` — `<noscript>`-only подсказки на **dive-full (19 слов: 693 js | 711 no-JS | 693 blocked)** и **session-full / session-entry-full (по 25 слов: 788|812|788, 712|736|712)**; на остальных 10 маршрутах blocked == no-JS; на GM-02 `56c4ae3` `<noscript>`-only контента нет (session — 404). Логи `baseline/iris-44c8a52/noscriptscan-390-{15routes,spoilers-full}.log` SceneStudy: блок чтения без скриптов `.studyNoScript` лежит в `<noscript>` (`src/app/films/[slug]/study/[studyId]/page.tsx:96`) и не показывается при scripts-blocked.** Проба `harness/probes/studynoscript.mjs` (`label:port …`, `/films/the-truman-show/study/kitchen?spoilers=full`, 1440 и 390, js / nojs / scripts-blocked; одинаково на `aaccf74`, GM-02 `2595a87` и `fb7d86c`): js — `.studyNoScript` нет, 356 слов в `main`, один закрытый `.studyShutter`; nojs — `.studyNoScript` виден (в `<noscript>`, 5 статей, 673 слова), 1029 слов, подсказка «Интерактивная двойная экспозиция требует JavaScript. Ниже то же содержание в обычном режиме чтения.» видна; **scripts-blocked — `.studyNoScript` отсутствует, подсказки нет, 356 слов (−673 к no-JS), shutter инертен** — пользователь без работающих скриптов получает страницу без объяснения и без 673 слов содержания. → перевод в hydration-gated блок (паттерн РЕД.65 + РЕД.68; предложение VERNIER — компактный `<details>` внизу `<SceneStudy>`); **Статус (05:57Z):** GM-02 РЕД.70 `3da7029` (в HEAD `2d7b2bb`) — `<noscript>` заменён на `StudyReadingFallback` (hydration-gated закрытый `<details>`); проверено моей сборкой `2d7b2bb` (:4124, `studynoscript.mjs` + `studytoggle.mjs`): js — fallback размонтирован (350 слов); nojs и scripts-blocked — `<details>` «Кухня: одна сцена — два фильма — текстовая версия» (5 статей, 153 px закрыт, подсказка про JS видна) открывается нативно при 390 (405 → 1170 слов страницы). **На линии GM-02 закрыто; в кандидате `44c8a52`/`17fcb5c` открыто — порт.**; в `src/` кандидата ещё `<noscript>` в `layout.tsx:106`, `dive-experience.tsx:79`, `session-experience.tsx:165`, `film-quest-engine.tsx:665` — содержимое каждого под scripts-blocked не проверял (NOT RUN). Лог `baseline/gm02-fb7d86c/studynoscript-aaccf74-2595a87-fb7d86c.log`. **Статус на Node-24 сборках (цикл 19, `candidate/delta-sources-e81-6602e84-gm02-c94918f/DELTA-SIGN.md`):** IRIS `4a09e96` — открыта на четырёх маршрутах: study-индекс 356|1029|356 (5 статей, 673 слова), dive 693|711|693 (19), session-full 788|812|788 и session-entry-full 712|736|712 (по 25); e81 `6602e84` — закрыта (study-индекс 359|359|359; dive 693|712|712 — те же 712 и в blocked; session 404); GM-02 `c94918f` — чиста (session 404).

13. **❌ Мобильная карточка рила шире своей колонки (`aspect-ratio:16/11` + `min-height:220px` → перенесённый min-width 320 px при колонке `min(420px, 90%)`).** На 390 карточка 320 px в колонке 311.7 px → зазор до соседа 8 px вместо 16; на **375 / 360 / 320 карточка заезжает на соседнюю на 4 / 16 / 32 px**, на 360 следующий кадр выглядит щелью ≈18 px (affordance прокрутки теряется). GM-02 `2c39750`: карточка fluid = колонке на всех ширинах. 1440: 680 = 680, дефекта нет. Снимки `candidate/iris-r1.2-3dbef7d/visual-sign/{reel-trio-390,reel-trio-360}.jpg`, `overlap-360-candidate.png`. → рецепт **D** (убрать `min-height`), проверен на scratch: карточка = колонке на 430/390/375/360/320, зазор 16 px (`VISUAL-SIGN.md` п. 1).
14. **❌ (🔁 унаследовано, найдено при знаке `aaccf74`) Кикер плашки входа «Разбор · 1998 · Питер Уир» на 390 полностью обрезан.** `figcaption.filmEntryPlateCopy` — оверлей `position:absolute; display:grid`, выше картинки на 390 (323 px при плашке 261 px), прижат к низу → первая строка (кикер `p.filmEntryPlateKicker` 309×18) оказывается **на 30 px выше верхней кромки плашки** и срезается её `overflow:hidden` (видимая высота 0). Одинаково на `3dbef7d` и `aaccf74` (`harness/probes/kickerclip.mjs`: kicker y62..80 при plate top 92; 768 и 1440 — виден 18/18 px; GM-02 `f81f24a` — текст под картинкой, виден на всех ширинах). Это не контраст и не регрессия `aaccf74`: `checkVisibility()` = true (overflow не учитывает), текст остаётся в a11y-дереве — скринридер читает год и режиссёра, зрячий на телефоне их не видит. Снимки `candidate/iris-head-aaccf74/plate/kicker-clipped-390-{3dbef7d,aaccf74}.jpg`, `kicker-visible-390-gm02-f81f24a.jpg`. Решение за владельцем/IRIS: либо дать блоку текста место (как РЕД.60), либо скрыть кикер на мобильном явно (`display:none` — тогда и из a11y-дерева). **Статус (04:58Z):** фикс IRIS `90c0930` (в HEAD `44c8a52`, `entry-plate.css` @≤720px: `.filmEntryPlate { aspect-ratio: auto }`, `.filmEntryPlateCopy { position: relative; inset: auto }`) проверен моей сборкой (BUILD_ID `7ba9XH1KUiZGnzpNysg6P`, :4122, `kickerclip.mjs`): на 390 плашка 263 → 325 px, кикер `visibleH` 0 → **18** (целиком), `clippedAbove` 30 → −32, `copyPos` absolute → relative; 768 и 1440 побайтово те же, что на `aaccf74` (316/592 px, кикер виден). **На IRIS HEAD `44c8a52` закрыто; на `aaccf74` открыто.** Остальная приёмка `44c8a52` — см. SEXTANT.md. **Дополнение (знак по HEAD `bf568e5d`, `kickercontrast.mjs`, пиксельный метод):** после РЕД.66 кикер в кадре на всех ширинах, но стоит в прозрачной верхней полосе скрима — минимум по плиткам 4,74 @320 · 4,90 @360 · 4,89 @375 · 4,71 @390 · 4,90 @412/414 · 8,14 @1440 (медианы 5,6–7,7); движок аудита IRIS 4,56–5,37, пробник IRIS 5,12–5,41 — три метода согласны: проходит на текущем постере с запасом 4,7–8,9 %, светлый постер следующего фильма может уронить ниже 4,5. Предложенная IRIS верхняя полоса даёт 8,26–8,39 на 320–414 (CSS инъецирован только в мою сессию); рекомендация — только `@media (max-width: 719px)`, на 1440 запас 8,14 и без неё, а полоса заметна. `candidate/iris-head-bf568e5d/VISUAL-SIGN.md`.

20. **⚠ (найдено при знаке по HEAD `bf568e5d`, `src` = `3d51ada`) В print-эмуляции Chromium текст плашки входа нечитаем.** `@media print` в плашке не меняет ни цвет текста, ни подложку: кикер «Разбор · 1998 · Питер Уир» (`p.filmEntryPlateKicker`) и вопрос (`p.filmEntryPlateQuestion`) остаются `rgb(22,22,22)` поверх тёмного постера без скрима — на 390 и на 1440 скриншот показывает практически невидимый текст на небе/домах. Плашка при этом не скрыта (`display: block`, 351×325 @390 / 1354×592 @1440). Реальная печать и PDF-рендер NOT RUN. Сравнение (снято глазами, поправка к первой формулировке, где GM-02 была описана как чистая на обеих ширинах): GM-02 `627f967` в той же эмуляции **на 390** плашку разложила в столбик (`display:flex`, картинка 349×218, текст ниже на белом) — читаемо; **на 1440 — тот же дефект**, что и у IRIS: кикер, вопрос и мета наложены на постер цветом `rgb(22,22,22)` без подложки. Рецепт: в `@media print` для `.filmEntryPlate*` на всех ширинах задать читаемый цвет с подложкой либо перевести в столбик (как GM-02 делает на 390). Артефакты `candidate/iris-head-bf568e5d/print-{iris-3d51ada,gm02-627f967}-{390,1440}.jpg`.

21. **❌ (найдено в цикле 19 на Node-24 сборке кандидата `4a09e96`) Deep-link на `/article` не попадает в начало секции.** `harness/probes/deepland.mjs`: `/films/the-truman-show/article#<id>` для `truman-article-method`, `truman-mod-story`, `truman-mod-meaning` @390 и @1440 — **0/6**: через 4 с после загрузки верх цели на **−125…−211 px** (выше вьюпорта), заголовок секции на −31/−19 px (не виден под шапкой 64/78 px); на 4 из 6 между 1,5 и 4 с страница дополнительно уезжает на 644–968 px (механизм находки 19 — оглавление уходит из потока при гидратации). Для сравнения на тех же условиях: e81 `6602e84` — 6/6 в итоге (top 53…160 px, заголовок виден), но на 4/6 прыжок 491–604 px после 1,5 с (⚠); GM-02 `c94918f` (РЕД.74, hold из OCTANT R26) — 6/6, дрейф 0; **e81 `1220750` (порт R74/R26, Node 24) — 6/6, дрейф 0, прыжок `6602e84` исчез**. Рецепт — один владелец прокрутки с hold (GM-02 `reader-initial-anchor.tsx`) + вывод no-JS оглавления из потока перед секциями. NOT RUN: film-full и уровни Reader, 320, троттлинг, ввод пользователя (снятие hold), Firefox/WebKit. Логи `baseline/iris-4a09e96-node24/deepland-article-390-1440.log`, `baseline/{e81-6602e84,gm02-c94918f}/deepland-article-390-1440.log`.

15. **❌ (найдено при проверке GM-02 РЕД.69 по прямому запросу; баг владельца «Канал 2 открывается пустой») DIVE, сетки каналов и линз на 1440: закрытая панель `<details>` растягивается до высоты открытого соседа — пустой ящик с одним заголовком.** `investigation.module.css:86–90` `.grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)) }` без `align-items` → дефолт `stretch`. Проба `harness/probes/divegrid.mjs` (`label:port …`, `/films/the-truman-show/dive?spoilers=full`, js, 1440/390; все закрыты → клик `summary` первой → клик второй): на `aaccf74` после открытия «Канал 01» (848 px) закрытый «Канал 02» = **848 px**, «Канал 03» 96; в сетке линз «История» 339 px → закрытая «Люди» **339 px**; на GM-02 `fb7d86c` (РЕД.69, `align-items: start`) — 848 / 96 / 96 и 339 / 96, растягивания нет; на 390 обе сетки в одну колонку — не затронуто ни до, ни после. Чисто визуально: переполнения, контраста и axe это не касается (стандартные гейты не ловят — совпадает с диагнозом GM-02). → порт `investigation.module.css` одним файлом (РЕД.69) в кандидат. Лог `baseline/gm02-fb7d86c/divegrid-aaccf74-2595a87-fb7d86c.log`, diff `baseline/gm02-fb7d86c/fb7d86c-investigation.module.css.diff`. **Статус (05:47Z):** порт `33334dd` в IRIS HEAD `17fcb5c` проверен моей сборкой (BUILD_ID `arU09zI5dSlIqxs2_cRhf`, :4123, `divegrid.mjs`): `align-items: start`, 848/96/96 и 339/96 — **закрыто на `17fcb5c`**, открыто на `aaccf74`/`44c8a52`.

16. **❌ (найдено при проверке GM-02 РЕД.70 по прямому запросу; DoD-пункт 8 — CLS) Study (`/films/the-truman-show/study/kitchen?spoilers=full`): CLS загрузки 0,163–0,180 @390 (три повтора на сборку), 0,009 @1440 — «needs improvement» (>0,1).** Источники сдвигов на «до» — `div.studyPorthole`, `p.studyStandfirst`, `h1` на 130–220 мс: подмена шрифта (`font-display: swap`, 6 core-фейсов из `@fontsource-variable` с хешированными URL, без preload). Проба `harness/probes/loadcls.mjs` (`<base> <label> <path>…`, layout-shift без `hadRecentInput`, load → fonts.ready → +3 с, 3 повтора × 390/1440): **кандидат `44c8a52` 0,180/0,180/0,163 @390** (на `17fcb5c` правки шрифтов нет), e81 `8fff6af` 0,203/0,187/0,187, GM-02 `fb7d86c` 0,176/0,164/0,164; GM-02 HEAD `2d7b2bb` (РЕД.70: self-host 6 woff2 + `ReactDOM.preload`) — **0/0/0 @390 и @1440**, ровно 6 woff2 (165 492 B), дублей нет, 6 preload-ссылок. Home 0–0,0001 на всех линиях. → порт РЕД.70 (`layout.tsx` + `styles/fonts.css` + `public/fonts/`) в кандидат — **с поправкой OCTANT §37 / VERNIER 7302442292 (проверено мною `curl`-ом, `baseline/gm02-2d7b2bb/preload-raw-html-curl.log`): в сыром HTML `2d7b2bb` нет ни одной `<link rel=preload as=font>` (0; 10 `:HL[…]` flight-подсказок), 6 ссылок вставляет только гидратация — сканер предзагрузки их не видит, в no-JS/scripts-blocked preload не работает; CLS 0 у меня — js-режим на локальном сервере (шрифты 165 КБ успевают до первой отрисовки); при порте лучше сразу явные `<link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous">` в `<head>`.** **Закрыто GM-02 в РЕД.72 `56c4ae3`: явные `<link>` в `<head>` — проверено мною `curl`-ом (study/film 6, на статике 12 с дублями — находка 18); e81 `c0f19fe` — порт РЕД.70, preload 0 в HTML.** Логи `baseline/gm02-2d7b2bb/loadcls-{2d7b2bb,fb7d86c-iris-44c8a52-e81-8fff6af}.log`. Ограничение: локальный сервер без троттлинга; под медленной сетью swap-рефлоу возвращается (оговорка GM-02), я не измерял. **На e81 `c0f19fe`** (порт РЕД.70: `layout.tsx` +11 / `fonts.css` +58 / 6 woff2 163 692 B) — **0 @390 ×3, 0 @1440 ×3** (на `8fff6af` было 0.203/0.187/0.187), home 0, film ≤0.0009 (`nav.siteNav`), 6 шрифтов / 165 492 B, preload 6 после гидратации, **0 в сыром HTML** (как у GM-02, OCTANT §37); лог `baseline/e81-c0f19fe/loadcls-c0f19fe.log`.

17. **⚠ (найдено, когда закрыл пункт NOT RUN «forced-colors плашки глазами») Плашка входа под `forced-colors: active` (эмуляция Chromium): скрим срезан, текст — на иллюстрации, читаемость только за счёт подложек UA.** Проба `harness/probes/forcedplate.mjs` (`label:port …`, `/films/the-truman-show`, 390 и 1440, `forcedColors: 'active'`, DPR 2, кроп плашки): на `44c8a52`/`17fcb5c` `background-image: none` у плашки, у копии `background-color: rgba(255,255,255,0)`, `img` виден 349×323 (@390) / 1352×590 (@1440) — текст `rgb(0,0,0)` лежит на иллюстрации; на снимках читаемо **только потому, что Chromium рисует белые подложки за каждым текстовым блоком** (кикер, вопрос, мета — боксы разной ширины, с жёсткими краями поверх картинки). На GM-02 `2d7b2bb` (РЕД.60: иллюстрация сверху, текст на панели `--surface-1`) копия получает `background: rgb(255,255,255)` — чисто, без подложек. На e81 `8fff6af`/`802a393` — как у кандидата. Контраст-метрика в forced-режиме даёт 0 провалов (чёрное на белых подложках), т.е. это не провал WCAG 1.4.3, а зависимость от поведения UA (реальная Windows HC/Edge — NOT RUN, Firefox — NOT RUN). → рекомендация: `@media (forced-colors: active)` — сплошная подложка `Canvas` под `.filmEntryPlateCopy` (или скрыть иллюстрацию). Снимки `candidate/iris-head-aaccf74/plate/forced-{390,1440}-iris-17fcb5c.jpg`, пара `forced-pair-390-iris-17fcb5c-vs-gm02-2d7b2bb.jpg`; лог `baseline/iris-17fcb5c/forcedplate-*.log`. **Продолжение (13:4xZ, `forcedpage.mjs`, by-eye):** (1) **рилка обложек home** — `.coverReelScrim` срезан, подпись на постере, читаема только за счёт подложек Chromium — `44c8a52` и e81 `c0f19fe`; GM-02 `56c4ae3` чист (подпись на панели) — `plate/forced-reel-pair-reel-1440-normal-vs-forced.jpg`, `plate/forced-reel-trio-reel-1440-forced-iris-e81-gm02.jpg`; (2) **hero home** — автор скрывает `.observatoryScene` (`observatory.css:112`), но `.observatoryHero`/`.observatoryMain` держат высоту 782/822 px → пустой блок ~450 px @390 / ~340 px @1440 на всех трёх сборках (не контраст, а мусор раскладки); (3) dive/session/catalog @390 и home @1440 под forced — чисто (`plate/forcedpage-*.jpg`). Политика forced-colors в кандидате непоследовательна: hero скрыт, рилка и плашка — нет. Лог `baseline/iris-44c8a52/forced-home-media-dom.log`.

### Проверка фиксов (scratch, вне репо): `candidate/iris-r1.2-3dbef7d/FIX-VERIFY.md`

Четыре дефекта, у которых нет фикса ни в одной линии (№ 1, 4, 9/10, 13), закрыты минимальным патчем `harness/patches/iris-r1.2-3dbef7d.sextant-verify.diff` (**4 hunks, 52 строки, 3 файла**, `git apply --check` на чистом `3dbef7d` OK) и прогнаны приёмкой на scratch-сборке **A/B2/C/D** (BUILD_ID `3o-2cv4CPAi6RPXXjlbZt`, 27 прогонов, exit 0, `/tmp/acc/final/iris-fix-verify-abcd`): reduced-motion film-full/reader-full **2/2 → 0/0** (декор в обычном режиме сохранён — вариант VERNIER с `initial={false}` его глушит, измерено и отвергнут); кикер `<h2>` **57.6/32 px → 10.88 px, box 146×14 = GM-02**; 320 px + text-spacing **6 → 0**; таб-цели главной **11/16 → 13/17** (= GM-02; M 13/16); мобильная карточка рила **320/312 → 312/312** (наложение ≤375 → нет). Контраст home 0/82·0/77, film-full/reader-full 0/444·1/427 (плашка, без изменений), axe 0, forced clipText 0, nojs/print OK, console/http 0. Прогоны A/B2/C без D: `/tmp/acc/final/iris-fix-verify`; доказательства `candidate/iris-r1.2-3dbef7d/fix-verify/` (`results.abcd.json`, `accept.abcd.log`).

### Визуальный знак по IRIS §3.5.1 (INTEGRATION-CANDIDATE.md @ `09b54772`) — `candidate/iris-r1.2-3dbef7d/VISUAL-SIGN.md`

Цепочка идентичности: сервер кандидата R1.2 `3dbef7d` (:4112); `git diff --stat 3dbef7d e277464 -- src` — пусто; `e277464 → 09b54772` — только путь og:image (`.jpg`→`.png`, метаданные). Пять пунктов: **(1) рил 16/11 на 390** — принять можно только вместе с B2 и D: без B2 кикер `<h2>` 32 px в 2 строки (голова 74 px вместо 40), без D наложение карточек ≤375 (находка 13); с B2+D голова = GM-02, карточка 312×214, блок рила 284 px (**+87 px** к GM-02 197 — единственное следствие, решение о высоте за владельцем); вариант «откатить только 16/11» не собирался. **(2) плашка на 390** — подтверждаю: единственный рендерный контрастный провал на 7 film/reader-поверхностях — вопрос плашки `<p>` 20.8 px/400 **2.16:1** (y = 117, первый экран), 1440 — 0 (фикс РЕД.60 в GM-02 `8a871ea`→`f81f24a`: 0/68·0/67, в кандидате нет). **(3) «Caustics»** — ✅: шапка (Oswald 16.96/13.76 px), byline «Редакция Caustics», вводный абзац `/methodology` (4/6 строк, без сирот), подвал; идентично GM-02 `2c39750`; на карточках `/films` его нет; `/methodology` — контраст/axe NOT RUN. **(4) композиция главной** — ✅ после B2+D: различия с GM-02 только внутри рила (кикер, скрим темнее, высота карточки) + h1 «Look beyond**the** frame» без пробела на обеих линиях (РЕД.59 позже в GM-02). **(5) состояния** — ✅, но «ОПУБЛИКОВАНО / В РАЗРАБОТКЕ / ОТКРЫТЬ РАЗБОР →» живут на карточках рила главной (01 с CTA, 02 без), не на `/films` (там строки «фикстура · ПРЕДПРОСМОТР→»; одиночное слово «опубликована.» во вводном абзаце каталога — то же у GM-02, не регрессия).

### IRIS HEAD `aaccf74` (03:22Z): плашка — знак — `candidate/iris-head-aaccf74/PLATE-SIGN.md`

Запрос IRIS (`INTEGRATION-CANDIDATE.md` @`aaccf74`, стр. 364–366): «это визуальное изменение, знак SEXTANT по-прежнему нужен — нижняя половина плашки стала заметно плотнее» + вопрос о цифрах шагов `/labs/scene-autopsy` (стр. 166–170). `git diff --stat 3dbef7d aaccf74 -- src`: 3 файла +27/−3 — `entry-plate.css` (+24: `.filmEntryPlateCopy::before` — градиент `rgb(3 3 3/.72)→.70→0` под блоком текста, `isolation:isolate`), `layout.tsx`/`page-metadata.ts` (og-home, D10). Своя сборка (BUILD_ID `c0oytkpz925xYuIFYg4jT`, :4116), приёмка 6 маршрутов × 9 прогонов, exit 0: HTTP/console/axe 0, h1 1, контраст **0 на всех** (home 0/82·0/77, film 0/72·**0/68**, reader 0/72·0/68, film-full 0/444·**0/427**, reader-full 0/444·**0/427**, labs-scene-autopsy 0/75·0/76), reduced film-full/reader-full 2/2 (находка 4 — без изменений), forced clip 0, nojs/print 200. Геометрия плашки не изменилась (351×263 @390, 1354×592 @1440). **Знак: принимаю как фикс P0 (находка 3 закрыта)**; цена — на 390 ≈2/3 иллюстрации затемнено до почти чёрного (фигура Трумана почти сливается), на 1440 умеренно; жёстких краёв нет. Попутно: **находка 14** (кикер обрезан на 390 — обе сборки), ответ по scene-autopsy: цифры 9,92 px `#f2eee6` на подложке своего кружка — **10.9:1 (01) / 17.3–17.8:1 (02–04)**, DPR 4 (`autopsy-contrast.mjs`), мой tiles-метод 0/75·0/76 — 2,18–4,47 IRIS не воспроизвёлись, не дефект; «декоративный 01» на 320 — `span.coverReelIndex[aria-hidden=true]` 9,6 px, к 1.4.3 не применяется (`badge01.mjs`).

### Опыт-контракт OCTANT R17 → DoD-статус на `aaccf74` — `candidate/iris-head-aaccf74/DOD-STATUS.md`

Правила OCTANT `3d61c4c0` (`AGENTS.md:47`, docs/09 §26–27, docs/119 §5/D11/V7, `EXPERIENCE-CONTRACT.md` §6 DoD) прочитаны 04:00Z; прямых обращений к SEXTANT нет. В приёмку добавлено измеримое подмножество DoD (проба `harness/probes/dod.mjs`, 6 поверхностей × auto/Lite/reduced × 1440/390, exit 0): `<html data-quality-tier>` = `high`@1440 / `medium`@390 / `lite` по переключателю, backend `webgpu` (программный GL); **Lite** на film-full убирает canvas оптики (1→0) и `filter: blur` (17→0) при тех же словах 6378/6376 → «GPU — усиление, смысл в DOM» выполняется; reduced: film-full/reader-full 2 твинa 12 000 ms (находка 4), home/DIVE/labs 0; focusable-inside-blur = 0 на всех 6 (пункт n/a); load CLS max 0.0871 (`scene-autopsy` @390), film-full 0.030/0.010, home 0.0001 (Back-CLS — находка 12 отдельно); инвентарь: film-full 353 `<details>` (11 открыто) / 515 контролов, DIVE 28 / 0 / 79, labs 1 / 15–18 / 249–497 слова; canvas оптики без role, скрыт `div[aria-hidden=true]`. Дизайн-пункты DoD (расследование vs квиз/простыня, переходы, примитивы) — вердикт OCTANT/владельца (OCTANT R15/16 отнёс article-module и DIVE кандидата к негативным образцам). INP/кадры/touch/ULTRA/устройства — NOT RUN.

### Ответ на запрос IRIS о «знаке SEXTANT» (D4, порт `20f7c51`)

- **R1 `a47aaaa` (до порта): порт `20f7c51` целым коммитом — не подписываю.** `git diff a47aaaa 20f7c51 -- src/components/home/cover-reel.tsx src/styles/home/cover-reel.css`: помимо контраста (индекс `#f2eee6`, плотнее scrim, явные цвета заголовка) e81 **откатывает РЕД.56** (убирает `.coverReelMeta/.coverReelAvailability`, возвращает `.coverReelStatus` + тизер), меняет мобильную геометрию и ставит `tabIndex={-1}`. Это не «контраст-фикс», а другая версия компонента.
- **R1.2 `3dbef7d` (IRIS портировал только CSS из `3e480ef`, до этого знака): по критерию контраста — подтверждаю.** Измерено: главная 0/82 · 0/77, axe 0, семантика РЕД.56 сохранена. Условия, требующие явного решения владельца: № 2 — мобильная геометрия 16/11 (пришла **с портом** `3e480ef`; IRIS в §3.5 сам называет её предметом знака: «рил выше на 92 px»), № 1 — `tabIndex=-1` и № 9 — типографика кикера (пришли **не с портом**, а с cherry-pick `009ecde` в R1; в R1.2 сохраняются). Утверждение IRIS «всё остальное — чистый выигрыш контраста без потери функций» верно для R1 → R1.2, но не для GM-02 → кандидат: относительно линии GM-02 (`2c39750`/`f81f24a`, tabindex 0, кикер 10.88 px) клавиатура теряет 2 таб-цели и стрелочную прокрутку трека, которую обещает `aria-label`, а композиция рила меняется дважды.
- **Альтернатива с меньшим риском для того же результата по контрасту** — GM-02 РЕД.57 `73ee7ab` (только scrim): измерено 0/82 · 0/77, focus 13/13, геометрия и tabindex не тронуты. Оба измерения — только Chromium 153, 1440/390.
- **Из трёх условий два (`tabIndex=-1`, кикер) закрываются проверенным патчем выше (№ 1 и № 9/10), третье (геометрия 16/11) — решение дизайна.** С патчем кандидат по главной совпадает с линией GM-02 по tabindex и кикеру и превосходит её по контрасту рила (0/82 · 0/77), проигрывая по forced-colors плашке (РЕД.58) и h1 name (РЕД.59) до их порта.
- **Готовые фиксы линии GM-02, которых всё ещё нет в кандидате (проверены мною на `f81f24a`: home, film, reader):** РЕД.57 контраст главной, РЕД.58 forced-colors плашка рила, РЕД.59 h1 name, РЕД.60 **P0-плашка фильма (0/67 на 390)**, РЕД.61 blend 0, **РЕД.63 N10/Back CLS (0.41 → 0.0009, deep-link якорь −627 → +160; предусловие — `scripts-blocked`, п. 12)**; для мобильного рила 16/11 — B2 + D (п. 13) — РЕД.61 и РЕД.58 проверены на home, остальные поверхности `f81f24a` (study/dive/session/спойлер-уровни) мною не гонялись.

### Команды (R1.2; R1 — аналогично с `a47aaaa`/порт 4110)

```
bash /tmp/dmr/build-candidate.sh                      # name=iris-r1.2-3dbef7d ref=3dbef7d: git archive → npm ci (12 s) → next build (30 s, EXIT 0)
cd /tmp/wt/iris-r1.2-3dbef7d && DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test npx next start -p 4112
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4112 --label="iris-r1.2@3dbef7d" --out=/tmp/acc/final/iris-r12 --routes=harness/routes.candidate.json   # exit 0; 11 поверхностей
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4112 --label="iris-r1.2@3dbef7d" --only=film-minor,film-major --routes=harness/routes.candidate.json --merge-into=/tmp/acc/final/iris-r12 --out=/tmp/acc/final/iris-r12   # exit 0; +2 поверхности
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4113 --label="gm02@f81f24a" --only=home --out=/tmp/acc/final/gm02-f81f24a   # exit 0
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4113 --label="gm02@f81f24a" --only=film,reader --routes=harness/routes.candidate.json --merge-into=/tmp/acc/final/gm02-f81f24a --out=/tmp/acc/final/gm02-f81f24a   # exit 0
node harness/compare.mjs --candidate=/tmp/acc/final/iris-r12 --baseline=/tmp/acc/final/gm02-2c39750 --baseline=/tmp/acc/final/gm04 --out=candidate/iris-r1.2-3dbef7d/COMPARE.md --pairs=candidate/iris-r1.2-3dbef7d/pairs
node harness/shots.mjs --in=/tmp/acc/final/iris-r12 --out=candidate/iris-r1.2-3dbef7d --width=640 --quality=55 && cp /tmp/acc/final/iris-r12/results.json candidate/iris-r1.2-3dbef7d/
# пробы (порт внутри скрипта): harness/probes/{h1probe,reel,fcprobe,kicker,wide320b}.mjs; reflow: REFLOW_OUT=… node harness/probes/reflow.mjs http://127.0.0.1:4112 harness/routes.candidate.json
```

### NOT RUN на кандидате (не подменять PASS)

Firefox, WebKit, NVDA, JAWS, VoiceOver, TalkBack, физические устройства, реальная Windows High Contrast (только эмуляция Chromium `forcedColors: 'active'`), zoom 400 % (320 px reflow и text-spacing — прогнаны пробами выше), маршруты `/making`, `/labs/*`, Reader на уровнях MINOR/MAJOR/ENDING (гонялся film), LCP/CLS, PDF-печать, tsc/eslint/tests (не моя роль — IRIS/VERNIER/GAUGE), Vercel. Для `gm02@f81f24a` прогнаны только `home`, `film`, `reader`; `e277464` (R1.4) не перегонялся (src идентичен `3dbef7d`). Для IRIS HEAD `aaccf74` прогнаны только `home`, `film`, `reader`, `film-full`, `reader-full`, `labs-scene-autopsy` (остальные 9 маршрутов, 320/768 по плашке, `contrast-probe.mjs` IRIS, og:image — NOT RUN; `/labs/scene-autopsy` проверен только на `aaccf74`).

18. **⚠ низкая. Дублирующиеся `<link rel="preload" as="font">` в `<head>` статических маршрутов GM-02 `56c4ae3` (РЕД.72).** `curl -s URL | grep -o '<link[^>]*as="font"[^>]*>'`: `/`, `/catalog`, `/methodology`, `/dive`, `/labs` — 12 тегов (6 явных из `layout.tsx` с порядком `rel as type href` + 6 с порядком `href as crossorigin type` — React Float hoist при статическом пререндере), 6 уникальных href; `/films/the-truman-show` и `/study/kitchen` (динамические) — ровно 6. На `2d7b2bb` (только `preload()`) `/` — 6, на e81 `c0f19fe` `/` — 6. Сеть не дублируется (`loadcls`: 6 запросов / 165 492 B), т.е. это чистота HTML, не производительность; риск — при изменении списка шрифтов явный и хойст-набор разъедутся. Причину второго рендера я не устанавливал (в `src` один источник). Лог `baseline/gm02-56c4ae3/preload-raw-html-curl.log`.

19. **❌ «Подъём при гидратации» (класс N15, docs/09 §38; введён GM-02 РЕД.73 7313466195 / OCTANT R27) — на кандидате `44c8a52` и e81 `c0f19fe`.** Проба `harness/probes/hydratedlift.mjs` (390) / `hydratedlift1440.mjs` (1440): SSR-состояние (scripts-blocked — `.js` запросы прерваны, React не гидратируется, переходные блоки на месте) против js; ключ элемента = 3 уровня `tag.class` + первые 40 символов текста; Δtop = js − blocked для совпавших, отдельно «removed» (есть в blocked, нет в js) и «added». Результаты: **`nav.sectionShell.articleOutline`** — no-JS-оглавление из 10 ссылок, **791 px @390 / 787 px @1440** (`spoilers=full`; 749/750 @ending, 333/404 @minor), top 1256 @390 (сразу после шапки статьи), **удаляется при гидратации** → `section.sectionShell` «01 / Первый…» переезжает с 2081 на 1290, все 3991–4060 элементов ниже — на −791; **`div.filmFilter`** на `/films` — 165 → 73 px (`<p>` «Поиск доступен после загрузки скриптов; полный список ниже.» заменяется placeholder-вариантом), `p.filmFilterCount` и `div.filmList` — на **−92 px @390 / −66 px @1440**. home/study-full/dive-full/session-full/methodology/labs — Δ 0 (только −2 px у svg логотипа — замена `<details>`-меню на кнопку, одна и та же высота 44 px). GM-02 `627f967` (после РЕД.73): film-full/ending/minor **−56/−57 px у подвала** — закрытый `<details>"Разделы статьи"` `articleOutlineFallback` (top 52021 из 52677, в конце статьи) исчезает при гидратации; группа −23 px — внутри закрытого `filmReadingAppendix`, невидима; группы −84 (сравнение) нет; study/dive/catalog — 0. CLS загрузки это не ловит (все блоки ниже первого экрана), т.е. первый кадр стабилен — дефект виден при медленной гидратации, скролле до гидратации и приземлении по якорю (связано с 24 промахами deep-link у GM-02). **e81 HEAD `614c7e5` (14:18Z, измерено мною на :4130):** порт OCTANT R27 закрыл 2 из 3 мест — catalog Δ = 0 ✅ (`<p>` фильтра → `visuallyHidden`, placeholder), сравнение ✅; оглавление-`nav` — по-прежнему −791 px @390 (film-full), −333 (film-minor) ❌. Механизм в кандидате: `src/components/film-article/reading-outline.tsx:206–214` — SSR рендерит `<nav class="sectionShell articleOutline" aria-label="Разделы статьи без JavaScript">` в поток, после гидратации интерактивное оглавление уходит через `createPortal` в слот шапки, а nav исчезает; форма `const slot = hydrated ? … : null; if (slot) return …` — греп `!hydrated ?` из наряда OCTANT её не находит. → рекомендация: порт РЕД.73 в кандидат/e81; no-JS-оглавление — закрытый `<details>` в конце статьи (форма GM-02) или `visuallyHidden` + `aria-describedby`; `/films` — placeholder вместо абзаца. Логи `baseline/{iris-44c8a52,e81-c0f19fe,gm02-627f967}/hydratedlift-{390,1440}.log`, `baseline/iris-44c8a52/hydratedlift-390-article-children.log` (детально по детям `article`/`section.filmIndexHero`). Ограничение: Chromium, локальный сервер, 390/1440; 320 и троттлинг — NOT RUN. **Статус на Node-24 сборках (цикл 19, `liftdiag.mjs`, `DELTA-SIGN.md`):** IRIS `4a09e96` — открыта (первая секция 2081→1290 @390, 2395→1608 @1440, footer −791/−787); e81 `6602e84` — закрыта на film-full (0 px выше footer; fallback — закрытый `<details>` 57 px после footer); GM-02 `c94918f` — закрыта (0 px выше footer; открытый список после footer). Остаток e81: внутренности «Приложения» ниже статьи (глубина ≈54 000 px) — 22–23 px при гидратации, не блокер.

## Как воспроизвести

```
# инструменты (вне репозитория): Chromium 153.0.8010.0 (@sparticuz/chromium@153.0.0), Playwright 1.64.1, axe-core 4.11.0, pngjs
# Node 24 для сборки кандидата (правило OCTANT #160 7315025190 п. 7): npm pack node-linux-x64@24.22.3 → tar -xzf → /tmp/node24/package/bin/node; export PATH=/tmp/node24/bin:$PATH; .npmrc (engine-strict=true) не обходить
npm install --prefix /tmp/arena-browser --no-audit --no-fund @sparticuz/chromium@153.0.0 playwright@1.64.1 axe-core@4.11.0 pngjs@7.0.0
# bin/al2023.tar.br → brotli → tar → /tmp/arena-browser/libs/lib; перед запуском удалить старый /tmp/chromium (иначе sparticuz переиспользует чужой бинарник)
export LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/accept.mjs --base=http://127.0.0.1:<port> --label=<name>@<sha> --out=/tmp/acc/<name>
# кропы провалов контраста accept.mjs пишет сам: <surface>.<vp>.screen.failNN.png (из того же тайла, в котором измерен узел)
# кандидат: --routes=docs/supermax/ACCEPTANCE/SEXTANT/harness/routes.candidate.json (11 поверхностей); частичный прогон: --only=home
# compare: node …/harness/compare.mjs --candidate=/tmp/acc/<cand> --baseline=/tmp/acc/<before> --out=…/candidate/<name>/COMPARE.md --pairs=…/candidate/<name>/pairs
node docs/supermax/ACCEPTANCE/SEXTANT/harness/report.mjs --in=/tmp/acc/<name> [--in=…] --out=docs/supermax/ACCEPTANCE/SEXTANT/MATRIX.md --sha=<label>=<full sha>,… --notes=docs/supermax/ACCEPTANCE/SEXTANT/harness/sections/candidate.md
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

## iris-r1.2+fix@scratch

Прогон: 2026-12-01T02:53:26.093Z → 2026-12-01T02:54:19.152Z · base `http://127.0.0.1:4114` · results: `iris-fix-verify-abcd/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/77 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | ❌ 1/427 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/427 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | ❌ 1/427 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/427 | нет |

### Находки (16)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Фильм @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 427 проверенных (1 уникальных сочетаний); кропы: `film-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 427 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## iris-head@aaccf74 · `aaccf7482fd458fcda59fd57ef3aaaffda04b850`

Прогон: 2026-12-01T03:26:47.242Z → 2026-12-01T03:40:33.556Z · base `http://127.0.0.1:4116` · results: `iris-head-aaccf74/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/77 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/427 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/427 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/427 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/427 | нет |
| Лаборатория scene-autopsy | `/labs/scene-autopsy` | 200 | 0/75 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/75 | ✅ words 371 vs 371 (JS) | 371 words vs 371 (screen) | 200 | 0/76 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/76 | нет |

### Находки (30)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## iris@44c8a52 · `44c8a521ba014c72044a285c52655633e865859e`

Прогон: 2026-12-01T04:57:50.266Z → 2026-12-01T05:10:12.202Z · base `http://127.0.0.1:4122` · results: `iris-44c8a52/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/77 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/38 | ⚠ words 147 vs 139 (JS) | 147 words vs 139 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/37 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/434 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/434 | нет |
| Фильм @MINOR | `/films/the-truman-show?spoilers=minor` | 200 | 0/125 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/125 | ✅ words 1230 vs 1230 (JS) | 2707 words vs 1230 (screen) | 200 | 0/119 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/119 | нет |
| Фильм @MAJOR | `/films/the-truman-show?spoilers=major` | 200 | 0/229 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/229 | ✅ words 2847 vs 2847 (JS) | 6823 words vs 2847 (screen) | 200 | 0/221 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/221 | нет |
| Фильм @ENDING | `/films/the-truman-show?spoilers=ending` | 200 | 0/421 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/421 | ✅ words 5983 vs 5983 (JS) | 14440 words vs 5983 (screen) | 200 | 0/410 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/410 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/434 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/434 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/106 | ⚠ words 759 vs 741 (JS) | 741 words vs 741 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |
| Session (индекс) | `/films/the-truman-show/session` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/27 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/26 | нет |
| Session (вход) | `/films/the-truman-show/session/truman-session-02` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/27 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/26 | нет |
| Методология | `/methodology` | 200 | 0/105 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/105 | ✅ words 650 vs 650 (JS) | 650 words vs 650 (screen) | 200 | 0/103 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/103 | нет |
| Лаборатория scene-autopsy | `/labs/scene-autopsy` | 200 | 0/75 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/75 | ✅ words 371 vs 371 (JS) | 371 words vs 371 (screen) | 200 | 0/76 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/76 | нет |

### Находки (59)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Каталог · desktop · nojs: без JS слов 147 vs 139 с JS (Δ8)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 759 vs 741 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 757 vs 739 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (индекс) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (вход) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов

## iris@17fcb5c · `17fcb5c122aae343f185c18c25d8d257c15b572c`

Прогон: 2026-12-01T05:32:57.728Z → 2026-12-01T05:39:53.305Z · base `http://127.0.0.1:4123` · results: `iris-17fcb5c/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/434 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/434 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/106 | ⚠ words 759 vs 741 (JS) | 741 words vs 741 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |

### Находки (16)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 759 vs 741 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 757 vs 739 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## iris@3d51ada · `3d51ada9c954c606b69141c279b3714ce236f37a`

Прогон: 2026-12-01T13:34:28.062Z → 2026-12-01T13:36:31.739Z · base `http://127.0.0.1:4128` · results: `iris-3d51ada/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/77 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |

### Находки (8)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов

## iris@4a09e96 · `4a09e96a5102164998b601711d89788c3fea56f7`

Прогон: 2026-12-01T15:24:35.979Z → 2026-12-01T15:27:04.857Z · base `http://127.0.0.1:4131` · results: `iris-4a09e96-node24/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/77 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/38 | ✅ words 147 vs 147 (JS) | 147 words vs 147 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/37 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/434 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/434 | нет |
| Фильм @MINOR | `/films/the-truman-show?spoilers=minor` | 200 | 0/125 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/125 | ✅ words 1230 vs 1230 (JS) | 2707 words vs 1230 (screen) | 200 | 0/119 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/119 | нет |
| Фильм @MAJOR | `/films/the-truman-show?spoilers=major` | 200 | 0/229 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/229 | ✅ words 2847 vs 2847 (JS) | 6823 words vs 2847 (screen) | 200 | 0/221 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/221 | нет |
| Фильм @ENDING | `/films/the-truman-show?spoilers=ending` | 200 | 0/421 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/421 | ⚠ words 5983 vs 5922 (JS) | 14440 words vs 5922 (screen) | 200 | 0/410 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/410 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | 0/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | 0/434 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/434 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/106 | ⚠ words 759 vs 741 (JS) | 741 words vs 741 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |
| Session (индекс) | `/films/the-truman-show/session` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/27 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/26 | нет |
| Session (вход) | `/films/the-truman-show/session/truman-session-02` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/27 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/26 | нет |
| Методология | `/methodology` | 200 | 0/105 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/105 | ✅ words 650 vs 650 (JS) | 650 words vs 650 (screen) | 200 | 0/103 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/103 | нет |
| Лаборатория scene-autopsy | `/labs/scene-autopsy` | 200 | 0/75 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/75 | ✅ words 371 vs 371 (JS) | 371 words vs 371 (screen) | 200 | 0/76 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/76 | нет |

### Находки (59)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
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
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 759 vs 741 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 757 vs 739 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (индекс) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (вход) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · desktop · forced: mix-blend-mode — 1 элементов
- ⚠ Фильм @ENDING · desktop · nojs: без JS слов 5983 vs 5922 с JS (Δ61)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## iris-r1.2@3dbef7d · `3dbef7deb7f4299bb8e8c8e550290c647ce77233`

Прогон: 2026-12-01T01:17:36.615Z → 2026-12-01T01:38:16.368Z · base `http://127.0.0.1:4112` · results: `iris-r12/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/77 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/38 | ✅ words 147 vs 147 (JS) | 147 words vs 147 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/37 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | ❌ 1/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | ❌ 1/427 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/427 | нет |
| Фильм @MINOR | `/films/the-truman-show?spoilers=minor` | 200 | 0/125 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/125 | ✅ words 1230 vs 1230 (JS) | 2707 words vs 1230 (screen) | 200 | ❌ 1/121 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/121 | нет |
| Фильм @MAJOR | `/films/the-truman-show?spoilers=major` | 200 | 0/229 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/229 | ✅ words 2847 vs 2847 (JS) | 6823 words vs 2847 (screen) | 200 | ❌ 1/220 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/220 | нет |
| Фильм @ENDING | `/films/the-truman-show?spoilers=ending` | 200 | 0/421 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/421 | ✅ words 5983 vs 5983 (JS) | 14440 words vs 5983 (screen) | 200 | ❌ 1/409 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/409 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | ✅ words 570 vs 570 (JS) | 785 words vs 570 (screen) | 200 | ❌ 1/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/444 | ✅ words 6440 vs 6440 (JS) | 15746 words vs 6440 (screen) | 200 | ❌ 1/427 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/427 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/106 | ⚠ words 759 vs 741 (JS) | 741 words vs 741 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |
| Session (индекс) | `/films/the-truman-show/session` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/27 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/26 | нет |
| Session (вход) | `/films/the-truman-show/session/truman-session-02` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/27 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/26 | нет |
| Методология | `/methodology` | 200 | 0/105 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/105 | ✅ words 650 vs 650 (JS) | 650 words vs 650 (screen) | 200 | 0/103 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/103 | нет |

### Находки (70)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 68 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Reader · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 68 проверенных (1 уникальных сочетаний); кропы: `reader.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 759 vs 741 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 757 vs 739 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (индекс) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (вход) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Фильм @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 427 проверенных (1 уникальных сочетаний); кропы: `film-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @ENDING · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 409 проверенных (1 уникальных сочетаний); кропы: `film-ending.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 427 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @MINOR · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 121 проверенных (1 уникальных сочетаний); кропы: `film-minor.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @MAJOR · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 220 проверенных (1 уникальных сочетаний); кропы: `film-major.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## iris-r1@a47aaaa · `a47aaaa0559a2ae5a8b792dc90844831fceec528`

Прогон: 2026-12-01T00:45:02.118Z → 2026-12-01T01:04:50.168Z · base `http://127.0.0.1:4110` · results: `iris/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | ❌ 1/82 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | ❌ 2/77 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 147 vs 147 (JS) | 147 words vs 147 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 571 vs 571 (JS) | 786 words vs 571 (screen) | 200 | ❌ 1/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | ✅ words 6441 vs 6441 (JS) | 15747 words vs 6441 (screen) | 200 | ❌ 1/427 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | нет |
| Фильм @ENDING | `/films/the-truman-show?spoilers=ending` | 200 | 0/421 | 0 | 24 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 5984 vs 5984 (JS) | 14441 words vs 5984 (screen) | 200 | ❌ 1/409 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/72 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 571 vs 571 (JS) | 786 words vs 571 (screen) | 200 | ❌ 1/68 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/444 | 0 | 24 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | ✅ words 6441 vs 6441 (JS) | 15747 words vs 6441 (screen) | 200 | ❌ 1/427 | 0 | 23 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 760 vs 742 (JS) | 742 words vs 742 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (индекс) | `/films/the-truman-show/session` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (вход) | `/films/the-truman-show/session/truman-session-02` | 200 | 0/27 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 152 vs 152 (JS) | 97 words vs 152 (screen) | 200 | 0/26 | 0 | 8 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |

### Находки (61)

- ❌ Главная · desktop · screen: контраст 3.69:1 (мин. 2.2:1), нужно 4.5, доля площади ниже нормы 100 % — #e8cba1 на #656669, span 9.6px/500, «01», box 101,1040,15,13
  - всего узлов с провалом: 1 из 82 проверенных (1 уникальных сочетаний); кропы: `home.desktop.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Главная · mobile · screen: контраст 4.02:1 (мин. 2.32:1), нужно 4.5, доля площади ниже нормы 100 % — #e8cba1 на #5c6169, span 9.6px/500, «01», box 42,988,15,13
- ❌ Главная · mobile · screen: контраст 1.72:1 (мин. 1.44:1), нужно 4.5, доля площади ниже нормы 100 % — #f4f0e9 на #adbbca, strong 15.2px/500, «Шоу Трумана», box 35,1020,111,22
  - всего узлов с провалом: 2 из 77 проверенных (2 уникальных сочетаний); кропы: `home.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 68 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Reader · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 68 проверенных (1 уникальных сочетаний); кропы: `reader.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 760 vs 742 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 758 vs 740 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (индекс) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Session (вход) · desktop · print: print скрывает часть контента — 97 слов vs 152 на экране
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Фильм @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 427 проверенных (1 уникальных сочетаний); кропы: `film-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @ENDING · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 409 проверенных (1 уникальных сочетаний); кропы: `film-ending.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 427 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## gm02@2c39750 · `2c397508662b259d6c324df71da9d3638792e9d5`

Прогон: 2026-12-01T01:04:56.413Z → 2026-12-01T01:09:48.479Z · base `http://127.0.0.1:4111` · results: `gm02-2c39750/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | ❌ 1/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | ❌ 2/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 147 vs 147 (JS) | 147 words vs 147 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | ❌ 1/66 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | ❌ 1/66 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 760 vs 742 (JS) | 742 words vs 742 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Session (индекс) | — | нет на этом SHA (/films/the-truman-show/session→404, /session→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Session (вход) | — | нет на этом SHA (/films/the-truman-show/session/truman-session-02→404, /films/the-truman-show/session/02→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Методология | `/methodology` | 200 | 0/105 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/105 | ✅ words 651 vs 651 (JS) | 651 words vs 651 (screen) | 200 | 0/104 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |

### Находки (31)

- ❌ Главная · desktop · screen: контраст 3.68:1 (мин. 2.2:1), нужно 4.5, доля площади ниже нормы 100 % — #e8cba1 на #666669, span 9.6px/500, «01», box 101,1014,15,13
  - всего узлов с провалом: 1 из 82 проверенных (1 уникальных сочетаний); кропы: `home.desktop.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Главная · mobile · screen: контраст 4.02:1 (мин. 2.31:1), нужно 4.5, доля площади ниже нормы 100 % — #e8cba1 на #5c6168, span 9.6px/500, «01», box 42,955,15,13
- ❌ Главная · mobile · screen: контраст 1.72:1 (мин. 1.44:1), нужно 4.5, доля площади ниже нормы 100 % — #f4f0e9 на #adbbca, strong 15.2px/500, «Шоу Трумана», box 35,987,111,22
  - всего узлов с провалом: 2 из 77 проверенных (2 уникальных сочетаний); кропы: `home.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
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
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## gm02@f81f24a · `f81f24abcbfdda1f889323b649c9a45cd947b0d7`

Прогон: 2026-12-01T01:38:24.798Z → 2026-12-01T01:39:17.902Z · base `http://127.0.0.1:4113` · results: `gm02-f81f24a/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/77 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | 0/67 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/67 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | 0/67 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/67 | нет |

### Находки (10)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов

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
| Методология | `/methodology` | 200 | 0/98 | 0 | 7 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/98 | ✅ words 523 vs 523 (JS) | 521 words vs 523 (screen) | 200 | 0/95 | 0 | 7 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/95 | нет |

### Находки (16)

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
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## gm02@73ee7ab · `73ee7aba4686eac16ae83332d344929de15a305c`

Прогон: 2026-12-01T00:25:50.727Z → 2026-12-01T00:30:39.143Z · base `http://127.0.0.1:4107` · results: `gm02/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 147 vs 139 (JS) | 147 words vs 139 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | ❌ 1/66 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 552 vs 552 (JS) | 770 words vs 552 (screen) | 200 | ❌ 1/66 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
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

## gm02@2595a87 · `2595a877d569a4f1435e5d6b5f4efa68cfb77b85`

Прогон: 2026-12-01T04:40:07.275Z → 2026-12-01T04:49:47.464Z · base `http://127.0.0.1:4120` · results: `gm02-2595a87/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/369 | 0 | 22 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/369 | ✅ words 6020 vs 6020 (JS) | 15393 words vs 6020 (screen) | 200 | 0/355 | 0 | 21 targets; skip-link ✅ | ❌ running@load 1 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/355 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/369 | 0 | 22 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/369 | ✅ words 6020 vs 6020 (JS) | 15393 words vs 6020 (screen) | 200 | 0/355 | 0 | 21 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/355 | нет |

### Находки (9)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 1
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## gm02@2d7b2bb · `2d7b2bb8cfa53e932067a0cdb31551d582280710`

Прогон: 2026-12-01T05:53:58.737Z → 2026-12-01T05:56:24.893Z · base `http://127.0.0.1:4124` · results: `gm02-2d7b2bb/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/77 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | ✅ words 543 vs 543 (JS) | 767 words vs 543 (screen) | 200 | 0/67 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/67 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |

### Находки (8)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## gm02@56c4ae3 · `56c4ae386cc008e7c3361256f303243f89cd5f08`

Прогон: 2026-12-01T06:28:13.463Z → 2026-12-01T06:30:40.889Z · base `http://127.0.0.1:4127` · results: `gm02-56c4ae3/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/82 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/82 | ✅ words 363 vs 363 (JS) | 363 words vs 363 (screen) | 200 | 0/77 | 0 | 13 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/77 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/68 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/68 | ✅ words 543 vs 543 (JS) | 769 words vs 543 (screen) | 200 | 0/67 | 0 | 18 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/67 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |

### Находки (8)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## gm02@627f967 · `627f9672ac803142b2dbbaa0a4bb54fe31398927`

Прогон: 2026-12-01T14:13:53.771Z → 2026-12-01T14:20:17.474Z · base `http://127.0.0.1:4129` · results: `gm02-627f967/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/358 | 0 | 22 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/358 | ✅ words 5608 vs 5608 (JS) | 14981 words vs 5608 (screen) | 200 | 0/343 | 0 | 21 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/343 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 100 vs 100 (JS) | 100 words vs 100 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/106 | ✅ words 761 vs 761 (JS) | 761 words vs 761 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |

### Находки (8)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов

## e81@20f7c51 · `20f7c51d7b525db64d548a0d881a6073b383ef38`

Прогон: 2026-12-01T00:30:39.796Z → 2026-12-01T00:34:55.993Z · base `http://127.0.0.1:4108` · results: `e81/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/73 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 353 vs 353 (JS) | 353 words vs 353 (screen) | 200 | 0/69 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ✅ words 149 vs 149 (JS) | 149 words vs 149 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 561 vs 561 (JS) | 769 words vs 561 (screen) | 200 | ❌ 1/72 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/74 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 561 vs 561 (JS) | 769 words vs 561 (screen) | 200 | ❌ 1/72 | 0 | 23 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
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

## e81@24f91bc · `24f91bc388d43e84d3b8ca623a5ec874a8465c2e`

Прогон: 2026-12-01T04:15:16.973Z → 2026-12-01T04:27:42.891Z · base `http://127.0.0.1:4119` · results: `e81-24f91bc/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/73 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/73 | ✅ words 353 vs 353 (JS) | 353 words vs 353 (screen) | 200 | 0/69 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/69 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ✅ words 574 vs 574 (JS) | 597 words vs 574 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/377 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/377 | ✅ words 6278 vs 6278 (JS) | 13438 words vs 6278 (screen) | 200 | ❌ 1/361 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/361 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ✅ words 574 vs 574 (JS) | 597 words vs 574 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/377 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/377 | ⚠ words 6278 vs 6216 (JS) | 13438 words vs 6216 (screen) | 200 | ❌ 1/361 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/361 | нет |

### Находки (38)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Reader · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `reader.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
- ⚠ Reader · mobile · nojs: без JS слов 572 vs 566 с JS (Δ6)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Фильм @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 361 проверенных (1 уникальных сочетаний); кропы: `film-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ⚠ Reader @FULL · desktop · nojs: без JS слов 6278 vs 6216 с JS (Δ62)
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 361 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## e81@8fff6af · `8fff6af9f01c4c2f986d1d014d1ef7c175eac285`

Прогон: 2026-12-01T05:39:53.946Z → 2026-12-01T05:45:42.275Z · base `http://127.0.0.1:4119` · results: `e81-8fff6af/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ✅ words 574 vs 574 (JS) | 597 words vs 574 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/377 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/377 | ✅ words 6278 vs 6278 (JS) | 13438 words vs 6278 (screen) | 200 | ❌ 1/361 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/361 | нет |

### Находки (16)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 361 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## e81@802a393 · `802a393fb6a781eb7d678134e124fdb305a206df`

Прогон: 2026-12-01T06:05:32.395Z → 2026-12-01T06:11:50.117Z · base `http://127.0.0.1:4125` · results: `e81-802a393/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ✅ words 574 vs 574 (JS) | 597 words vs 574 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/364 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/364 | ✅ words 5917 vs 5917 (JS) | 13077 words vs 5917 (screen) | 200 | ❌ 1/347 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/347 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 102 vs 102 (JS) | 102 words vs 102 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |

### Находки (18)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 347 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## e81@c0f19fe · `c0f19fee924a98bef8a33eba5d8f27f972d304f6`

Прогон: 2026-12-01T06:15:54.246Z → 2026-12-01T06:22:52.700Z · base `http://127.0.0.1:4126` · results: `e81-c0f19fe/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/73 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/73 | ✅ words 353 vs 353 (JS) | 353 words vs 353 (screen) | 200 | 0/69 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/69 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ⚠ words 574 vs 568 (JS) | 597 words vs 568 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/364 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/364 | ✅ words 5917 vs 5917 (JS) | 13077 words vs 5917 (screen) | 200 | ❌ 1/347 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/347 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 102 vs 102 (JS) | 102 words vs 102 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |

### Находки (23)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ⚠ Фильм · desktop · nojs: без JS слов 574 vs 568 с JS (Δ6)
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 347 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов

## e81@c0f19fe-full · `c0f19fee924a98bef8a33eba5d8f27f972d304f6`

Прогон: 2026-12-01T13:32:40.263Z → 2026-12-01T13:57:35.932Z · base `http://127.0.0.1:4126` · results: `e81-c0f19fe-full/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/73 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/73 | ✅ words 353 vs 353 (JS) | 353 words vs 353 (screen) | 200 | 0/69 | 0 | 10 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/69 | нет |
| Каталог | `/films` | 200 | 0/38 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/38 | ✅ words 149 vs 149 (JS) | 149 words vs 149 (screen) | 200 | 0/37 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/37 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ✅ words 574 vs 574 (JS) | 597 words vs 574 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Фильм @FULL | `/films/the-truman-show?spoilers=full` | 200 | 0/364 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/364 | ✅ words 5917 vs 5917 (JS) | 13077 words vs 5917 (screen) | 200 | ❌ 1/347 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/347 | нет |
| Фильм @MINOR | `/films/the-truman-show?spoilers=minor` | 200 | 0/112 | 0 | 29 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/112 | ✅ words 1176 vs 1176 (JS) | 1866 words vs 1176 (screen) | 200 | ❌ 1/108 | 0 | 29 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/108 | нет |
| Фильм @MAJOR | `/films/the-truman-show?spoilers=major` | 200 | 0/194 | 0 | 35 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/194 | ✅ words 2667 vs 2667 (JS) | 5561 words vs 2667 (screen) | 200 | ❌ 1/186 | 0 | 35 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/186 | нет |
| Фильм @ENDING | `/films/the-truman-show?spoilers=ending` | 200 | 0/344 | 0 | 35 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/344 | ✅ words 5461 vs 5461 (JS) | 11926 words vs 5461 (screen) | 200 | ❌ 1/333 | 0 | 35 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/333 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/74 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/74 | ✅ words 574 vs 574 (JS) | 597 words vs 574 (screen) | 200 | ❌ 1/72 | 0 | 25 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 · contrast 0/72 | нет |
| Reader @FULL | `/films/the-truman-show/article?spoilers=full` → `/films/the-truman-show?spoilers=full` (редирект) | 200 | 0/364 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/364 | ✅ words 5917 vs 5917 (JS) | 13077 words vs 5917 (screen) | 200 | ❌ 1/347 | 0 | 35 targets; skip-link ✅ | ❌ running@load 2 · max 2 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 · contrast 0/347 | нет |
| Study | `/films/the-truman-show/study/kitchen` | 200 | 0/22 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/22 | ✅ words 102 vs 102 (JS) | 102 words vs 102 (screen) | 200 | 0/21 | 0 | 9 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/21 | нет |
| DIVE | `/films/the-truman-show/dive` | 200 | 0/106 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/106 | ⚠ words 761 vs 743 (JS) | 743 words vs 743 (screen) | 200 | 0/104 | 0 | 43 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/104 | нет |
| Session (индекс) | — | нет на этом SHA (/films/the-truman-show/session→404, /session→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Session (вход) | — | нет на этом SHA (/films/the-truman-show/session/truman-session-02→404, /films/the-truman-show/session/02→404) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| Методология | `/methodology` | 200 | 0/99 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/99 | ✅ words 535 vs 535 (JS) | 535 words vs 535 (screen) | 200 | 0/98 | 0 | 6 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/98 | нет |
| Лаборатория scene-autopsy | `/labs/scene-autopsy` | 200 | 0/75 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/75 | ✅ words 373 vs 373 (JS) | 373 words vs 373 (screen) | 200 | 0/76 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 · contrast 0/76 | нет |

### Находки (66)

  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · desktop · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Главная · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `film.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Reader · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 72 проверенных (1 уникальных сочетаний); кропы: `reader.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Reader · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · desktop · nojs: без JS слов 761 vs 743 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ DIVE · mobile · nojs: без JS слов 759 vs 741 с JS (Δ18)
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Фильм @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 347 проверенных (1 уникальных сочетаний); кропы: `film-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Фильм @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Фильм @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Фильм @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @MINOR · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 108 проверенных (1 уникальных сочетаний); кропы: `film-minor.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MINOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @MAJOR · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 186 проверенных (1 уникальных сочетаний); кропы: `film-major.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @MAJOR · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · desktop · forced: mix-blend-mode — 1 элементов
- ❌ Фильм @ENDING · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 333 проверенных (1 уникальных сочетаний); кропы: `film-ending.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ⚠ Фильм @ENDING · mobile · forced: mix-blend-mode — 1 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · desktop · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · desktop · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · desktop · forced: mix-blend-mode — 2 элементов
- ❌ Reader @FULL · mobile · screen: контраст 2.16:1, нужно 4.5, доля площади ниже нормы 100 % — #f2eee6 на #aca393, p 20.8px/400, «Что дороже: безопасная клетка, где всё у», box 41,117,258,103
  - всего узлов с провалом: 1 из 347 проверенных (1 уникальных сочетаний); кропы: `reader-full.mobile.failNN.png`
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
- ❌ Reader @FULL · mobile · reduced: анимаций выполняется при load — 2
- ❌ Reader @FULL · mobile · reduced: анимаций во время прокрутки (reveal) — до 2
- ⚠ Reader @FULL · mobile · forced: mix-blend-mode — 2 элементов
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден
  - skip-link в фокусе: rgb(9, 9, 9) на rgb(242, 238, 230), rect 16,16,225,41, индикатор фокуса виден

## gm04@6380bc3 · `6380bc3c09891f4c9537d9516738751964804a18`

Прогон: 2026-12-01T00:35:37.636Z → 2026-12-01T00:39:27.438Z · base `http://127.0.0.1:4109` · results: `gm04/results.json`

| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Главная | `/` | 200 | 0/35 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | ✅ words 171 vs 171 (JS) | 171 words vs 171 (screen) | 200 | 0/33 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 2 | нет |
| Каталог | `/films` | 200 | 0/37 | 0 | 12 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | ⚠ words 149 vs 141 (JS) | 145 words vs 141 (screen) | 200 | 0/34 | 0 | 11 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 0 | нет |
| Фильм | `/films/the-truman-show` | 200 | 0/63 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 520 vs 520 (JS) | 736 words vs 520 (screen) | 200 | 0/60 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
| Reader | `/films/the-truman-show/article` → `/films/the-truman-show` (редирект) | 200 | 0/63 | 0 | 20 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | ✅ words 520 vs 520 (JS) | 736 words vs 520 (screen) | 200 | 0/60 | 0 | 19 targets; skip-link ✅ | running@load 0 · max 0 · stuck 0 | clip-text 0 · fill-transparent 0 · blend 1 | нет |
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
