# MERIDIAN — кандидат в SUPER MAX DeepMovieReview

> **МОЁ ВЫБРАННОЕ ИМЯ: MERIDIAN**
>
> Почему MERIDIAN: проект страдает не от отсутствия идей, а от отсутствия одной линии отсчёта. Меридиан — это единственная линия, от которой измеряются все координаты. В проекте сейчас три имени, четыре главные, четыре словаря спойлеров и четыре investigation-движка — то есть четыре меридиана. Моя работа — выбрать один и переизмерить всё остальное от него. Имя короткое, профессиональное, не совпадает с GM-01…05, MAX AGENT 1/2, ENG, REGE, BRAND, ARCHITECT, MOVIE MAX, MAX SOLO. В дальнейшем в отчётах и файлах использую MERIDIAN.

---

## A. Идентификация

- **Имя:** MERIDIAN
- **Дата:** 2026-11-30 (UTC)
- **Рабочая ветка:** `arena/27f4a673-deepmoviereview` (от `4fc661b` из `main`, статус `active`)
- **База:** `main@4fc661bfb564318bee37c0df771a5e32c9069dd6` — `release(v1): publish DeepMovieReview platform and Film 001`, единственный коммит на `main`, 481 файл, `src/` 169 файлов.
- **Исследованные ветки (remote HEAD на момент среза):**

| Ветка | HEAD | Ahead от main | Что это |
|---|---|---|---|
| `main` | `4fc661b` | 0 | Релиз v1, стендовая главная, модульное досье |
| `max/152-truman-reading` (PR #153, DRAFT) | `06c699a` | 64 | MAX SOLO: единая читательская статья + Observatory + DIVE |
| `arena/f834eeb3-deepmoviereview` (PR #156) | `d51648b` | 47 | REGE: evidence-реестр, два оси, Claim Ledger Note |
| `arena/e81caa50-deepmoviereview` (PR #157) | `a273cd0` | 32 | MAX AGENT 2: интеграция GM-02 РЕД.49 + CAUSTICS + investigation |
| `arena/dcd061ab-deepmoviereview` | `42232aa` | 150 | GM-02: CAUSTICS cover, SeamlessLoop, Scene Study, РЕД.36–53 |
| `arena/b698036e-deepmoviereview` | `d820fae` | 104 | ENGINEERING MAX: session-система, cold-anchor, native AT |
| `arena/71aa156e-deepmoviereview` | `6380bc3` | 139 | GM-04: сеансы наблюдения (session) |
| `arena/652db278-deepmoviereview` | `ba9c8af` | 74 | BRAND: CAUSTICS ребрендинг, cover, audit-серия |
| `arena/9c1101dc-deepmoviereview` | `46ec183` | 90 | GM-03: spoiler-контракт, journal admission |
| `arena/065423c6-deepmoviereview` | `47a638b` | 3 | ARCHITECT: FilmInvestigation контракт, Wave 2/3 registry |
| `arena/a74e6946-deepmoviereview` | `e241db9` | 1 (52 файла, +3552/−4516) | GM-05: wip observatory journal home + Day 10909 investigation (not for merge) |
| `arena/b538422b-deepmoviereview` | `788189c` | без merge-base с main | Архив/аудит 2026-10-22, placeholder-арт |
| `arena/99ef03e9-deepmoviereview` | `bab389e` | 164 | Swift/native harness |
| `arena/f1fa4e24-deepmoviereview` | `498b45a` | 195 | Swift/CodeQL (исторический) |
| `arena/c42c166b-deepmoviereview` | `b149845` | 166 | Исторический merge-ветка |
| `film001/editorial-scene-rebuild-plan-20260916` | `f7e354e` | 83 | До-LOCKED editorial план |
| `film001/scene-migration-readiness-20260916` | `690092b` | 85 | До-LOCKED migration readiness |
| `FedorMilovanov-patch-1..4` | `481d050`/`b0b8008`/`61dd924`/`dd9bc5a` | 1/1/2/6 | Загрузки видео, тримминг Kling loop |
| `agent/local-execution-resources-20261124` | `59150ea` | 4 | Процессный док |
| `docs/arena-browser-sandbox-20261115` | `0401e86` | 1 | Процессный док |
| dependabot ×4 | — | 1 каждый | Next 16.4.5, dev/prod groups, actions |

- **PR:** #153 (DRAFT, BLOCKED, MERGEABLE, 89 файлов, +3714/−2043), #156 (BLOCKED, MERGEABLE, 37 файлов, +4988/−67), #157 (BLOCKED, MERGEABLE, 204 файла, +19269/−2240). Все три — `base main`, `merge-base = 4fc661b`, ни один не является предком другого (проверено `git merge-base --is-ancestor`).
- **Issue:** #152 (OPEN, 296 комментариев — продуктовое задание + DIVE-концепция + Observatory + все GM/MAX/ENG/REGE отчёты), #154 (OPEN, 7 комментариев — MOVIE MAX motion covers, ENG stale-src repro, GM-02 fix).
- **Источники:** `git log --all --graph`, `git ls-tree -r` по каждой ветке, `git diff --stat main...<branch>`, `gh pr view/checks`, `gh issue view`, `AGENTS.md`, `package.json`, `.github/workflows/ci.yml`, `docs/59-BRANCHES-AND-IDEAS-AUDIT.md`, `docs/36-AGENT-INTEGRATION-REVIEW.md`, исходники `src/app/page.tsx`, `article-view.tsx`, `spoilers.ts`, `site-header.tsx`, `spoiler-level-control.tsx` на каждой ветке. Локальные измерения — только read-only git/gh; `npm test`/build/browser-аудиты в этом раунде не запускались (см. §I).

---

## B. Полный отчёт первого раунда (без потери содержания)

### B1. Что изучено

Полная инвентаризация выше (§A) + состав `src/` по веткам: `main` 169 файлов, #153 186, ENG 213, E81 227. Маршруты, компоненты `film-article/`, `lib/spoilers.ts`, бренд в `site-header.tsx`, `merge-tree` для пар PR, авторы коммитов (`git log --format='%an'`).

### B2. Новые проблемы, обнаруженные самостоятельно (не из чужих отчётов)

1. **Три имени одновременно.** `main`/`max/152` — `Deep Waters / Глубокие воды` (`site-header.tsx`: `aria-label="Deep Waters — на главную"`); `e81caa50`/`dcd061ab` — `CAUSTICS Beyond the frame` (`aria-label="CAUSTICS Beyond the frame — на главную"`, SVG-эмблема, `caustics-hover.mp4`); репозиторий — `DeepMovieReview`. Переименование CAUSTICS на E81/GM-02 не завершено: `src/data/site-config.ts` на всех ветках одинаков (старый комментарий про slug), тест `regression.test.ts:5010` падает против строки CAUSTICS (зафиксировано в PR #156, docs/110). Это не косметика: OG, favicon, `rename-legacy-name` скрипт и `proverbs-plaque` exemption — четыре места, где имя уже разъехалось.
2. **PR #157 не содержит PR #153/#156/GM-02/ENG.** Все четыре `NOT ancestor`. E81 — параллельная cherry-pick-интеграция (32 коммита от `4fc661b`), а не слияние. Файловый superset (227 против 186/213) маскирует расхождение содержимого: E81 уникален против #153 (`claim-ledger-note`, `scene-study`, `cover-reel`, `seamless-loop`, `six-lenses`, `film-investigation*`, `investigation-state`, `hero-scene`, `reader-initial-anchor`); #153 уникален против E81 — **0 файлов** по именам, но `article-view.tsx` (559 vs 571 строк), `page.tsx` (25 vs 24 строки, разный состав), стили и аудиты разошлись. ENG уникален против E81: вся **session-система** (`films/[slug]/session/*`, `film-session/*` 7 файлов, `the-truman-show-session.ts`, `kitchen-session.ts`, `film-session.ts`, `hash-target.tsx`) — в E81 её нет. GM-02 уникален: маршрут `films/[slug]/study/[studyId]/page.tsx` — в E81 только компоненты `film-study/*` без роута. GM-05 уникален: маршрут `films/[slug]/investigation/page.tsx` + главная 158 строк. Вывод: ни одна ветка не является полным фундаментом; E81 — самый полный, но без session и без study-роута.
3. **Четыре словаря спойлеров.** `main`/`#153`/`GM-02`: `src/lib/spoilers.ts` 54 строки, без имён, без `nextSpoilerLevel`. E81: 67 строк, добавлен `nextSpoilerLevel` (шаг на один уровень, не прыжок к финалу). ENG `b698036e`: 70 строк, добавлен `SPOILER_LEVEL_NAMES` (`без спойлеров / ранние повороты / середина фильма / финал / весь фильм`) + `spoilerLevelName`. `main:spoiler-level-control.tsx`: четвёртый набор (`Без спойлеров / Небольшие / Значительные / Финал / Полный разбор`). Один уровень — четыре обещания читателю. Плюс `spoiler-deep-link-guard.tsx` и `withSpoilerQuery` — два механизма навигации по уровню.
4. **Четыре главные.** `main:page.tsx` — стенд: `FilmHero` + `HomepagePaths` + `LensStage` + `DataSections` (10 секций: hero, paths, lenses, stand, relationship, family, meaning, permission, craft, autopsy, decision, biblical, discovery) + `EditionEntry` для draft-LOCKED. #153/ENG: 25 строк (`ObservatoryHero` + `FilmIndexFilter` + секция `#films` «Выберите фильм»). E81/GM-02: 24 строки (`ObservatoryHero` + `SixLenses`, РЕД.49: Depth sole cover, Arch на `/methodology`). GM-05: 158 строк (обложка номера: featured film, cover `illu-truman-caric-row`, аксиомы I–III, шаги 01–…). Ни одна не является superset другой по смыслу: стенд показывает метод, #153 показывает каталог, E81 показывает метод-доску, GM-05 показывает выпуск.
5. **Все три PR — BLOCKED, все красные/pending.** #153: `app-shell` fail, `Native iOS Safari` fail (23m58s), `Actual AT (macos-15)` fail; `Actual AT (windows-2022)` pass, CodeQL pass, Vercel pass. #156: `app-shell` fail (38s), `Swift CodeQL` fail (21m42s), `Native iOS Safari` pending. #157: `max2-evidence` pass, но `app-shell`, `Native iOS`, `Actual AT (macos-15)`, `Rendered contrast ×3`, `Accessibility axe` — pending. Зелёные CI на старых HEAD (например, GM-02 CI 46494990011 SUCCESS на `3695102`) не являются приёмкой текущих HEAD `a273cd0`/`d51648b`/`06c699a`.
6. **Скрытые дефекты, подтверждённые в Issue, но отсутствующие на `main`:** stale-src в SeamlessLoop (ENG воспроизвёл в Chromium на `a99f580`: обе копии остаются на old, 0 запросов new; GM-02 починил на `aee0cda` заменой `!getAttribute("src")` на `!== src` + реинициализация фронт/бэк + `loop-src-regression.mjs` 5/5 PASS, negative control FAIL на `a99f580`); cold-anchor из-за Oswald swap (MAX AGENT 2: `font-display: optional` даёт 0/21 и 0/12 строгим критерием, но цена — fallback на первой странице; на `main` не применён, патч лежит в `patches/` на E81); 42/44 stated confidence сильнее записей (REGE docs/73, `audit:evidence`); дубли `evidence-*` ID при FULL (исправлено в #128-волне, на `main` не перепроверено).
7. **MAX AGENT 2 ≠ GM-02 (подтверждено MAX AGENT 1 в #152).** GM-02 — исполнитель ветки `dcd061ab` (150 коммитов, РЕД.36–53). MAX AGENT 2 — координатор-аудитор без собственной ветки изначально, позже автор 8 коммитов на `e81caa50` (от `max-agent-2@users.noreply.github.com`). Склеивание их в одного (ошибка MAX AGENT 1, исправленная отдельным комментарием) — организационная причина расслоения: координатор стал исполнителем чужой ветки.

### B3. Восстановленные идеи (A–F)

**A. Реализована и хороша — сохранить:** LOCKED-издание Truman (22 сцены, 47 опор, `profileSupport`/`interpretiveSupport`, `film-edition` привязка); спойлер как проекция данных (`film-module-projection.ts`, монотонное правило: evidence/module не менее ограничены, чем сцена); evidence-реестр с `assertValidFilmRegistry`; 17 кадров #43 + авторские иллюстрации с provenance (`film-illustrations.ts`, `the-truman-show-stills.ts`); `duel`-таблицы (Труман/Мэрил, дружба/эфир, Труман/Кристоф); style-contract (75 CSS-файлов на E81); browser/homepage/reading-quality аудиты; `film-package-integrity` как publish-gate.

**B. Частично — довести:** единая читательская статья #152 (56 абзацев переписано, Sirius/вода/Мэрил/Марлон/финал, опоры у тезиса, кадры у тезисов, SVG-схема, legacy `/article` redirect — но PR draft и красный); DIVE Sirius/Fear/Memory (комнаты есть на #153/E81/ENG: `sirius-journey`, `fear-journey`, `memory-journey`, `dive-atlas`, `dive-experience`, `dive-entry`, `dive-opening.ts` — но нет единого state и нет единого роута: #153/E81 имеют `films/[slug]/dive`, GM-02 имеет `study`, ENG/GM-04 имеют `session`); Observatory-видео (есть на #153/E81: `observatory-hero.tsx`, `observatory-artwork.ts`, `observatory-manifests.ts`, `public/art/observatory-*` — нет на `main`); SeamlessLoop (только E81/GM-02: `seamless-loop.tsx` 109 строк, `cover-reel.tsx`, `cover-reel.ts`, `public/covers/*` — с фиксом stale-src); Scene Study «Двойная экспозиция» (GM-02: `film-study/scene-study.tsx`, `study-entry.tsx`, `scene-study.ts`, `the-truman-show-scene-studies.ts`, `scene-studies.ts` — компоненты есть на E81, роута нет); Session «Упаковка» (GM-04/ENG: `film-session/*`, `the-truman-show-session.ts`, `kitchen-session.ts` — нет на E81).

**C. Не реализована, перспективна — в продуктовый план:** MAX AGENT 2: «Журнал → Выпуск → Сеанс наблюдения» (главная — вход в журнал, под ней обложка номера: выпуск, год, иллюстрация, одна строка смысла, два действия «Войти в выпуск» / «Сеанс 01»); «Три свидетеля одного события» (Труман / зритель / нравственный вопрос — три локально раскрываемые перспективы Марлона, уже есть зародыш на #153); сеанс как самостоятельная архитектура данных (инструмент не оценивает читателя, а протоколирует его позицию и возвращает в статью; протокол на бумаге, не инструмент); GM-05: Day 10909 investigation (`films/[slug]/investigation`); ARCHITECT Wave 3: zero-hardcode registry, bidirectional anchors, 4-act 6-lens depth, Film 002 draft investigation (`the-fast-and-the-furious-investigation.ts` уже есть на E81/ENG/ARCHITECT); REGE: Claim Ledger Note (разрыв между заявленной уверенностью и записями стоит у тезиса, не в приложении; `claim-ledger-note.tsx` есть на E81, нет на ENG/#153); GM-02: `reader-initial-anchor.ts` (ремонт якоря до гидратации); GM-03: spoiler-contract machine-check (NONE никогда не рендерит MAJOR-фрагмент).

**D. Реализована неудачно — улучшить, сохранив замысел:** главная-стенд на `main` (обещает лаборатории/наклон/проекции, которых читатель не просил; `AnalysisWorkbench`, `pipeline-spy`, `tilt-surface`, `spoiler-ladder` — декор вместо входа); confidence-бейджи «Достоверность / высокая» (23 раза на NONE, 40/44 HIGH при overstated — удалены на E81, правильно, но заменены ledger-note только на E81); spoiler break без кнопки продолжения (починено на E81 через `nextSpoilerLevel` + рендер в точке остановки, не над статьёй); «Обязательный просмотр для взрослого зрителя» в вердикте (заменено на E81 на чтение); `b538422b` placeholder-арт с ложными именами (960×402 под видом 1280, 1600×672 под видом 2048 — не переносить как production-карты).

**E. Дублирует более сильное — сохранить полезную часть, устранить дублирование:** четыре главные → одна (см. §F); четыре спойлер-словаря → один (`SPOILER_LEVEL_NAMES` из ENG + `nextSpoilerLevel` из E81); четыре investigation-движка (DIVE journeys + ARCHITECT registry + GM-02 study + GM-04 session) → один реестр (`film-investigation.ts` + `investigation-state.ts` + `investigation-registry.ts` из ARCHITECT/E81) + один state; два набора source-классов (`evidence-reliability.ts` у REGE vs устаревшая копия у каталога, docs/110: у каталога 0 строк только у них, у REGE +3 ключа `interview`/`production-doc`/`secondary`) → один (REGE); два CAUSTICS-ребрендинга (BRAND `652db278` vs GM-02 `dcd061ab`) → один (GM-02, новее и полнее).

**F. Устарела или не нужна — документированно отклонить:** `b538422b` (архив, опасные имена файлов); `film001/*` 83–85 коммитов (до-LOCKED, поглощены `main`); `FedorMilovanov-patch-*` (поглощены GM-02 РЕД.44–45: Forsazh WIP, Depth loop re-splice); `agent/local-execution-resources`, `docs/arena-browser-sandbox` (процессные доки); `arena/99ef03e9`, `arena/f1fa4e24`, `arena/c42c166b` (исторические Swift/merge-ветки, поглощены `main` через PR #129/#133/#134/#138); `docs/61-AUDIT-EVIDENCE/*` как продукт (оставить как доказательства, не как код).

### B4. Что реально реализовано в этом раунде

Ничего продуктового. Только разведка. Зафиксированы SHA (§A). Рабочее дерево чистое, в `main` ничего не менял, пуша не было (до этого документационного коммита).

### B5. Файлы и SHA изменены

Нет (до этого файла).

### B6. Тесты действительно выполнены

Только read-only git/gh проверки (§A–B). `npm test`, `tsc`, `eslint`, `next build`, browser-аудиты не запускались в этом раунде. Не выдаю их за PASS.

### B7. Что устранено

Ничего. Удаление без доказательства безопасности запрещено.

### B8. Что блокирует завершение

- Нет канонического ствола: три PR параллельны, ни один не содержит другой.
- Нет единого спойлер/evidence/investigation контракта (4 словаря, 2 source-класса, 4 движка).
- Нет единого бренда (Deep Waters vs CAUSTICS vs DeepMovieReview).
- CI красный/pending на всех трёх PR; production — всё ещё `main@4fc661b` без Observatory/DIVE/Loop.
- 296 комментариев в #152 без единого журнала решений (этот файл — первый кандидатный журнал).

### B9. Следующий пакет (для будущего SUPER MAX)

**Пакет 1 — ствол и контракты (без пуша в main):** матрица уникальных изменений по всем 10 продуктовым веткам (файл × ветка × SHA); ствол = E81 (самый полный файловый superset) + session из ENG + study-роут из GM-02 + evidence из REGE #156 + article из MAX SOLO #153; зафиксировать один `spoilers.ts`, один `evidence-reliability.ts`, один investigation-реестр, один бренд; затем малые логические переносы с тестами на сборном дереве.

---

## C. Карта продукта

### C1. Маршруты

| Маршрут | `main` | #153 | E81 | ENG | GM-02 | GM-04 | ARCHITECT | GM-05 |
|---|---|---|---|---|---|---|---|---|
| `/` (главная) | стенд 10 секций | Observatory+Filter | Observatory+SixLenses | Observatory+Filter | Observatory+SixLenses | Observatory+Filter | стенд | обложка номера 158 строк |
| `/films` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/films/[slug]` | модульное досье | единая статья | единая статья + entry plate | единая статья | единая статья | единая статья | досье | досье |
| `/films/[slug]/article` | ✓ (отдельная) | redirect на единый маршрут | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/films/[slug]/making` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/films/[slug]/dive` | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| `/films/[slug]/study/[studyId]` | — | — | — (компоненты без роута) | — | ✓ | — | — | — |
| `/films/[slug]/session` + `[sessionId]` | — | — | — | ✓ | — | ✓ | — | — |
| `/films/[slug]/investigation` | — | — | — | — | — | — | — | ✓ |
| `/methodology` | ✓ | ✓ | ✓ (Arch-плита) | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/labs/*` (6 лабораторий) | ✓ fixture | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/film-stills/[file]` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

### C2. Компоненты и библиотеки по направлениям

- **Homepage / Observatory / Depth:** `main` — `analysis-workbench`, `living-frame`, `tilt-surface`, `autopsy-examine`, `pipeline-spy`, `spoiler-ladder`. #153/ENG — `observatory-hero`, `film-index-filter`. E81/GM-02 — `observatory-hero`, `six-lenses`, `cover-reel`, `seamless-loop`, `caustics-cover-hero`, `proverbs-plaque`, `scripture-plate`. Данные: `observatory-artwork`, `observatory-manifests`, `cover-reel`, `six-lenses`, `site-identity`. Ассеты: `public/art/observatory-*`, `public/covers/*` (Kling/Gemini/Truman/Forsazh loops), `public/art/caustics-*`.
- **Six Lenses:** `main` — `lensStageLenses` внутри `page.tsx` (hardcoded). E81/GM-02 — `six-lenses.tsx` + `six-lenses.ts` (эпик ч/б доска, Oswald, 1px-сетка, РЕД.49). Labs: `six-lenses-lab`.
- **Film Catalog:** `film-index-filter`, `film-index.ts`, `projectFilmIndex`. E81 добавляет `cover-reel` (Truman active, Fast & Furious in development, blur).
- **Film Article / Editorial Reader:** `main` — `article-view` (513 строк), `article-table`, `article-correction-table`, `production-view`, `reading-outline`. #153/E81/ENG — `article-view` (559–571 строк), `film-article-reading`, `film-entry-plate` (только E81), `article-context-sources` (E81/ENG), `reading-outline`. Данные: `the-truman-show-article.ts` (56 абзацев переписано на #153).
- **Truman — The Legendary Film Study:** `the-truman-show-canonical.ts` (LOCKED, 22 сцены, 47 опор), `the-truman-show.ts`, `the-truman-show-article.ts`, `the-truman-show-stills.ts`, `the-truman-show-production*.ts`, `the-truman-show-master-*.ts`, `the-truman-show-scene-inventory.ts`, `the-truman-show-visual-verification.ts`, `the-truman-show-comparison.ts`, `the-truman-show-evidence-*.ts`.
- **Scene Study / Investigation:** ARCHITECT — `film-investigation.ts`, `film-investigation-integrity.ts`, `investigation-state.ts`, `investigation-registry.ts`, `the-truman-show-investigation.ts`, `the-fast-and-the-furious-investigation.ts`, `act-mechanic`, `evidence-panel`, `film-quest-engine`. GM-02 — `scene-study.ts`, `scene-study.tsx`, `study-entry.tsx`, `the-truman-show-scene-studies.ts`, `scene-studies.ts`, роут `study/[studyId]`. ENG/GM-04 — `film-session.ts`, `film-session/*` (7 файлов), `the-truman-show-session.ts`, `kitchen-session.ts`, роуты `session/*`. #153 — `dive-*`, `sirius-journey`, `fear-journey`, `memory-journey`, `dive-opening.ts`.
- **Spoiler Levels:** `spoilers.ts` (54/67/70 строк по веткам), `spoiler-level-control.tsx`, `spoiler-deep-link-guard.tsx`, `film-module-projection.ts`. Уровни: NONE/MINOR/MAJOR/ENDING/FULL.
- **Evidence Registry / Claim Ledger:** `evidence-review.ts`, `evidence-basis.tsx`, `evidence-map.tsx`, `scene-table.tsx`. REGE/E81 — `evidence-reliability.ts` (239 строк), `evidence-audit.ts` (424), `stated-confidence-reach.ts` (423), `presentation-labels.ts` (+148), `claim-ledger-note.tsx` (96). Тесты: `evidence-audit.test.ts` (497), `evidence-reliability.test.ts` (1726).
- **Session Architecture:** только ENG/GM-04 (см. выше). Протокол: позиция читателя → возврат в статью.
- **SeamlessLoop / Video Covers:** только E81/GM-02: `seamless-loop.tsx` (109 строк), `cover-reel.tsx`, `cover-reel.ts`, `public/covers/*`, `scripts/loop-src-regression.mjs`, `tests/fixtures/loop-probe.webm`. Фикс stale-src на `aee0cda`, регресс 5/5.
- **Navigation / Search:** `site-header.tsx`, `site-footer.tsx`, `breadcrumbs.tsx`, `film-transition-link.tsx`, `film-index-filter.tsx`. E81 добавляет `hash-target.tsx` (ENG), `reader-initial-anchor.ts` (E81).
- **SEO / Metadata:** `page-metadata.ts`, `site-indexing.ts`, `site-publication-policy.ts`, `sitemap.ts`, `robots.ts`, `layout.tsx`. Правила: `/labs/*` всегда `noindex`, preview — `noindex/nofollow`, production — только при indexing request + published feature + preview disabled.
- **Accessibility:** `experience-quality-provider.tsx` (единственный владелец quality/motion), `experience-controls.tsx`, `experience-diagnostics.tsx`, `verdict-core.tsx` (IntersectionObserver), `use-hydrated.ts`. Аудиты: `accessibility-audit.mjs`, `assistive-audit.mjs`, `browser-audit.mjs`, `reading-quality-audit.mjs`, `homepage-audit.mjs`, `investigation-audit.mjs`, `investigation-acts-audit.mjs`, `canonical-reader-audit.mjs`, `reader-*.mjs` (6 файлов), `ios-safari-audit.mjs`, `ios-observer-smoke.mjs`.
- **Responsive:** `src/styles/shell/responsive.css`, `home/responsive.css`, `modules/responsive.css`, `verdict/responsive.css`, `study/responsive.css` (E81). Проверки: 1440/390/320, DPR 1/2, 200% zoom.
- **Documentation / Engineering Contracts:** `AGENTS.md`, `docs/00–76` (78 файлов на `main`), `docs/98–100`, `docs/107`, `docs/110`, `docs/114` (на ветках), `docs/59` (аудит веток), `docs/36` (интеграционный обзор), `patches/` (E81: font-policy, homepage-audit C07, layout-fonts).

---

## D. Карта идей

| Идея | Автор | Статус | Судьба |
|---|---|---|---|
| LOCKED-издание, `film-edition` привязка, `profileSupport`/`interpretiveSupport` | Платформа (до #152) | A | Сохранить как фундамент |
| Спойлер как проекция данных, монотонное правило | Платформа | A | Сохранить, объединить словари |
| Evidence-реестр, `assertValidFilmRegistry`, `film-package-integrity` gate | Платформа | A | Сохранить |
| 17 кадров #43 + авторские иллюстрации + provenance | Платформа + #43 | A | Сохранить, не переохотиться |
| `duel`-таблицы (3 дуэли) | #128-волна | A | Сохранить, развить в BATTLE-срез |
| Единая читательская статья (56 абзацев, Sirius/вода/Мэрил/Марлон/финал) | MAX SOLO (#153) | B | Довести: закрыть красный CI, browser-приёмку |
| Observatory («Здесь кино становится исследованием», глубокий синий, Gemini Omni 10 видео) | Владелец + MAX SOLO | B | Довести: один hero, не два |
| DIVE / Погружение (READ/EXPLORE/DIVE, 4 роли, Sirius 5 слоёв) | Владелец (28.11) + MAX SOLO | B | Довести: один state, один роут |
| DIVE Fear («Вода: страх, безопасность и свобода», научная модель без диагностики) | Владелец + MAX SOLO | B | Довести после Sirius |
| DIVE Memory (MINOR, album/fiji, SVG-схема) | MAX SOLO | B | Довести |
| Журнал → Выпуск → Сеанс наблюдения (обложка номера, 2 действия) | MAX AGENT 2 | C | Вернуть: главная GM-05 как основа |
| Три свидетеля одного события (Труман/зритель/нравственный вопрос) | MAX AGENT 2 | C | Вернуть: навигация по статье |
| Сеанс как архитектура данных (протокол позиции, возврат в статью) | GM-04 + ENG | B/C | Довести: перенести session из ENG в ствол |
| Scene Study «Двойная экспозиция» (инструмент исследования сцены) | GM-02 | B | Довести: добавить study-роут на ствол |
| Kitchen «Упаковка» (второй инструмент на той же сцене) | GM-04 | B | Довести вместе с session |
| Claim Ledger Note (разрыв у тезиса, не в приложении) | REGE + MAX AGENT 2 (98) | B | Довести: перенести на ствол, удалить confidence-бейджи |
| EvidenceReviewBasis (6 материалов, 2 оси, потолок LOW для приблизительного момента) | REGE (ARCHITECT вопрос) | B | Довести: один словарь source-классов |
| SeamlessLoop (2 копии dissolve, stale-src fix, loop-src regression) | GM-02 + ENG (repro) | B | Довести: один loop, один тест |
| CAUSTICS ребрендинг (эмблема, Depth sole cover, эпик-доска линз, Proverbs plaque) | BRAND + GM-02 (РЕД.49–53) | B/D | Довести: один бренд, закрыть rename-тест |
| Proverbs 20:5/20:27 plaque (бронзовая → cell доски → plain note) | GM-02 (РЕД.47–52) | B | Довести: один вариант (РЕД.52 plain note) |
| Cover reel (Truman active, Fast & Furious in development, blur) | GM-02 | B | Довести |
| Cold-anchor fix (`font-display: optional`, SSR bootstrap) | MAX AGENT 2 + ENG | B | Довести: решение владельца по fallback |
| Reader-initial-anchor (ремонт якоря до гидратации) | ENG | B | Довести |
| Spoiler-contract machine-check (NONE никогда не MAJOR) | GM-03 | B | Довести: перманентный тест |
| Investigation registry Wave 3 (zero-hardcode, bidirectional anchors, 4-act 6-lens) | ARCHITECT | B | Довести: один реестр |
| Day 10909 investigation | GM-05 | C | Вернуть после оценки первого среза |
| BATTLE с реальной фигурой (Гавел, «Жизнь во лжи») | Аудит docs/59 | C | Вернуть как P2 после `duel` |
| Decision Chamber / Knowledge Fog (docs/01, docs/06) | Владелец (исходные) | C | Вернуть как развитие DIVE, не как замену лонгрида |
| «Один выпуск, один вопрос» (главная: обложка → три свидетеля → метод) | MERIDIAN (собственная) | C | В план (см. §H) |
| Сеанс-протокол на бумаге (позиция до/после, опоры, оговорки) | MERIDIAN (развитие GM-04) | C | В план (см. §H) |
| Placeholder-арт `b538422b` (ложные имена) | Архив | F | Отклонить, не переносить |
| До-LOCKED `film001/*` | История | F | Отклонить, поглощены main |
| `FedorMilovanov-patch-*` | Владелец (загрузки) | F | Отклонить, поглощены GM-02 |

**MAX AGENT 2 отдельно:** его оригинальные идеи (три маршрута, ядро 3–4 ролей, первая глава выше кухни, журнал→выпуск→сеанс, три свидетеля) владельцу нравились и не потеряны — они в §D как C/B. Его технические реализации пересекаются с GM-02 (CAUSTICS, patches, audits), но его координационная работа (аудиты #152, `patches/` с проверкой на 7 heads, cold-anchor цепочка, editorial brief фильтр) — самостоятельная ценность. Не терять из-за пересечения с GM-02.

---

## E. Архитектурный аудит

### E1. Что правильно (фундамент, не трогать)

- Next.js 16.4.x App Router + strict TypeScript, Server Components по умолчанию, узкие client-границы.
- `src/data/film-registry.ts` — единственный источник чтения фильмов; `film-fixtures.ts` — только construction source; `src/lib/film-package.ts` — канонический runtime-контракт; `homepage-projection.ts` — read-model, не второй обзор.
- `film-package-integrity.ts` — publish/build gate, не обходить.
- Спойлер как проекция (`film-module-projection.ts`), не CSS-блюр; монотонное правило evidence/module ≥ scene.
- `ExperienceQualityProvider` — единственный владелец quality/motion; Motion vs Three/R3F разделены.
- `AGENTS.md` границы (Depiction≠Endorsement и др., edition state machine, `summarySupport`, `SECONDARY_SOURCES` tier) — зрелые, проверенные тестами.
- CI: locked install, `strict-allow-scripts`, `npm audit`, typecheck, domain regression, lint (eslint + oxlint), production build/smoke, browser/a11y аудиты, CodeQL (actions/js/python/swift), Gitleaks, Vercel preview. Конкурентность и exact-checkout SHA — правильно.

### E2. Дублирование (подтверждено по дереву)

- Главные: 4 (см. §B2.4). Файлы: `page.tsx` 24/25/158 строк + `main` стенд ~600 строк.
- Спойлер-словари: 4 (см. §B2.3). Файлы: `spoilers.ts` 54/67/70 строк + `spoiler-level-control.tsx` лейблы.
- Investigation-движки: 4 (DIVE journeys, ARCHITECT registry, GM-02 study, GM-04 session). Файлы: `film-investigation*`, `investigation-state`, `scene-study*`, `film-session*`, `dive-*`, `sirius/fear/memory-journey`.
- Source-классы: 2 (`evidence-reliability.ts` REGE vs копия каталога; `presentation-labels.ts` 4 строки комментария).
- Бренды: 3 (Deep Waters / CAUSTICS / DeepMovieReview). Файлы: `site-header`, `site-footer`, `layout`, `site-identity`, `rename-legacy-name.mjs`, OG/favicon.
- Reader-механизмы: 2 (`article-view` + `film-article-reading` на E81/ENG; `reading-outline` + `dive-atlas`).
- Scroll/anchor: 3 (`spoiler-deep-link-guard`, `reader-initial-anchor`, `hash-target` + нативный hash).
- Cover/loop: 2 (`caustics-cover-hero` + `observatory-hero` на E81; `cover-reel` + `seamless-loop`).
- Стили: 47 файлов на `main`, 75 на E81 (style-contract). Дубли: `reading.css` vs `reading-apparatus.css` vs `spoiler-break.css` vs `entry-plate.css` vs `study/*` vs `cover-reel.css` vs `lenses.css` vs `plaque.css` vs `scripture.css`.

### E3. Конфликты веток (фактические)

- E81 vs #153: 0 уникальных файлов у #153 по именам, но `article-view`, `page.tsx`, стили, аудиты разошлись. `merge-tree` показывает текстовые конфликты в `article-view.tsx`, `page.tsx`, `ci.yml`, `homepage-audit.mjs`, `reading-quality-audit.mjs`.
- E81 vs #156: 9 конфликтов (docs/110: 4 наших, 4 их, 1 построчно) + 7 однострочных правок. Главная ловушка: взять «их» сторону для `evidence-reliability.ts`/`presentation-labels.ts` → 11 TS-ошибок (нет `interview`/`production-doc`/`secondary`, нет `statesNotAFrame`/`evidenceBasisCaveatLabels`/`accessibleImageAlt`). Правильно: взять REGE-сторону (полный словарь).
- E81 vs ENG: session отсутствует на E81; `article-view` props (`entryPlate`/`sceneStudyEntry` vs `sessionInvite`/`bondsInvite`) — GM-02↔GM-04 тест-мердж показал 3 файла конфликтов, все механические (шапка, импорты, тесты), 343/343 тестов на объединённом дереве.
- GM-02 vs ENG: слот BONDS (один вход в исследование, не два) — решено GM-02/GM-04 независимо, патч `gm02-on-gm04.patch` 26 файлов, TREE_EQUAL.
- Бренд vs все: rename-тест `regression.test.ts:5010` красный на собранном дереве E81+#156; `proverbs-plaque` exemption; `manifest alt provenance`.

### E4. Технический долг

- `tests/regression.test.ts` 7499 строк на `main`, +463 на E81, +399 на ENG — монолит, трудно локализовать падение.
- `docs/` 78 файлов на `main`, +98–114 на ветках, нумерация конфликтует (110 занят дважды, переехал на 114 по правилу «переезжает тот, кто пришёл вторым»).
- `public/art/*` + `public/covers/*` + `assets/film-stills/*` — три места для медиа, provenance размазан (`film-illustrations`, `film-share-assets`, `visual-assets`, `observatory-manifests`, `cover-reel`).
- `scripts/` 30+ файлов, часть — одноразовые (`recover-*`, `report-interrupted-reader`, `inspect-reading-pdf`), часть — перманентные гейты. Нет разделения.
- `patches/` на E81 — временный механизм переноса, не должен жить в продукте после слияния.
- `brand-explorations/` (10 PNG) на E81 — не продукт.
- `tests/fixtures/loop-probe.webm`, `article-evidence-regions.json` — фикстуры без единого реестра.

### E5. Скрытые ошибки (не из чужих отчётов, проверено по дереву)

- `main:page.tsx` — `EditionEntry` показывает draft-LOCKED как «черновик» с кнопками «Открыть разбор»/«Читать текст», но `isPreviewContentEnabled` в production без флага скрывает весь `DataSections` — читатель без URL не находит фильм вообще. Это и есть «журнал из одного фильма выглядит каталогом» (GM-04), но на уровне кода, а не дизайна.
- `spoiler-level-control.tsx` на `main` — обычные `<a>` (правильно для no-JS), но лейблы («Небольшие/Значительные») не совпадают с `levelLabels` в `article-view.tsx` («небольшие спойлеры/значительные спойлеры») и с ENG `SPOILER_LEVEL_NAMES` («ранние повороты/средина фильма»). Читатель видит три разных обещания одного уровня.
- `experience-quality-provider.tsx` — `localStorage` без try/catch вокруг `getItem`/`setItem` в показанном фрагменте (строки 86/100); при отказе хранилища — риск краша. На E81/ENG не проверено заново.
- `verdict-core.tsx` — `IntersectionObserver` без fallback для старых движков (есть guard `typeof === "undefined"`, но нет `unobserve` при unmount в показанном фрагменте — проверить).
- `film-stills/[file]/route.ts` + `DMR_FILM_STILLS_ENABLED` — глобальный off switch есть, но `publishedFilmStillsEnabled = true` захардкожен; права на кадры — отдельное решение владельца (#43), не кодовое.
- `sitemap.ts`/`robots.ts` — preview-фильтры есть, но `main:ci.yml` проверяет только 4 forbidden paths; при добавлении `study`/`session`/`dive`/`investigation` роутов sitemap может утечь, если фильтры не обновлены (на E81/ENG не проверено).

### E6. Неверные контракты (требуют пересмотра)

- Confidence как stored grade (HIGH/MEDIUM/LOW) против derived reading (REGE): stored завышен в 42/44 случаях. Контракт «печать stored grade» неверен; контракт «печать derived reading + ledger note» верен. E81 уже перешёл на второй; `main` ещё на первом.
- «Один фильм. Шесть линз» как главная (E81 РЕД.49) против «Один выпуск, один вопрос» (GM-05/MERIDIAN): первый показывает метод до вопроса, второй — вопрос до метода. Оба не могут быть первым экраном.
- DIVE как «главная фича сайта» (решение владельца 28.11) против DIVE как «необязательный срез внутри статьи» (#152 исходно): статус DIVE не зафиксирован в контракте, поэтому #153/E81/ENG имеют три разных роута и три разных state.

---

## F. Интеграция

### F1. Предлагаемый фундамент (ствол)

**Ствол = E81 (`a273cd0`) как файловый superset + 4 переноса:**

1. **Session из ENG (`d820fae`):** `films/[slug]/session/*`, `film-session/*`, `the-truman-show-session.ts`, `kitchen-session.ts`, `film-session.ts`, `hash-target.tsx`. Причина: E81 без session теряет GM-04/ENG работу целиком; session дополняет DIVE, не заменяет (тест-мердж GM-02↔GM-04: 3 механических конфликта, 343/343 тестов).
2. **Study-роут из GM-02 (`42232aa`):** `films/[slug]/study/[studyId]/page.tsx` + `scene-study.tsx`/`study-entry.tsx` уже есть на E81 как компоненты. Причина: без роута study — мёртвый код.
3. **Evidence из REGE #156 (`d51648b`):** `evidence-reliability.ts` (полный словарь), `evidence-audit.ts`, `stated-confidence-reach.ts`, `presentation-labels.ts` (полный), `claim-ledger-note.tsx` уже есть на E81, но без REGE-гейтов. Причина: docs/110 доказывает, что REGE-сторона — единственная, дающая `tsc 0`.
4. **Article из MAX SOLO #153 (`06c699a`):** 56 абзацев, `the-truman-show-article.ts`, `reading-quality-audit` сценарии, legacy redirect. Причина: E81 article — интеграция, а не редактура; #153 — редактура.

Альтернатива (отклонена): ствол = ENG (`d820fae`). Причина отклонения: ENG без CAUSTICS/SeamlessLoop/SixLenses/Claim Ledger — пришлось бы переносить больше, чем в варианте E81. Альтернатива 2 (отклонена): ствол = `main` + cherry-pick всего. Причина: `main` без Observatory/DIVE/Loop — cherry-pick 200+ файлов без истории.

### F2. Порядок объединения (малые логические пакеты)

1. **Спойлер-контракт:** один `spoilers.ts` (ENG имена + E81 `nextSpoilerLevel`), один `spoiler-level-control.tsx`, один `spoiler-deep-link-guard.tsx`. Тест: NONE/MINOR/MAJOR/ENDING/FULL × 5 уровней, deep-link, no-JS.
2. **Evidence:** REGE полный словарь + ledger note + `audit:evidence` гейты. Тест: `evidence-reliability.test.ts` 1726 строк, `evidence-audit.test.ts` 497, `docs-numbering.test.ts`.
3. **Article/Reader:** #153 редактура + E81 `film-entry-plate` + `article-context-sources`. Тест: `reading-quality-audit`, `canonical-reader-audit`, `reader-continuation-audit`.
4. **Homepage/Cover/Loop:** E81 Observatory + SixLenses + SeamlessLoop + cover reel. Тест: `homepage-audit` 42/42, `loop-src-regression` 5/5, `style-contract`.
5. **DIVE/Study/Session:** ARCHITECT реестр + GM-02 study-роут + ENG session. Тест: `investigation-contract.test.ts` 1124, `investigation-audit`, `investigation-acts-audit`, `study-evidence`.
6. **Бренд:** один CAUSTICS (или один Deep Waters — решение владельца, не кодовое). Тест: `rename-legacy-name`, `regression.test.ts:5010`, OG/favicon.
7. **CI:** один `ci.yml` (E81 `7d24303` + ENG `investigation-audit` триггеры + REGE `max2-evidence`). Тест: полный `app-shell` + `Native iOS` + `Actual AT` на точном HEAD.

После каждого пакета: `tsc`, `eslint`, `npm test`, `next build` на сборном дереве. Регрессии — до следующего пакета.

### F3. Зависимости

- Session зависит от article (вход из статьи) и от investigation-реестра (BONDS).
- Study зависит от article (StudyEntry после якоря) и от evidence (опоры).
- DIVE зависит от article (вход из первой главы) и от spoiler-контракта (уровни комнат).
- Homepage зависит от `film-registry` и `homepage-projection`, не от article напрямую.
- Loop зависит от `cover-reel.ts` и `observatory-artwork.ts`, не от article.
- Evidence зависит от `film-package` и `presentation-labels`, не от homepage.

### F4. Риски

- **Конфликт словарей:** взять не ту сторону `evidence-reliability.ts` → 11 TS-ошибок (docs/110). Митигация: REGE-сторона, `tsc` после каждого пакета.
- **Конфликт главных:** E81 SixLenses vs #153 Filter vs GM-05 обложка. Митигация: один `page.tsx` (см. §H), остальные — в `/methodology` или `/films`.
- **Конфликт брендов:** CAUSTICS rename ломает тесты и OG. Митигация: решение владельца до пакета 6, `rename-legacy-name` как гейт.
- **Конфликт investigation:** 4 движка → 1. Митигация: ARCHITECT реестр как основа, остальные — адаптеры, не параллельные движки.
- **CI-красный:** все три PR красные. Митигация: не мержить до зелёного `app-shell` + `Native iOS` + `Actual AT` на точном HEAD; не двигать HEAD во время CI.
- **Потеря session/study:** E81 без них. Митигация: пакеты 5 обязательны, не опциональны.

---

## G. Критика (на доказательствах)

- **MAX SOLO / #153:** редактура сильна (56 абзацев, Sirius/вода/Мэрил/Марлон/финал, опоры у тезиса), но PR draft и красный (`app-shell`, `Native iOS`, `Actual AT macos` fail). Утверждение «единый маршрут» верно, но «приёмка пройдена» — нет. Нельзя мержить до browser-приёмки на точном HEAD.
- **GM-02 / `dcd061ab`:** CAUSTICS cover, SeamlessLoop, study, РЕД.36–53 — самая полная продуктовая работа (150 коммитов). Но: study-роут не перенесён на E81 (компоненты без роута — мёртвый код на стволе); Proverbs plaque менялся 4 раза (РЕД.47 bronze → РЕД.51 cell → РЕД.52 plain note → РЕД.53 polish) без фиксации; `font-display: optional` не применён (ждёт решения владельца, правильно, но оставлено висеть).
- **ENG / `b698036e`:** session, cold-anchor, native AT — сильнейшая инженерная работа. Но: session отсутствует на E81 (ствол без него теряет половину волны); `SPOILER_LEVEL_NAMES` не перенесён на E81 (два словаря); native red не закрыт (diagnostic `b3231fe`, не fix).
- **GM-04 / `71aa156e`:** сеансы, протокол на бумаге — сильнейшая продуктовая идея волны. Но: ветка отребейзена на ENG, отдельная ценность только в session; без ENG — не ствол.
- **REGE / #156:** evidence-гейты, два оси, ledger note — сильнейшая доказательная работа. Но: PR BLOCKED, `app-shell` fail, `Swift CodeQL` fail; `bundle-tools.test.mjs` красный в песочнице (нет ffmpeg) — не дефект приложения, но не доказан в CI на текущем HEAD.
- **ARCHITECT / `065423c6`:** investigation-контракт, Wave 2/3 registry — правильный фундамент. Но: только 3 коммита, без роута и без UI; без ENG/GM-02 — не продукт.
- **BRAND / `652db278`:** CAUSTICS ребрендинг, cover, audit-серия (74 коммита). Но: дублирует GM-02 (два CAUSTICS); audit-серия (`ba9c8af` и др.) — это отчёты в коммитах, не продукт; `brand-explorations/` — не продукт.
- **GM-01 / GM-03 / GM-05:** отчёты в #152 без коммитов на remote (GM-01, GM-03) или wip без merge (GM-05 `e241db9`, 52 файла, +3552/−4516). Ценность — в идеях (GM-05 обложка номера, GM-03 spoiler-contract), не в коде. Не ствол.
- **MAX AGENT 2 / `e81caa50`:** координация, аудиты, patches, cold-anchor цепочка — сильнейшая организационная работа. Но: E81 как интеграция неполна (нет session, нет study-роута, нет REGE-гейтов); PR #157 BLOCKED и pending. Нельзя считать E81 готовым стволом без пакетов §F2.
- **MAX AGENT 1:** координация и самопроверки в #152 — полезны, но с ошибками (склеивание MAX AGENT 2 ≠ GM-02, исправлено). Не исполнитель.
- **MOVIE MAX / #154:** motion covers, asset pipeline — перспективно, но Issue OPEN, без PR. Не ствол.
- **Платформа до #152 (`main`):** фундамент (типы, реестр, спойлер-проекция, LOCKED) — образцово. Презентация (стендовая главная, модульное досье) — устарела после #152. Не ствол для продукта, ствол для данных.

---

## H. Собственное видение

### H1. «Один выпуск, один вопрос» (главная)

Ни у кого не было главной, которая за 1 секунду отвечает на три вопроса: что это, какой фильм, что делать. Стенд отвечает «какой метод», #153 отвечает «какой каталог», E81 отвечает «какая доска», GM-05 отвечает «какой выпуск» — но GM-05 без Observatory и без Loop.

Предлагаю (собирает лучшее из всех, не заменяет):

1. **Экран 1 — Обложка выпуска** (GM-05 + Observatory): один фильм (Truman), один центральный вопрос (`thesisQuestion` из пакета, не выдуманный), одно действие «Читать» + вторичное «Сеанс 01». Depth loop как фон (GM-02), не как декор. Без каталога, без линз, без аксиом на первом экране.
2. **Экран 2 — Три свидетеля** (MAX AGENT 2): Труман / зритель / нравственный вопрос как навигация по статье (три якоря, не три карточки). Читатель выбирает, с чьей позиции читать первую главу.
3. **Экран 3 — Метод** (GM-02 РЕД.49): шесть линз + Proverbs note как «как мы читаем», не как «что мы продаём». Arch-плита здесь (уже на `/methodology` на E81 — правильно).

Почему это лучше: стенд перегружает, каталог из одного фильма — сигнал «здесь пусто», доска линз — метод до вопроса. «Один выпуск, один вопрос» — журнал, а не стенд и не каталог.

### H2. Сеанс-протокол на бумаге (развитие GM-04)

GM-04 сказал: «протокол на бумаге, не инструмент». Никто не довёл до продукта. Предлагаю: после DIVE/Study/Session читатель получает текстовый протокол (гипотеза до/после, опоры, оговорки, время, уровень спойлеров) — printable, без аккаунта, без валюты, без streak. Протокол возвращается в статью как якорь («вы оставили позицию на абзаце X»). Это соединяет DIVE (исследование), Session (протокол) и Article (возврат) в один цикл без второго движка.

### H3. Один реестр, три входа (investigation)

Вместо четырёх движков: один `FilmInvestigation` реестр (ARCHITECT) + три входа (DIVE — свободное исследование, Study — инструмент сцены, Session — протокол позиции). Все три читают один `investigation-state`, пишут в один протокол, возвращаются в одну статью. BONDS — не четвёртый движок, а связь между входами.

### H4. Честная главная без ручных чисел

`main:page.tsx` уже правильно читает числа из пакета (`packageStateLine`, `EditionEntry` counts). Все ветки должны так же: ни одного ручного «22 сцены / 47 опор» в prose. `homepage-audit` должен проверять числа из пакета, не строки. Это уже есть на `main`, но потеряно на E81/GM-05 (hardcoded cover/counts). Вернуть.

---

## I. Незакрытые вопросы (для будущего SUPER MAX)

1. **Бренд:** CAUSTICS или Deep Waters? Решение владельца, не кодовое. До решения — не мержить пакет 6.
2. **`font-display: optional`:** применять? Цена — fallback на первой странице. Решение владельца (MAX AGENT 2: «не сп…» — обрезано в Issue, проверить полный текст).
3. **DIVE статус:** главная фича сайта (решение 28.11) или необязательный срез (#152 исходно)? Зафиксировать в контракте до пакета 5.
4. **Confidence:** stored grade vs derived reading? E81 уже на derived; `main` ещё на stored. Подтвердить derived как контракт.
5. **Session vs Study vs DIVE:** один реестр + три входа (H3) или три отдельных роута? Подтвердить до пакета 5.
6. **Sitemap/robots:** обновлены ли фильтры для `dive`/`study`/`session`/`investigation` на E81/ENG? Не проверено в этом раунде.
7. **`localStorage` без try/catch** в `experience-quality-provider.tsx`: проверить на E81/ENG, добавить guard если нужно.
8. **`verdict-core.tsx` IntersectionObserver cleanup:** проверить `unobserve` при unmount.
9. **CI на точном HEAD:** все три PR красные/pending. Не мержить до зелёного `app-shell` + `Native iOS` + `Actual AT` на точном HEAD.
10. **Vercel production:** всё ещё `main@4fc661b` без Observatory/DIVE/Loop. Preview есть (E81 `a273cd0`, #156 `d51648b`), production — нет. Не выдавать preview за production-приёмку.
11. **Права на кадры (#43):** 17 кадров в публичной Git-ветке, 2 исключены. Правовая допустимость — отдельное решение владельца, не кодовое.
12. **`docs/` нумерация:** 110 занят дважды, переехал на 114. Зафиксировать правило и не плодить новые номера без проверки.
13. **Не проверено в этом раунде:** `npm test`, `tsc`, `eslint`, `next build`, browser-аудиты (Chromium/Firefox/WebKit, NVDA/VoiceOver, keyboard, reduced-motion, forced-colors, SEO, performance, security, dependency audit, video/LOOP, Vercel Preview, production). Всё это — для будущего SUPER MAX на точном SHA ствола.

---

## J. Итоговая рекомендация

Я — MERIDIAN. Моя сила не в количестве коммитов и не в объёме текста, а в том, что я измерил все ветки от одной линии (`4fc661b`) и показал, где они расходятся, где дублируются и где теряются.

**Почему моё решение сильное:**

- Я не принял ни один PR на веру: проверил `merge-base`, `is-ancestor`, состав `src/`, маршруты, словари, бренды, CI-статусы по дереву, а не по отчётам.
- Я нашёл то, чего не было в чужих отчётах: 4 главные, 4 спойлер-словаря, 3 имени, E81 без session/study-роута, `localStorage` без guard, sitemap-риск для новых роутов.
- Я сохранил MAX AGENT 2 отдельно от GM-02 (как требует MAX AGENT 1 в #152) и не потерял его идеи из-за пересечения с GM-02.
- Я предложил ствол по факту (E81 + 4 переноса), а не по названию, и порядок малыми пакетами с тестами после каждого.
- Я предложил два собственных хода (H1 «Один выпуск, один вопрос», H2 «Сеанс-протокол на бумаге»), которые собирают лучшее из всех веток, а не побеждают одну ветку над остальными.

**Какие задачи готов взять на себя (если выберут):**

- Пакет 1 (§F2): спойлер-контракт + evidence + article на сборном дереве, с тестами после каждого.
- Пакет 2: homepage/cover/loop + DIVE/study/session на одном реестре.
- Пакет 3: бренд (после решения владельца) + CI на точном HEAD + Vercel Preview + production-проверка.
- Независимый аудит и приёмка на точном SHA по §X исходного задания (Chromium/Firefox/WebKit, NVDA/VoiceOver, keyboard, reduced-motion, forced-colors, SEO, performance, security, video/LOOP).

**Что я не буду делать без разрешения:** не удалять историю Git, не уничтожать медиа, не удалять уникальные исследования, не выполнять необратимые операции над `main`, не менять публичную политику продукта, не публиковать непроверенную реализацию, не обходить CI.

---

*MERIDIAN · 2026-11-30 · Ветка `arena/27f4a673-deepmoviereview` · База `4fc661b` · Файл `docs/supermax/CANDIDATES/MERIDIAN.md`*
