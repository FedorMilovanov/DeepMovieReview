# SEXTANT — отчёт кандидата в SUPER MAX (финальный приём разведки)

> **МОЁ ВЫБРАННОЕ ИМЯ: SEXTANT.** Секстант — навигационный оптический инструмент: измеряет угол
> между светилом и горизонтом, чтобы по нескольким наблюдениям определить положение корабля
> без карты. Это ровно роль интегратора проекта с девятью ветками: взять несколько
> «наблюдений» (веток), провести одну линию горизонта (продукт владельца) и выдать позицию,
> которую можно проверить. Коротко, не совпадает ни с одним из имён кандидатов
> (GM-01…05, MAX 1/2, MAX SOLO, REGE, BRAND, ENG, ARCHITECT, SUPER MAX), продолжает
> «инструментальный» визуальный язык CAUSTICS и обсерваторную метафору проекта.

---

## A. Идентификация

| | |
|---|---|
| Имя | **SEXTANT** |
| Дата отчёта | 2026-11-30, срез веток на ~22:20 UTC |
| Рабочая ветка | `arena/f9156b61-deepmoviereview` (от `main` `4fc661b`) — ветка разведки, единственная, где ведётся работа |
| База | `main` = `4fc661bfb564318bee37c0df771a5e32c9069dd6` («release(v1): publish DeepMovieReview platform and Film 001», история сжата в 1 коммит) |
| Что изменено кандидатом | только документация: этот файл, `docs/supermax/CANDIDATES/evidence/*.jpg`, `.gitignore` (`/supermax/`). Продуктовый код, тесты, зависимости не менялись. Merge не выполнялись. |

### Исследованные ветки и точные SHA

| Исполнитель | Ветка | HEAD | База (merge-base) | Коммитов поверх main | Файлов vs main | PR / внешний CI |
|---|---|---|---|---|---|---|
| MAX SOLO | `max/152-truman-reading` | `06c699adcee45154031607ea92bf3fc832252693` | `main` | 64 | 89 (+3714/−2043) | PR #153 (draft, OPEN) |
| ENGINEERING MAX | `arena/b698036e-deepmoviereview` | `d820fae6c8dd5c0aff6bfc4a47a1ff2321724bd7` | PR #153; внутри: `93566ac` → `7fa9c6bc641447ef565c6c44d21a3f411ec181b1` → `d820fae` | 104 | 177 | нет |
| GM-02 | `arena/dcd061ab-deepmoviereview` | `42232aa1ea83b1b4fedc508bad5ff3c8a208ce8a` (РЕД.53) | ENG `7fa9c6b` | 150 | 190 | нет; только check `study-evidence` |
| GM-04 | `arena/71aa156e-deepmoviereview` | `6380bc3c09891f4c9537d9516738751964804a18` | ENG `7fa9c6b` | 139 | 176 | нет; `session-evidence` + Vercel |
| GM-03 | `arena/9c1101dc-deepmoviereview` | `46ec183e029f6888b9f6303e5ceeb8249ece97a1` | ENG `93566ac` | 90 | 136 | нет; Vercel |
| ARCHITECT MAX | `arena/065423c6-deepmoviereview` | `47a638b1db0f5ade9b0a367497c90a64e34a057a` | PR #153 | 3 | 17 | нет (предок ENG) |
| REGE (реестр опор) | `arena/f834eeb3-deepmoviereview` | `d51648bf0465188ec47abc30f9a5e42bafe4319b` | `main` | 47 | 37 (+4988/−67) | PR #156 (OPEN) |
| MAX AGENT 2 | `arena/e81caa50-deepmoviereview` | `a273cd02eab0903765eab53c4f18e45e510744af` | `main` (содержимое — ручная копия, не merge) | 32 | 204 (+19269/−2240) | PR #157 (OPEN) |
| MAX AGENT 1 / BRAND | `arena/652db278-deepmoviereview` | `ba9c8af415c3eda402f66c62884d3ef49cd68323` | `main` | 74 | 193 | нет; `brand-evidence` |
| GM-05 | `arena/a74e6946-deepmoviereview` | `e241db9505fc73ccf1c396baadc69797d600c2e5` | `main` | 1 | 52 | нет; «not for merge» |
| GM-01 | `arena/c8d5de03-deepmoviereview` | — | — | — | — | **ветки на remote нет** |
| прежний SUPER MAX | `arena/d6989fbe-deepmoviereview` | — | — | — | — | **ветки на remote нет** |
| прочие | `arena/b538422b` (orphan, 22.10 «foundation without crutches»), `FedorMilovanov-patch-1…4` (арт-пул владельца), dependabot ×4, `docs/arena-browser-sandbox-20261115` (PR #147), `agent/local-execution-resources-20261124` (PR #151), `film001/*-20260916` | | | | | к текущей волне отношения не имеют |

Граф: `main → PR #153 → ENG(…93566ac…7fa9c6b → d820fae)`; от ENG ответвляются GM-02 (от `7fa9c6b`), GM-04 (от `7fa9c6b`), GM-03 (от `93566ac`). REGE, MAX2, BRAND, GM-05 — независимо от `main`. Проверено `git merge-base --is-ancestor`.

### Использованные источники

- GitHub: список всех PR (1–157), issue #152 (296 комментариев, выгружены через API, проиндексированы; ключевые решения владельца и директивы прочитаны полностью), issue #154 (7 комментариев), тела и `gh pr checks` для #153/#156/#157, check-runs и annotations точных HEAD.
- Документы main: `AGENTS.md`, `README.md`, `OWNER.md`, `CASE_STUDY.md`, `SECURITY.md`, `docs/00–76`, `next.config.ts`, `.github/workflows/ci.yml`.
- Документы веток: `docs/98–100` (MAX2, PR #157), `docs/101–118`, `DECISIONS.md`, `HANDOFF-TO-AGENT-2.md`, `docs/README.md` (BRAND `652db278`), `docs/77–97` + `READER-*` (ENG), `docs/73`, `docs/114` (REGE).
- Код: blob-матрица 10 веток (все файлы, уникальные/общие/различающиеся), `git grep` по веткам, выборочное чтение `page.tsx`, `observatory-hero.tsx`, `dive/page.tsx`, `film-package.ts`, `spoilers.ts`, `site-publication-policy.ts`.
- Локальные измерения (см. B.3): 6 production-сборок, Chromium-скриншоты и DOM-замеры, grep серверного HTML по уровням спойлеров.

---

## B. Полный отчёт первого раунда

### B.1 Хронология решений владельца (по #152, только слово владельца — через комментарии)

| Дата | Решение | Источник |
|---|---|---|
| 27.11 | Поручение #152: одна живая иллюстрированная статья «Шоу Трумана», раскрытия по ходу чтения, без второго корпуса; технический реестр — приложением | тело #152 |
| 27.11 | Концепция **DIVE** (READ / EXPLORE / DIVE; четыре роли; комнаты SIRIUS → WATER → BRIDGE → KITCHEN → …; без викторины, баллов, таймеров; утечка финала невозможна) | #152 [2] |
| 28.11 | «Это уже должна быть основная фича сайта» — DIVE повышен до главного опыта | #152 [5] |
| 28.11 | Главная = журнал «Глубокие воды»: сначала понимание «здесь читают о кино», затем выбор фильма; чёрный/графит; атмосфера обсерватории; без фиктивных афиш | #152 [12] = issuecomment-7238148381 |
| 29.11 | Подведение итогов конкурса GM: сильнейший — ARCHITECT MAX, лучший разработчик — ENG, победитель по замыслу — GM-02, лучший прототип/UX — GM-04; GM-01 — на паузу | #152 [18] |
| 29.11 | Директива «единый чистовой стандарт»: бренд **CAUSTICS — BEYOND THE FRAME**, значок с бегущим бликом, первый экран — выбор фильмов через обложки (листать/свайпать), «Форсаж» — «В РАЗРАБОТКЕ», убрать служебные надписи («иллюстрация», «редакционная») | #152 [211] (со слов MAX2, 7261578001) |
| 30.11 | «Владелец утвердил ветку GM-02 как ЕДИНЫЙ генеральный ствол»; остальные — инженерная поддержка | #152 [268] |
| 30.11 | RED.49 дословно: «Глубина» — единственная заставка, заголовок без точки, Притчи — сбоку с пояснением, сериф статьи возвращён; RED.52: стих убран, «Библейский взгляд» — простая заметка; RED.53: «улучшать визуал, добавлять эффекты в стиле» | #152 [276], [286], [290], [294] |

### B.2 Состояние CI на точных HEAD ( `gh pr checks`, check-runs API, 30.11 22:1x UTC)

| PR / HEAD | app-shell | Нативные AT / iOS | axe / contrast | Прочее |
|---|---|---|---|---|
| #153 `06c699a` | **fail** (10m58): reader-regression «spoiler controls must precede the article introduction» (NONE/MINOR, 320/390), «Image did not load with intrinsic dimensions» (character art); аудит прерван | Actual AT macos-15 **fail** (safari-voiceover: 8-мин deadline на mobile web content selection); Native iOS Safari **fail** (XCUITest timeout, «Native target did not settle or remained occluded»); AT windows pass | Rendered contrast chromium/firefox/webkit **pass** | CodeQL, gitleaks, «Accessibility evidence» — pass; Vercel pass |
| #156 `d51648b` | **fail** (38 c — ранний шаг; REGE: advisory `next 16.0.0–16.4.4` при пине 16.4.3; `16.4.5` даёт `npm audit` 0) | Native iOS Safari **fail**, Swift CodeQL **fail**; AT macos/win pass | contrast ×3 pass | «Accessibility evidence» pass |
| #157 `a273cd0` | **fail** (4m23) | AT macos / iOS / Swift — pending на момент среза | **Accessibility axe (three engines) fail**: `landmark-unique` (два landmarks «Хлебные крошки», «Уровень спойлеров» — неуникальные aria-label), «canonical qualifications rendered» (`accessibility-audit.mjs:235`, `/article?spoilers=full`); **Rendered contrast fail ×3** («rendered contrast requires review: 1–4 ranges», «Background PNG must be opaque 239 !== 255» на `/`) | `max2-evidence` pass (его собственный workflow: tsc, lint, rename, style, 196 тестов, build) |
| GM-02 `42232aa` | **не запускался** (PR нет) | — | — | только `study-evidence` pass |
| GM-04 `6380bc3` | **не запускался** | — | — | `session-evidence` pass |
| GM-03 `46ec183` | **не запускался** | — | — | Vercel only |
| BRAND `ba9c8af` | **не запускался** | — | — | `brand-evidence` pass |

Вывод: **ни одна голова не зелёная на основном CI**, а три самые product-значимые ветки (GM-02, GM-04, GM-03) этого CI не видели вообще (GM-05 считал: 563 из 627 коммитов).

### B.3 Локальные измерения (sandbox: Debian 12, Node 22.22.3, 2 CPU / 3 GB; `npm ci` с `engine-strict=false`, Next 16.4.3 из lock main; Turbopack)

| Что | Команда / метод | Результат |
|---|---|---|
| Сборки | `git archive <ref>` → `/tmp/wt/<name>`, hard-link `node_modules`, `DMR_PREVIEW_CONTENT_ENABLED=true npx next build` | `main`, PR #153, GM-02, PR #157, GM-04 — **PASS**, 28–29 c каждая; маршруты: 22–24 (GM-02: +`/study/[studyId]`; GM-04/ENG: +`/session`, `/session/[sessionId]`) |
| Браузер | `@sparticuz/chromium@158` + `playwright-core@1.64.1`, `LD_LIBRARY_PATH=/tmp/al2023/lib` (NSS-библиотеки из `al2023.tar.br`) | Chromium 158 headless работает |
| Скриншоты | 1440×900 (top/full) и 390×844 | `docs/supermax/CANDIDATES/evidence/*.jpg` (12 шт., PNG-оригиналы локально в `supermax/shots/`, 41 файл) |
| DOM-замеры | `title`, `h1`, число `h2`, число `img`, длина текста, `scrollWidth/clientWidth` | см. таблицу ниже; горизонтального выезда нет ни на одной голове (390: sw=cw=390) |
| Спойлер-гrep | серверный HTML GM-02 `/dive` без параметра и с `?spoilers=minor|major|full`; лексика MAJOR/ENDING (Christof, EXIT, Марлон, Мэрил/Mococoa, Фиджи, лестница, буря) | HTML 70 → 107 → 151 → 251 КБ; NONE: только «Сириус»×20, «купол»×2 (премиса фильма, не раскрытие); MINOR: +Фиджи/брат/отец (комнаты FEAR/MEMORY — корректно); MAJOR: +Mococoa/Мэрил/Марлон; FULL: +Christof/EXIT. **Проекция работает, утечки нет** |
| Метаданные | `document.title` GM-02 | «Глубокие воды — исследование кино…», «… · Глубокие воды» на всех маршрутах при бренде CAUSTICS в шапке |
| Размеры | `git ls-tree -l` | `public/`: main 9.3 МБ · PR #153 11.8 · GM-02 20.3 (видео 10.4) · PR #157 20.9 (+9.4 МБ `brand-explorations/*.png` в корне) · BRAND 40.2 (видео 37.8) |
| Blob-матрица | `ls-tree -r` 10 веток, сравнение blob-id | 132 файла изменены ≥2 ветками с разным содержимым; топ: `tests/regression.test.ts` (10 веток, 9 версий), `the-truman-show-canonical.ts` (9/7), `page.tsx` (9/8), `visual-assets.ts` (9/6), `article-view.tsx` (7/6) |

DOM-замеры (1440): main `/` — h1 «Шоу Трумана», h2 7, текст 3.9 КБ (дашборд); PR #153 `/` — h1 «Look beyond the frame.», h2 1, 1.0 КБ; GM-02 `/` — h1 «Look beyondthe frame», h2 1, 2.36 КБ; PR #157 `/` — то же, title «CAUSTICS — За гранью увиденного»; GM-04 `/session?spoilers=minor` — h1 «Дверь, которой нет», h2 4, 5.5 КБ; GM-02 `/study/kitchen` NONE — 725 симв., 0 h2; MAJOR — 2.6 КБ, h2 2; GM-02 `/films/the-truman-show` NONE — h2 12, 3.7 КБ; FULL — h2 ≈ 40, 41 КБ текста, HTML 1.75 МБ.

**Оговорки среды:** Node 22 вместо 24 (влияет только на `engine-strict`, не на сборку); сборка Turbopack (CI — тоже Turbopack; webpack-сборка падает на `moral-lens-cursor.module.css:113` `:global` purity — это main, не ветки); job-логи GitHub Actions недоступны (Azure blob вне allowlist) — использованы annotations; **Vercel (preview/production) недоступен из sandbox** — не проверял; скриншоты — headless Chromium без шрифтов macOS/Windows.

---

## C. Карта продукта

### C.1 Маршруты

| Маршрут | main | PR #153 | ENG `d820fae` | GM-02 | PR #157 | GM-04 | GM-03 | REGE |
|---|---|---|---|---|---|---|---|---|
| `/` главная | дашборд (1004 строки `page.tsx`: FilmHero, Paths, LensStage, 10 секций) | ObservatoryHero + FilmIndexFilter | = PR #153 | ObservatoryHero(Depth video)+CoverReel+SixLenses+ProverbsAside | = GM-02 RED.49 (+`caustics-cover-hero.tsx` не импортируется) | = PR #153 + `journal-lead` (обложка выпуска) | = PR #153 + JournalDepth | main |
| `/films` каталог | FilmIndexFilter | FilmIndexFilter | = | FilmIndexFilter (тонкий: h2 0) | = | = | = | main |
| `/films/[slug]` | модульное досье (9 h2) | **= статья** (10 глав по уровню) + dossier | = | = + FilmEntryPlate + StudyEntry | = (своя переработка `article-view`, 452 строки diff) | = + вход «Сеанс наблюдения» | = + FilmObservatoryHero | main + ClaimLedgerNote |
| `/films/[slug]/article` | отдельная статья (1 глава при NONE) | `permanentRedirect` → `/films/[slug]` (308, спойлер-параметр сохраняется) | = | = | = | = | = | main |
| `/films/[slug]/dive` | — | **DIVE**: DiveExperience (SIRIUS/FEAR/MEMORY) | + `FilmQuestEngine` (реестр актов ARCHITECT) **на том же маршруте** | = ENG | восстановлен (`105c31e`), состав = ENG@7fa9c6b? (MAX2: «своя переработка») | = ENG | = PR #153 + Knowledge Fog в Sirius | — |
| `/films/[slug]/session`, `/session/[sessionId]` | — | — | **+** (импорт GM-04 `6380bc3` в `d820fae`) | — | — | **+** (автор) | — | — |
| `/films/[slug]/study/[studyId]` | — | — | — | **+** (`/study/kitchen`) | **маршрут удалён**, компоненты `film-study/*`, `scene-study.ts`, стили `study/*` осиротели | — | — | — |
| `/films/[slug]/investigation` | — | — | — | — | — | — | — | (GM-05 `a74e6946`: `/investigation` «Day 10 909», not for merge) |
| `/films/[slug]/making` | + | + | + | + | + | + | + | + |
| `/methodology` | + | + (colophon/settings shell) | + | + (Арка-плита перенесена сюда в RED.49) | + | + | + | + |
| `/labs/*` (6 шт.) | + noindex | + | + | + | + | + | + | + (содержимое `six-lenses-lab.tsx` байт-в-байт = main во всех ветках) |
| `global-error.tsx` | + | + | + | + | M | + | + | + |

### C.2 Компоненты и механизмы по направлениям (канонический перечень из задания + найденное)

| Направление | Где живёт сейчас | Состояние |
|---|---|---|
| 1. Homepage / Observatory / Depth | GM-02 `observatory-hero.tsx` (Depth video + editorial column + CTA `#films`), `cover-reel.tsx`, `seamless-loop.tsx`, `six-lenses.tsx`, `proverbs-plaque.tsx`; PR #153 — whale-версия `observatory-hero.tsx` + `film-index-filter.tsx`; GM-04 `journal-lead.tsx`; GM-03 `journal-depth.tsx`; BRAND `caustics-cover-hero`/плиты (не вносить) | 4 варианта первого экрана; владелец выбрал GM-02 RED.49–53 |
| 2. Six Lenses | главная: `six-lenses.tsx` (GM-02, data `src/data/six-lenses.ts`); лаборатория `/labs/six-lenses` (main, R&D); в статье/дайве — акт «Одна сцена — шесть линз» | 3 носителя одной онтологии |
| 3. Film Catalog | `/films` + `film-index-filter.tsx` (PR #153) — при одном фильме пустоват (h2 0); рилс на главной фактически и есть каталог | B |
| 4. Film Article / Reader | `film-article-reading.tsx`, `article-view.tsx` (6 версий), `reading-outline.tsx`, `article-correction-table.tsx`, `article-table.tsx`, `dive-entry.tsx`, `film-entry-plate.tsx` (GM-02), `claim-ledger-note.tsx` (REGE/MAX2) | ядро едино по происхождению, разошлось в деталях |
| 5. Truman Study (статья) | `src/data/films/the-truman-show-article.ts` (1400 строк, 7 версий), `the-truman-show-canonical.ts` (1664, 7 версий — аддитивно), `-canonical-evidence.ts`, `-stills.ts`, `film-illustrations.ts`, `article-measurements.ts` | данные — самый чувствительный слой |
| 6. Scene Study / Investigation | GM-02 `/study/kitchen` (`scene-study.ts`, `scene-studies.ts`, `scene-study.tsx`, `study-entry.tsx`, CSS `bench/timeline/base/responsive`); GM-04 `/session` (`film-session.ts`, `session-gate/plate/vantage/threshold/experience/invitation`, `hash-target.tsx`); MAX SOLO DIVE (`dive-experience.tsx`, `dive-atlas.tsx`, `sirius/fear/memory-journey.tsx`, `dive-opening.ts`); ARCHITECT/ENG (`investigation-registry.ts`, `film-investigation-integrity.ts` 1100+ строк, `film-quest-engine.tsx`, `investigation-state.ts`); GM-03 `knowledge-fog`; GM-05 `investigation/*` | **5 движков** |
| 7. Spoiler Levels | `src/lib/spoilers.ts` (54 строки, main), `film-module-projection.ts`, `spoiler-level-control.tsx`, `spoiler-deep-link-guard.tsx`, GM-03 tests, GM-04 gate, MAX2 `nextSpoilerLevel` + break button | контракт есть, владельцев много |
| 8. Evidence / Claim Ledger | REGE: `evidence-reliability.ts`, `evidence-audit.ts`, `stated-confidence-reach.ts`, `evidence-review.ts`, `presentation-labels.ts`, `claim-ledger-note.tsx`, `evidence-map.tsx` (397), `evidence-confidence-report.mjs`, тесты 1 725 строк; main: `evidence-basis.tsx`, `evidence-map.tsx` | REGE — канон-кандидат |
| 9. Session Architecture | GM-04 `film-session.ts` (345) + `the-truman-show-session.ts` (276+245) + `session.module.css` (1 753) + `session-evidence.mjs` (552) | единственный экземпляр (в ENG `d820fae` импорт) |
| 10. SeamlessLoop / Video Covers | GM-02 `seamless-loop.tsx` (crossfade, stale-src fix RED.48, `loop-src-regression.mjs` + CI), `cover-reel.tsx`; PR #153 `observatory-desktop/mobile.mp4`; #154 (MOVIE MAX) | A; бюджет не регламентирован |
| 11. Navigation / Search | `site-header.tsx` (5 версий), `site-footer.tsx`, `film-index-filter.tsx`, `breadcrumbs.tsx`, `film-transition-link.tsx`; поиска нет | B |
| 12. SEO / Metadata | `page-metadata.ts` (5 версий), `site-publication-policy.ts`, `site-indexing.ts`, `sitemap.ts`, `robots.ts`; MAX2 `site-identity.ts` + `rename-legacy-name.mjs` | имя бренда разошлось (3.5) |
| 13. Accessibility | `experience-controls`, `spoiler-deep-link-guard`, `hash-target`, `aria-*` контракты; CI: axe ×3, rendered contrast ×3, NVDA, VoiceOver, iOS | на HEAD #157 — red |
| 14. Responsive | CSS `shell/responsive.css`, `home/*.css`, `study/responsive.css`, `session.module.css` | 320/390 без выезда на всех головах (замер) |
| 15. Docs / Contracts | `AGENTS.md`, docs 00–76 (main), 73/114 (REGE), 77–97 (ENG), 98–100 (MAX2), 101–118 (BRAND) | коллизии номеров |
| найденное: Motion governance | `experience-quality-provider.tsx` пишет `html[data-reduced-motion|data-quality-tier|data-experience-mode]`; CSS `optics/*`, `entrance.css` | RED.53 `lensReveal` вне провайдера |
| найденное: Test infrastructure | `scripts/run-regression-tests.mjs` (явный список файлов), `tests/regression.test.ts` (монолит), `style-contract.mjs`, `homepage-audit.mjs`, `premium-audit.mjs`, `reading-quality-audit.mjs`, `accessibility-audit.mjs`, `reader-regression.mjs`, `loop-src-regression.mjs`, `study-evidence.mjs`, `session-evidence.mjs`, `evidence-confidence-report.mjs`, `investigation-*-audit.mjs` | 14+ скриптов аудита, часть дублирует друг друга |
| найденное: CI workflows | `ci.yml` (main 872 строк: app-shell, assistive-desktop, swift-codeql, full-codeql, native-ios, rendered-contrast; ENG/GM-02/PR #157 992: + `accessibility-axe`), `secret-scan.yml`, веточные `study-evidence.yml`, `session-evidence.yml`, `brand-evidence.yml`, `max2-evidence.yml` | 4 «своих» CI у веток без PR |

---

## D. Карта идей (автор — по git-доказательствам; судьба: A сохранить · B довести · C вернуть в план · D переделать · E слить с более сильным · F отклонить с записью)

> В #152 имя «Агент 2» двусмысленно: GM-02 — «Агент 2» конкурса GM (ему — «Установки для АГЕНТА 2», директива CAUSTICS, «значок… как у АГЕНТА 2»); MAX AGENT 2 — вторая ветка MAX (`e81caa50`, каталог/бренд/интеграция, docs/106 «INTEGRATION-TO-AGENT-2»). Идеи, которые владелец приписывает «MAX AGENT 2», по файлам и коммитам распределены между GM-04, MAX SOLO, GM-02, REGE и MAX AGENT 2 — ниже атрибуция по коду.

| Идея | Автор (доказательство) | Где | Судьба | Что делать |
|---|---|---|---|---|
| Observatory-главная: видео-заставка (кит/свет), ар-дирекшн mobile/desktop, bronze emblem, «Здесь кино становится исследованием», «Look beyond the frame.» | MAX SOLO, PR #153 `b9ccf96`…`68d8f4d` | `observatory-hero.tsx`, `observatory-artwork.ts`, `observatory-manifests.ts`, `public/art/observatory-*.mp4/webp` | **A/D** — владелец сохранил «атмосферу обсерватории», но сменил носитель на Depth-плиту (РЕД.38–49) | Механику (арт-дирекшн, motion-gating через провайдер, `fetchPriority=high` постер) — сохранить; whale-медиа — архив |
| Журнал → Выпуск → Сеанс наблюдения; обложка выпуска вместо пустого каталога («ВЫПУСК 01 · 1998», «Войти в выпуск», «Сеанс 01 · Дверь, которой нет») | **GM-04**, W01 §3–4, `journal-lead.tsx` (+145 CSS) | GM-04 `6380bc3`; **не** в ENG `d820fae` (исключён: homepage/journal-lead) | **B** — единственная реализация «хребта» продукта | Перенести на CAUSTICS: страница фильма = обложка выпуска; главная сохраняет рилс |
| «Три свидетеля одного события» (Труман внутри мира / аудитория шоу на границе эфира / зритель фильма за аппаратом; аргумент, сильнейшее возражение, «Снять выбор»; синтез после расстановки всех трёх; три радиогруппы вместо 9 переключателей) | **GM-04** | `session-vantage.tsx` (192), `the-truman-show-session.ts` | **A** | Канон механики «перспективы»; GM-01 (Герой/Зритель/Аппаратная) и GM-03 (Knowledge Fog 3×4) — **E**: не плодить второй/третий переключатель |
| Сеанс как данные реестра, не страница: `projectFilmSession()` резолвит кадры/свидетелей/вопросы по id; неизвестный уровень → `fail()`; до порога маршрут **не строит проекцию** (проверено grep HTML); `useSyncExternalStore` с ключом `dmr:session:{id}:{level}`; падение sessionStorage не ломает сеанс | **GM-04** | `src/lib/film-session.ts`, `/session/page.tsx`, `/session/[sessionId]/page.tsx` | **A** | Сделать **общей моделью** для DIVE/Study (F.2) |
| Порог из трёх вопросов (жизнь как материал / люди внутри обмана / наше сочувствие): аргумент, контрдовод, «что этим не устанавливает», доказательства с таймкодами, якорь в главу; ни один вопрос не отменяет остальные | **GM-04** | `session-threshold.tsx` | **A** | Использовать как шаблон «порога» для сеансов с MAJOR |
| Мобильная схема полей зрения: SVG 320 px → две панели с читаемым кеглем (не уменьшение, а пересборка текстом) | **GM-04** | `session.module.css`, `session-plate.tsx` | **A** (самокритика автора: вторая реализация того же смысла) | Сохранить; синхронизацию текста — в один источник данных |
| Протокол сеанса — единственное, что печатается на бумаге; «Начать сеанс заново»; переходы «статья → сеанс → статья» измерены на трёх уровнях; noscript-путь | **GM-04** | `session-experience.tsx`, `session-evidence.mjs` | **A** | `session-evidence.mjs` — в CI как прогон |
| Система уровней спойлеров NONE→MINOR→MAJOR→ENDING→FULL: серверная проекция `film-module-projection.ts`, `?spoilers=`, лестница на главной, локальные раскрытия по ходу чтения, `SpoilerDeepLinkGuard` (раскрыть `<details>`-предки + scroll) | MAX SOLO (PR #153) + main | `src/lib/spoilers.ts`, `spoiler-level-control.tsx`, `spoiler-deep-link-guard.tsx` | **A** | Канон |
| Кнопка на обрыве: **ровно одна ступень** (`nextSpoilerLevel`), стоит в последней видимой секции, исчезает на FULL; «Обязательный просмотр» удалён из вердикта; ложное обещание «место сохранится» снято | MAX AGENT 2, `5c38d19`, `957bcb0` (PR #157) | `e81caa50` `article-view.tsx` | **A** | Перенести в `article-view` при слиянии (зона ENG) |
| Негативный контроль «NONE никогда не рендерит MAJOR» + спойлер-тесты (6 шт.) | GM-03 `46ec183` | импортированы ENG `d820fae` | **A** | Распространить на все поверхности (lexicon-гейт, F.2) |
| Единая статья: страница фильма = статья, главы по развитию мысли, `/article` → 308, непрерывное чтение с мобильного, локальное предупреждение до поворота, «Читать всё, включая финал», приложение-реестр, время чтения по мере раскрытия (2→5→15→32→36 мин, MAX2 З4) | MAX SOLO (`d25774b`, `61c9771`…) + редактура | `the-truman-show-article.ts`, `film-article-reading.tsx`, `article-view.tsx` | **A/B** | Довести: при NONE досье (10+ h2) тяжелее главы — свернуть по умолчанию |
| DIVE: SIRIUS (6 глубин: наблюдение → гипотеза → развилка → проверка → [туман] → синтез), FEAR (вода: проверяемость риска/возможность помощи/достоверность предупреждения), MEMORY (перестановка свидетельств, альбом/Фиджи), авторские SVG-схемы с текстовой альтернативой | MAX SOLO (`0f37e7a`…`72ce749`, `a95d5e1`, `6107742`) | `dive-experience.tsx`, `sirius-journey.tsx`, `fear-journey.tsx`, `memory-journey.tsx`, `dive-atlas.tsx`, `dive-opening.ts` | **A/B** — владелец: «основная фича»; дефект: две двери в SIRIUS (Link на `/dive` + модал «Войти в исследование», MAX2 З3) | Одна дверь; комнаты = сеансы |
| Six-act investigation registry: типизированные акты (`the-truman-show-investigation.ts`), `investigation-registry.ts`, `film-investigation-integrity.ts` (проверка прозы, опор, спойлер-монотонность), `FilmQuestEngine` | ARCHITECT MAX `47a638b` + ENG `f767ff7` | ENG → GM-02 → PR #157 (байт-в-байт, GM-05) | **E/D** — второй движок на `/dive` | Данные/интegrity — сохранить как канон актов; рендер — через сеанс |
| Knowledge Fog: матрица 3×4 (Труман/Зритель/Система × предмет/надпись/происхождение/истинность) «мог знать / не мог / неясно», SVG-туман, вердикт со ссылками на `truman-ev-light*` | GM-03 | `9c1101dc` `knowledge-fog.tsx` | **E** | Влить как один из вопросов порога SIRIUS |
| JournalDepth: 3 карточки метода + «Глубина — не сложность, а честность» + честные числа издания (6177.792 с / 22 сцены / 47 опор) | GM-03 | `journal-depth.tsx` | **E** — перекрыто SixLenses GM-02 | Принцип «числа из реестра на главной» — взять (H.V1) |
| FilmObservatoryHero страницы фильма + depth-bar «поверхность → смысл» | GM-03 | `film-observatory-hero.tsx` | **E** | Перекрыто обложкой выпуска (GM-04) + FilmEntryPlate (GM-02) |
| Scene Study «Двойная экспозиция» `/study/kitchen`: 5 моментов (кадр/субтитры/инструменты/удержание/«Do something!»), кому адресована речь Мэрил, «аналитик vs позиции в сцене», точность привязки таймкода, WCAG 2.5.8, `study-evidence.mjs` + CI | GM-02 (`ffec958`…`c5c23e7`) | `dcd061ab` | **A/D** — при NONE пуст (725 симв.), код минифицирован, вне app-shell | NONE-версия: честно «что откроется на MAJOR»; стиль кода; в CI |
| Каталог-обложки: CoverReel 2.39:1 (Truman MiniMax, «Форсаж» Seedance + блюр «в разработке»), постер-first, lazy in-view, hover-lift, индексы 01/02; Depth-герой (Kling), SeamlessLoop (две копии, кроссфейд через шов, фикс stale-src RED.48, VP8-фикстура для regress); курсорный параллакс Арки (fine-pointer, rAF) — перенесён на `/methodology` | GM-02 (`91182c5`…`42232aa`) | `cover-reel.tsx`, `seamless-loop.tsx`, `hero.css`, `cover-reel.css` | **A** — одобрено владельцем дословно | Канон оболочки; бюджет (E.10) |
| Бренд CAUSTICS · `— BEYOND THE FRAME —` · SVG-эмблема «вариант 1» (парные каустические дуги + ядро, блик 14 s), JetBrains Mono instrument tracking, Oswald display, сериф Georgia для статьи (RED.49) | GM-02 (эмблема/лок-ап) + MAX AGENT 2 (директива, `site-identity.ts`, rename-гейт) | `dcd061ab`, `e81caa50` | **A** | Один источник имени — `site-identity.ts`; гейт rename |
| «Библейский взгляд» — тихая заметка (без стиха; RED.51 вводил Притчи 20:27, RED.52 снял) | GM-02 по слову владельца | `proverbs-plaque.tsx` (RED.52 — plain note) | **A** | + пример применения (H.V6) |
| Обложка-движение BRAND: 3 плиты, реел, затвор, бюджеты; handover-pack 14 файлов 2.22 МБ с манифестом SHA; «один носитель знака, расхождение измеряется» | MAX AGENT 1 / BRAND | `652db278`, docs/80, 81, 108 | **F/E** — superseded рилсом GM-02 (слово владельца 29.11: «интерактивная витрина… вместо CoverHero») | Медиа не вносить; тесты бюджетов → в гейт `public/` |
| «Day 10 909» — интерактивное пре-чтение (NONE): `investigation-root`, `cross-examination`, `two-dossiers`, `witness-ledger`, `ledger-figure`, `investigation-finale`, `truman-investigation.ts` (193), CSS 1 039 | GM-05 | `a74e6946` «not for merge» | **C** | Сеанс №3 в плане; код — по слову владельца |
| Evidence: две оси достоверности (материал × подпись), `deriveConfidence` → «род» (проверено/не читали), «основа проверки» отдельной строкой у тезиса, доля непрочитанных опор, `pending`≠`unrecorded`, `--strict`-аудит отказывает при дефекте, один словарь меток `presentation-labels.ts`, карта доказательств, «насколько тянется заявленная уверенность» | REGE (`6bd34cd`…`d51648b`, PR #156) | `f834eeb3` | **A** — первая в очереди | Канон; решение владельца (через MAX1 7256944353): без грейда, факт «опоры прочитаны: N записей» |
| Решение «оценка не печатается, разрыв — рядом с тезисом» (46 фактов при FULL, 47/53 опор покрыты журналом) | MAX AGENT 1 (решение) → MAX AGENT 2 (исполнение `957bcb0`) → REGE (механика) | | **A** | Зафиксировать в docs/DECISIONS как единое правило |
| Cold anchor: `reader-initial-anchor.ts` (SSR-скрипт до гидратации, `0c86b2b`), причина — «лишняя строка в Oswald»/`font-display` (MAX2 [96]); `font-display: optional` даёт 0/21 и 0/12, цена — страница с фолбэком (MAX2 `patches/fonts-optional.css`); ENG не принял `optional` (docs/97 «NOT ACCEPTED»), MAX2 принял SSR-кандидат ENG | ENG + MAX AGENT 2 | ENG `b698`, PR #157 `patches/` | **A (E)** | Один механизм: SSR-якорь ENG + focus-only `HashTarget` GM-04; `optional` — только по решению владельца (шрифт) |
| Docs «Компас, а не клетка» (правила без клетки), «Золотой фонд из редакционного брифа» (каждая строка проверена кодом), «Золотое хранилище и аудит агентов» | MAX AGENT 2 | PR #157 docs/98–100 | **A** (история) | Перенести |
| Docs-аудит 101–118: волны аудита, рабочее соглашение, визуальные потоки, разборы агентов, интеграция → Agent 2, задачи, cover pack, «один стандарт», комментарии агентам, продукт/гейты, reader data & indexing, дубликаты и золото, история vs diff, доступность, **инвентарь золотых идей**, поверхность и бандл, библейский взгляд | MAX AGENT 1 / BRAND | `652db278` | **A** (история; часть выводов устарела — сверять с кодом) | Перенести в `docs/audit/` с перенумерацией |
| Инженерные квитанции 77–97 + NATIVE-39FF63C-FAILURE-RECEIPT + READER-CONTINUATION-VERIFICATION + READER-VERTICAL-HANDOFF; нативные харнессы (VoiceOver chooser queries, iOS XCUITest), negative controls, «transport is not semantic PASS» | ENG | `b698` → GM-02 | **A** (история/скрипты) | Скрипты — канон CI; документы → `docs/engineering/` |
| Perspective switcher «Знает ли Труман?» (Герой / Зритель / Аппаратная Кристофа) над кадром «Сириус» | GM-01 (отчёт 7249461012, ветки нет) | — | **F/E** | Отклонить как компонент; формулировка вопроса — в текст сеанса |
| Главная-дашборд main: FilmHero, LensStage (6 линз с маркерами), PipelineSpy, SpoilerLadder, AutopsyExamine, AnalysisWorkbench, LivingFrame, TiltSurface, 10 секций | прежняя волна (29.10, PR #122–129) | `main` | **F** | Удалить после проверки импортёров (F.1 P8) |

---

## E. Архитектурный аудит

### E.1 Дублирование (измерено)

- **132 файла** изменены ≥2 ветками с разным содержимым (blob-матрица 10 веток). Худшие: `tests/regression.test.ts` — 10 веток / 9 версий (7 499–7 910 строк; 169–186 `test()` в одном файле); `the-truman-show-canonical.ts` — 9/7 (добавления аддитивные: `spotlightReadings`+`paranoia/mococoa/finalAct` чтения сцен и `investigation` из ENG; вилки данных нет, но целостность реестра нужно перепроверить после слияния); `src/app/page.tsx` — 9/8; `visual-assets.ts` — 9/6; `article-view.tsx` — 7/6; `site-header.tsx`, `layout.tsx`, `primitives.css`, `homepage.css` — 8 веток.
- **Пять интерактивных движков** (C.2 №6) на одном домене «исследование сцены», у каждого свой state-store и спойлер-шлюз.
- **Пять механизмов «вернуться к месту»**: `spoiler-deep-link-guard.tsx` (details + scroll), `reader-initial-anchor.ts` (SSR), `hash-target.tsx` (focus-only), `focusJournal()` в `observatory-hero.tsx` (rAF-поллинг `#films` до 5 с), scroll-spy `reading-outline.tsx`.
- **Три носителя «шести линз»**: главная GM-02, `/labs/six-lenses` (main), акт DIVE.
- **Три версии «Библейского взгляда»** за сутки ( plaque → verse → note) — продукт-решение владельца, но показывает, что одна поверхность правилась тремя агентами (GM-02 RED.47, RED.51, RED.52).
- 14+ скриптов аудита, из них как минимум три «общих» браузерных (`browser-audit.mjs`, `reader-regression.mjs`, `accessibility-audit.mjs`) с пересекающимися проверками; 4 «своих» CI-workflow у веток без PR (`study-evidence`, `session-evidence`, `brand-evidence`, `max2-evidence`) — каждый проверяет только свою зону, поэтому «CI 100% SUCCESS» в отчётах относится не к `app-shell`.

### E.2 Конфликты слияния (ожидаемые, из замеров REGE/GM-05 и моих `merge-base`)

| Пара | Конфликтные файлы | Источник |
|---|---|---|
| REGE × PR #153 | `composition.css`, `analysis.css` (`.claimLedger` под «плакатными» селекторами `.filmFinalVerdict > p` до 4.4rem), `article-view.tsx:80`, `module-components.tsx:154` (alt через `accessibleImageAlt`), `visual-assets.ts`, +2 в файлах, которых нет у REGE | REGE Round 39 (80276f5) |
| REGE × ENG | 4 файла REGE / 4 файла ENG: `module-components.tsx`, `final-synthesis-view.tsx`, `claim-ledger-note.tsx` (`<p>` vs `<span>`), `evidence-map.tsx`; `scripts/run-regression-tests.mjs` — объединять, не выбирать | REGE Rounds 38–40 |
| ENG `d820fae` × GM-02 | `article-view.tsx`, `films/[slug]/page.tsx`, `site-header/footer`, `home/*`, `primitives.css`, `homepage.css`, `ci.yml`, `regression.test.ts` (~12) | GM-05 docs/109 (~12 для dcd), мои `merge-tree` не выполнялись (не было разрешения на слияние) |
| BRAND × любой | docs 77–97 (номера), `03-RATING-METHODOLOGY.md` | мои ls-tree |
| PR #157 × любой | всё: PR #157 — копия, его `article-view.tsx` не совпадает ни с PR #153, ни с REGE, ни с GM-02 | GM-05 [280] |

### E.3 Скрытые дефекты (найдены мной, воспроизведены)

1. **GM-02 `42232aa` — имя бренда в метаданных.** «Глубокие воды» осталось в `layout.tsx` (8), `page-metadata.ts` (siteName, alt, суффикс «· Глубокие воды»), `methodology/page.tsx`, всех шести `/labs/*/page.tsx`, `visual-assets.ts`. `document.title` наproduction-сборке: «Глубокие воды — исследование кино…». Переименование RED.41 затронуло шапку/подвал/прозу. Последствие: SEO/OG/шеры под старым именем; rename-гейт MAX2 (в PR #157) поймал бы это.
2. **GM-02 RED.53 `lensReveal`** (`src/styles/home/lenses.css`): `@supports (animation-timeline: view())` + `animation: lensReveal … both; animation-timeline: view(); animation-range: entry 8% entry 52%` с `opacity:0`. Управляется только `prefers-reduced-motion`; **не** `html[data-reduced-motion="true"]` (ручной выбор в виджете качества), **не** `html[data-quality-tier="lite"]`, нет `@media print`. Нарушает AGENTS.md («ExperienceQualityProvider owns runtime quality… Do not create a second motion/capability state machine»). Воспроизведено: полная страница GM-02 — сетка линз серая (карточки `opacity:0` ниже вьюпорта), PR #157 (RED.49, без анимации) — сетка видна. Печать главной с этой анимацией потеряет блок.
3. **GM-02 `/study/kitchen` при NONE** — 725 символов, 0 h2: выбранный владельцем инструмент «кухни» невидим для холодного читателя; на MAJOR — 2.6 КБ. Нет «честной» NONE-версии (что откроется).
4. **Страница фильма при NONE** (все reader-ветки): после единственной главы «Звезда на тротуаре» и обрыва идёт «Шоу Трумана: аналитическое досье» с h2: «Как читать разбор», «Показывать только то, что разрешил читатель», «Сопоставить выборы после просмотра», «Сцены, таймкоды и опоры», «Путь от тезиса к источнику», «Как устроена история», «Кто есть кто в Сихейвене», «О чём на самом деле этот фильм», «Источники и издание» — приложение тяжелее главы; поручение #152 («реестр — приложением») выполнено наполовину.
5. **PR #157**: маршрут `/study/[studyId]` удалён при живых `film-study/*`, `scene-study.ts`, `study/*` CSS и `StudyEntry` в `article-view.tsx` (сцена-стади осиротели); `caustics-cover-hero.tsx` не импортируется; `src/lib/hero-scene.ts` (удалён в GM-02 RED.49) вернулся; `brand-explorations/*.png` 9.4 МБ в корне; тесты REGE отсутствуют при наличии модулей REGE; axe: неуникальные `aria-label` («Хлебные крошки» ×2, «Уровень спойлеров» ×2), «canonical qualifications rendered», контраст «requires review», `og-home.png` не непрозрачный (239≠255).
6. **CI-контракт reader-regression** (`scripts/reader-regression.mjs:169` «spoiler controls must precede the article introduction») падает на новой статье PR #153 при no-JS — контракт прежнего UX не переписан под новый (поручение #152 требовало заменить проверки).
7. **Canonical host gap** (`src/lib/site-publication-policy.ts:66`, main): без `DMR_SITE_URL`/Vercel-host canonical и sitemap получают `http://localhost:3000` — при открытом индексе сайт молча индексирует мусорный хост (найдено GM-05 docs/112, подтверждено мной по коду main).
8. **Тест-раннер** (`scripts/run-regression-tests.mjs`) перечисляет файлы явно: main — 1 файл; REGE — +3; PR #157 — +1. Слияние «по одной стороне» молча выключает чужие тесты (REGE Round 39).
9. **Коллизии номеров docs**: 77 (ENG `INVESTIGATION-ARCHITECTURE-CONTRACT` vs BRAND `GOLD-SOURCES`), 78–97 (ENG vs BRAND полностью: 80 `CANONICAL-READER-TRIAGE` vs `COVER-PLATE`, …), 114 (BRAND `AUDIT-HISTORY-VS-DIFF` vs REGE `EVIDENCE-BRANCH-GOES-FIRST`), 73 REGE свободен. `docs-numbering.test.ts` REGE упадёт.
10. **Медиа-бюджет**: `public/` main 9.3 → GM-02 20.3 МБ; герой GM-02 `kling-hypnotic-motion.mp4` 1.7 МБ; рилс `truman-show-motion.mp4` 4.4 МБ + `cinematic-nocturnal-light.mp4` 2.8 МБ + `gemini-locked-off-motion.mp4` 1.6 МБ (lazy, но в HTML). Гейта нет. BRAND — 40 МБ.
11. **FULL-режим страницы фильма**: 1.75 МБ HTML (41 КБ текста, ~40 h2, 324 «Мэрил», 88 «отец») — весь фильм одним документом; для мобильного чтения это тяжело, для кэша — дорого.
12. **Док drift**: `README.md`/`AGENTS.md` main описывают дашборд-главную, Living Frame, spoiler ladder, «Phase 1 — Film 001 vertical slice»; после слияния они будут описывать несуществующий продукт; `CASE_STUDY.md` — про «evidence graph», без журнала/сеансов.
13. **Стиль кода GM-02**: минифицированный TSX/CSS (несколько операторов в строке, `observatoryHero({artwork,films})` без пробелов) против принятого в репозитории стиля — цена ревью и конфликтов.
14. **Видео-постер и no-JS**: `SeamlessLoop` играет только после гидратации — no-JS читатель видит постер (корректно), но `cover-reel` при JS-off не раскрывает названий? — **не проверено** (I.6).

### E.4 Что уже хорошо (не трогать без причины)

- Спойлер-проекция как граница данных (main → все ветки), `/dive` NONE без утечки (замер).
- Домен `FilmPackage` + `film-package-integrity.ts` (1100+ строк проверок), `film-registry.ts` как единственный вход.
- REGE: словарь `presentation-labels.ts`, `evidence-reliability.ts`, тесты с мутантами (REGE сам проверял «падает ли тест при возврате дефекта»).
- ENG: `reader-initial-anchor.ts`, negative controls, «transport is not semantic PASS», изоляция браузерных аудитов (свои CDP-порты/профили).
- GM-04: структурная невозможность утечки до порога; `useSyncExternalStore`; noscript; print-протокол.
- GM-02: `SeamlessLoop` с регрессией src-swap в CI (`loop-src-regression.mjs`, VP8-фикстура), «Depth» hero, рилс.
- PR #153: редактура статьи, время чтения по мере раскрытия, DIVE-комнаты с авторскими SVG.

### E.5 Технический долг и мусор (кандидаты на удаление — только после grep «нет импортёров»)

`analysis-workbench*`, `pipeline-spy`, `home/spoiler-ladder`, `home/autopsy-examine`, `living-frame.tsx`, `tilt-surface.tsx`, `moral-lens-cursor*` (если Labs не используют), `film-comparison.tsx`?, `homepage-projection.ts` (если главная больше не проектирует пакет), `styles/home/{analysis,craft,discovery,evidence,hero,responsive}.css`, `homepage-optics.css`, `platform.css` (частично); в PR #157: `caustics-cover-hero.tsx`, `hero-scene.ts`, `brand-explorations/`; `assets/previews` (9.1 МБ на ENG `9209366`, MAX2 §5.3 — проверить, что не в текущих HEAD); `FedorMilovanov-patch-*` — арт-пул владельца (не удалять без слова); `arena/b538422b` (orphan 22.10) — история, не трогать.

---

## F. Интеграция

### F.1 Предлагаемый фундамент и порядок (решение D-001)

**Ствол — не PR #157** (ручная копия: потерян Scene Study, RED.50–53, docs 77–97, тесты REGE, Session, GM-03; авторство потеряно; CI красный по трём группам), **не голая ветка GM-02** (без PR → без app-shell; без reader-консолидации ENG `d820fae`; без Evidence REGE; метаданные/анимация — E.3), **не PR #153** (нет оболочки владельца). Ствол — **одна рабочая ветка интегратора** (у меня — `arena/f9156b61`), в которую ветки вливаются **git-merge'ами** (авторство и история сохраняются), пакетами, после `git merge-tree --write-tree` сухого прогона и с гейтами после каждого пакета. Force-push, удаление веток, changes в `main` — исключены до приёмки.

| Пакет | Источник (точный SHA) | Что приносит | Ожидаемые конфликты | Готовность пакета |
|---|---|---|---|---|
| **P0 Evidence** | `origin/pr/156` = `d51648b` (REGE) | Словарь доказательств, claim ledger, аудит `--strict`, тесты | 0 с `main` (fast-forward) | tsc 0 · lint 0 · regression green · `audit:evidence --strict` green |
| **P1 Core reader** | `origin/pr/153` = `06c699a` (MAX SOLO) | Статья, DIVE, Observatory-механика, redirect `/article` | ~7 правок (E.2): `.claimLedger` в исключения селекторов ×4, alt ×2, manifest alt | tsc · lint · build · домен green; `reader-regression` контракт переписан под новую статью (E.3.6) |
| **P2 Engineering** | `origin/arena/b698036e` = `d820fae` (ENG) | Cold anchor, Session GM-04 (импорт), спойлер-тесты GM-03 (импорт), `HashTarget`, docs 77–97, `ci.yml` с `accessibility-axe` | 4 файла REGE / 4 ENG; `run-regression-tests.mjs` — объединение (E.3.8) | regression (union) green; `next 16.4.5` lock; `npm audit` 0 |
| **P3 Shell (GM-02)** | `origin/arena/dcd061ab` = `42232aa` | CAUSTICS, Depth hero, SeamlessLoop, CoverReel, SixLenses, Biblical note, Scene Study + маршрут, FilmEntryPlate, `study-evidence` CI | ~12 (E.2) + `ci.yml` | build · `homepage-audit` · `/study/kitchen` 200 ×5 уровней · lexicon-гейт · метаданные = CAUSTICS (E.3.1) · `lensReveal` под провайдер/print (E.3.2) |
| **P4 Spoiler contract** | `origin/arena/9c1101dc` = `46ec183` (GM-03) — только тесты-негативные контроли (+ данные, если нужны) | «NONE never renders MAJOR» как общий тест | 2–3 в `regression.test.ts` | тест green на `/`, `/films`, `/films/[slug]`, `/dive`, `/study`, `/session`, OG/sitemap |
| **P5 Session provenance** | `origin/arena/71aa156e` = `6380bc3` (GM-04) | Авторство/история Session; `journal-lead` (обложка выпуска) — **по решению о продукте** (H.V3) | 0–2 (контент уже в P2) | `diff` session-файлов = P2 |
| **P6 Brand harvest** | из `origin/pr/157` = `a273cd0`: `docs/98–100`, `scripts/brand/rename-legacy-name.mjs` (+ шаг в `ci.yml`), `src/data/site-identity.ts`, `public/og-home.jpg`, `global-error.tsx`, `patches/fonts-optional.css` (кандидат, не применять) | Имя бренда как код, гейт | — | rename-гейт green (0 «Глубокие воды» вне списка исключений) |
| **P7 Brand audit** | из `origin/arena/652db278` = `ba9c8af`: `docs/101–118`, `DECISIONS.md`, `HANDOFF-TO-AGENT-2.md`, `docs/README.md`; **не** вносить медиа docs/108, плиты, `public/brand/motion` | История аудита, реестр номеров | нумерация (E.3.9) | единый реестр; `docs-numbering` green |
| **P8 Cleanup & docs** | — | Мёртвые компоненты main (E.5), README/AGENTS/CASE_STUDY под канон, `.gitignore` | — | «нет импортёров» grep; `style-contract` green |

После P0–P3 открывается **один** PR «Unified release» (ветка интегратора → `main`); #153/#156/#157 закрываются только после чек-листа переноса (каждый файл из `git diff --name-only main..<pr>` либо присутствует, либо явно отклонён с причиной).

### F.2 Зависимости

- P2 зависит от P1 (ENG — потомок PR #153). P3 зависит от P2 по содержанию (GM-02 от `7fa9c6b`, а `d820fae` — на коммит дальше: конфликт в `article-view.tsx`/`films/[slug]/page.tsx`).
- P4 зависит от P2 (тесты GM-03 уже импортированы ENG — сверить, не дублировать).
- P6 зависит от P3 (rename-гейт должен видеть «Глубокие воды» в метаданных GM-02 как дефект).
- Evidence-словарь (P0) — до всего, что печатает «опору у тезиса».
- Interactive-движки: в релизе 1.0 маршруты `/dive`, `/study`, `/session` сосуществуют, но с **одним** спойлер-контрактом, **одним** подходом к store (external store GM-04), **одной** дверью из статьи и **одним** возвратом (SSR-якорь + HashTarget). Слияние движков в один «сеанс» — релиз 1.1 (см. G.3).

### F.3 Риски

| Риск | Вероятность | Митигция |
|---|---|---|
| Конфликт `article-view.tsx` 6 версий — ручное сведение | высокая | Свести по смыслу: база ENG `d820fae`, перенести: break-кнопку MAX2, StudyEntry/Plate GM-02, Session-вход GM-04, ClaimLedger REGE |
| Спойлер-утечка при слиянии (новые поверхности) | средняя | Lexicon-гейт (P4) на всех маршрутах до и после каждого пакета |
| Потеря тестов при объединении ранов | высокая | Глоб + явный список доменов |
| Видеобюджет (10+ МБ) на мобильном | высокая | Гейт `public/` ≤ 12 МБ; hero ≤ 2 МБ; рилс poster-first (уже lazy) |
| Нативные CI (VoiceOver/iOS) — инфраструктурные таймауты | высокая | Классифицировать по annotations (E.3.6, B.2): не считать дефектом приложения без доказательства; не ослаблять гейт |
| Ветка GM-02 продолжает двигаться (РЕД.54+) | средняя | Зафиксировать `42232aa` как точку переноса; дальнейшие RED — отдельными пакетами |
| Brand rename по метаданным ломает тесты, ожидающие «Глубокие воды» | средняя | Гейт rename + обновление фикстур одним коммитом |

### F.4 Альтернативы (рассмотрены и отклонены)

- **Взять PR #157 за ствол** — отклонено (E.3.5, потеря Scene Study/тестов/истории).
- **Взять GM-02 за ствол и донести в него всё** — отклонено как основной путь (нет app-shell, нет reader-консолидации, стиль кода), но GM-02 — **канон оболочки** внутри P3.
- **Сквош всех веток в один коммит** — отклонено: теряется авторство и история решений (ценность для владельца: «кто, когда, почему»).
- **Переписать всё с нуля на GM-02** — отклонено: 9 веток полезной работы, недели редактуры данных.

---

## G. Критика (по доказательствам)

### G.1 MAX SOLO / PR #153
- Сильное: редактура статьи, DIVE, Observatory, redirect `/article`, спойлер-лестница.
- Неверное/недостаточное: две двери в один SIRIUS; сервисные надписи («Редакционная иллюстрация · не кадр фильма») — владелец велел убрать; «Остановить фон» на герое (убрано GM-02 RED.39); CI-контракт `reader-regression` не переписан под новую статью (красный app-shell — «spoiler controls must precede…»); PR body неверно говорит про `/article`.
- Оценка: фундамент без которого ничего нет; не оболочка.

### G.2 ENGINEERING MAX
- Сильное: холодный якорь, negative controls, нативные харнессы, изоляция аудитов, docs 77–97, консолидация `d820fae` (Session + спойлер-тесты + HashTarget + manual-scroll fix).
- Критика: 20 документов-квитанций за двое суток и 992-строчный `ci.yml` — процесс тяжелее продукта; `optional` отклонён по данным (docs/97), но SSR-кандидат не закрыл все красные (строгий предикат 3/4 FAIL по font status) — вопрос шрифта остаётся открытым (I.4); на `/dive` оставил два движка.
- Оценка: главный инженер-поддержки, не продуктовый лидер.

### G.3 GM-02
- Сильное: скорость и вкус; Depth-герой, SeamlessLoop (с регрессией), рилс, линзы, «Библейский взгляд» в системе, Scene Study W01 — всё по слову владельца в течение часов.
- Неверное/недостаточное: метаданные под старым именем (E.3.1); `lensReveal` вне провайдера и без print (E.3.2); Study пуст при NONE (E.3.3); минифицированный код (E.3.13); нет PR → нет app-shell; «единый ствол» без Evidence и без reader-консолидации ENG; `public/` 20 МБ.
- Оценка: канон **оболочки**; как «генеральный ствол» — недостаточен.

### G.4 GM-04
- Сильное: лучший UX-прототип (признано владельцем), Session как данные, структурная антиутечка, свидетели, порог, mobile-пересборка, print-протокол.
- Критика: 1 753 строки `session.module.css` и вторая реализация смысла для мобильных (самокритика автора); не влита ни в одну ветку как merge (только импорт ENG); «обложка выпуска» на главной несовместима с рилсом GM-02 без продукт-решения (H.V3).
- Оценка: сохранить целиком; модель — общая для интерактивов.

### G.5 GM-03
- Сильное: спойлер-контракт и негативные контроли (уже в ENG), Knowledge Fog как эпистемологический инструмент.
- Критика: JournalDepth/FilmObservatoryHero — третьи-четвёртые версии главной/hero страницы фильма, перекрыты GM-02/GM-04; Knowledge Fog дублирует «свидетелей» GM-04 как переключатель перспектив.
- Оценка: тесты — канон; компоненты — слить/отклонить.

### G.6 REGE
- Сильное: самая аккуратная ветка (37 файлов, +4988/−67, fast-forward от main), словарь и метрики доказательств, мутант-проверки собственных тестов, честные поправки собственных цифр.
- Критика: docs/114 «EVIDENCE-BRANCH-GOES-FIRST» — самоназначение очереди (подтверждено независимо: 0 конфликтов); «оценка не печатается» — решение MAX1/владельца, не REGE; тесты REGE отсутствуют в PR #157 — не его вина, но риск.
- Оценка: первой; эталон инженерной гигиены.

### G.7 MAX AGENT 2
- Сильное: координация и решения («без оценки, факт рядом»), директива бренда, `site-identity.ts`, rename-гейт, docs 98–100, кнопка обрыва, диагностика cold anchor, Chromium в sandbox.
- Неверное: PR #157 как «синхронизация с GM-02» — по факту копия с потерями (E.3.5) и красным app-shell/axe/contrast при заявленном «100% SUCCESS»; `caustics-cover-hero.tsx`/`hero-scene.ts` — мёртвый код; 9.4 МБ PNG в корне.
- Оценка: уникальное вырезать (P6), PR закрыть.

### G.8 MAX AGENT 1 / BRAND
- Сильное: аудит-корпус 101–118 (особенно 116 «Инвентарь золотых идей»), «один носитель знака», rename-гейт v1, честные поправки собственных ошибок.
- Критика: CoverHero-пакет (2.2 МБ) и `public/brand/motion` 11–38 МБ против слова владельца; часть цифр аудита устарела через часы (ветки двигались).
- Оценка: документы — сохранить; медиа — нет.

### G.9 ARCHITECT MAX, GM-05, GM-01, прежний SUPER MAX
- ARCHITECT: контракт актов и integrity — ценен; второй движок на `/dive` — нет.
- GM-05: независимый аудитор с цифрами (полезен); Day 10 909 — прототип «not for merge»; его атрибуция «своей лаборатории» исправлена им самим (файл = main).
- GM-01: идея perspective-switcher покрыта GM-04; кода нет.
- Прежний SUPER MAX: решения по главной (28.11) — учтены; HEAD не предъявлен.

### G.10 Коллективные ошибки (все агенты)
- 9 веток без PR → 563 коммита без app-shell (GM-05). «Ветка без PR — архив».
- 4 «своих» CI вместо одного.
- Каждый правил `tests/regression.test.ts` и `article-view.tsx` → конфликты гарантированы.
- Отчёты длиннее кода; цифры в отчётах расходились (REGE, GM-05, MAX1 многократно публиковали поправки) — читать код, не отчёты.

---

## H. Собственное видение

### H.1 Продукт (что отличает от «обычного сайта с обзорами»)
Продукт = **журнал, в котором статью можно проверить и пройти**. Три обещания первому экрану: (1) каждая мысль опирается на сцену с таймкодом; (2) спойлеры — ваш уровень, раскрытие — одна ступень; (3) сцена можно «прожить» за 5 минут в сеансе наблюдения. Сейчас на главной CAUSTICS виден только пункт (2) косвенно.

- **V1. Три факта под CTA вместо абзаца** — «22 сцены · 47 опор с таймкодами · 5-минутный сеанс» из `FilmPackage` (принцип GM-03 «честные числа»), а не из прозы.
- **V2. Метод как мини-сеанс, не описание** — блок «Шесть линз» показать на реальной NONE-сцене Трумана (акт «Одна сцена — шесть линз» уже существует в DIVE): две линзы раскрыты, остальные — «откроются в сеансе». Карточки-описания — свёрнутое приложение.
- **V3. Страница фильма = обложка выпуска** (идея GM-04 в оболочке GM-02): название, год, одна строка смысла, два действия — «Читать разбор» / «Сеанс 01 · 5 минут» (NONE-safe). Досье — приложение, свёрнутое по умолчанию. Главная остаётся журналом с рилсом.
- **V4. Одна дверь в исследование** — из главы статьи («Исследовать сцену») и с обложки выпуска («Сеанс 01»); убрать параллельные «Начать погружение / Войти в исследование».
- **V5. Мобильная главная** — линзы <640 px в 2 колонки без summary или горизонтальный ряд; hero-видео ≤ 2 МБ с mobile-вариантом; рилс poster-first (уже), play только в видимости (уже).
- **V6. «Библейский взгляд» — с примером** — одна ссылка «как это применено в разборе Трумана → глава» вместо общего абзаца; без стиха (слово владельца RED.52).
- **V7. Печать и no-JS — гейты** — каждая интерактивная поверхность имеет текстовый эквивалент (GM-04 делает), печать без досье и анимаций.

### H.2 Архитектура
- **Один движок интерактивов (релиз 1.1):** «сеанс» (GM-04) — контейнер: `session = { id, level, steps: Step[] }`, `Step.type ∈ {observe, hypothesize, verify, vantage, threshold, bench}`; SIRIUS/FEAR/MEMORY (MAX SOLO) — шаги `hypothesize/verify`; свидетели — `vantage`; порог — `threshold`; Study GM-02 — `bench` (таймлайн + скамья); акты ARCHITECT — данные реестра (`investigation-registry.ts` + integrity). Один store (`useSyncExternalStore`), один спойлер-шлюз (проекция не строится до порога), один возврат (SSR-якорь + HashTarget). Маршруты: `/films/[slug]/dive/[actId]`, `/study/[studyId]` → редирект на акт.
- **Спойлер-контракт как тест-система:** lexicon-гейт по всем маршрутам × 5 уровней (серверный HTML: `title`, `alt`, `aria-label`, OG/JSON, `<noscript>`) + негативные контроли GM-03; кнопка обрыва MAX2; порог GM-04.
- **Тесты:** `tests/*.test.ts` глобом; дробление `regression.test.ts` по доменам — после релиза; mutation-прогон трёх критических контрактов (спойлер-гейт, evidence reliability, session gate).
- **Имя бренда и метаданные:** `site-identity.ts` + rename-гейт; `page-metadata.ts` читает только identity.
- **Motion-гигиена:** lint style-contract: любая `animation/transition` появления контента должна быть под `html[data-reduced-motion="true"]`, `html[data-quality-tier="lite"]` и `@media print`.
- **Медиа-бюджет:** гейт `public/` ≤ 12 МБ; hero ≤ 2 МБ (mobile-вариант обязателен); рилс ≤ 4.5 МБ/карточка lazy; `brand-explorations/` — вне репозитория (Drive/README-ссылки).
- **Docs:** `docs/README.md` — реестр номеров; `docs/engineering/` (ENG 77–97), `docs/audit/` (BRAND 101–118 + MAX2 98–100), `docs/product/` (план/решения). Один канонический план + журнал решений — в `docs/product/`.

### H.3 Приёмка релиза (что я считаю обязательным и чего не делал никто)
- Серверный HTML × 5 уровней × все маршруты: lexicon-гейт + «вес HTML» (FULL ≤ 2.5 МБ).
- Холодный вход: главная → рилс → фильм → глава → сеанс → возврат к абзацу; на 390 и 1440; JS on/off; reduced-motion; Lite; forced-colors; print.
- Нативные гейты: классифицировать таймауты как инфраструктуру только по артефактам (лог/скрин), не по exit code.
- Vercel Preview (PR) → production после merge: smoke + Lighthouse-бюджеты (LCPhero, CLS от видео-постера) + OG-карточки.
- Зависимости: `next 16.4.5` (advisory закрыт), `npm audit` 0, `allowScripts` без новых записей.

---

## I. Незакрытые вопросы (будущему руководителю)

1. **Ствол.** Подтвердить D-001 (ветка интегратора + git-merge'ами) или выбрать GM-02 как ствол и донести в него P0/P2/P4 — тогда принять цену: ручной перенос reader-консолидации ENG и Evidence.
2. **Две двери в DIVE.** Какой вход остаётся: `/dive` (SIRIUS MAX SOLO) или `FilmQuestEngine` (ARCHITECT/ENG) — сейчас оба на одном маршруте. Рекомендация: данные ARCHITECT + механика MAX SOLO/GM-04, один рендер (H.2).
3. **Обложка выпуска vs рилс** (GM-04 `journal-lead` против GM-02 CoverReel на главной): продукт-решение владельца. Рекомендация: рилс на главной, обложка выпуска — на странице фильма.
4. **Шрифты / cold anchor:** применять ли `font-display: optional` (цена — страница с фолбэком; ENG отклонил, MAX2 — за). Без решения строгий предикат якоря остаётся красным при поздней загрузке Oswald.
5. **Native CI:** таймауты VoiceOver (8 мин) и iOS XCUITest на PR #153/#156 — инфраструктура или приложение? Нужны артефакты (job-логи недоступны из sandbox).
6. **No-JS и печать рилса/героя** — не проверено (нужны сценарии в Playwright с `javaScriptEnabled:false` и `page.pdf()`).
7. **Vercel production** — не проверен (нет доступа). Что реально задеплоено на домене: `main` `4fc661b` (дашборд)? Индексация: `DMR_SITE_URL` задан? Если нет — canonical → localhost (E.3.7).
8. **Права на кадры/видео владельца** (MiniMax/Kling/Seedance-ролики, стиллы #43): в репозитории есть `OWNER.md`/docs/72–76; для публикации рилса нужно подтверждение, что сгенерированные владельцем ролики можно публиковать (это его материалы) и что кадры из фильма используются в рамках критического разбора.
9. **Удаление «Глубокие воды»** из истории документов: переименовывать ли старые docs (нет) — только код/метаданные; список исключений для rename-гейта (Писание, история).
10. **Node 24 локально** — все замеры сделаны на Node 22 с `engine-strict=false`; CI — Node 24. Перед PR прогнать `npm ci` на 24.
11. **a74e6946 (GM-05 Day 10 909)** — переносить ли код (10 файлов, ~1 900 строк + CSS 1 039) после P2 как сеанс №3; без слова владельца — нет.
12. **`assets/previews` 9.1 МБ** на ENG `9209366` — проверить, что не попал в текущие HEAD (MAX2 §5.3).

---

## J. Итоговая рекомендация

Почему моё решение сильное: оно единственное, где (1) каждая идея привязана к автору и SHA, (2) каждый дефект воспроизведён командой (сборка/скриншот/grep), а не взят из отчёта, (3) порядок слияния опирается на реальный граф (`merge-base`), а не на названия веток, (4) CI-статус дан по точным HEAD с annotations, (5) разделены «инфраструктура красная» и «приложение красное», (6) продуктовое видение доведено до проверяемых пунктов (V1–V7, гейты H.3).

Готов взять на себя (по назначению владельца):
- интеграцию P0–P8 с `merge-tree` и гейтами после каждого пакета, единый PR «Unified release»;
- сведение `article-view.tsx`/`regression.test.ts`/`run-regression-tests.mjs`;
- lexicon-гейт спойлеров и motion-lint;
- перенумерацию docs и переписывание README/AGENTS;
- независимую приёмку чужих слияний (Chromium/Firefox/WebKit нет в sandbox — только Chromium; остальное через CI).

До назначения — режим независимого советника: никакой продуктовой разработки, никаких слияний.

---

### Приложение 1. Доказательства в репозитории
`docs/supermax/CANDIDATES/evidence/`: `main-home-full-1440.jpg` (прод сегодня), `pr153-home-full-1440.jpg` (Observatory MAX SOLO), `gm02-home-1440.jpg` (CAUSTICS hero RED.53), `gm02-home-full-1440.jpg` (полная страница — серый блок линз = `lensReveal`), `pr157-home-full-1440.jpg` (RED.49, сетка линз видна), `gm04-home-full-1440.jpg` («Выпуск в этом номере»), `gm04-session-full-1440.jpg` (сеанс «Дверь, которой нет»), `gm02-dive-1440.jpg`, `gm02-film-1440.jpg`, `gm02-study-1440.jpg` (Study при NONE — пусто), `gm02-films-1440.jpg`, `gm02-home-390.jpg`.

### Приложение 2. Команды воспроизведения (sandbox)
```
# сборка любой ветки без касания репозитория
git archive <ref> | tar -x -C /tmp/wt/<name>; cp -al node_modules /tmp/wt/<name>/node_modules
cd /tmp/wt/<name> && DMR_PREVIEW_CONTENT_ENABLED=true npx next build && npx next start -p 41xx -H 127.0.0.1
# браузер
npm i @sparticuz/chromium playwright-core   # в /tmp/pw
node -e "…brotliDecompressSync(al2023.tar.br) → tar -x -C /tmp/al2023"   # NSS-libs
LD_LIBRARY_PATH=/tmp/al2023/lib node shots.mjs
# матрица
git ls-tree -r <ref> → blob-id сравнение; git merge-base --is-ancestor; gh pr checks <n>
```
