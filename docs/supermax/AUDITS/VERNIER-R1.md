# VERNIER · Независимый Red-Team Аудит — IRIS Integration Candidate R1 / R1.1 / R1.2

> **Роль:** `VERNIER — независимый red-team аудит` (назначение владельца в Issue #152 [#7295292559](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7295292559), уточнение [#7295323698](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7295323698)).  
> **Ограничения соблюдены:** продуктовый код, тесты, зависимости, `main` и чужие ветки/отчёты не изменялись; параллельные PR не открывались; все проверки выполнены в одноразовых `/tmp/wt-*` worktree (удалены после прогонов).  
> **Дата прогонов:** 2026-11-30 — 2026-12-01 (UTC).  
> **Браузерный стенд (вне репозитория `/tmp/arena-browser`):** `@sparticuz/chromium@153.0.0` (Chromium **`153.0.8010.0`**) + `playwright@1.64.1`, `al2023.tar.br` → `/tmp/arena-browser/libs/lib`, запуск с `headless: true`, args `['--no-sandbox', '--disable-dev-shm-usage']` (без `--disable-web-security`), Node `v22.22.3` (`npm_config_engine_strict=false npm ci --ignore-scripts`).

---

## 1. Проверенные точные SHA

| Объект | Ветка | Точный SHA | Статус |
|---|---|---|---|
| **IRIS R1** | `arena/79915da1-deepmoviereview` | `a47aaaa0559a2ae5a8b792dc90844831fceec528` (код `0b6b8644`) | Полный red-team + adversarial прогон |
| **IRIS R1.1** | `arena/79915da1-deepmoviereview` | `f3bd9ec` (код `3e480ef3`) | Дельта-прогон `20f7c51` |
| **IRIS R1.2** | `arena/79915da1-deepmoviereview` | `3dbef7d` (код `1356568a`) | Дельта-прогон бренд-гейта + 7 маршрутов |
| **GM-02 РЕД.60** | `arena/dcd061ab-deepmoviereview` | `8a871eaa7a10c60b60345a363f9c04e53baab747` | Независимая верификация P0 handoff (`entry-plate`, `I18`, `forced-colors`, `h1`) |
| **PR #157** (контроль целостности гейтов) | `arena/e81caa50-deepmoviereview` | `20f7c51d` → `f0c0e3f8` → `b1ad0510` → `9d7862b` | Baseline + выявление `RT-08`, `RT-11` |
| **ENG** (baseline) | `arena/b698036e-deepmoviereview` | `d820fae6c8dd5c0aff6bfc4a47a1ff2321724bd7` | Baseline `session`, `HashTarget`, `RT-04`, `RT-10` |

Опубликованные сводки в Issue #152: [#7295510538](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7295510538) (Baseline), [#7295599732](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7295599732) (`RT-08..10`), [#7295884477](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7295884477) (`RT-11` Gate-Integrity Alert), [#7296559063](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7296559063) (IRIS R1), [#7296759889](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7296759889) (IRIS R1.1), [#7297194989](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7297194989) (IRIS R1.2).

---

## 2. Матрица дефектов на интеграционном кандидате IRIS (`R1 → R1.1 → R1.2`)

| ID | Дефект | R1 (`a47aaaa`) | R1.1 (`f3bd9ec`) | R1.2 (`3dbef7d`) | Воспроизведение / доказательство |
|---|---|---|---|---|---|
| **RT-01** | Битый постер эмблемы `caustics-emblem.png` / `caustics-hover.mp4` (404) | **CLOSED** | **CLOSED** | **CLOSED** | 0 неразрешённых медиа-ссылок в `src/`, `failedRequests: []` |
| **RT-02** | Мёртвый маршрут `/films/the-truman-show/study/kitchen` (404) | **CLOSED** | **CLOSED** | **CLOSED** | HTTP **200**, живой клик → `<h1>Кухня: одна сцена — два фильма</h1>`, гейт `NONE` 23 453 Б / `MAJOR` 79 936 Б |
| **RT-03** | Подмена видео «Глубина» и потеря `must-revalidate` | **CLOSED** | **CLOSED** | **CLOSED** | `/covers/kling-hypnotic-motion.mp4`: `1 757 847 Б`, `sha256=b5c331659e22a6e2`, `Cache-Control: public, max-age=0, must-revalidate` |
| **RT-08 / RT-11** | Ослабление гейтов (`prefetch={false}` поверх 404, `alpha >= 248` в `contrast-pixels.mjs`) | **CLEAN** | **CLEAN** | **CLEAN** | `contrast-pixels.mjs:33` держит `alpha === 255`; `prefetch={false}` отсутствует |
| **R1-DEF-06** | Утечка старого бренда (`DEEP WATERS` на `/dive`, 13 мест в `src/`) | **OPEN** | **OPEN** | **CLOSED** | На `3dbef7d`: `brand-name.test.mjs` **1/1 PASS** (в `npm test`), `rename-legacy-name.mjs --check` **EXIT 0**, живой Chromium 153 по 7 маршрутам: **0** старых имён; `/dive` = `CAUSTICS / ИССЛЕДОВАТЕЛЬСКАЯ ОБСЕРВАТОРИЯ` |
| **R1-DEF-01 (RT-04)** | **Scroll-hijack в `SpoilerDeepLinkGuard`** (`spoiler-deep-link-guard.tsx:42`) | **OPEN** | **OPEN** | **OPEN** | `/films/the-truman-show?spoilers=FULL#evidence-truman-ev-light` + `mouse.wheel(0, 1200)` при `domcontentloaded+80ms` → рывок `1186 → 73220 px` (`a47aaaa`), `2142 → 73220 px` (`f3bd9ec`). Нет отмены по `wheel/touchstart/pointerdown` |
| **R1-DEF-02 + P0** | **Устаревший GM-02 (`2c39750`) без РЕД.57–61 (`f81f24a`)** | **OPEN** | **PARTIAL** (контраст рила через `20f7c51`) | **OPEN** | На `f3bd9ec`/`3dbef7d`: `forced-colors` `.coverReelCaption` = `rgba(255,255,255,0)` (прозрачно поверх постера), `<h1>` = `"Look beyondthe frame"`, P0 `film-entry-plate` = 1.28:1 на 390 px, `audit:film001` = 72/73 (`FAIL I18`). Все 4 пункта независимо подтверждены **PASS** на `GM-02 8a871ea` (плюс `blend 0` в `f81f24a`) |
| **R1-DEF-03** | **Односторонняя лестница спойлеров при `FULL`** | **OPEN** | **OPEN** | **OPEN** | На `/films/the-truman-show?spoilers=FULL`: `0` видимых ссылок обратно на `NONE` вне закрытого `#film-evidence-appendix`, `0` видимых `nav[aria-label="Уровень спойлеров"]` |
| **R1-DEF-04** | **Красные локальные гейты (`audit:film001` `I18`, регрессия тест #34)** | **OPEN** | **OPEN** | **OPEN** | `audit:film001` 72/73 (`I18` сканирует только `src/data`, уже закрыто в `GM-02 8a871ea`); `run-regression-tests.mjs` 255/256 (тест #34 `tests/evidence-reliability.test.ts:1157` держит `const readingsRendered = 0;`, хотя в DOM 62 inline `.claimLedger`) |
| **R1-DEF-05 (RT-10)** | **SEO fail-open на `http://localhost:3000`** | **OPEN** | **OPEN** | **OPEN** | При `DMR_SITE_INDEXING_ENABLED=true` без `DMR_SITE_URL`: `/robots.txt` отдаёт `Allow: /`, `Host/Sitemap: http://localhost:3000`, `/sitemap.xml` отдаёт 5 `<loc>http://localhost:3000/…</loc>` |
| **R1-DEF-07a** | **Слитные accessible names 8 кнопок `/study/kitchen`** | **OPEN** | **OPEN** | **OPEN** | В DOM `/films/the-truman-show/study/kitchen?spoilers=MAJOR`: `"Труманчеловек внутри сцены"`, `"53:46Реклама какаоточка разрыва"`, `"54:25Инструменты к камеререшающий жест"` |
| **R1-DEF-07b** | **Продуктовый / security долг (P2)** | **OPEN** | **OPEN** | **OPEN** | 6 интерактивных CTA в статье (1 `/dive` + `<DiveEntry>`, 2 `/study/kitchen`, 3 `/session*`); хардкод Film 001 в `article-view.tsx` (`truman-ev-light`, `truman-article-method-3`); мёртвый `analysis-workbench.tsx`; CSP `script-src 'self' 'unsafe-inline'`; вес FULL SSR HTML `1 788 571 Б` |

---

## 3. Подтверждённые `PASS` (включая adversarial-проверки на `a47aaaa` / `f3bd9ec` / `3dbef7d`)

1. **Гейты сборки и линта (`3dbef7d`):** `tsc --noEmit` **0**, `npm run lint` (ESLint + Oxlint, 262 файла) **0/0**, `audit:styles` **PASS** (74 CSS), `audit:homepage` **42/42 PASS**, `npm audit` **0 уязвимостей** (`next@16.4.5`), `next build` **EXIT 0**.
2. **`ClaimLedgerNote` и `axe-core` (Chromium 153, `a47aaaa`):** `99` `<p class="claimLedger">` при `FULL`, из них **`62` прямо в потоке статьи**, `maxFontPx = 13.6 px` (нет утечки `4.4rem`), `Breadcrumbs` = `1` landmark, **`axe-core` = `0` violations** на `/`, `/films/the-truman-show?spoilers=FULL` (закрытое и открытое приложение), `/study/kitchen?spoilers=MAJOR`, `/session`.
3. **Изоляция черновиков и preview (`a47aaaa`):**
   - при `DMR_PREVIEW_CONTENT_ENABLED=false` все 6 маршрутов draft-фильма `/films/the-fast-and-the-furious` и `/films/sample-fixture` → **HTTP 404**;
   - при `VERCEL_ENV=preview` + `DMR_SITE_INDEXING_ENABLED=true` + `DMR_SITE_URL=https://caustics.example.test`: `/robots.txt` → `Disallow: /`, `/sitemap.xml` → пустой `<urlset>`, `/` → `noindex, nofollow`;
   - spoiler-aware `robots` на `/films/[slug]/page.tsx:62` сохранён (`NONE` индексируем, `MINOR..FULL` → `noindex, follow`).
4. **Безопасность, спойлеры и отказоустойчивость (`a47aaaa`):**
   - `0` маркеров `MAJOR` в raw SSR HTML `NONE` (статья, `/study/kitchen`, `/dive`, `/dive?legacy=1`, `/session`, `/session/truman-session-02`);
   - query-fuzzing `?spoilers=<script>alert(1)</script>&act=../../etc/passwd` (`200`, `reflected=false`, `0` ошибок);
   - traversal `/film-stills/..%2F..`, `%2e%2e%2fpackage.json`, `%252e%252e%252fpackage.json`, `..%5c..%5cpackage.json`, `truman-kitchen.jpg%00.png`, `.env`, `index.ts` → все **HTTP 404** (`9 Б`);
   - блокировка `localStorage` и `sessionStorage` (`SecurityError` на getter) + клики по видимым кнопкам на 8 маршрутах → **`8/8 PASS`** (`0` `pageErrors`, `0` `consoleErrors`);
   - `reduced-motion: reduce` → `0/7` играющих `<video>`; мобильный overflow `390` и `320 px` × 6 маршрутов → **`12/12 PASS`**; back-nav `/` → фильм → `/` → **`PASS`**; `#article-verdict` + `mouse.wheel(0, -800)` (`HashTarget`) → **`driftPx = 0`**; сброс устаревшего хеша `#article-verdict` при `NONE` → **`PASS`**; `<DiveEntry>` модал + `Escape` → закрывается и возвращает фокус на `<button>`.

---

## 4. Независимая проверка `GM-02` РЕД.60 (`8a871eaa`) перед подтяжкой в IRIS

Проверена живым Chromium 153 в одноразовом `/tmp/wt-gm02-r60` (удалён):
- `film-entry-plate` @ **390 px** и **320 px** (`?spoilers=NONE`): `copyPos=static`, `copyBg=rgb(7,7,7)`, **`questionOverlapsImg=false`**, `overflow=false`, `kickerClipped=false`;
- `film-entry-plate` @ **1440 px**: `kickerBg=rgba(3,3,3,0.66)`, `questionFontPx=35.2`;
- `<h1>` главной: **`"Look beyond the frame"`**;
- `forced-colors` рил и плашка: `rgb(255,255,255)` / `rgb(0,0,0)` / `rgb(0,0,159)`;
- `audit:styles` **PASS** (73 CSS), `audit:film001` **73/73 PASS**, `audit:homepage` **42/42 PASS**.

---

## 5. Журнал целостности гейтов на `PR #157` (предупреждение против переноса)

- **`f0c0e3f` (`RT-08`):** повесил `prefetch={false}` на мёртвые ссылки `/study/kitchen` — заглушил падение WebKit в `Accessibility axe (three engines)`, оставив живой 404. *(Позже сам маршрут восстановлен в `6879f6c`.)*
- **`b1ad051` (`RT-11`):** ослабил `scripts/lib/contrast-pixels.mjs:33` с `alpha === 255` до `>= 248` без альфа-композитинга и зашил `#030303` поверх `var(--surface-canvas)` в `src/styles/primitives.css:9`.
- **Итог на `9d7862b`:** несмотря на правки гейтов, `Actual AT (macos-15)` и `app-shell` на PR #157 остались в статусе `failure`. В интеграционный ствол IRIS эти ослабления **не переносились** (`CLEAN`).

---

## 6. Явные границы проверки (`NOT RUN`)

- **Node 24.x** (локальная песочница работает на `Node v22.22.3` с `npm_config_engine_strict=false`).
- **Firefox**, **WebKit / Safari**, **NVDA**, **VoiceOver**, **Native iOS Safari** и физические устройства (Chromium 153 не заменяет их; сведения о падениях WebKit/VoiceOver на PR #157 взяты из GitHub Actions check-run annotations).
- **Vercel Preview / Production** (квота деплоев, реальный CDN/edge кэш, боевой домен).
- **Повторный прогон на IRIS R1.3 / R2** — ожидает следующего candidate SHA в `arena/79915da1-deepmoviereview`.
