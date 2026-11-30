# SUPER MAX · CANDIDATE DOSSIER — VERNIER

> **Выбранное имя:** `VERNIER`
> **Почему именно оно:** верньер — прецизионная шкала оптического и навигационного прибора, позволяющая считывать доли деления, невидимые невооружённым глазом. Имя прямо соединяет оптико-навигационный язык проекта (*Observatory / CAUSTICS / «Компас, а не клетка»*) с методом работы: сверять не длинные отчёты агентов, а точные SHA, байтовые хэши медиафайлов, DOM/CSS-каскады, живые CI-аннотации и маршруты.
> **Дата среза:** 2026-11-30 (UTC, обновлено по живым головам до 22:35 UTC)
> **Рабочая ветка кандидата:** `arena/e085eaa3-deepmoviereview` (от `main` @ `4fc661bfb564318bee37c0df771a5e32c9069dd6`)
> **Режим этапа:** строго документационная передача результатов разведки; продуктовый код, тесты, зависимости, `main` и чужие отчёты не изменялись.

---

## A. Идентификация

### A.1. Сводная таблица исследованных веток и точных SHA

| Роль / поток | Ветка | Точный HEAD SHA | vs `main` | Вес дерева | PR / актуальный статус |
|---|---|---|---|---|---|
| Production (v1) | `main` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | база | 16.52 MB | Прод v1 («Глубокие воды», старая главная и старое досье) |
| **GM-02** (Главная РЕД.54 + Study + Loop) | `arena/dcd061ab-deepmoviereview` | `4239d8ca058c506d91009b9ac1805a89e82fe28a` (ранее `a2dc12096`) | +152 / 190 ф. | 29.09 MB | PR нет; база ENG `7fa9c6b`; `Study evidence (GM-02)` GREEN |
| **MAX AGENT 2** (Каталог / Интеграция) | `arena/e81caa50-deepmoviereview` | `f88fc8a48abca2a8dc0ace6929018c039d94a679` (ранее `a273cd02e`) | +34 / 204 ф. | **39.47 MB** | **PR #157 OPEN** — `app-shell` RED; на `a273cd0` был `axe` RED; на `f88fc8a` проверки пересчитываются, но 404 `/study/` и старый Kling V3 всё ещё на месте; Vercel rate-limit |
| **REGE / ENG-REG** (Реестр доказательств) | `arena/f834eeb3-deepmoviereview` | `f76b95b45bd32f889a11756801fa7c866aaa6d7b` (ранее `d51648bf0`) | +48 / 37 ф. | ~16.8 MB | **PR #156 OPEN** — чистый fast-forward к `main`; 211+ мутационных тестов; `app-shell` RED из-за `next@16.4.3` |
| **ENG** (Консолидация Reader + Session) | `arena/b698036e-deepmoviereview` | `d820fae6c8dd5c0aff6bfc4a47a1ff2321724bd7` | +104 / 177 ф. | 20.15 MB | PR нет; свёл PR #153 + ARCHITECT + GM-03 + GM-04 + focus-only `HashTarget`; `session-evidence` RED на шаге style/film/homepage audit |
| **GM-04** (Сеансы наблюдения) | `arena/71aa156e-deepmoviereview` | `6380bc3c09891f4c9537d9516738751964804a18` | +139 / 176 ф. | ~20 MB | PR нет; 19 уник. файлов (5 245 строк); портировано в `ENG d820fae6c` |
| **BRAND / MAX AGENT 1** (Бренд + Аудиты) | `arena/652db278-deepmoviereview` | `ba9c8af415c3eda402f66c62884d3ef49cd68323` | +74 / 193 ф. | **80.29 MB** | PR нет; сильные аудиты `docs/101–118`, политика Писания, security-тест `/film-stills`; 73 MB дампов в `public/`+`images/` |
| **GM-03** (Спойлер-контракт) | `arena/9c1101dc-deepmoviereview` | `46ec183e029f6888b9f6303e5ceeb8249ece97a1` | +90 / 136 ф. | ~19 MB | PR нет; 6 негативных тестов `NONE ≠ MAJOR` уже в `ENG d820fae6c` |
| **GM-05** (Обсерватория + Day 10 909) | `arena/a74e6946-deepmoviereview` | `e241db9505fc73ccf1c396baadc69797d600c2e5` | +1 / 52 ф. | ~17 MB | Архивный WIP (`not for merge`); роль независимого факт-чекера в #152 |
| **ARCHITECT** (Wave 3 Investigation) | `arena/065423c6-deepmoviereview` | `47a638b1db0f5ade9b0a367497c90a64e34a057a` | +3 / 17 ф. | ~17 MB | Уже предок GM-02, GM-03, GM-04, ENG и скопирован в PR #157 |
| **MAX SOLO** (Единая статья + DIVE) | `max/152-truman-reading` | `06c699adcee45154031607ea92bf3fc832252693` | +64 / 89 ф. | ~19 MB | **PR #153 DRAFT** — общий предок GM-02/GM-03/GM-04/ENG; 3 красных чека (`app-shell`, `Actual AT macos-15`, `Native iOS Safari`) |
| **Media pipeline** | `FedorMilovanov-patch-4` | `dd9bc5ac46fd1f3ddd2c0a7bf128f2b08ef17848` | +6 / 8 ф. | — | Все 3 версии лупа сохранены в Git-истории (`efe961f`, `5196bee`, `dd9bc5a`) |
| **Служебные / Dependabot PR** | `agent/local-execution-resources-20261124` (PR #151), `docs/arena-browser-sandbox-20261115` (PR #147), `dependabot/npm_and_yarn/next-16.4.5` (PR #149), PR #144, #146, #155 | `59150ea10`, `0401e86bb`, `72625c2e6` и др. | — | — | Внимание: PR #149 (`next@16.4.5`) **не закрывает** advisories `16.4.6` |

> **Примечание по общему графу коммитов (`git merge-base`):**
> `PR #153 (06c699a)` и `ARCHITECT (47a638b)` — общие предки `GM-03`, `GM-04`, `ENG`, `GM-02`.
> `ENG (7fa9c6b)` — общий предок `GM-04 (6380bc3)`, `ENG (d820fae)` и `GM-02 (4239d8c)`.
> Напротив, `REGE (f76b95b)`, `BRAND (ba9c8af)`, `MAX2 / PR #157 (f88fc8a)` и `GM-05 (e241db9)` ответвлены напрямую от `main (4fc661b)` — поэтому PR #157 переносил код GM-02/ARCHITECT/REGE ручным копированием файлов, что и породило тихие расхождения.

### A.2. Использованные источники

1. Полная unshallowed Git-история `FedorMilovanov/DeepMovieReview` (все 28 веток на `origin`, без чтения чужих отчётов в `docs/supermax/CANDIDATES/`).
2. Issue **#152** (тело + все 296 комментариев) и Issue **#154** (тело + все 7 комментариев).
3. Открытые PR **#153**, **#156**, **#157** (диффы, комментарии, статусы CI, живые check-run аннотации через GitHub API).
4. Непосредственное чтение исходного кода (`next.config.ts`, `package.json`, `src/app/**`, `src/components/**`, `src/data/**`, `src/lib/**`, `.github/workflows/**`), документов (`docs/98`–`docs/118`, `docs/READER-VERTICAL-HANDOFF.md`) и побайтовый расчёт SHA-256 медиафайлов.

---

## B. Полный отчёт первого раунда (включая допроверку свежих HEAD 22:06–22:34 UTC)

1. **Проведена полная инвентаризация дерева, истории, PR и CI** без модификации `main` и продуктового кода.
2. **Самостоятельно выявлены 12 ранее не зафиксированных или не закрытых дефектов** (подробно с точными адресами файлов и SHA — в разделе **E**):
   - живой **404** по всем ссылкам `Исследовать сцену →` в PR #157 (сохраняется на самом свежем HEAD `f88fc8a`);
   - подмена видео-обложки «Глубина» в PR #157 на старый **Kling V3** (`2 333 756 Б`, `b8b51009cdf9b9f6`) вместо Gemini-склейки GM-02 (`1 757 847 Б`, `b5c331659e22a6e2`) — сохраняется на `f88fc8a`;
   - корневая причина красного `Accessibility axe (three engines)` на PR #157 (`a273cd0`) — потерянный guard `{!filmPackage.article ? <Breadcrumbs/> : null}` в `src/app/films/[slug]/page.tsx` и скрытые `canonical qualifications`;
   - **новый баг в самом свежем коммите PR #157 (`f88fc8a`, 22:34 UTC):** в `src/components/spoiler-deep-link-guard.tsx` добавлен неконтролируемый `requestAnimationFrame(() => target.scrollIntoView({ block: "start" }))` без отмены по ручному скроллу и мёртвый `return () => clearTimeout(timer)` внутри коллбэка `requestAnimationFrame` (таймер никогда не очищается);
   - хардкод Film 001 (`truman-article-method-3/4` и `props.evidenceById.get("truman-ev-light")!`) внутри общего платформенного `ArticleView` на GM-02 и PR #157;
   - 6 параллельных интерактивных систем в одном репозитории (модал `DiveEntry`, `/dive?legacy=1`, `/dive` `FilmQuestEngine`, `/study/[studyId]`, `/session/[sessionId]`, `/investigation`) + 6 страниц `/labs/*`;
   - потеря `Cache-Control: public, max-age=0, must-revalidate` для `/covers/:path*` в `next.config.ts` PR #157;
   - обновление `next` лишь до `16.4.5` (в GM-02, PR #157 и Dependabot #149) при том, что 7 advisories закрываются в `16.4.6`;
   - 44 остаточных вхождения «Глубокие воды» / `Deep Waters` в `src/` ветки GM-02 (включая `<meta description>` `/films`, `global-error.tsx`, `/labs/*`);
   - 4 мёртвых компонента во всех основных ветках + 2 дополнительных мёртвых компонента, `hero-scene.ts`, `scripture.css`, 9.90 MB `brand-explorations/` и папка `patches/` в PR #157 + 73 MB дампов в BRAND;
   - исчерпание дневного лимита Vercel (`more than 100, code: "api-deployments-free-per-day"`) и квоты Google Drive (`403 quota exceeded`) из-за параллельных пушей 8+ агентов;
   - риск `http://localhost:3000` в canonical/sitemap при открытии индексации без `DMR_SITE_URL` и слабая директива CSP `script-src 'self' 'unsafe-inline'`.
3. **Аргументированно опровергнут выбор PR #157 как интеграционного ствола** и составлен послойный план единой сборки без потерь (P0→P6).

---

## C. Карта продукта

### C.1. Карта маршрутов (`src/app/`) по веткам

| Маршрут | `main` | GM-02 (`4239d8c`) | PR #157 (`f88fc8a`) | ENG (`d820fae`) | GM-05 (`e241db9`) | Назначение и целевая судьба |
|---|---|---|---|---|---|---|
| `/` | старая витрина | **РЕД.54 Глубина + CoverReel + 6 линз + цепочка суждения + «Библейский взгляд»** | РЕД.51 (со стихом Притч 20:27 и старым Kling V3) | старая Observatory (PR #153) | WIP Observatory | **Канон из GM-02 РЕД.54** + продуктовые улучшения (раздел H) |
| `/films` | каталог | каталог (описание со старым именем!) | каталог (CAUSTICS) | каталог | каталог | Сохранить; оптимизировать server slim-projection (без 1.3 MB реестра на клиент) |
| `/films/[slug]` | модульное досье | **единая статья + раскрываемое приложение** (guard `Breadcrumbs`) | единая статья + приложение (дублирует `Breadcrumbs`, 404 ссылка на `/study/`) | единая статья + вход в Сеанс + focus-only `HashTarget` | досье | **Единый канон статьи** (слияние ENG + GM-02 + REGE) |
| `/films/[slug]/article` | отдельная статья | `308 → /films/[slug]` | `308 → /films/[slug]` | `308 → /films/[slug]` | статья | Сохранить `308` с сохранением `?spoilers=` и `#hash`; проверить `canonical qualifications` |
| `/films/[slug]/making` | о съёмках | о съёмках | о съёмках | о съёмках | о съёмках | Сохранить (самостоятельный материал о производстве) |
| `/films/[slug]/dive` | — | `FilmQuestEngine` + `?legacy=1` (`DiveExperience`) | `FilmQuestEngine` + `?legacy=1` (`DiveExperience`) | `FilmQuestEngine` + `?legacy=1` | — | Консолидировать: убрать `?legacy=1` и модальный `DiveEntry` |
| `/films/[slug]/study/[studyId]` | — | **Scene Study «Двойная экспозиция» (Кухня)** | **УДАЛЁН → 404!** | — | — | **Восстановить из GM-02**; в v2.1 свести с Сеансом в единый Практикум |
| `/films/[slug]/session` и `/session/[sessionId]` | — | — | — | **Сеансы наблюдения (GM-04, 5 245 строк)** | — | **Восстановить из `ENG d820fae`** |
| `/films/[slug]/investigation` | — | — | — | — | **Day 10 909 (10 файлов)** | **Не плодить 5-й роут**; вернуть как spoiler-free эпизод единого практикума в v2.1 |
| `/methodology` | методология | методология (+ входная плита «Арка» РЕД.49) | методология | методология | методология | Сохранить «Арку» из GM-02 + обновлённую позицию Писания из BRAND `ba9c8af` |
| `/film-stills/[file]` | route handler | route handler | route handler | route handler | route handler | Сохранить; добавить тест allowlist против path-traversal (`BRAND 6eee269`) |
| `/labs/*` (6 страниц) | 6 лабораторий | 6 лабораторий (старое имя) | 6 лабораторий (CAUSTICS) | 6 лабораторий | 6 лабораторий | `noindex`, переименовать на CAUSTICS, изолировать/архивировать `living-frame` (405 KB Three.js) |

### C.2. 15 канонических направлений и их единые источники истины

1. **Homepage / Observatory / Depth:** `observatory-hero.tsx`, `cover-reel.tsx`, `seamless-loop.tsx`, `six-lenses.tsx`, `proverbs-plaque.tsx` (GM-02 `4239d8c`).
2. **Six Lenses:** `src/data/six-lenses.ts` + `src/components/home/six-lenses.tsx` (ч/б инструментальная доска + 7-шаговая цепочка суждения РЕД.54).
3. **Film Catalog:** `src/app/films/page.tsx` + `src/lib/film-index.ts` + `src/data/cover-reel.ts`.
4. **Film Article / Editorial Reader:** `film-article-reading.tsx` + `article-view.tsx` + `production-view.tsx` + `reading-outline.tsx` + `reader-initial-anchor.ts` + focus-only `hash-target.tsx`.
5. **Truman — Flagship Study:** `the-truman-show.ts`, `-article.ts`, `-canonical.ts`, `-production.ts`, `-production-sources.ts`, `-stills.ts`, `-scene-studies.ts`, `-session.ts`, `-investigation.ts`.
6. **Scene Study («Двойная экспозиция»):** `src/lib/scene-study.ts`, `src/data/scene-studies.ts`, `src/components/film-study/*`, `/films/[slug]/study/[studyId]`.
7. **Session Architecture («Три свидетеля»):** `src/lib/film-session.ts`, `src/components/film-session/*`, `/films/[slug]/session/[sessionId]`.
8. **Spoiler Levels (`NONE/MINOR/MAJOR/ENDING/FULL`):** `src/lib/spoilers.ts` + серверная проекция `projectFilmContent` + 6 машинных негативных контролей GM-03.
9. **Evidence Registry / Claim Ledger:** `src/lib/evidence-reliability.ts`, `src/lib/presentation-labels.ts`, `src/components/claim-ledger-note.tsx` (`<p>`), `tests/evidence-reliability.test.ts`, `tests/evidence-audit.test.ts`.
10. **SeamlessLoop / Motion Covers:** `seamless-loop.tsx` (РЕД.48 fix), `public/covers/kling-hypnotic-motion.mp4` (`b5c33165…`), `truman-show-motion.mp4` (`de874528…`), `scripts/loop-src-regression.mjs` (5/5 + fading-state barrier).
11. **Brand & Identity:** `src/data/site-identity.ts`, `src/components/site-header.tsx` (40px SVG линза Вариант 1), усиленный `scripts/brand/rename-legacy-name.mjs`.
12. **Navigation / Search / Anchors:** единый scroll-owner `readerInitialAnchor` + focus-only `HashTarget` + Next `<Link>` возврат `/#films`.
13. **SEO / Metadata / Indexing:** `src/lib/site-indexing.ts`, `src/lib/site-publication-policy.ts`, `src/lib/page-metadata.ts`, `sitemap.ts`, `robots.ts` + fail-closed guard на `DMR_SITE_URL`.
14. **Accessibility & Responsive Design:** 320 / 390 / 480 / 768 / 1024 / 1440 / 1920, 200% zoom, `prefers-reduced-motion`, `forced-colors`, Chromium/Firefox/WebKit axe+contrast, NVDA, VoiceOver, Native iOS Safari.
15. **Security & Engineering Contracts:** CSP (закрыть `unsafe-inline`), `Cache-Control` на `/covers/*`, allowlist `/film-stills/[file]`, `next@16.4.6`, единый `ci.yml` + `secret-scan.yml`, единая нумерация `docs/`.

---

## D. Карта идей (полное сохранение интеллектуального наследия всех агентов)

Шкала судьбы: **A** — сохранить · **B** — довести · **C** — вернуть в продуктовый план · **D** — улучшить, сохранив замысел · **E** — объединить с более сильным, убрать дубль · **F** — документированно отклонить.

| Идея | Реальный автор | Где в Git | Статус | Судьба | Комментарий |
|---|---|---|---|---|---|
| Единый лонгрид Трумана, динамическое время чтения `2→5→15→32→36 мин`, локальные раскрытия, сворачиваемое приложение | **MAX SOLO** (PR #153) | `max/152-truman-reading @ 06c699a` | Реализована, унаследована | **A** | База читательского опыта; сохранить инвариант времени чтения (З4). |
| «Компас, а не клетка» (две палубы: трюм инвариантов + свободная палуба текста) | **MAX AGENT 2** | `e81caa50: docs/99` | Документирована | **A** | Принять как главный редакционно-инженерный принцип проекта. |
| «Достоверность — прозрачность, а не оценка» (убрать 23 бейджа «высокая» в читательском слое) | **MAX AGENT 2** | `e81caa50: docs/98`, `5c38d19`, `957bcb0` | Реализована частично (только в `e81`) | **B** | Обязательно перенести в единый ствол вместе с `<p class="claimLedger">` от REGE. |
| З2: «53 опоры в приложении — 0 внешних ссылок `a[href^=http]` при наличии `production-sources.ts`» | **MAX AGENT 2** | `#152:7250426825` | **НЕ РЕАЛИЗОВАНА НИКЕМ** | **B** | Связать `EvidenceRecord.sourceIds` с библиографией `src-*`; ядро проверяемости продукта. |
| З3: «Две двери в одно погружение» (`DiveEntry` модал vs `/dive`) | **MAX AGENT 2** | `#152:7250426825` | **НЕ ЗАКРЫТА НИКЕМ** | **B** | Удалить `DiveEntry` и хардкод из `ArticleView`. |
| «Журнал → Выпуск → Сеанс наблюдения» + «Три свидетеля одного события» + Сеанс как данные реестра | **GM-04** (портировано **ENG**) | `71aa156e @ 6380bc3` → `b698036e @ d820fae` | **ПОТЕРЯНА в GM-02 и PR #157!** | **B** | Крупнейшая оригинальная механика (5 245 строк); обязательно восстановить из `ENG d820fae`. |
| Главная «Глубина» + Cover Reel + ч/б Доска 6 линз + 7-шаговая цепочка суждения + «Библейский взгляд» без стиха и без оговорок | **Владелец + GM-02** (РЕД.49–54) + **BRAND** (`9807506`–`ba9c8af`) | `dcd061ab @ 4239d8c` + `652db278 @ ba9c8af` | Реализована, но откачена в PR #157 до РЕД.51 | **A** | Канон главной; зафиксировать CI-контрактом (`study-evidence` 26/26 + тест BRAND на отсутствие стихов в оболочке). |
| `SeamlessLoop` (1.0s dissolve, stale-src fix, fading-state регресс) + Gemini-склейка 9.21с (`b5c33165…`) | **GM-02** + **ENG** (#154) | `dcd061ab @ 4239d8c` | Реализована; сломана в PR #157 (старый Kling) | **A** | Перенести байт-в-байт из GM-02 вместе с `Cache-Control` на `/covers/*`. |
| Scene Study «Двойная экспозиция» (Кухня Трумана, 15 файлов, 2 367 строк) | **GM-02 W01** | `dcd061ab @ 4239d8c` | Реализована; **404 в PR #157** | **A** | Восстановить роут и компонент из GM-02. |
| `EvidenceReviewBasis` (2 оси, слабое звено) + `<p class="claimLedger">` + `alt`-провенанс в манифестах + 211+ мутационных гейтов | **REGE / ENG-REG** (PR #156) | `f834eeb3 @ f76b95b` | Реализована в PR #156; искажена в PR #157 | **A** | Первый слой фундамента интеграции. |
| Машинный негативный контроль спойлеров (`NONE` никогда не рендерит `MAJOR`, мутация 3 PASS / 3 FAIL) | **GM-03** (портировано **ENG**) | `9c1101dc @ 46ec183` → `b698036e @ d820fae` | **Отсутствует в GM-02 и PR #157** | **A** | Включить в единый `run-regression-tests.mjs`. |
| Focus-only `HashTarget` + единый yielding scroll-owner `readerInitialAnchor` (7/7 wheel-регрессия) | **ENG** + review **GM-02** | `b698036e @ d820fae` | Реализована; нарушена новым `f88fc8a` в PR #157 | **A** | Строгий контракт единого владельца прокрутки. |
| Wave 3 Zero-hardcode Investigation Registry (4 акта × 6 линз, Film 002 draft) | **ARCHITECT** | `065423c6 @ 47a638b` | В дереве, но дублирует `DiveExperience` | **D** | Перепроектировать в единый каркас практикума без `?legacy=1`. |
| Day 10 909 (10-минутное spoiler-free пре-чтение с перекрёстным допросом) | **GM-05** | `a74e6946 @ e241db9` | Заморожена в архивном WIP | **C** | Не создавать 5-й роут `/investigation`; в v2.1 оформить как вступительный акт единого практикума. |
| Чистый бренд CAUSTICS, тест traversal `/film-stills/[file]`, правило «стих читается в разборе», fail-closed `DMR_SITE_URL`, инвентаризация золотых идей | **BRAND / MAX AGENT 1** | `652db278 @ ba9c8af` (`6eee269`, `9807506`, `8644853`, `docs/116`) | Реализована в изолированной ветке | **A** | Забрать 4 точечных артефакта; 73 MB медиа-дампов ветки не переносить. |
| Старые `/labs/*` в публичном виде, `AnalysisWorkbench`, `AutopsyExamine`, `PipelineSpy`, `SpoilerLadder`, монументальная бронзовая плашка Притчей, `caustics-cover-hero.tsx`, `scripture-plate.tsx` | `main` / ранние волны | `main`, `e81`, `dcd` | Устарели / мёртвый код | **E/F** | Удалить мёртвые компоненты; `/labs/*` оставить `noindex` до финального решения по архивации. |

---

## E. Архитектурный аудит (доказанные дефекты, дублирование, техдолг)

### E.1. Критические дефекты, выявленные самостоятельно

1. **Живой 404 в статье PR #157 (подтверждено на `a273cd0` и на свежем `f88fc8a`):**
   - `src/components/film-article/film-article-reading.tsx:29` формирует `/films/${slug}/study/${primaryStudy.id}`;
   - `src/components/film-article/article-view.tsx:480,509` рендерит ссылку и `<StudyEntry>`;
   - `src/app/films/[slug]/study/[studyId]/page.tsx` **отсутствует в дереве PR #157** (`git cat-file -e` → `fatal: path does not exist`).
   - Причина пропуска в CI: PR #157 удалил `.github/workflows/study-evidence.yml`.
2. **Побайтовая регрессия видео-обложки «Глубина» в PR #157 (подтверждено на `a273cd0` и `f88fc8a`):**
   - `GM-02 4239d8c`: `public/covers/kling-hypnotic-motion.mp4` = **1 757 847 Б**, `sha256=b5c331659e22a6e2` (Gemini, 9.21с, dissolve 1s-window RMSE 11.5).
   - `PR #157 f88fc8a`: `public/covers/kling-hypnotic-motion.mp4` = **2 333 756 Б**, `sha256=b8b51009cdf9b9f6` (отклонённый 5.04с Kling V3, RMSE 21.5).
3. **Свежий баг в `PR #157 f88fc8a` (`src/components/spoiler-deep-link-guard.tsx`, коммит от 22:34 UTC):**
   - Добавлен `requestAnimationFrame(() => target.scrollIntoView({ block: "start" }))` **без отмены по ручному вводу** (`wheel/touchstart/pointerdown`) — возвращает конфликт двух владельцев прокрутки, только что закрытый ENG (`d820fae`) и одобренный GM-02 (#152:7292923449).
   - Внутри `syncHashTarget()`: `requestAnimationFrame(() => { ... const timer = setTimeout(...); return () => clearTimeout(timer); })` — возврат cleanup-функции из `rAF`-коллбэка **никогда не вызывается браузером** (утечка таймера и race condition на `hashchange`/unmount).
   - В `handleClick`: `setTimeout(..., 0)` срабатывает на любую ссылку с `#` без проверки совпадения pathname.
4. **Причина красного `Accessibility axe (three engines)` на PR #157 (`a273cd0`):**
   - В `src/app/films/[slug]/page.tsx:101–102` в PR #157 убран guard `{!filmPackage.article ? <Breadcrumbs/> : null}` (который есть в GM-02), что при открытом приложении порождало два `<nav aria-label="Хлебные крошки">` (`landmark-unique` FAIL в WebKit и Firefox).
   - Второй сбой того же прогона: `AssertionError: canonical qualifications rendered` на `/films/the-truman-show/article?spoilers=full`.
5. **Хардкод Film 001 с non-null assertion в общем `ArticleView` (GM-02 и PR #157):**
   - `src/components/film-article/article-view.tsx:418–422` зашит на `block.id === "truman-article-method-3"`, `block.id === "truman-article-method-4"` и `props.evidenceById.get("truman-ev-light")!`. Нарушает многофильмовый контракт и удерживает дублирующий модал `<DiveEntry>`.
6. **Шесть параллельных интерактивных движков:**
   `DiveEntry` (модал) + `/dive?legacy=1` (`DiveExperience`) + `/dive` (`FilmQuestEngine`) + `/study/[studyId]` (`SceneStudy`) + `/session/[sessionId]` (`SessionExperience`) + `/investigation` (`InvestigationRoot`), плюс 6 страниц `/labs/*`.
7. **Латентный CSS-конфликт на точке слияния (REGE Round 39/40):**
   - Переход `ClaimLedgerNote` с `<span>` на `<p class="claimLedger">` активирует `.filmFinalVerdict > p` (`clamp(1.8rem, 4.5cqi, 4.4rem)` в `src/styles/verdict/composition.css:283,329`) и `.filmDecisionJudgment > p:not(.filmCounterevidence)` (`src/styles/modules/analysis.css:309,402`). Обязательно исключить `:not(.claimLedger)` во всех 4 селекторах.
8. **Ложно-зелёный гейт переименования (`scripts/brand/rename-legacy-name.mjs`, подтверждено REGE и нашим grep):**
   - `MANUAL` написан без заглавных кириллических букв → пропускает `"Глубокие воды"` в метаданных `layout.tsx`, `global-error.tsx`, `/labs/*` (19 попаданий после «чисто»).
   - В ветке **GM-02 (`4239d8c`)** в `src/` остаётся **44 вхождения** «Глубокие воды» / `Deep Waters` в 23 файлах (включая `src/app/films/page.tsx:9`).
9. **Безопасность, зависимости, кэширование и SEO:**
   - `next` в GM-02, PR #157 и Dependabot #149 = `16.4.5`; 7 moderate advisories закрываются только в **`16.4.6`** (по аудиту BRAND `6eee269`).
   - `next.config.ts` в PR #157 **потерял** заголовок `Cache-Control: public, max-age=0, must-revalidate` для `/covers/:path*` (есть в GM-02).
   - CSP во всех ветках содержит `script-src 'self' 'unsafe-inline'` без nonce/hash.
   - `src/app/film-stills/[file]/route.ts` — единственный динамический route handler; его allowlist протестирован против path-traversal только в `BRAND 6eee269`.
   - При включении индексации без `DMR_SITE_URL` в `metadataBase` срабатывает fallback `http://localhost:3000` (нет fail-closed гейта в GM-02 и PR #157; есть только в `BRAND 8644853`).
10. **Мёртвый код, раздутый вес и инфраструктурный кризис:**
    - Во **всех** основных ветках не импортируются `analysis-workbench.tsx` (11.4 KB), `autopsy-examine.tsx` (4.9 KB), `pipeline-spy.tsx` (2.1 KB), `spoiler-ladder.tsx` (2.3 KB).
    - В **GM-02**: 4 неиспользуемых `public/art/observatory-*.webp` (255 KB).
    - В **PR #157**: мёртвые `caustics-cover-hero.tsx`, `scripture-plate.tsx`, `hero-scene.ts`, `scripture.css`, `brand-explorations/` (**9.90 MB**), `patches/` (5 файлов). Вес дерева: 39.47 MB против 16.52 MB на `main`.
    - В **BRAND**: 73 MB дампов (`public/` 42.19 MB + `images/` 30.83 MB, итог 80.29 MB).
    - **5 разрозненных CI-workflow** (`ci.yml`, `study-evidence.yml`, `session-evidence.yml`, `max2-evidence.yml`, `brand-evidence.yml`), каждый зелёный «в своей песочнице».
    - Исчерпаны дневной лимит деплоев Vercel (`>100/day`) и квота Google Drive владельца (`403 quota exceeded`).

---

## F. Интеграция

### F.1. Выбор фундамента (и почему НЕ PR #157)

- **Вариант А (отклонить): интеграция поверх PR #157 (`e81caa50`).**
  Неприемлемо: отстаёт от GM-02 на РЕД.52–54, сломал `/study/` (404), подменил видео на старый Kling V3, потерял `Cache-Control`, скопировал устаревший `ClaimLedgerNote` (`<span>`) без тестов REGE, не содержит 5 245 строк Сеансов GM-04 и 6 спойлер-тестов GM-03, добавил новый баг в `spoiler-deep-link-guard.tsx` (`f88fc8a`), и тащит 10+ MB мусора.
- **Вариант Б (рекомендуемый): единая чистая ветка интеграции от `main` (`4fc661bfb`) в 7 последовательных логических пакетов (P0→P6).**
  Позволяет получить чистый граф без копипаста, запускать объединённый набор гейтов после каждого пакета и не потерять ни одного теста.
- **Альтернатива (Вариант В): стартовать от `ENG d820fae` и накатить поверх REGE + GM-02.**
  Рабочая альтернатива, но с бóльшим числом конфликтов на старте, так как `REGE f76b95b` — чистый fast-forward к `main` и определяет базовый словарь типов, от которого зависят остальные слои.

### F.2. Пошаговая последовательность сборки (P0 → P6)

| Пакет | Входные SHA | Содержимое | Точки конфликтов и точная диспозиция | Обязательные проверки после пакета |
|---|---|---|---|---|
| **P0** | `next@16.4.6` + `BRAND 6eee269`, `8644853` | Апгрейд `next` до `16.4.6`, тест path-traversal `/film-stills/[file]`, fail-closed проверка `DMR_SITE_URL`. | Lockfile обновляется **ровно один раз** в начале. | `npm audit` = 0, `tsc`, `eslint`, `build`, security-тест с негативным контролем. |
| **P1** | `REGE f76b95b` (PR #156) | `EvidenceReviewBasis`, `<p class="claimLedger">`, `alt`-провенанс в манифестах, `tests/evidence-reliability.test.ts`, `evidence-audit.test.ts`, `docs-numbering.test.ts`. | 0 конфликтов (fast-forward к `main`). | `tsc`, `eslint`, 211+ доменных тестов, `build`. |
| **P2** | `ENG d820fae` (вкл. PR #153, ARCHITECT, GM-03, GM-04) | Единая статья, Сеансы (`film-session/*`, `/session/[sessionId]`), 6 негативных спойлер-тестов GM-03, focus-only `HashTarget`, единый `readerInitialAnchor`. | `evidence-reliability.ts`, `presentation-labels.ts`, `claim-ledger-note.tsx` → **REGE**; `article-view`, `module-components`, `final-synthesis-view` → **ENG + точечные вставки `<p class="claimLedger">` и `accessibleImageAlt`**; `run-regression-tests.mjs` → **объединение**. | `tsc`, `eslint`, объединённый domain suite (REGE+ENG+GM-03), `session-evidence` 141 + 7/7 wheel, починить style-audit падение `46519280654`. |
| **P3** | `GM-02 4239d8c` (РЕД.54) | Главная РЕД.54 (`page.tsx`, `observatory-hero`, `cover-reel`, `six-lenses`, `proverbs-plaque`), `SeamlessLoop` + 1.76 MB Gemini MP4 (`b5c33165…`), `/study/[studyId]`, `next.config.ts` (`Cache-Control`), `study-evidence.mjs` (26/26), `loop-src-regression.mjs` (5/5), `homepage-audit.mjs` (73/73). | `app/page.tsx` → **GM-02** (+ `accessibleImageAlt` в компонентах обложки); **сохранить** `{!filmPackage.article ? <Breadcrumbs/> : null}`; **добавить** `:not(.claimLedger)` в `composition.css:283,329` и `analysis.css:309,402`; `spoiler-deep-link-guard` оставить без багового `f88fc8a`. | `tsc`, `eslint`, ~250+ domain тестов, `homepage-audit` 73/73, `study-evidence` 26/26, `loop-src-regression` 5/5, проверка 200 OK всех маршрутов включая `/study/kitchen` и `/session/*`. |
| **P4** | `MAX2 f88fc8a` (точечно) + `BRAND ba9c8af` | `site-identity.ts`, усиленный `rename-legacy-name.mjs` (regex `[Гг]лубок[А-Яа-яЁё]*\s+[Вв]од[А-Яа-яЁё]*`), прогон по всему `src/` (0 старых имён), C09/C12 `color-mix` фолбэки, `docs/03` + тест чтения Писания (`9807506`), снятие 23 читательских бейджей «Достоверность: высокая» (`docs/98`), связь `EvidenceRecord.sourceIds` с `src-*` (З2). | Не переносить `brand-explorations/`, `patches/`, `caustics-cover-hero.tsx`, `scripture-plate.tsx`, старый MP4, `f88fc8a`. | `grep` по `src/` на старое имя = 0, `ClaimLedger` box-pin тест зелёный, `alt`-провенанс зелёный, `style-contract` зелёный. |
| **P5** | Собственная очистка | Убрать `DiveEntry` и хардкод `truman-article-method-3/4` из `ArticleView` (закрыть З3), удалить 4 мёртвых компонента (`analysis-workbench`, `autopsy-examine`, `pipeline-spy`, `spoiler-ladder`) и 4 orphan `observatory-*.webp`, слить `study-evidence`/`session-evidence`/`max2-evidence` в один канонический `ci.yml`. | Предварительно проверить `grep` по `tests/` и `scripts/` на ссылки на удаляемые файлы. | Весь объединённый тест-набор зелёный, вес дерева без мусора. |
| **P6** | Финальный SHA | Полная матрица приёмки (см. раздел **I**), один PR в `main`, merge, закрытие заменённых PR #153, #156, #157, проверка production после деплоя. | Никакого force-push, исходные ветки сохраняются до подтверждения целостности в `main`. | 100% обязательных проверок на точном финальном SHA. |

---

## G. Критика (доказательно, по SHA и фактам)

1. **PR #157 (`arena/e81caa50`, MAX AGENT 2) — критическая ошибка стратегии в финале:**
   При сильной продуктовой философии в `docs/98–99`, попытка вручную собрать «всё в ветке каталога» привела к **классическому ложно-зелёному PR**: свой `max2-evidence` зелёный, а в реальном дереве — живой 404 на `/study/kitchen`, старый 5-секундный Kling V3 вместо нового Gemini-лупа, откат РЕД.52–54, потеря `Cache-Control`, копия `ClaimLedgerNote` без тестов REGE, красный `axe` на `a273cd0` и утечка таймера + второй scroll-owner в спешном коммите `f88fc8a`.
2. **GM-02 (`arena/dcd061ab`) — сильная полировка в изоляции, но неполная платформенная дисциплина:**
   При образцовой работе с главной РЕД.49–54, `SeamlessLoop` и Scene Study, ветка оставила 44 старых имени «Глубокие воды» в `src/`, 4 мёртвых компонента, хардкод `truman-ev-light` в `ArticleView`, `next@16.4.5` вместо `16.4.6` и полностью игнорировала 5 245 строк Сеансов GM-04 и доказательный слой REGE.
3. **REGE (`arena/f834eeb3`, PR #156) — эталонная тестовая дисциплина, один урок из Round 40:**
   Единственный системный промах (который сам REGE честно признал и исправил в Round 40) — выбор стороны конфликта `app/page.tsx` по размеру диффа, что молча сносило всю главную при «зелёных 237/237 тестах». Это лучший аргумент против любых изолированных сьют без сквозного контракта.
4. **BRAND / MAX AGENT 1 (`arena/652db278`) — блестящие аудиты, но неконтролируемый мусор в Git:**
   Ветка раздута до **80.29 MB** (73 MB дампов в `public/` и `images/`) и никогда не синхронизировалась с читательской вертикалью — из-за этого ценные решения (`6eee269`, `9807506`, `ba9c8af`, `8644853`) застряли вне основного потока.
5. **GM-05 (`arena/a74e6946`) — избыточная текстовая нагрузка при нулевом кодовом сдвиге:**
   Полезный факт-чекинг в #152 превратился в десятки многокилобайтных комментариев с постоянными поправками на собственные опечатки, а главная продуктовая находка («Day 10 909») осталась замороженной на 1 коммите от `main`.
6. **Коллективная системная ошибка всей фазы (Закон Конвея):**
   8 параллельных агентов воспроизвели свою оргструктуру в интерфейсе сайта (6 разных интерактивных систем, 5 разных CI-workflow, >100 деплоев Vercel за сутки). Устранение расслоения — первоочередная задача SUPER MAX.

---

## H. Собственное видение (6 самостоятельных улучшений сверх всех предыдущих агентов)

1. **Главная РЕД.54 — снять барьер первого впечатления за 5 секунд:**
   Сейчас первый экран — абстрактное видео + 4 английских слова `Look beyond the frame` на русскоязычном издании, а ниже рядом с опубликованным флагманом стоит некликабельная карточка «Форсаж (в разработке)».
   **Решение:** сохранить визуальный язык «Глубины» и ч/б доску 6 линз РЕД.54, но добавить под заголовком одну точную русскоязычную строку позиционирования с прямым переходом к выпуску, а «Шоу Трумана» выделить как **Главный выпуск номера** с двумя честными действиями («Читать разбор · старт 2 мин» / «Пройти сеанс наблюдения»), сместив «в разработке» в компактный анонс следующего номера.
2. **Единая «Лестница погружения» вместо зоопарка `/dive` + `/session` + `/study` + `/investigation`:**
   Читателю не нужны 4 конкурирующих термина. На странице фильма — ровно **два** режима: **«Читать»** (статья с раскрытиями) и **«Практикум по сценам»** (единая обвязка с пронумерованными эпизодами: Sirius → Три свидетеля → Кухня → [v2.1: Day 10 909], общим прогрессом и гарантированным возвратом к абзацу статьи).
3. **Интерактивная «Нить доказательства» прямо в точке чтения (развитие З2 MAX AGENT 2 + REGE):**
   По клику на маркер опоры открывать лёгкий inline-popover/drawer с наблюдением, основой проверки по 2 осям REGE, оговоркой и **реальной ссылкой на первоисточник** из `the-truman-show-production-sources.ts` — без выброса читателя в конец страницы, с полным fallback на якорь в `<details>` без JS.
4. **Лёгкая серверная проекция каталога + закрытие CSP `unsafe-inline`:**
   Отделить лёгкий индекс каталога `/films` от 1.3 MB реестра `filmPackages`, изолировать/архивировать 405 KB `three.js` из `/labs/living-frame`, и перейти с `script-src 'self' 'unsafe-inline'` на nonce/hash до первого открытого к индексации продакшн-деплоя.
5. **Один канонический `ci.yml` вместо 5 разрозненных workflow:**
   Все домены (REGE + ENG + GM-03 + GM-04 + GM-02 + BRAND security), `homepage-audit` 73/73, `study-evidence` 26/26, `loop-src-regression` 5/5, `session-evidence` + 7/7 wheel, 3-engine `axe` + contrast, `Actual AT` и `Native iOS` — в одном конвейере на одном SHA.
6. **Осознанный спойлер-порог в шапке статьи:**
   Сделать 5-уровневую серверную модель (`NONE → FULL`) осязаемым инструментом читателя: явный индикатор «открыто X из 10 глав · ~N мин» и гарантированное удержание позиции абзаца при повышении уровня спойлеров.

---

## I. Незакрытые вопросы (что ещё НЕ проверено и обязательно для будущего SUPER MAX)

Честная граница: в рамках read-only разведки локальные сборки, браузерные прогоны и нативные AT-тесты **не запускались** и как PASS не заявляются. Обязательный список проверок перед релизом в `main`:

1. **Точная версия `next` (`16.4.6` или новее):** проверить `npm audit --omit=dev` и полный `npm audit` на реальном lockfile.
2. **Перцептивный визуальный QA видео-лупа «Глубина»:** объективные метрики GM-02 (`b5c33165…`, 1s-window RMSE 11.5) против hard-cut `patch-4` (`dd9bc5a`) и против локального оригинала владельца — требуется живая проверка владельцем на реальных экранах (Chromium + Safari/WebKit + iOS DPR 2/3), включая hover-границы карточек на Safari.
3. **Нативный iOS Safari и Actual AT (VoiceOver macOS + NVDA Windows):** все текущие ветки имеют незакрытые/пересчитываемые прогоны на итоговом сводном дереве; необходим чистый прогон на точном финальном SHA (без возврата отвергнутого `f196650`).
4. **Причина красного `session-evidence` (`46519280654`, шаг `Style contract, film and homepage audits`) на `ENG d820fae`:** локализовать и закрыть при интеграции P2.
5. **`/films/the-truman-show/article?spoilers=full` (`canonical qualifications rendered`):** проверить поведение после `308 → /films/the-truman-show` в WebKit и Firefox на объединённом дереве.
6. **Проверка работы при отключённом JavaScript, ошибках `sessionStorage`/медиа и в `forced-colors` / `prefers-reduced-motion`:** провести на итоговом сводном SHA.
7. **Продуктовое решение владельца по двум вопросам:**
   - судьба карточки «Форсаж (в разработке)» на главной (наравне с Труманом vs компактный анонс следующего номера);
   - судьба `/labs/*` (архив с `noindex` vs удаление из публичного роутинга).
8. **Инфраструктура:** убедиться в восстановлении суточного лимита Vercel Preview и освобождении/перенастройке хранилища Google Drive, а также задать `DMR_SITE_URL` в Vercel production до снятия `noindex`.

---

## J. Итоговая рекомендация

Сила подхода `VERNIER` подтверждена самой разведкой: без единой правки кода, за один проход, обнаружены критические дефекты, пропущенные всеми 8 агентами и их локальными зелёными CI (живой 404 `/study/` и подмена видео на Kling V3 в PR #157, баг `return () => clearTimeout` внутри `rAF` в свежем `f88fc8a`, причина красного `axe` через дубль `Breadcrumbs`, хардкод `truman-ev-light` в `ArticleView`, 44 старых имени в GM-02, потеря `Cache-Control`, `next@16.4.5` vs `16.4.6`).

**Если назначен главным SUPER MAX:** готов последовательно провести полную сборку P0→P6 в одной ветке с нулевой потерей идей GM-04, GM-02, REGE, ENG, GM-03, MAX AGENT 2 и BRAND, довести единый CI до зелёного на точном финальном SHA и закрыть релиз.
**В роли независимого советника и аудитора (текущий режим после сдачи отчёта):** готов взять на себя (1) сквозной архитектурный и интеграционный аудит каждого пакета P0→P6, (2) поиск латентных регрессий на стыках веток (CSS-каскады, байтовая целостность медиа, scroll/focus/spoiler контракты, маршруты и SEO/CSP), (3) независимую приёмку итогового SHA перед мержем в `main`.
