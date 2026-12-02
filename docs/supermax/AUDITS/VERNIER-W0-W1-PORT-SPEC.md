# VERNIER · SUPER MAX W0–W7 Integration Port-Spec (`#160` × `#161`)

**Кандидат**: `VERNIER` (`arena/e085eaa3-deepmoviereview`)  
**Задания**: `SUPER MAX · W0–W7` (`#160`) и `#161` (`P0–P3`, `PR A / B / C / D` + `N15`)  
**Базовый контракт**: канонический Reader route tree (`#160`, `IRIS`) + аддитивные слои `VERNIER` (`#161` `PR A / B / C / D` + `N15`)

---

## 1. Сводная матрица исполнения W0–W7 & Peer Audits (`SEXTANT`, `GAUGE §AP–§AS`, `GM-02 РЕД.79–81`, `OCTANT R42–R43`)

| Пункт W0–W7 / Peer Audit | Требование | Файлы в `arena/e085eaa3-deepmoviereview` | Верификация |
|---|---|---|---|
| **W0 Пр. 1 / W1 п. 1, 4 / `#161 P1` (`PR B`)** | Выделенный компактный L3-маршрут `/films/[slug]/evidence` без дублирования 16 модулей `<FilmModuleList>`, с дедупликацией RSC Flight через `EvidenceLensPayloadContext` и сквозной навигацией L1 → L2 → L3 | `src/app/films/[slug]/evidence/page.tsx`, `src/lib/evidence-lens.ts`, `src/components/film-modules/evidence-map.tsx`, `src/components/film-modules/scene-table.tsx`, `src/components/telescopic/evidence-lens-provider.tsx`, `src/components/film-article/article-view.tsx`, `src/app/films/[slug]/page.tsx` | `npm run build` (`/films/[slug]/evidence` = `ƒ`), `spoiler-byte-contract-audit.mjs` `15/15` (`2,084` фраз, `0` утечек), `/evidence?spoilers=full`: `493.8 KiB` UTF-8 (`-71.4%` от `1,726.7 KiB`), `62.0 KiB` gzip (`<= 100 KiB`), `151.8 KiB` Flight (`-85.7%` от `1,061.0 KiB`) |
| **W0 Пр. 4 / W1 п. 3 / W7 (`a6fe0b88`)** | Закрыть `VerdictCore` reduced-motion WAAPI animation bug (`SEXTANT #160#issuecomment-7335255241` + `#160#issuecomment-7348660095`): `useState(false)` для `inViewport`, проверка `motionPreference !== "reduced"` + `!reducedMotion` + `tier !== "LITE"` и паритет `html[data-reduced-motion="true"]` | `src/components/experience/verdict-core.tsx`, `src/styles/modules/telescopic-controls.css`, `src/styles/article/outline.css`, `src/styles/article/reading.css`, `src/styles/modules/surfaces.css`, `src/styles/route-states.css`, `src/styles/tilt.css`, `src/styles/verdict/accessibility.css` | SEXTANT reduced-motion WAAPI probe: `24/24` прогонов, `runningAtLoad = 0`, `runningAfter1500ms = 0`; `style-contract.mjs` PASS (`importantBudget <= 3`) |
| **W2 / W4 / SEXTANT Outline Handover & Pending Recovery (`#160#issuecomment-7347664245`)** | Одновременное закрытие `slow-outline-recovery.mjs` (`0.0000` CLS при `1440px` и `390px`) и `outline-pending-navigation.mjs` (`7/7` сценариев возвращают оглавление при зависших/пустых/блокированных скриптах) | `src/app/layout.tsx`, `src/styles/shell/header.css`, `src/styles/article/outline.css`, `src/components/film-article/reading-outline.tsx` | `slow-outline-recovery.mjs`: `shiftSum = 0.0000` (`2000ms` и `7000ms` на `1440x900` и `390x844`); `outline-pending-navigation.mjs`: `7/7` (`fallbackVisible: true, fallbackLinks: 11`); `reader-handover-audit.mjs`: `12/12` PASS |
| **W5 Safe-Area Outline Keyboard (`2a549646`, `SEXTANT #160#issuecomment-7348486258`)** | Физические safe-area отступы (`env(safe-area-inset-left/right/bottom)`) и `scroll-padding-bottom` в `.readingOutlinePanel` для LTR и RTL | `src/styles/article/outline.css` | `safearea-outline-keyboard.mjs`: `66/66` (`6` конфигураций `portrait`/`landscape`/`narrow-both` × `ltr`/`rtl` × `11` шагов `Tab`: `within: true, fullyWithin: true, coveredByStickyHeading: false`) |
| **W6 Metadata Fail-Closed (`dc2589c3`)** | На `/films/[slug]`, `/films/[slug]/article` и `/films/[slug]/evidence` неканонические спойлер-проекции (`spoilerLevel !== "NONE"`) отдают `noindex` (`{ index: false, follow: siteIndexingEnabled() }`), сохраняя канонический URL `NONE` в `alternates.canonical` | `src/app/films/[slug]/page.tsx`, `src/app/films/[slug]/article/page.tsx`, `src/app/films/[slug]/evidence/page.tsx`, `scripts/premium-audit.mjs`, `tests/regression.test.ts` | `premium-audit.mjs` `ME07` / `ME08` / `ME11` / `ME12` PASS; `tests/regression.test.ts` PASS |
| **W7 Mobile Sticky Table Header Threshold (`a6fe0b88`, `SEXTANT #160#issuecomment-7348905526`) + `GM-02 C22` (`#160#issuecomment-7349002468`) + `GAUGE §AV` (`#160#issuecomment-7351738945`)** | Порог снятия `position: sticky` у первого столбца `.articleTable` снижен до `@container (max-width: 14rem)`, а в `@container (max-width: 17rem)` снят пол `min-inline-size` у `.articleCorrections .articleTable td:nth-child(2):last-child` и уплотнены размеры ячеек/заголовка строки | `src/styles/article/tables.css`, `scripts/mobile-path-audit.mjs` | `mobile-path-audit.mjs`: `16/16` PASS; `table-sticky-threshold.mjs` (`SEXTANT`): `10/10` конфигураций (`320..390`, `200%` zoom, `1280/1440 @ 400%` zoom) — `missing = []` во всех `10/10`, `notSeenTogether = []` во всех `8/8` sticky-конфигурациях, `max = 0` (`0px` переполнения) у таблицы поправок |
| **`#161 P0 & P3` (`PR A / D`) + Degraded/Delayed Script Progressive Enhancement (`SEXTANT #161#issuecomment-7348208246`, `#161#issuecomment-7350142297`)** | Полная карточка опоры в `<dialog class="telescopicDialog">` (кадр `stillsByEvidenceId` + 6 линз `lensReadings` сцены), explícитные React-кнопки `.telescopicLensChip`, кинолента `ArticleFilmstrip` и прогрессивный pre-hydration / script-abort обработчик `[data-evidence-lens]` в `layout.tsx` + `EvidenceLensProvider` | `src/app/layout.tsx`, `src/lib/evidence-lens.ts`, `src/components/telescopic/evidence-lens-provider.tsx`, `src/components/film-article/article-filmstrip.tsx`, `src/components/film-article/article-body-view.tsx`, `src/styles/modules/telescopic-dialog.css`, `src/styles/modules/telescopic-lightbox.css` | `vernier02-evidence-flow.mjs`: `4/4` PASS; `vernier02-evidence-script-abort.mjs`: `4/4` PASS (`early` и `late`: `dialogOpen: true, focus: true, errors: []`); `delay7s / delay11s / pending / empty200`: `8/8` PASS (`earlyOpen: true, afterHydrationOpen: true, afterEscapeOpen: false, restored: true`) |
| **`OCTANT R47–R50` (`D55, D56, D57, D58, D59`) + `#160 a27fc86b` (`LivingFrameLab` Watchdog)** | Дайджест фаз AT-дедлайна (`D55`), правило одного коммита на раунд (`D56`), диагностика незавершённых ресурсов в `safari-desktop.mjs` (`D57`), аудит `prefers-reduced-motion` по порогу различимости (`D58`, `npm run audit:motion`), `workflow_dispatch` в `ci.yml` (`D59`) и 6-секундный сторожевой таймер WebGL-бенчмарка в `LivingFrameLab` | `.github/workflows/ci.yml`, `AGENTS.md`, `package.json`, `scripts/assistive-audit.mjs`, `scripts/lib/scenario-budget.mjs`, `scripts/lib/safari-desktop.mjs`, `scripts/lib/motion-contract.mjs`, `scripts/reduced-motion-audit.mjs`, `src/components/labs/living-frame-lab.tsx`, `tests/style-contract.test.mjs` | `node --test` `149/149` PASS (`96/96` в `tests/style-contract.test.mjs`); `npm run audit:motion`: `5/5` маршрутов PASS (`0 perceptible, 0 settled, 5 controls detected`) |

---

## 2. Ключевые архитектурные решения W2–W7

### Модуль D — Устранение `0.0008` сдвига `NAV#.siteNav` при `3200ms` отказе загрузки скриптов (`W2 / W4 / SEXTANT`)
- **Причина расхождения между `slow-outline-recovery.mjs` и `outline-pending-navigation.mjs`**:
  Поэлементная атрибуция `PerformanceObserver` (`entry.sources`) показала, что раскрытие `<nav class="articleOutline">` над `#truman-article-bonds` при истечении таймера `3200ms` даёт **`0.0000`** сдвига (браузерный scroll anchoring удерживает `#truman-article-bonds` на `top = 194px`, увеличивая `scrollY` с `10969` до `11756`). Единственным источником сдвига `0.0008027` (`3px` по горизонтали в липкой шапке) был `NAV#.siteNav`: селектор `html[data-js="on"] body:has(.articleShell > .readingOutline) .readingOutlineSlot:empty` резервировал `103px` под кнопку «Разделы 01» только пока установлен `html[data-js="on"]`. При снятии `data-js` в `3200ms` слот схлопывался с `103px` до `0px`, сдвигая ссылки в шапке на `3px`, а при повторном монтаже `ReadingOutline` в `7000ms` — раздвигая их обратно.
- **Патч (`src/styles/shell/header.css` + `src/app/layout.tsx`)**:
  В `src/styles/shell/header.css` правило `.readingOutlineSlot:empty` удерживает геометрический резерв `103px × 38px` (`visibility: hidden; pointer-events: none`) независимо от атрибута `data-js`, а в `src/app/layout.tsx` таймер `3200ms` безусловно снимает `document.documentElement.dataset.js`, если `#reading-outline-slot` пуст. В результате `slow-outline-recovery.mjs` даёт `shiftSum = 0.0000` на `1440x900` и `390x844`, а `outline-pending-navigation.mjs` проходит `7/7` сценариев (`pending-top`, `pending-wheel-1s`, `pending-wheel-5s`, `pending-wheel-return`, `pending-hash`, `empty-hash`, `abort-hash`).

### Модуль E — Компактный L3-реестр `/films/[slug]/evidence` и дедупликация RSC Flight (`#161 P1`)
- На `/films/[slug]/evidence` удалён дублирующий рендер 16 модулей `<FilmModuleList>` (которые живут на `/films/[slug]`), оставлены 4 канонических аналитических разреза (`По сценам`, `По тезисам`, `Полный реестр`, `Сравнение выборов`).
- `EvidenceLensProvider` предоставляет `EvidenceLensPayloadContext`, из которого `FilmSceneTable` и `FilmEvidenceMap` читают уже спроецированные по уровню спойлеров `records`, `scenes` и `sources` без повторной сериализации массивов через границу Server → Client.

---

## 3. Таблица замеров HTML / DOM / RSC Flight (`NONE` .. `FULL`)

Замеры сняты с production-сборки (`next build && next start` на `:3337`) на трёх маршрутах Фильма 001:

| Маршрут | Уровень | UTF-16 (`PE01 <= 300 Ki`) | UTF-8 всего (`PE06 <= 450 KiB`) | SSR HTML (без `<script>`) | RSC Flight + `<script>` | Gzip (`PE07 <= 100 KiB`) | DOM-тегов (`<= 2600` на `/article`) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/films/the-truman-show/article` | `NONE` | `43.5 Ki` | `51.8 KiB` | `17.3 KiB` | `31.8 KiB` | `12.1 KiB` | `202` |
| `/films/the-truman-show/article` | `MINOR` | `71.7 Ki` | `89.2 KiB` | `35.4 KiB` | `51.1 KiB` | `21.2 KiB` | `356` |
| `/films/the-truman-show/article` | `MAJOR` | `138.0 Ki` | `180.8 KiB` | `83.7 KiB` | `94.4 KiB` | `38.5 KiB` | `744` |
| `/films/the-truman-show/article` | `ENDING` | `269.3 Ki` | `364.0 KiB` | `188.4 KiB` | `173.0 KiB` | `77.3 KiB` | `1,546` |
| `/films/the-truman-show/article` | `FULL` | **`296.3 Ki`** | **`402.6 KiB`** | `208.1 KiB` | `191.8 KiB` | **`85.9 KiB`** | **`1,724`** |
| `/films/the-truman-show/evidence` | `NONE` | `74.3 Ki` | `88.7 KiB` | `49.6 KiB` | `36.8 KiB` | `17.1 KiB` | `657` |
| `/films/the-truman-show/evidence` | `MINOR` | `134.2 Ki` | `163.2 KiB` | `105.4 KiB` | `55.5 KiB` | `25.9 KiB` | `1,455` |
| `/films/the-truman-show/evidence` | `MAJOR` | `243.9 Ki` | `300.0 KiB` | `208.9 KiB` | `88.9 KiB` | `38.3 KiB` | `3,029` |
| `/films/the-truman-show/evidence` | `ENDING` | `379.3 Ki` | `472.5 KiB` | `328.7 KiB` | `141.5 KiB` | `59.3 KiB` | `5,148` |
| `/films/the-truman-show/evidence` | `FULL` | `397.2 Ki` | `493.8 KiB` | `339.7 KiB` | `151.8 KiB` | **`62.0 KiB`** | `5,385` |
| `/films/the-truman-show` | `NONE` | `109.4 Ki` | `135.0 KiB` | `69.6 KiB` | `63.0 KiB` | `28.3 KiB` | `877` |
| `/films/the-truman-show` | `MINOR` | `198.6 Ki` | `248.8 KiB` | `141.6 KiB` | `105.0 KiB` | `44.8 KiB` | `1,867` |
| `/films/the-truman-show` | `MAJOR` | `384.7 Ki` | `485.0 KiB` | `285.1 KiB` | `197.6 KiB` | `72.8 KiB` | `3,942` |
| `/films/the-truman-show` | `ENDING` | `618.4 Ki` | `791.3 KiB` | `459.1 KiB` | `329.9 KiB` | `120.4 KiB` | `6,798` |
| `/films/the-truman-show` | `FULL` | `666.9 Ki` | `854.3 KiB` | `487.3 KiB` | `364.7 KiB` | `131.9 KiB` | `7,225` |
