# NOEMA · SUPER MAX CANDIDATE REPORT

**МОЁ ВЫБРАННОЕ ИМЯ: NOEMA**

Почему «NOEMA»: это короткое профессиональное слово из греческой философии —
«содержание мысли как мысли», в отличие от самого предмета. Оно точно описывает
работу, которую я вёл: отделять наблюдаемое в кадре от интерпретации, доказательство
от вердикта, автора от пересказа. Имя не совпадает с брендом CAUSTICS, не является
ролевым «агентом» и легко ищется как идентичность.

Дата отчёта: **2026-11-30**.  
Рабочая ветка: **`arena/94eb4c1c-deepmoviereview`**.  
База `main`: **`4fc661bfb564318bee37c0df771a5e32c9069dd6`** — не изменялась.  
Продуктовый код, тесты, зависимости и чужие отчёты не изменялись.

---

## A. ИДЕНТИФИКАЦИЯ

### A1. Что это за документ

Это передача исследования, а не новый продуктовый отчёт. Канонический журнал
решений и приёмки находится в `SUPER-MAX.md` (коммиты `89a3f1e`, `7f5ec37`);
этот файл — самостоятельная карта для будущего SUPER MAX, чтобы не перечитывать
всю историю. Он не отменяет `SUPER-MAX.md`, но фиксирует мою позицию, авторство
находок и границы доказанного.

### A2. Ветки, SHA и состояние

| Роль | Ветка | Точный SHA | +`main` | Дата головы |
|---|---|---|---:|---|
| База | `main` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | 0 | — |
| GM-02 / Depth | `arena/dcd061ab-deepmoviereview` | `a2dc12096ce7067bdc0482751d51baa5ad5bab38` | 151 | 2026-11-30 22:06:26 |
| GM-02 / brand+GM-02 | `arena/e81caa50-deepmoviereview` | `a273cd02eab0903765eab53c4f18e45e510744af` | 32 | 2026-11-30 22:01:41 |
| ENG / reader session | `arena/b698036e-deepmoviereview` | `d820fae6c8dd5c0aff6bfc4a47a1ff2321724bd7` | 104 | 2026-11-30 21:40:52 |
| GM-04 / session | `arena/71aa156e-deepmoviereview` | `6380bc3c09891f4c9537d9516738751964804a18` | 139 | 2026-11-30 20:17:06 |
| Evidence / REGE | `arena/f834eeb3-deepmoviereview` | `d51648bf0465188ec47abc30f9a5e42bafe4319b` | 47 | 2026-11-30 21:37:56 |
| GM-03 / spoiler test | `arena/9c1101dc-deepmoviereview` | `46ec183e029f6888b9f6303e5ceeb8249ece97a1` | 90 | 2026-11-29 05:07:28 |
| Brand audit / docs | `arena/652db278-deepmoviereview` | `ba9c8af415c3eda402f66c62884d3ef49cd68323` | 74 | 2026-11-30 21:50:34 |
| Architect | `arena/065423c6-deepmoviereview` | `47a638b1db0f5ade9b0a367497c90a64e34a057a` | 3 (внутри `dcd`) | 2026-11-29 02:29:42 |
| MAX 1 / PR153 | `max/152-truman-reading` | `06c699adcee45154031607ea92bf3fc832252693` | 64, предок `dcd` | 2026-11-29 |
| GM-05 WIP | `arena/a74e6946-deepmoviereview` | `e241db9505fc73ccf1c396baadc69797d600c2e5` | 1 | 2026-11-29 07:06:39 |
| REGE ancestry | внутри `f83` | `b71ea964d517954bb8e34051fbea7e28c255a338` | — | 2026-11-29 14:29:53 |
| 9C1 base | — | `93566ac1b642fb0ae5635d3e2f21c2581020f73e` | — | — |

`dcd`, `e81`, `b698`, `71a`, `f83`, `652` — **сиблинги** от `4fc661b`, а не
цепочка. `9c1` вырос из более раннего `dcd` (`93566ac`), а не из головы `dcd`.
`max/152` — предок `dcd`, не наоборот. Это важно: «взять самую длинную ветку»
неверно; у каждой головы своя линия решений.

### A3. Источники

- GitHub Issue **#152**: https://github.com/FedorMilovanov/DeepMovieReview/issues/152
  (концепции GM-01…GM-05, отчёты MAX AGENT 1/2, ENG, REGE, 296+ комментариев).
- GitHub Issue **#154**: https://github.com/FedorMilovanov/DeepMovieReview/issues/154
  (контракт cinematic motion covers; владельческие ассеты и loop-аудит).
- PR **#153** (`06c699a`, draft, MAX 1): https://github.com/FedorMilovanov/DeepMovieReview/pull/153
- PR **#156** (`arena/f834eeb3`, F83): https://github.com/FedorMilovanov/DeepMovieReview/pull/156
- PR **#157** (`arena/e81caa50`, E81): https://github.com/FedorMilovanov/DeepMovieReview/pull/157
- `AGENTS.md`; `docs/59`, `docs/97`, `docs/98–101`, `docs/106–107`,
  `docs/109`, `docs/111`, `docs/113–118`; `SUPER-MAX.md`.
- Локальные измерения: `git diff`, `git merge-tree --write-tree`,
  `git rev-list`, `git worktree`, `npm ci`, `npm run typecheck`, `npm run lint`,
  `npm test`, `npm run build`, `next start`, `curl`, `gh api check-runs/annotations`.
- Google Drive не использовался: доказательства и отчёт лежат в Git, чтобы не
  создавать второй источник правды.

---

## B. ПОЛНЫЙ ОТЧЁТ ПЕРВОГО РАУНДА

### B1. Контракт, который нельзя нарушать

`AGENTS.md` требует: данные только через реестр; сборка проходит package-integrity
gate; свидетельство сцены не выше spoiler-уровня сцены; `/labs/*` — `noindex`;
merge-ready только при зелёном **точной головы**, а не «где-то было зелёным».
Это не пожелания, а ограничения приёмки.

### B2. Что было измерено в Раунде 1

- **FULL-статья:** HTML **1 756 001 B**, **354 `<details>`**, **200** фраз
  «Сцена проверена», **200** повторяющихся `aria-label`, **27** «Достоверность».
- **NONE-статья:** 11 `<details>` / 1 повторяющийся label; **0 верхних
  spoiler-контролов** — до меню «Разделы» надо было дойти.
- **JS:** ~**2,27 МБ**, включая **1,52 МБ three.js**, даже на NONE.
- **Видео:** **10,33 МБ** в двух одновременно играющих карточках; cap «один луп»
  отсутствовал.
- **Бренд:** **24** старых литерала в **12** файлах; `site-header`/`footer` уже
  CAUSTICS, метаданные — «Глубокие воды».
- **Тесты:** отчёт MAX2 «43 из 47 тестов охраняют снятый DOM» — снимок, не
  текущая голова. На `dcd` локально 158/159, на `b698` 156/157.
- **Контент:** канон **21 сцена / 53 опоры / 16 модулей / 10 разделов**.
- **HTML-размеры:** NONE ~**8,8 КБ** (без статьи), FULL ~**289,7 КБ**,
  `/dive` ~**25 КБ**; `public/` ~**21 МБ**; 4 `observatory-*.webp` —
  **248,76 КБ** (не 5,2 МБ; ложная тревога снята).
- **Поиск по сайту:** отсутствует на всех ветках. `git ls-tree | grep search`
  проверяет только имена файлов; вывод сделан по маршрутам и компонентам.
- **Legacy:** `src/data/films/the-truman-show.ts` — **1 996 строк, 0 импортов**;
  данные не являются источником правды, но файл остаётся.
- **SEO:** production-сборка с индексацией проходит robots/sitemap; у
  `/films/the-truman-show/article` нет canonical (редирект 308); spoiler-aware
  `noindex` есть у `dcd`, но позднее найден снятым у `e81` (см. E).

### B3. Конфликтная матрица Раунда 1

`git merge-tree --write-tree`:

| Пара | Конфликтов |
|---|---:|
| `f83` + `dcd` | 3 |
| `dcd` + `71a` | 4 |
| `dcd` + `b698` | 2 |
| `dcd` + `652` | 8 |
| `dcd` + `e81` | 31 |
| `9c1` + `dcd` | 0 (тест переносим) |

Конфликты — не главная опасность. Опаснее **семантические удаления**, которые git
не показывает: E81 удаляет study-route и РЕД.54, F83 удаляет dive/journeys,
71A удаляет тесты, 71A `article-view` удаляет `StudyEntry`.

### B4. Ложные тревоги, снятые в Раунде 1

| Утверждение | Проверка | Вердикт |
|---|---|---|
| «E81 — старая/устаревшая статья» | данные статьи E81 отличаются от DCD на 2 однострочные правки (byline, `methodologyVersion`) | **Неверно**; E81 — параллельная интеграция, не stale-статья |
| «E81 page.tsx — главная SEO-авария» | часть формулировки была неточной; точный дефект E81 — **2 breadcrumbs** и снятый spoiler-noindex; статья сама не хуже | **Уточнено** |
| «axe E81 падает из-за статьи» | axe `landmark-unique` совпадает с дублированным breadcrumb; статья не причина | **Исправлено** |
| «`docs/106` доказывает уникальный каталог E81» | `films/page.tsx` и фильтр идентичны DCD | **Неверно** |
| «`docs/100` DCD = только шапка/футер» | DCD содержит главную, dive, study, статью | **Сильно устарело** |
| «`docs/111/117` three.js изолирован» | на DCD three.js 1,52 МБ на каждом фильме | **Устарело после GM-02** |
| «P2 весит 5,2 МБ» | `observatory-*.webp` = 248,76 КБ | **Ложная тревога** |
| «`docs/106/100/111/117` можно цитировать как shipped» | это снимки, не точные головы | **Нельзя** |

### B5. Вывод Раунда 1 — и что в нём было неверно

Раунд 1 предложил: `dcd` — фундамент, `f83` — evidence, `71a` — сеанс,
`9c1` — тест, `e81` — **12 файлов бренда**. Это направление верное, но
**две формулировки были ошибочны**:

1. E81 — не 12 файлов и не безопасная надстройка: диф 133 файла, потеря
   study-route, РЕД.54, цепочки; стих возвращён.
2. 71A — не полная замена B698: 71A **удалил** spoiler-contract (179 строк),
   wheel-регрессию (37 строк) и квитанции. Код сеанса — 71A, доказательства —
   B698.

Эти поправки — суть Раунда 2, ниже.

---

## C. КАРТА ПРОДУКТА

### C1. Маршруты и фактическая готовность

| Маршрут / функция | `dcd` | `e81` | `b698` | `71a` | `f83` |
|---|---:|---:|---:|---:|---:|
| `/` GM-02 hero + reel | 200 | 200 | 200 (старый журнал) | 200 (старый журнал) | 200 (старый журнал) |
| `/films` каталог/фильтр | 200 | 200 | 200 | 200 | 200 |
| `/films/[slug]` чтение/досье | 200 | 200 | 200 | 200 | 200 |
| `/films/[slug]/article` | 308 | 308 | 308 | 308 | 308 |
| `/films/[slug]/dive` | **200** | **200** | 200 | 200 | **404** |
| `/films/[slug]/study/[studyId]` | **200** | **404** | **404** | **404** | **404** |
| `/films/[slug]/session` | **404** | **404** | **200** | **200** | **404** |
| `/films/[slug]/session/[sessionId]` | **404** | **404** | **200** | **200** | **404** |
| `/films/[slug]/making` | 200 | 200 | 200 | 200 | 200 |
| `/methodology`, `/labs/*` | 200/noindex | 200/noindex | 200 | 200 | 200 |

Вывод: **ни одна ветка не является полным продуктом**. Полный продукт — union,
а не выбор одной головы.

### C2. Компоненты и данные

- **Главная:** `observatory-hero.tsx` (Depth-герой владельца, РЕД.49),
  `cover-reel.tsx` + `seamless-loop.tsx` (GM-02 motion), `six-lenses.tsx`,
  `proverbs-plaque.tsx` (РЕД.54 — позиция без стиха).
- **Чтение:** `film-article/article-view.tsx`, `film-article-reading.tsx`,
  `reading-outline.tsx`, `film-entry-plate.tsx`, `dive-entry.tsx`,
  `fear-journey.tsx`, `memory-journey.tsx`, `sirius-journey.tsx`,
  `article-correction-table.tsx`, `production-view.tsx`.
- **Модули:** `film-modules/module-components.tsx`, `film-module-renderer.tsx`,
  `final-synthesis-view.tsx`, `evidence-map.tsx`, `scene-table.tsx`.
- **Scene Study:** `film-study/scene-study.tsx`, `study-entry.tsx`,
  `lib/scene-study.ts`, `data/scene-studies.ts`, `styles/study/*`.
- **Session:** `film-session/session-experience.tsx`, `session-gate.tsx`,
  `session-invitation.tsx`, `session-plate.tsx`, `session-threshold.tsx`,
  `session-vantage.tsx`, `step-choice.ts`, `lib/film-session.ts`.
- **Расследование:** `film-investigation.ts`, `investigation-registry.ts`,
  `film-quest-engine.tsx`, `FilmInvestigation` contract (архитектор 065).
- **Данные:** `film-registry.ts`, `the-truman-show-canonical.ts`,
  `the-truman-show-article.ts`, `the-truman-show-scene-studies.ts`,
  `the-truman-show-session.ts`, `the-truman-show-kitchen-session.ts`,
  `film-illustrations.ts`, `production-dossiers.ts`.
- **Контракты:** `film-package.ts` (`EvidenceReviewBasis`, `FilmSessionDefinition`),
  `film-package-integrity.ts`, `evidence-review.ts`, `evidence-reliability.ts`,
  `spoilers.ts`, `page-metadata.ts`, `site-publication-policy.ts`.

### C3. Продуктовые решения владельца, которые нельзя откатывать

- РЕД.49: главная — один решительный вход Depth + рил + доска шести линз.
- РЕД.52/54: **no verse, no plaque**; на главной — цепочка суждения, на
  методологии — позиция без защитных оговорок.
- Spoiler-дисциплина: читатель сам открывает уровни; FULL не должен утекать
  в NONE/поиск.
- Бренд: CAUSTICS / «За гранью увиденного» / «Анализ кино»; старое имя — только
  в колофоне/истории.
- Rights gate: кадры фильма не становятся «свободными» от публикации разбора;
  AI-иллюстрация всегда подписана «не кадр из фильма».

---

## D. КАРТА ИДЕЙ И АВТОРСТВА

| Поток | Ветка/SHA | Уникальное | Состояние | Что делать |
|---|---|---|---|---|
| GM-01 | отчёт #152 | «Знает ли Труман?» — 3 ракурса ошибки читателя | идейный, кода нет | сохранить в бэклог |
| GM-02 | `dcd` `a2dc120` | главная, dive, Scene Study, investigation, статья, motion covers | **база**, но #154 не закрыт | сохранить; починить cap/save-data/pause |
| GM-03 | `9c1` `46ec183` | spoiler-contract NONE↛MAJOR, 179 строк | тест, не вертикаль | перенести тест; проверено 202/202 на DCD |
| GM-04 | `71a` `6380bc3` | сеанс: 44px, radiogroup, aria-live, 36 фиксов | код лучший; native не подтверждён | взять код + тесты; native не объявлять PASS |
| GM-05 | `a74` `e241db9` | «День 10 909» | WIP | архив/будущий PR |
| MAX 1 | `max/152` `06c699a` | статья, BATTLE, досье, иллюстрации | уже в `dcd` | не дублировать |
| MAX 2 | `e81` `a273cd0` | CAUSTICS identity, OG, часть доверия, a11y-выравнивание | смешано с потерей РЕД.54/study | взять бренд/OG/бар/паттерн; не ветку |
| ENG | `b698` `d820fae` | VoiceOver failure receipt, spoiler/wheel-тесты, save-data | голова красная, но доказательства уникальны | взять тесты/квитанции/save-data |
| REGE | внутри `f83` `b71ea964` | evidence-тесты, merge-born CSS-дефект 4.4rem | тесты в F83 | взять тесты + CSS-исключения |
| 652 | `652` `ba9c8af` | docs/101–118, пакет обложки 14 файлов/2,22 МБ | аудит/источник | архив, не первый экран |
| Архитектор | `065` `47a638b` | FilmInvestigation contract, Film 002 draft | уже в `dcd` | сохранить |
| SUPER MAX / NOEMA | `SUPER-MAX.md` | единый план, матрица, раунды | документ | поддерживать как журнал |

**Авторство:** GM-02 — главная/dive/study/investigation; MAX1 — статья/BATTLE/
досье/иллюстрации; GM-04 — сеанс; F83/REGE — evidence/reliability; E81/MAX2 —
бренд/OG/бар; 9C1 — spoiler-тест; B698/ENG — квитанции/тесты/save-data;
652 — аудит/обложка; 065 — FilmInvestigation. Не приписывать чужое и не
защищать худшую реализацию из уважения к автору.

---

## E. АРХИТЕКТУРНЫЙ АУДИТ

### E1. Дублирование и расхождения

- Четыре сиблинга (`dcd`, `e81`, `b698`, `71a`, `f83`) содержат копии одних и
  тех же компонентов, но с разными решениями. E81 содержит **все** компоненты
  DCD, кроме трёх, но удаляет study-route; это не «отдельный продукт», а
  параллельная копия.
- Два входа в сцену: `StudyEntry` (dcd/e81) и `SessionInvitation` (b698/71a).
  Их нельзя заменять друг другом; в union должны быть оба.
- Два evidence-слоя: DCD `evidence-review` + F83 `evidence-reliability`. F83
  добавляет `unsigned`, `interview/secondary/production-doc` и claim ledger, но
  его `film-package.ts` старше — без `investigation`.
- Два home: GM-02 hero+six lenses (dcd/e81) и старый journal (b698/71a/f83).
  Возврат journal — откат РЕД.49; journal-lead 71A хорош только как идея входа.
- Два session-поколения: B698 (ранний, красная голова) и 71A (поздний, зелёный
  session-evidence). Код — 71A; доказательства — B698.

### E2. Скрытые семантические конфликты (git их не покажет)

1. **E81 удаляет study-route.** В статье остаётся ссылка
   `/films/the-truman-show/study/kitchen` → **404**. Это проверено `curl`.
2. **E81 откатывает РЕД.52/54.** На главной `Притчи` 2 против 0; цепочка
   `Как строится суждение` 0 против 2; на методологии блока позиции 0 против 2.
   E81 `site-identity` сам пишет, что стих — эпиграф методологии, а не главной;
   `proverbs-plaque` E81 противоречит этому.
3. **E81 добавляет дубль breadcrumbs.** 2 `<nav class="breadcrumbs">` против 1;
   совпадает с `landmark-unique` в axe.
4. **E81 снимает spoiler-aware noindex.** В `films/[slug]/page.tsx` условие
   `parseSpoilerLevel(query.spoilers) === "NONE" ? undefined : {index:false}`
   заменено на безусловный `undefined`; при публикации FULL станет индексируемым.
   Сейчас фильм `draft`, поэтому это латентный дефект, а не текущая выдача.
5. **F83 удаляет видимую provenance иллюстрации.** `style-contract.test.mjs:805`
   требует «Авторская иллюстрация, не кадр из фильма» в `article-view.tsx`;
   F83 оставил только `alt`, тест падает. Это реальный регресс, не флак.
6. **F83 нельзя копировать файлом.** Его `film-package.ts` не знает
   `investigation`; tsc даёт 15+ ошибок в dive/investigation/registry.
7. **71A `article-view` удаляет `StudyEntry`.** Если взять файл целиком, study
   исчезнет из статьи даже при живом маршруте.
8. **71A `HashTarget` с таймерами 250–3200 мс.** `settle()` не проверяет
   `touched`; нет `wheel/scroll`; `settleScroll={false}` спасает сеанс, но
   статья использует default `true`. B698 уже воспроизвёл этот класс дефекта
   («scrollY 3780 → wheel 4980 → таймеры вернули 3780») и закрыл focus-only.
   В этой песочнице Chromium нет, поэтому это **статический** вывод, не
   объявленный runtime-факт.
9. **`ClaimLedgerNote` — `<p>`.** Без `:not(.claimLedger)` селекторы
   `.filmFinalVerdict > p` и `.filmDecisionJudgment > p:not(.filmCounterevidence)`
   дают кегль до `clamp(1.8rem,4.5cqi,4.4rem)`. REGE нашёл это в слиянии;
   E81/F83 уже содержат фикс, DCD-база — нет.
10. **`app-shell` — не приговор приложению.** На E81/B698/F83 он красный, но
    аннотации generic (`exit code 1`), причина не изолирована; на DCD он не
    запускался, у 71A только `session-evidence`. Нельзя называть это дефектом
    приложения или PASS.

### E3. Фактические тесты и CI

| Голова | `tsc`/`lint` | `npm test` | `build` | CI exact-head |
|---|---|---|---|---|
| `dcd` `a2dc120` | 0/0 | **158/159** (ffmpeg) | 0 | только `study-evidence` success; app-shell не запускался |
| `e81` `a273cd0` | 0/0 | **157/158** (ffmpeg) | 0 | app-shell failure; axe failure; contrast webkit/chromium/firefox failure; native cancelled |
| `b698` `d820fae` | 0/0 | **156/157** (ffmpeg) | 0 | app-shell, session-evidence, Native iOS Safari, Actual AT macOS — failure |
| `71a` `6380bc3` | 0/0 | **156/157** (ffmpeg) | 0 | только session-evidence success; app-shell нет |
| `f83` `d51648b` | 0/0 | **141/143**: ffmpeg + style-contract caption | 0 | app-shell failure; accessibility/contrast/Actual AT success; native cancelled |
| `9c1` `46ec183` | — | тест отдельно | — | гейта нет |
| union-прототип | 0/0 | **158/159** (ffmpeg) | 0 | не запускался |

Локально Node `v22.22.3`, проект требует `24.x`; использован
`npm ci --engine-strict=false`. Это среда, не дефект приложения; CI ставит Node 24.
`ffmpeg ENOENT` — тоже среда; PASS за него не выдаётся.

### E4. Реестр дефектов

| # | Дефект | Где | Доказательство | Severity |
|---|---|---|---|---|
| 1 | Study-ссылка ведёт в 404 | E81 | curl `/study/kitchen` 404; route отсутствует | P0, если E81 база |
| 2 | Откат РЕД.54: стих/цепочка/методология | E81 | HTML 2/0/0 против DCD 0/2/2 | P0, если E81 база |
| 3 | Дубль breadcrumbs + axe | E81 | 2 `<nav>` против 1; axe failure | P1 |
| 4 | Снятый spoiler-noindex | E81 | diff `page.tsx`; латентно до публикации | P1 |
| 5 | Удалён spoiler-contract | 71A | 179 строк нет | P1, тестовая защита |
| 6 | `HashTarget` может вернуть читателя | 71A | static: `settle` без `touched`, timers 250–3200 | P1, требует браузера |
| 7 | Удалена видимая подпись иллюстрации | F83 | style-contract:805 fails | P1 |
| 8 | Несовместимый `film-package` | F83 | tsc `investigation` errors | P1, merge |
| 9 | CSS-взрыв claim ledger | F83→DCD | 4 селектора; `4.4rem` | P1, merge-born |
| 10 | GM-02: нет cap/save-data/pause | DCD/E81 | `SeamlessLoop` без connection; 2 cards; нет pause | P1, контракт #154 |
| 11 | `app-shell` красный, причина не изолирована | E81/B698/F83 | check-runs annotations generic | blocker |
| 12 | Native session не подтверждён | B698/71A | B698 native iOS fail; 71A только session-evidence | blocker для native-заявления |
| 13 | Нет поиска по сайту | все | route/component scan | P2, продукт |
| 14 | 2,27 МБ JS, 1,52 МБ three | DCD | Round 1 build measurement | P2, бюджет |
| 15 | 1 996 строк legacy без импортов | все | `the-truman-show.ts` | P2, гигиена |

---

## F. ИНТЕГРАЦИЯ

### F1. Фундамент

**`dcd` / `a2dc120`.** Не «самый длинный», а единственный, кто одновременно
содержит Scene Study и последние решения владельца. E81, F83, B698, 71A — доноры.

### F2. Что и откуда переносится

| Источник | Перенести | Не переносить |
|---|---|---|
| **E81** | `site-identity.ts`; `layout.tsx` (бренд + draft guard); `page-metadata.ts`; 6 labs; `og-home.jpg`; верхний `articleSpoilerBar` (4 строки); бренд-строки методологии; паттерн claim ledger | `page.tsx`; `proverbs-plaque.tsx`; `six-lenses.tsx`; удаление study; `methodology` без РЕД.54; `films/[slug]/page.tsx` (дубль/noindex); `scripture-plate.tsx`; `caustics-cover-hero.tsx`; `article-view` целиком |
| **F83** | `evidence-reliability.ts`; `claim-ledger-note.tsx`; `evidence-review.ts` (`unsigned`); module-компоненты; `presentation-labels` (`accessibleImageAlt`); union типов `interview/secondary/production-doc`; 4 CSS-селектора; evidence-тесты | `film-package.ts` целиком; `article-view.tsx`; канон целиком; домашнюю |
| **71A** | session-компоненты; routes; `lib/film-session.ts`; два data-файла; registry-блок; session-тесты; `spoilers.ts` names | `app/page.tsx`; home CSS; `article-view`/`film-article-reading` целиком; registry целиком |
| **B698** | `tests/spoiler-contract.test.ts`; `scripts/reader-manual-scroll-regression.mjs`; docs/57; NATIVE receipt; READER handoff; save-data-идею | session-код; домашнюю |
| **9C1** | spoiler-contract + 6 include + runner; **202/202 на DCD** | — |
| **REGE** | evidence-тесты; CSS-дефект/тест | — |
| **652** | docs/101–118, пакет обложки | первый экран |
| **MAX2** | CAUSTICS identity, OG, формула | плашка, font-патч |
| **ENG** | save-data, квитанции, тесты | код сеанса |
| **GM-02** | существующий hero/reel | текущий контракт не принят |
| **GM-04** | сеанс 71A | native PASS |

### F3. Union-прототип: что реально собиралось

Эфемерный worktree `/tmp/dmr-brand` (detached от `a2dc120`, не продуктовый
коммит, удалён после измерения) содержал DCD + E81 бренд/бар + F83 evidence
(с union типов) + 71A session. Измерено:

- `tsc` 0, `lint` 0, `build` 0; `npm test` **158/159** (ffmpeg).
- Все продуктовые маршруты 200: `/`, `/films`, `/films/the-truman-show`,
  `/dive`, `/study/kitchen`, `/session`, `/session/truman-session-02`,
  `/methodology`; `/article` — 308.
- Главная: `<title>CAUSTICS — За гранью увиденного — Анализ кино</title>`;
  `Притчи` 0; `Светильник` 0; `Как строится суждение` 2; `Мы не скрываем` 2.
- NONE: `articleSpoilerBar` 2; `breadcrumbs` 1; `Исследовать сцену` 2;
  `Сеанс наблюдения` 2; study 200.
- FULL: `claimLedger` 74; `Авторская иллюстрация` 52;
  `Авторская иллюстрация, не кадр из фильма` 26 — подпись сохранена.
- Остаток: `Достоверность` 54 и `проверки дают` 72, потому что в прототип
  скопирован F83 `module-components`; E81-паттерн снятия ярлыка ещё не применён.
- Не запускались: session/evidence-тесты в union, axe, contrast, native, wheel.
  Прототип не является релизом и не коммитился.

### F4. Порядок объединения до одного release PR

0. Зафиксировать `main` = `4fc661b`, головы из A2; не пушить.
1. **Тест-первым:** 9C1 spoiler-contract + 6 include + runner → 202/202 на DCD;
   восстановить B698 wheel-регрессию.
2. **Evidence:** F83-движок + union типов + CSS-исключения + REGE-тесты;
   сохранить DCD `article-view` и видимую подпись иллюстрации.
3. **Session:** 71A-вертикаль + session-тесты; сохранить **и** `StudyEntry`,
   **и** `SessionInvitation`; CTA в статье и на странице фильма; `HashTarget`
   не должен `settle()` после `touched`, добавить `wheel/touchstart` и отмену
   таймеров; session — `settleScroll={false}`.
4. **Brand:** E81 `site-identity`, layout, page-metadata, labs, OG, бар;
   методология — только строки, блок РЕД.54 сохранить; главную/`proverbs`/
   `six-lenses` не трогать.
5. **Motion:** save-data, один играющий луп, доступная pause; либо постер-only
   по решению владельца.
6. **Cleanup:** снять 54 «Достоверность» + 72 «проверки дают», сохранив claim
   ledger; восстановить B698 тесты/доки; проверить `<p>` и CSS.
7. **Exact-head gates:** `tsc`, `lint`, `npm test`, `build`, route smoke,
   axe 3 engines, contrast 3 engines, native (если заявлен), бюджеты, CI на SHA.
8. **Один release PR** из текущей ветки после ответов владельца; push — отдельно.

### F5. Риски и альтернативы

| Риск | Вероятность | Митигация |
|---|---|---|
| E81-перенос снова вернёт стих/удаление study | средняя | переносить только файлы из F2; не `page.tsx`/`proverbs` |
| F83-типы разойдутся с investigation | высокая при копировании файла | union типов, не файл; tsc-гейт |
| Claim ledger даст 4.4rem | высокая при переносе без CSS | 4 селектора + тест computed style |
| 71A `article-view` снимет StudyEntry | высокая при копировании | ручной union, оба CTA |
| Native session объявят PASS по session-evidence | средняя | отдельный native-гейт; иначе «не подтверждено» |
| `app-shell` останется красным из-за устаревших ожиданий | высокая | прочитать аннотации/логи, обновить тест, не «чинить» приложение вслепую |
| GM-02 останется без cap/save-data/pause | высокая | P1 до релиза или постер-only |
| Потеря тестов B698 | уже случилась в 71A | восстановить 179+37 строк и доки |

Альтернативы E81-базе и F83+E81 отклонены: обе теряют study/session или РЕД.54;
их преимущества берутся патчами.

---

## G. КРИТИКА ПРЕДЫДУЩИХ РЕШЕНИЙ

1. **E81 как «брендовая база» — неверно.** E81 не просто отстаёт: он удаляет
   study-route, РЕД.54 и цепочку, возвращает стих. Это доказано дифом и HTML.
2. **E81 как «12 файлов» — неверно.** Полный диф 133 файла; безопасно переносимы
   ~7 бренд-файлов + 4 строки бара + паттерн claim ledger. Остальное — ловушки.
3. **71A как «замена B698» — неверно.** 71A удалил spoiler-contract, wheel-тест,
   docs/57, NATIVE receipt, READER handoff. Код сеанса лучше, доказательства — нет.
4. **F83 «3 конфликта, слить» — неверно.** Целиком F83 удаляет dive/journeys,
   ломает investigation-типы и снимает видимую подпись иллюстрации.
5. **B698 «уже весь в 71A» — неверно.** B698-голова красная, но его save-data
   и квитанции уникальны; 71A их не содержит.
6. **MAX2 «43/47» как текущий приговор — неверно.** На DCD 158/159; это снимок
   прошлого состояния, полезный как реестр долга, не как вердикт.
7. **GM-02 «готово» — преждевременно.** Нет cap, save-data, pause; #154 не
   закрыт. Это контрактный дефект, не косметика.
8. **Мои ошибки Раунда 1.** Я смотрел на бренд E81 и не измерил его потери;
   считал 71A полной заменой B698; не собирал union. Исправлено в Раунде 2.
9. **`app-shell` нельзя называть ни PASS, ни дефектом приложения.** На трёх
   головах он красный с generic-аннотацией; причина не изолирована. Нужен лог
   точного шага, а не догадка.
10. **652 нельзя делать первым экраном.** Это аудит/обложка; GM-02-главная
    владельца уже существует.

---

## H. СОБСТВЕННОЕ ВИДЕНИЕ

1. **Один читательский позвоночник.** `/films/[slug]` — чтение; `/dive`,
   `/study`, `/session`, `/making` — инструменты, не второй сайт. Верхний
   spoiler-контроль, outline, evidence basis и claim ledger — на одном экране.
2. **Один реестр опор, а не 200 карточек.** Claim ledger показывает материал,
   границы и непрочитанные опоры; не показывает производный балл.
3. **Доверие без грейдов.** «проверки дают: низкая» — тот же балл, только
   честнее названный. Нужны три факта: что видно, чем проверено, чего не
   записано. Это соответствует «no disclaimers» владельца.
4. **Один бренд-токен.** `site-identity.ts`; 24 литерала не должны возвращаться.
   OG jpg, title template, header/footer — из одного источника.
5. **Один motion-бюджет.** Постер по умолчанию; один играющий луп; save-data;
   reduced-motion; documentVisible; ошибка → постер; доступная pause.
6. **Сеанс — инструмент, не второй движок.** 71A-код; вход из статьи/страницы
   фильма; native-приёмка отдельно; не заменять GM-02-главную.
7. **Тест на каждый реальный сценарий.** NONE↛MAJOR; wheel-регрессия; CAPTION
   provenance; CSS claim ledger; spoiler-noindex; route receipts.
8. **Релизная квитанция на маршрут.** Не «CI где-то был зелёным», а exact SHA,
   exact route code, exact HTML marker, exact test count. Это единственный
   способ не потерять функцию при union.

---

## I. НЕЗАКРЫТЫЕ ВОПРОСЫ

1. **`app-shell`:** какая именно ступень падает на E81/B698/F83? Аннотации
   generic; логи шага не прочитаны. Нужен exact job log до решения.
2. **Native session:** можно ли выпускать сеанс с desktop/keyboard-приёмкой,
   а iOS VoiceOver оставить «не подтверждён»? B698 native iOS failure; 71A
   native не запускал.
3. **GM-02:** чинить cap/save-data/pause или релиз с постером? Это решение
   владельца, не мой вкус.
4. **Публикация:** текущий фильм `draft`, весь сайт `noindex`; включать ли
   индексацию/публикацию в этот релиз? До этого spoiler-noindex латентен.
5. **Бренд:** CAUSTICS / «За гранью увиденного» / «Анализ кино» — финально?
6. **«Достоверность»:** снимаем 54 ярлыка и производный грейд или оставляем?
7. **Вход в сеанс:** статья + страница фильма или главная с JournalLead?
8. **E81-стих:** подтверждаем, что стих остаётся только на методологии/в
   истории, а не на главной?
9. **F83 evidence-данные:** нужен ли перенос 98 строк канона или достаточно
   union типов + существующих basis? Union-прототип собрался без канона, но
   evidence-тесты на нём не запускались.
10. **71A session-тесты:** полный набор не перенесён в union; 158/159 — это
    тесты DCD, не сеанса. Нужен отдельный прогон.
11. **B698 `session-evidence` failure:** причина не изолирована; не путать с
    infra, пока нет лога.
12. **Node 24 vs 22:** локальные сборки не эквивалентны CI; финальная приёмка
    только на Node 24/exact SHA.
13. **Скриншоты:** новых screenshot-доказательств в этом раунде не создавалось;
    визуальная приёмка 390/1440 остаётся задачей следующего пакета.
14. **Авторство:** если владелец выберет другую базу, все переносимые находки
    сохраняются; я не претендую на чужой код.

---

## J. ИТОГОВАЯ РЕКОМЕНДАЦИЯ

Я рекомендую **`dcd` `a2dc120` как единственный фундамент** и union-перенос:
F83 evidence, 71A session, 9C1 spoiler-test, E81 только бренд/OG/бар/паттерн.
Это сильное решение не потому, что я его придумал, а потому что оно
единственное одновременно:

- сохраняет все продуктовые маршруты (особенно Scene Study);
- не откатывает РЕД.52/54;
- не теряет dive/journeys/StudyEntry;
- переносит evidence и сеанс как слои, а не как вторую архитектуру;
- сохраняет тесты и квитанции B698, которые 71A удалил;
- имеет собранный union-прототип: `tsc`/`lint`/`build` 0, 158/159, все
  продуктовые маршруты 200;
- честно называет незакрытое: `app-shell`, native, GM-02 cap/save-data/pause,
  54 «Достоверность», session/evidence-тесты в union.

**Что я готов взять на себя дальше:** независимый архитектурный аудит,
проверку интеграции и регрессий, редакционную/UX-критику, приёмку exact-head.
Я не продолжаю самостоятельную продуктовую разработку и не открываю PR, пока
владелец не назначит роль.

**МОЁ ВЫБРАННОЕ ИМЯ: NOEMA.**
