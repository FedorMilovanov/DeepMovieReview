# VERNIER · SUPER MAX W0 & W1 Integration Port-Spec (`#160` × `#161`)

**Кандидат**: `VERNIER` (`arena/e085eaa3-deepmoviereview`)  
**Задания**: `SUPER MAX · W0` (`#160#issuecomment-7335521374`) и `SUPER MAX · W1` (`#160#issuecomment-7335519727`)  
**Базовый контракт**: канонический Reader route tree (`#160`, `IRIS`) + аддитивные слои `VERNIER` (`#161` `PR A / B / C / D` + `N15`)

---

## 1. Сводная матрица исполнения W0 / W1

| Пункт W0 / W1 | Требование | Файлы в `arena/e085eaa3-deepmoviereview` | Верификация |
|---|---|---|---|
| **W0 Пр. 1 / W1 п. 1, 4** | Оформить `PR B` (`#161`): выделенный L3-маршрут `/films/[slug]/evidence` и сквозную навигацию L1 → L2 → L3 без замены канонического Reader route tree | `src/app/films/[slug]/evidence/page.tsx`, `src/lib/evidence-lens.ts`, `src/components/film-article/article-view.tsx`, `src/components/film-article/article-body-view.tsx`, `src/components/film-article/article-correction-table.tsx`, `src/app/films/[slug]/page.tsx` | `npm run build` (`/films/[slug]/evidence` = `ƒ`), `spoiler-byte-contract-audit.mjs` `15/15` (`2,715` фраз, `0` утечек), `tests/regression.test.ts` `ok 197` |
| **W0 Пр. 4 / W1 п. 3** | Закрыть `VerdictCore` reduced-motion WAAPI animation bug (`SEXTANT #160#issuecomment-7335255241`) и выровнять CSS `@media (prefers-reduced-motion: reduce)` ↔ `html[data-reduced-motion="true"]` | `src/components/experience/verdict-core.tsx`, `src/styles/modules/telescopic-controls.css`, `src/styles/article/outline.css`, `src/styles/article/reading.css`, `src/styles/modules/surfaces.css`, `src/styles/route-states.css`, `src/styles/tilt.css`, `src/styles/verdict/accessibility.css` | SEXTANT reduced-motion WAAPI probe: `24/24` прогонов (`3` маршрута × `2` ширины × `4` контекста), `runningAtLoad = 0`, `runningAfter1500ms = 0`; `style-contract.mjs` PASS (`importantBudget <= 3`) |
| **W0 Пр. 2 / W1 п. 2** | Снять 7-ширинную матрицу `scripts/cold-cls-audit.mjs` с интегрированными `probeFontEnvironment` + `probeProductFonts` (`GM-02 РЕД.79/80`, `GAUGE §AP.1`) и `scroll-mid-props / scroll-late-h2` | `scripts/lib/font-environment.mjs`, `scripts/cold-cls-audit.mjs`, `src/styles/primitives.css`, `src/styles/modules/surfaces.css`, `src/styles/modules/telescopic-controls.css`, `src/styles/article/duel.css`, `src/styles/fonts.css`, `src/app/layout.tsx`, `tests/style-contract.test.mjs` | `cold-cls-audit.mjs` (`RUNS=2`): `84/84` delayed-font прогонов PASS (`worst = 0.0154 <= 0.02`) + `28/28` `abort`-контролей PASS = `112/112` |
| **W0 Пр. 3 / GAUGE §AP.2, 4 / OCTANT R42–R43** | Поведенческий регрессионный тест `ArticleView` `evidenceById` + негативный контроль мутации `new Map()` (`GAUGE §AP.2`), плюс порт `D47 / D48 / D50 / D51` (`OCTANT R42/R43`) | `tests/regression.test.ts` (`ok 195`), `tests/style-contract.test.mjs`, `scripts/reader-regression.mjs`, `scripts/spoiler-byte-contract-audit.mjs`, `scripts/inspect-reading-pdf.py`, `scripts/lib/safari-desktop.mjs` | `node --test` `100/100` PASS; `run-regression-tests.mjs` `197/197` PASS; `reader-regression.mjs` `93/93` PASS |
| **W1 п. 5** | Проверить бюджеты `#161` (`HTML <= 450 KiB`, `UTF-16 <= 300 Ki`, `gzip <= 100 KiB`, `DOM <= 2600`) на согласованных уровнях и отдельно измерить RSC Flight payload без переноса портянки в клиентскую сериализацию | `src/components/film-article/article-body-view.tsx`, `src/components/film-article/article-view.tsx`, `src/components/telescopic/evidence-lens-provider.tsx`, `src/components/telescopic/article-still-lightbox.tsx`, `src/lib/evidence-lens.ts`, `src/components/film-article/production-sources-cabinet.tsx` | `premium-audit.mjs --base http://127.0.0.1:3337` **`103/103` PASS (`100/100`)**: `PE01 = 290.3 Ki <= 300 Ki`, `PE06 = 394.8 KiB <= 450 KiB`, `PE07 = 84.6 KiB <= 100 KiB`, `DOM = 1,691 <= 2,600` |

---

## 2. Точный Port-Spec на канонический HEAD `#160` (`IRIS`)

### Модуль A — `VerdictCore` Reduced-Motion WAAPI Gate (`SEXTANT 7335255241`)
- **Причина бага**: `ExperienceQualityProvider` инициализируется в SSR/первом кадре со стейтом `backend: "unknown", reducedMotion: false` и выставляет `reducedMotion: true` только в `requestAnimationFrame` после чтения `matchMedia("(prefers-reduced-motion: reduce)")` / `html[data-reduced-motion="true"]`. В `src/components/experience/verdict-core.tsx` `<motion.div className={styles.optics} />` монтировался на первом кадре с `transition={{ duration: 12 }}` и при переключении `reducedMotion -> true` запускал две 12-секундные WAAPI-анимации (`rotate` и `opacity`) возврата к `{ rotate: 0, opacity: 0.68 }`.
- **Патч (`src/components/experience/verdict-core.tsx`)**:
  ```tsx
  const shouldAnimateOptics =
    backend !== "unknown" &&
    tier !== "LITE" &&
    !reducedMotion &&
    !forcedColors &&
    inViewport &&
    documentVisible;
  ```
  При `!shouldAnimateOptics` рендерится статический `<div className={styles.optics} aria-hidden="true" />` без WAAPI-инстанса Framer Motion.
- **CSS-паритет `html[data-reduced-motion="true"]`**:
  В `src/styles/modules/telescopic-controls.css`, `src/styles/article/outline.css`, `src/styles/article/reading.css`, `src/styles/modules/surfaces.css`, `src/styles/route-states.css`, `src/styles/tilt.css` и `src/styles/verdict/accessibility.css` каждое правило `@media (prefers-reduced-motion: reduce)` продублировано селектором `html[data-reduced-motion="true"]` без превышения `importantBudget = 3` (`scripts/style-contract.mjs`).

### Модуль B — Выделенный L3-маршрут `/films/[slug]/evidence` (`#161 PR B`)
- **Новые файлы**:
  - `src/app/films/[slug]/evidence/page.tsx`:
    - `export const dynamicParams = false` и `generateStaticParams()` по опубликованным пакетам (`isPreviewContentEnabled()`-совместимо).
    - Fail-closed `generateMetadata()`: при `spoilerLevel !== "NONE"` выставляет `robots: { index: false, follow: false }` и `alternates: undefined`; при `spoilerLevel === "NONE"` — канонический `/films/${slug}/evidence` и `robots` по `siteIndexingEnabled()`.
    - Серверная проекция `projectFilmPackage(filmPackage, spoilerLevel)` и `getVisibleFilmModules(modules, spoilerLevel)` — ни один байт скрытых спойлеров не сериализуется в HTML или RSC Flight.
    - Рендерит `EvidenceLensProvider` (`samePageRegister: true, registerRoutePath: pathname`), `SpoilerDeepLinkGuard`, `ReaderInitialAnchor`, `Breadcrumbs`, `SpoilerLevelControl`, `FilmComparisonView`, `FilmSceneTable`, `FilmEvidenceMap` (с `EvidenceRegisterControls`) и `FilmModuleList`.
- **Точки стыковки с каноническим Reader (`#160`)**:
  - В `src/lib/evidence-lens.ts`: опциональный `registerRoutePath` в `buildEvidenceLensPayload` (`registerBaseHref = samePageRegister ? "" : withSpoilerQuery(registerRoutePath ?? \`/films/\${filmPackage.film.slug}\`, spoilerLevel)`) и `compactClaimLabel(label, 96)` для компактной обратной индексации `claimsByEvidenceId`.
  - В `src/components/film-article/article-view.tsx` и `src/app/films/[slug]/page.tsx`: прямые ссылки `Реестр опор →` / `Отдельный реестр опор (L3) →` на `withSpoilerQuery(\`/films/\${filmSlug}/evidence\`, spoilerLevel)` с сохранением текущего `spoilerLevel`.

### Модуль C — Архитектура бюджета HTML + RSC Flight на `/films/[slug]/article` (`W1 п. 5`)
- **Проблема**: при наивной передаче `lensPayload` (`claimsByEvidenceId` + 45 `EvidenceRecord`), `articleStills`, полного массива `contextSources` (`60.3 KB` архивных выдержек из `the-truman-show-production-sources.ts`), закрытого `<dialog class="telescopicDialog">` (`32 KB` SSR HTML + `28 KB` RSC) и 148 развёрнутых VDOM-узлов `.telescopicLensChip` страница `/films/the-truman-show/article?spoilers=full` достигала `486.5 Ki` UTF-16 (`647.1 KiB` UTF-8), нарушая `PE01` (`<= 300 Ki`), `PE06` (`<= 450 KiB`) и `PE07` (`<= 100 KiB`).
- **Решение**:
  1. `src/components/film-article/article-body-view.tsx` (`ArticleSectionsClient`): принимает компактные сериализуемые данные (`visibleSections`, `evidenceRecords`, проекцию `{ id, url, label, publisher }` только используемых `contextSources`, `measurementsByKey`, `lensScenes`, `lensSources`) и переиспользует один и тот же массив `evidenceRecords` как для карточек статьи, так и для `EvidenceLensProvider` (ноль дублирования в `self.__next_f.push`).
  2. `src/components/telescopic/evidence-lens-provider.tsx`: содержимое `<dialog class="telescopicDialog">` рендерится лениво при `open === true` (`{open ? (<div className="telescopicSurface">...</div>) : null}`), а `aria-label="Карточка опоры: ..."` обогащается на клиенте из `recordsById`.
  3. `src/components/telescopic/article-still-lightbox.tsx`: при отсутствии пропа `stills` собирает метаданные 17 кадров напрямую из уже отрендеренных `<figure class="articleSceneStill">` в DOM.
  4. `src/components/film-article/production-sources-cabinet.tsx`: размещён в `src/components/film-article/` (с реэкспортом в `src/components/telescopic/production-sources-cabinet.tsx`), удовлетворяя статическому правилу `CR11` (`scripts/premium-audit.mjs`).

---

## 3. Таблица замеров HTML / DOM / RSC Flight (`NONE` .. `FULL`)

Замеры сняты с production-сборки (`next build && next start`) на трёх маршрутах Фильма 001:

| Маршрут | Уровень | UTF-16 (`PE01 <= 300 Ki`) | UTF-8 всего (`PE06 <= 450 KiB`) | SSR HTML (без `<script>`) | RSC Flight + `<script>` | Gzip (`PE07 <= 100 KiB`) | DOM-тегов (`<= 2600` на `/article`) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/films/the-truman-show/article` | `NONE` | `41.9 Ki` | `49.5 KiB` | `17.3 KiB` | `32.1 KiB` | `11.5 KiB` | `202` |
| `/films/the-truman-show/article` | `MINOR` | `68.7 Ki` | `85.1 KiB` | `33.8 KiB` | `51.2 KiB` | `20.5 KiB` | `347` |
| `/films/the-truman-show/article` | `MAJOR` | `133.8 Ki` | `175.2 KiB` | `81.0 KiB` | `94.2 KiB` | `37.5 KiB` | `727` |
| `/films/the-truman-show/article` | `ENDING` | `263.5 Ki` | `356.4 KiB` | `183.4 KiB` | `173.1 KiB` | `76.0 KiB` | `1,513` |
| `/films/the-truman-show/article` | `FULL` | **`290.3 Ki`** | **`394.8 KiB`** | `203.1 KiB` | `191.7 KiB` | **`84.6 KiB`** | **`1,691`** |
| `/films/the-truman-show` | `NONE` | `169.3 Ki` | `208.3 KiB` | `79.2 KiB` | `129.1 KiB` | `33.9 KiB` | `940` |
| `/films/the-truman-show` | `MINOR` | `362.5 Ki` | `450.5 KiB` | `171.9 KiB` | `278.6 KiB` | `60.9 KiB` | `2,063` |
| `/films/the-truman-show` | `MAJOR` | `767.4 Ki` | `963.5 KiB` | `369.1 KiB` | `594.4 KiB` | `110.6 KiB` | `4,459` |
| `/films/the-truman-show` | `ENDING` | `1281.4 Ki` | `1624.8 KiB` | `629.5 KiB` | `995.3 KiB` | `180.4 KiB` | `7,873` |
| `/films/the-truman-show` | `FULL` | `1364.8 Ki` | `1731.3 KiB` | `668.6 KiB` | `1062.7 KiB` | `194.1 KiB` | `8,378` |
| `/films/the-truman-show/evidence` | `NONE` | `165.9 Ki` | `203.5 KiB` | `76.2 KiB` | `127.3 KiB` | `32.5 KiB` | `913` |
| `/films/the-truman-show/evidence` | `MINOR` | `359.2 Ki` | `445.8 KiB` | `168.9 KiB` | `276.9 KiB` | `59.4 KiB` | `2,036` |
| `/films/the-truman-show/evidence` | `MAJOR` | `764.2 Ki` | `958.9 KiB` | `366.1 KiB` | `592.7 KiB` | `109.1 KiB` | `4,432` |
| `/films/the-truman-show/evidence` | `ENDING` | `1278.4 Ki` | `1620.3 KiB` | `626.6 KiB` | `993.7 KiB` | `178.9 KiB` | `7,846` |
| `/films/the-truman-show/evidence` | `FULL` | `1361.7 Ki` | `1726.7 KiB` | `665.7 KiB` | `1061.0 KiB` | `192.6 KiB` | `8,351` |
