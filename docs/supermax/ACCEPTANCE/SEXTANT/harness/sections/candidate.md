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
| Back → film@FULL: CLS (scrollY) | **0.41** (1800 ✓) | **0.41** (1800 ✓) | **0.41** (1800 ✓) | 0.41 (1800 ✓) → РЕД.63 `615b6d6`: **0.0009** |
| слова D | 363 | 363 | 363 | 363 |

Провалы контраста «до» (кропы `candidate/iris-r1-a47aaaa/*.fail0*.png` — просмотрены): индекс «01» `#e8cba1` на `#656669` 3.69:1 (D, 9.6 px) и 4.02:1 (M); заголовок «Шоу Трумана» `#f4f0e9` на `#adbbca` **1.72:1** (M, 15.2 px, светлое небо постера). В R1.2 все три закрыты (✅ FIXED в COMPARE.md).

### Остальные поверхности (R1.2, все 13 маршрутов; «Reader» = `/films/the-truman-show/article` → **308** на досье, отдельной страницы нет: HTTP 200, HTTP ≥400 — нет, console errors — нет, axe 0, h1 = 1, overflowX нет, невидимый фокус 0, forced clip/fill 0/0, skip-link первый, ловушек и tabindex > 0 нет)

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
3. **❌ (🔁 унаследовано) Плашка входа фильма на 390 px — 2.16:1** `#f2eee6` на `#aca393`, `p` 20.8 px/400, «Что дороже: безопасная клетка…» — на film, reader, film-full, film-minor, film-major, film-ending, reader-full (один и тот же элемент). IRIS P0. **Фикс GM-02 РЕД.60 `8a871ea` проверен мною на `f81f24a`: film/reader mobile 0/67 (было 1/66 @2c39750), desktop 0/68** — иллюстрация 16/10 сверху, весь текст на сплошной `--surface-1`-панели под ней (кроп `baseline/gm02-f81f24a/film.mobile.screen.jpg`), forced-colors: Canvas-плашка в CSS, reduced 0. В кандидате (`a47aaaa`, `3dbef7d`) РЕД.60 нет. Побочно РЕД.60 удаляет 4 файла `public/art/observatory-*.webp` (~255 КБ): `git grep` — 0 ссылок и на `2c39750`, и на `f81f24a` (мёртвые файлы РЕД.37); факт для владельца, не моя оценка. Расхождение с цифрой IRIS 1.28:1 — другая точка замера фона (`rgb(220,212,193)` светлее); свожу оба числа, не привожу к одному.
4. **❌ reduced-motion на film-full и reader-full (D и M): 2 анимации выполняются при загрузке** под `prefers-reduced-motion: reduce` — WAAPI `Animation` на `div.*_optics`, duration 12000 ms, iterations 1 (проба `document.getAnimations()`). Источник: `src/components/experience/verdict-core.tsx:174–177, 218–222` — Framer Motion `transition={{ duration: 12, repeat: reducedMotion ? 0 : Infinity }}`: `repeat: 0` оставляет конечный 12-секундный tween. Элемент декоративный (`aria-hidden`), stuck 0, на NONE/MINOR/MAJOR/ENDING — 0. Предложение: `duration: reducedMotion ? 0 : 12` или `initial={false}`.
5. **⚠ `<h1>` accessible name «Look beyondthe frame»** — `<span>Look beyond</span><em>the frame</em>` без пробела (проба `harness/probes/h1probe.mjs`): 2c39750, R1, R1.2 — одинаково; в GM-02 `f81f24a` — с пробелом (РЕД.59 `2f34934`). Независимо подтверждает VERNIER R1-DEF-02; axe это не помечает.
6. **⚠ forced-colors, рил главной:** эмуляция Chromium применяет системные цвета по-настоящему (body → `rgb(255,255,255)`/`rgb(0,0,0)`, ссылки → `rgb(0,0,159)`, градиент scrim срезан: `backgroundImage: none`), но подпись `.coverReelCaption` на R1/R1.2 — `rgba(255,255,255,0)`: текст лежит прямо на постере. Мой rendered-contrast в режиме forced даёт **0** провалов на текущих постерах (под подписью «Шоу Трумана» — светлая дорога), то есть читаемость держится на конкретном арте, не на CSS. В GM-02 `47979dd` (РЕД.58) подпись получает Canvas-плашку (`captionBg rgb(255,255,255)` на f81f24a). Кропы: `candidate/iris-r1.2-3dbef7d/forced-colors.reel.desktop.r1.2.png` vs `…gm02-f81f24a.png`. Подтверждает VERNIER R1-DEF-02 (forced-colors). С правки от 2026-12-01 harness меряет rendered-contrast и в режиме forced (раньше — только CSS-эвристики clip/fill/blend).
7. **✅ В R1.2 закрыто (vs 2c39750):** «01» D 3.69 → pass, «01» M 4.02 → pass, «Шоу Трумана» M 1.72 → pass. Новый `summary «Качество / Авто»` (ExperienceControls) — законная таб-цель.
8. **Наблюдения ⚠ (не провалы):** `mix-blend-mode` 1–2 элемента на home/film/reader (forced-режим, GM-02 закрыл РЕД.61 — в кандидате нет); Session print 97 слов vs 152; DIVE no-JS Δ18 слов.
9. **⚠ Визуальное, не заявлено в A/B IRIS: типографика кикера рила «Выбор фильма».** GM-02: `<p class="coverReelKicker">` → правило `.coverReelKicker → 500 .68rem var(--font-meta)` → **10.88 px**, box 146×14. Кандидат (R1 и R1.2): тот же cherry-pick `009ecde` сделал кикер `<h2 class="coverReelKicker">`, и побеждает правило журнала `.journalFilms h2 → 400 clamp(2rem, 4vw, 3.8rem) / 1.15 Georgia, serif` (специфичность 0-1-1 > 0-1-0) → **57.6 px на 1440 (box 557×66), 32 px на 390 (box 242×74), letter-spacing −1.7 px** (проба `harness/probes/kicker.mjs` перечисляет победившие правила). В e81 `20f7c51` так же — это целостный дизайн e81 «journal» (крупный serif-заголовок + свои карточки с тизером); в кандидате получился гибрид: заголовок e81 поверх карточек GM-02 РЕД.56. Ни axe, ни контраст, ни клавиатура этого не видят. Кропы: `candidate/iris-r1.2-3dbef7d/reel-head.desktop.{r1.2,gm02-2c39750,e81-20f7c51}.jpg`. A/B-таблица IRIS (§3.5) называет единственным изменением композиции «рил выше на 92 px» — этот сдвиг в ней отсутствует. Решение владельца: принять заголовок журнала (тогда это надо внести в A/B) или вернуть кикеру его стиль при сохранении `<h2>` (селектор выше специфичностью).
10. **⚠ 320 CSS px + text-spacing (WCAG 1.4.12):** на кандидате под инъекцией `line-height 1.5 / letter-spacing .12em / word-spacing .16em` `div.coverReelHead` («Выбор фильма» + `div.coverReelNav` с кнопками) занимает 332–349 px внутри `div.appShell { overflow-x: clip }` → кнопка «Следующая обложка» обрезается на 29 px. Без text-spacing — чисто; у GM-02 (`2c39750`, `f81f24a`) чисто в обоих случаях. Следствие № 9 (32-px заголовок + nav не помещаются). Проба `harness/probes/wide320b.mjs` (порт внутри).
11. **✅ Reflow 320 px (WCAG 1.4.10), все 13 маршрутов кандидата:** горизонтального переполнения страницы нет (`scrollWidth = 320`), в т.ч. под text-spacing; обрезанного текста в `overflow:hidden`-контейнерах — 0 (единственный ⚠ — № 10). `candidate/iris-r1.2-3dbef7d/reflow-320.json`, проба `harness/probes/reflow.mjs`.

12. **❌ Back/forward и deep-link на film@FULL: CLS 0.41–0.47 (poor > 0.25) — маршрут «storage/back-navigation» по указанию владельца [7298572909](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7298572909).** Проба `harness/probes/backnav.mjs` (VERIFIED в сессии; детали и сырые данные — `candidate/iris-r1.2-3dbef7d/BACKNAV.md`): Back → film@FULL восстанавливает URL/слова/scrollY, но даёт **CLS 0.4113** (обычная загрузка 0.0009), reload в глубокой прокрутке — 0.47, deep-link `#truman-article-method` — 0.43 с уходом якоря на −627 px (= N10 VERNIER, первопричина — SSR-оглавление в потоке). Одинаково на R1, R1.2 и GM-02 `2c39750`/`f81f24a`; **GM-02 РЕД.63 `615b6d6` (11 строк) проверен мною: 0.0009 / 0.0009 / 0.028 и якорь +160 px** — в кандидате и в IRIS HEAD `7af99da` его нет. **Предусловие порта** (независимо воспроизвёл VERNIER [7298739219](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7298739219), `harness/probes/outlinenojs.mjs`): на `615b6d6` в режиме `scripts-blocked` (JS on, `.js` заблокированы) `nav.sectionShell.articleOutline` → `display:none`/0 px — оглавление исчезает и из AX; на кандидате и `2c39750` в этом режиме fallback на месте (grid 787 px), no-JS и JS режимы у всех в норме. Storage-часть маршрута чистая: режим «Lite» → `localStorage['dmr:experience-mode']`, переживает reload / навигацию / Back на всех 5 сборках. Попутные факты: контрол уровня спойлеров спрятан в свернутом `details#film-evidence-appendix` внизу страницы (пользователь должен открыть «Приложение»); **`/films/the-truman-show/article` → 308 на досье** — отдельной страницы Reader на этих линиях нет, строки «Reader» в матрице = досье после редиректа (колонка маршрута теперь это показывает); видимой ссылки film@FULL → Reader нет (= R1-DEF-03 VERNIER).

### Проверка фиксов (scratch, вне репо): `candidate/iris-r1.2-3dbef7d/FIX-VERIFY.md`

Три дефекта, у которых нет фикса ни в одной линии (№ 1, 4, 9/10), закрыты минимальным патчем `harness/patches/iris-r1.2-3dbef7d.sextant-verify.diff` (3 файла, `git apply --check` на чистом `3dbef7d` OK) и прогнаны приёмкой на scratch-сборке: reduced-motion film-full/reader-full **2/2 → 0/0** (декор в обычном режиме сохранён — вариант VERNIER с `initial={false}` его глушит, измерено и отвергнуто); кикер `<h2>` **57.6/32 px → 10.88 px, box 146×14 = GM-02**; 320 px + text-spacing **6 → 0**; таб-цели главной **11/16 → 13/17** (= GM-02). Contrast/axe/home без изменений. Прогоны: `/tmp/acc/final/iris-fix-verify` (метка `iris-r1.2+fix@scratch`, раздел в MATRIX ниже), доказательства `candidate/iris-r1.2-3dbef7d/fix-verify/`.

### Ответ на запрос IRIS о «знаке SEXTANT» (D4, порт `20f7c51`)

- **R1 `a47aaaa` (до порта): порт `20f7c51` целым коммитом — не подписываю.** `git diff a47aaaa 20f7c51 -- src/components/home/cover-reel.tsx src/styles/home/cover-reel.css`: помимо контраста (индекс `#f2eee6`, плотнее scrim, явные цвета заголовка) e81 **откатывает РЕД.56** (убирает `.coverReelMeta/.coverReelAvailability`, возвращает `.coverReelStatus` + тизер), меняет мобильную геометрию и ставит `tabIndex={-1}`. Это не «контраст-фикс», а другая версия компонента.
- **R1.2 `3dbef7d` (IRIS портировал только CSS из `3e480ef`, до этого знака): по критерию контраста — подтверждаю.** Измерено: главная 0/82 · 0/77, axe 0, семантика РЕД.56 сохранена. Условия, требующие явного решения владельца: № 2 — мобильная геометрия 16/11 (пришла **с портом** `3e480ef`; IRIS в §3.5 сам называет её предметом знака: «рил выше на 92 px»), № 1 — `tabIndex=-1` и № 9 — типографика кикера (пришли **не с портом**, а с cherry-pick `009ecde` в R1; в R1.2 сохраняются). Утверждение IRIS «всё остальное — чистый выигрыш контраста без потери функций» верно для R1 → R1.2, но не для GM-02 → кандидат: относительно линии GM-02 (`2c39750`/`f81f24a`, tabindex 0, кикер 10.88 px) клавиатура теряет 2 таб-цели и стрелочную прокрутку трека, которую обещает `aria-label`, а композиция рила меняется дважды.
- **Альтернатива с меньшим риском для того же результата по контрасту** — GM-02 РЕД.57 `73ee7ab` (только scrim): измерено 0/82 · 0/77, focus 13/13, геометрия и tabindex не тронуты. Оба измерения — только Chromium 153, 1440/390.
- **Из трёх условий два (`tabIndex=-1`, кикер) закрываются проверенным патчем выше (№ 1 и № 9/10), третье (геометрия 16/11) — решение дизайна.** С патчем кандидат по главной совпадает с линией GM-02 по tabindex и кикеру и превосходит её по контрасту рила (0/82 · 0/77), проигрывая по forced-colors плашке (РЕД.58) и h1 name (РЕД.59) до их порта.
- **Готовые фиксы линии GM-02, которых всё ещё нет в кандидате (проверены мною на `f81f24a`: home, film, reader):** РЕД.57 контраст главной, РЕД.58 forced-colors плашка рила, РЕД.59 h1 name, РЕД.60 **P0-плашка фильма (0/67 на 390)**, РЕД.61 blend 0, **РЕД.63 N10/Back CLS (0.41 → 0.0009, deep-link якорь −627 → +160; предусловие — `scripts-blocked`, п. 12)** — РЕД.61 и РЕД.58 проверены на home, остальные поверхности `f81f24a` (study/dive/session/спойлер-уровни) мною не гонялись.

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

Firefox, WebKit, NVDA, JAWS, VoiceOver, TalkBack, физические устройства, реальная Windows High Contrast (только эмуляция Chromium `forcedColors: 'active'`), zoom 400 % (320 px reflow и text-spacing — прогнаны пробами выше), маршруты `/making`, `/labs/*`, `/methodology`, Reader на уровнях MINOR/MAJOR/ENDING (гонялся film), LCP/CLS, PDF-печать, tsc/eslint/tests (не моя роль — IRIS/VERNIER/GAUGE), Vercel. Для `gm02@f81f24a` прогнаны только `home`, `film`, `reader`; `e277464` (R1.4) не перегонялся (src идентичен `3dbef7d`).

