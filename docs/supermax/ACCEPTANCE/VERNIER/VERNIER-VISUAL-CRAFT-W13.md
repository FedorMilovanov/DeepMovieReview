# VERNIER · Visual Craft, Reader Path & W8/Cycle-49 Acceptance Report (`W13 / W14`)

**Кандидат**: `VERNIER` (`arena/e085eaa3-deepmoviereview`)  
**Директивы**: `MAX SOLO` (`#160#issuecomment-7354894659`, `#161#issuecomment-7354905842`, `#160#issuecomment-7357911738` `W14`), `SUPER MAX · W8` (`#161#issuecomment-7354520875`), `SEXTANT · cycle 46 & 49` (`#161#issuecomment-7354508926`, `#161#issuecomment-7356265648`)

---

## 1. Натуральный осмотр скриншотов читательского пути, композиции и интерактивных состояний (`11/11` PNG)

Все 11 оригинальных скриншотов сняты с production-сборки (`DMR_PREVIEW_CONTENT_ENABLED=true next build && next start`) в `HeadlessChrome/143.0.7499.0` при `DPR = 1` (`100%`), сохранены в репозитории (`docs/supermax/ACCEPTANCE/VERNIER/visual-craft-w13/`) и **лично просмотрены в натуральном размере 1:1** (манифест: `docs/supermax/ACCEPTANCE/VERNIER/visual-craft-w13/visual-review.csv`).

| Файл | Маршрут и состояние | Размер | Вердикт | Наблюдение по композиции, иерархии, плотностям и слоям |
|---|---|---:|---|---|
| `article-390-entry.png` | `/films/the-truman-show/article?spoilers=full` (вход) | `390×844` | **PASS** (Strong) | Шапка удерживает резерв `103×38px` под `РАЗДЕЛЫ 01`, заголовок `ШОУ ТРУМАНА: ЧЕЛОВЕК, КОТОРЫЙ ЗАМЕТИЛ КАМЕРУ` держит плотный межстрочный ритм, сетка спойлеров `2×2 + 1` не спорит с лидом статьи. |
| `article-390-outline-open.png` | `/article?spoilers=full` (`ReadingOutline` открыт) | `390×844` | **PASS** (Strong) | Панель `В ЭТОМ РАЗБОРЕ 1 / 11` вписана в физические safe-area отступы (`W5`), активный пункт `01` выделен тоном и левой плашкой, тонкие `1px` разделители между разделами `01..06` сохраняют спокойный журнальный ритм. |
| `article-390-lens-hydrated.png` | `/article?spoilers=full` (гидратированный `<dialog class="telescopicDialog">`) | `390×844` | **PASS** (Strong) | Модальный bottom-sheet на опоре `«ДЕНЬ 10 909»`: grab-bar сверху, навигация `← ВСЕ ОПОРЫ (45)` и `ЗАКРЫТЬ ×`, пилюли таймкода/сцены/итога, блок наблюдения с тёплым левым акцентом, раскрытый `УРОВЕНЬ 2 · ОСНОВА И ГРАНИЦЫ ПРОВЕРКИ` и компактная кнопка `ОТКРЫТЬ ЗАПИСЬ В ПОЛНОМ РЕЕСТРЕ →` (`44px`). |
| `article-390-lens-degraded.png` | `/article?spoilers=full` (degraded/pending-JS fallback `<dialog>`) | `390×844` | **PASS** (Strong, fixed) | **Исправлен дефект композиции `SEXTANT cycle 49`**: добавление `.telescopicGrabBar` в `[data-telescopic-fallback="true"]` вернуло тело диалога в строку `1fr`, а ссылку `ОТКРЫТЬ ЗАПИСЬ В ПОЛНОМ РЕЕСТРЕ →` — в нижнюю строку `auto` высотой **`44px`** (вместо прежней растяжки на `337px`). Фокусное кольцо на `ЗАКРЫТЬ ×` целиком внутри модального окна. |
| `article-320-table-reflow.png` | `/article?spoilers=full` (`.articleTable` при `320px`) | `320×640` | **PASS** (Strong) | Порог `@container (max-width: 14rem)` (`W7`) сохраняет одновременную видимость заголовка строки (`Библиотека: Труман, посетители и девушка в красном`) и первого столбца измерений (`0 обнаруженных переходов`) без обрезки слов. |
| `article-1440-entry.png` | `/article?spoilers=full` (desktop вход) | `1440×900` | **PASS** (Strong) | Чистая журнальная композиция первого экрана: двухстрочный титул, однострочная шкала спойлеров, лид и нижняя навигационная полоса (`ОПОРЫ РАЗБОРА · 45`, `КАДРЫ РАЗБОРА · 17`). |
| `article-1440-transition-filmstrip-before.png` | `/article?spoilers=full` (`ArticleFilmstrip` и `.articleTimelineBasis` до правки) | `1440×900` | **FAIL** (Fixed) | **Дефект, найденный при 1:1 визуальном осмотре**: кнопка `.telescopicLensChip` (`КАРТОЧКА`) внутри grid-контейнера `.articleTimelineBasis` под таймлайном `00:12:30` растягивалась по `justify-self: stretch` на всю ширину колонки (`~700px`) со сдвигом `margin-left: 0.45rem`. |
| `article-1440-transition-filmstrip.png` | `/article?spoilers=full` (`ArticleFilmstrip` и `.articleTimelineBasis` после правки) | `1440×900` | **PASS** (Strong) | **После правки (`src/styles/modules/telescopic-controls.css`)**: `width: fit-content; justify-self: start; align-self: flex-start;` и `.articleTimelineBasis .telescopicLensChip { margin-left: 0 }` выровняли чип `КАРТОЧКА` в аккуратную компактную пилюлю по левому краю строки основы, в едином ритме с чипами над `ArticleFilmstrip`. |
| `hub-1440-compact-modules.png` | `/films/the-truman-show?spoilers=full` (`FilmSceneTable` + модули) | `1440×900` | **PASS** (Strong) | Компактный табличный ритм (`Сцена 08..15` с раскрытием `▶ Опоры · N`) без размножения вложенных карточек и диаграмм (`2,425` DOM-тегов и `448.13 KiB` UTF-8 на `FULL`). |
| `evidence-390-register.png` | `/films/the-truman-show/evidence?spoilers=full#evidence-truman-ev-daycount` | `390×844` | **PASS** (Strong) | Целевая строка `#evidence-truman-ev-daycount` приняла фокус (`outline`), сохраняет полное наблюдение («Титры объявляют...»), таймкод, ссылку на сцену, раскрытие `▶ Основа: отдельные кадры` и строку `Итог: наблюдение подтверждено` (`997` DOM-тегов и `215.81 KiB` UTF-8 на `FULL`). |
| `making-1440-dossier.png` | `/films/the-truman-show/making` | `1440×900` | **PASS** (Strong) | Титульный экран производственного досье сохраняет единую типографическую иерархию с основным разбором. |

---

## 2. Закрытие всех 4 пунктов `SEXTANT · cycle 49` (`#161#issuecomment-7356265648`)

1. **Клик по тексту внутри degraded-диалога больше не закрывает окно (`vernier-fallback-intent.mjs` `ACTION=text`)**:
   - В `src/app/layout.tsx` условие закрытия сужено с `C(e,"[data-telescopic-fallback]")` до `e.target===d||C(e,"[data-telescopic-fallback-close]")`.
   - Реальный клик по `[data-telescopic-fallback-body]` оставляет `dialog.open === true` на `/article` и `/evidence`.
2. **Ссылка `[data-telescopic-fallback-link]` на `/evidence` ведёт на реальную запись `#evidence-<id>`, закрывает модальное окно при обычном переходе и открывает точный якорь при `Ctrl+Click` (`vernier-fallback-intent.mjs` `ACTION=link`, `vernier-fallback-link-keyboard.mjs`)**:
   - В `src/app/layout.tsx` `href` вычисляется как `(s&&s.getAttribute("href"))||(r?"#evidence-"+id:"/films/the-truman-show/evidence"+location.search+"#evidence-"+id)`.
   - При обычном клике / `Tab + Enter` обработчик закрывает модальное окно (`d.close()`), раскрывает родительские `<details>` у `#evidence-<id>` и переводит скролл/фокус на целевую строку (`target.visible === true`, `open === false`).
3. **Устранена 337-пиксельная растяжка футера в `[data-telescopic-fallback]` на `@390`**:
   - В `src/components/telescopic/evidence-lens-provider.tsx` в `<div className="telescopicSurface" data-telescopic-fallback="true">` добавлен первый дочерний элемент `<div className="telescopicGrabBar" aria-hidden="true" />`, восстанавливающий 4-строчную сетку `grid-template-rows: auto auto 1fr auto`. Высота `[data-telescopic-fallback-link]` снижена с `337px` до **`44px`** (см. `article-390-lens-degraded.png`).
4. **Активация ссылки fallback-оглавления (`Enter`) до гидратации (`+7s`) не переоткрывает панель и не уводит фокус обратно в меню (`outline-handover-intent.mjs` `SCENARIO=activate-link`)**:
   - В `src/app/layout.tsx` клик по `nav.articleOutline[aria-label="Разделы статьи без JavaScript"] a[href^="#"]` сбрасывает `W.__dmrFallbackOutlineHref = null`, записывает `W.__dmrFallbackOutlineActivated = fh` и фокусирует `<h2 tabindex>` целевой секции.
   - В `src/components/film-article/reading-outline.tsx` при наличии `win.__dmrFallbackOutlineActivated` гидратация оставляет панель закрытой (`panelVisible: false`, `expanded: "false"`) и удерживает фокус на `H2#truman-article-machine-title` (`6/6` прогонов `click-text`, `focus-other`, `activate-link` × `390` и `1440`).

---

## 3. Верифицированная 15-строчная таблица `SUPER MAX · W8` (`3` маршрута × `5` уровней спойлеров)

Все три маршрута Фильма 001 на всех пяти уровнях спойлеров укладываются в бюджеты `<= 450 KiB` UTF-8 (`PE01 <= 300 Ki` UTF-16 на `/article`), `<= 100 KiB` gzip и `<= 2,600` DOM-тегов:

| Маршрут | Уровень | UTF-16 (`PE01 <= 300 Ki`) | UTF-8 всего (`<= 450 KiB`) | SSR HTML (без `<script>`) | RSC Flight + `<script>` | Gzip (`<= 100 KiB`) | DOM-тегов (`<= 2600`) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/films/the-truman-show/article` | `NONE` | `48.38 Ki` | `56.79 KiB` | `23.07 KiB` | `33.73 KiB` | `13.37 KiB` | `211` |
| `/films/the-truman-show/article` | `MINOR` | `75.72 Ki` | `93.32 KiB` | `41.17 KiB` | `52.15 KiB` | `22.62 KiB` | `365` |
| `/films/the-truman-show/article` | `MAJOR` | `140.51 Ki` | `183.18 KiB` | `89.09 KiB` | `94.09 KiB` | `39.31 KiB` | `749` |
| `/films/the-truman-show/article` | `ENDING` | `268.28 Ki` | `361.64 KiB` | `193.50 KiB` | `168.14 KiB` | `76.68 KiB` | `1,548` |
| `/films/the-truman-show/article` | `FULL` | **`295.24 Ki`** | **`400.22 KiB`** | `213.27 KiB` | `186.95 KiB` | **`85.19 KiB`** | **`1,726`** |
| `/films/the-truman-show/evidence` | `NONE` | `63.69 Ki` | `74.87 KiB` | `37.29 KiB` | `37.58 KiB` | `18.07 KiB` | `339` |
| `/films/the-truman-show/evidence` | `MINOR` | `88.67 Ki` | `106.22 KiB` | `55.17 KiB` | `51.06 KiB` | `22.95 KiB` | `496` |
| `/films/the-truman-show/evidence` | `MAJOR` | `127.33 Ki` | `155.70 KiB` | `83.50 KiB` | `72.20 KiB` | `29.86 KiB` | `726` |
| `/films/the-truman-show/evidence` | `ENDING` | `166.63 Ki` | `208.82 KiB` | `113.56 KiB` | `95.26 KiB` | `40.11 KiB` | `988` |
| `/films/the-truman-show/evidence` | `FULL` | **`173.02 Ki`** | **`215.81 KiB`** | `114.44 KiB` | `101.37 KiB` | **`41.76 KiB`** | **`997`** |
| `/films/the-truman-show` | `NONE` | `86.36 Ki` | `106.83 KiB` | `56.43 KiB` | `50.40 KiB` | `26.83 KiB` | `527` |
| `/films/the-truman-show` | `MINOR` | `129.18 Ki` | `164.70 KiB` | `89.01 KiB` | `75.70 KiB` | `38.80 KiB` | `838` |
| `/films/the-truman-show` | `MAJOR` | `204.95 Ki` | `268.99 KiB` | `149.67 KiB` | `119.32 KiB` | `57.98 KiB` | `1,422` |
| `/films/the-truman-show` | `ENDING` | `303.29 Ki` | `412.41 KiB` | `228.05 KiB` | `184.36 KiB` | `90.46 KiB` | `2,254` |
| `/films/the-truman-show` | `FULL` | **`329.26 Ki`** | **`448.13 KiB`** | `246.08 KiB` | `202.05 KiB` | **`98.97 KiB`** | **`2,425`** |

---

## 4. Точечная диагностика двух OPEN owner-дефектов `CoverReel` на `#160` (`e983d177de65138b482f80c11a0d2c106628f5ad`) для интеграции в `IRIS`

В соответствии с распределением ролей `MAX SOLO` (`#160#issuecomment-7354894659`, один интеграционный владелец `IRIS`, без конкурирующих продуктовых форков), приводим точную диагностику по коду `e983d177:src/components/home/cover-reel.tsx` и `e983d177:src/styles/home/cover-reel.css`:

1. **Нижний контур карточки «Шоу Трумана» (особенно при hover / дробном DPR, `#160#issuecomment-7354797259`)**:
   - В `src/styles/home/cover-reel.css:31-40` `.coverReelLink` задаёт `aspect-ratio: 2.39/1` (при ширине `680px` высота равна дробным **`284.5188px`**) и рисует рамку через `box-shadow: inset 0 0 0 1px rgba(232,203,161,.28)` (и `.85` на `:hover`) **на самом родителе `.coverReelLink`**.
   - По порядку отрисовки CSS 2.1 Appendix E `inset box-shadow` родителя рисуется **под** дочерними позиционированными слоями `.coverReelPoster` (`transform: translate3d(0,0,0)` → `scale3d(1.02,1.02,1)` на `:hover`), `.coverReelVideo` и `.coverReelScrim` (`position: absolute; inset: 0; background: linear-gradient(..., #03080e 95%)`). Непрозрачное дно `.coverReelScrim` (`#03080e`) перекрывает `inset box-shadow` родителя, оставляя на дробной нижней границе `284.52px` (особенно при GPU-композитинге `translate3d(0,-4px,0)` + `scale3d(1.02,1.02,1)` на `:hover`) субпиксельный зазор, через который местами прорывается золотая линия `rgba(232,203,161,.85)` или светлые пиксели постера/видео; плюс `.coverReelTrack` (`line 24`) рисует тонкий золотой скроллбар `scrollbar-color: rgba(232,203,161,.4) transparent` прямо под первой карточкой при двух фильмах в preview (`1376px > 1279px`).
   - **Хирургическое решение для `IRIS`**: перенести `inset 0 0 0 1px` рамку на псевдоэлемент `.coverReelLink::after` (`position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 2; box-shadow: inset 0 0 0 1px rgba(232,203,161,.28)` → `.85` на `:hover`), чтобы рамка лежала **поверх** `.coverReelScrim` и `.coverReelPoster` непрерывно по всему периметру, а у `.coverReelScrim` и `.coverReelPoster` удерживать `inset: -1px` (или `background: #03080e` у `.coverReelLink`), чтобы исключить субпиксельный просвет на `284.52px`.
2. **Статус «В разработке» в правом нижнем углу карточки «Форсаж» (`#160#issuecomment-7354833438`)**:
   - В `e983d177:src/components/home/cover-reel.tsx:31-45` `film.statusLabel` помещён внутрь левого `.coverReelMeta` рядом с `<small>{film.year}</small>`, тогда как правый слот в `.coverReelCaption` рендерится только при `film.href`.
   - **Хирургическое решение для `IRIS`**: в `.coverReelTitle` слева оставить только `<strong>{film.title}</strong>` и `<small>{film.year}</small>`, а справа в `.coverReelCaption` рендерить `film.href ? <span className="coverReelCta">...</span> : <span className="coverReelAvailability" data-state="draft">{film.statusLabel}</span>` — ровно на правой композиционной оси CTA «Открыть разбор», без стрелки и без дублирования статуса слева.
