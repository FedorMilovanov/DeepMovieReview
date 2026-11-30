# SUPER MAX — единый план, журнал решений и матрица приёмки

> Единственный канонический документ SUPER MAX. Здесь: карта веток, инвентаризация идей,
> архитектурный диагноз, порядок интеграции, целевая архитектура, продуктовое видение,
> матрица приёмки и журнал решений. Отчёты раундов — в конце файла.
>
> **Дата среза:** 2026-11-30 22:30 UTC · **main:** `4fc661b` (release v1, 1 commit) ·
> **рабочая ветка SUPER MAX:** `arena/f9156b61-deepmoviereview` (от `main`).
> **Статус:** ROUND 1 — разведка завершена, слияний не выполнялось, в `main` ничего не менялось, push не выполнялся.

---

## 1. Карта веток (фактические HEAD, проверено `git ls-remote`/`merge-base`)

| # | Исполнитель | Ветка | HEAD | База | Коммитов поверх main | Файлов vs main | PR / CI |
|---|---|---|---|---|---|---|---|
| 1 | MAX SOLO | `max/152-truman-reading` | `06c699a` | `main` | 64 | 89 (+3714/−2043) | PR #153 (draft): app-shell **red** («spoiler controls must precede…», character art), AT macos red (VoiceOver deadline), iOS red (XCUITest timeout); остальное green |
| 2 | ENGINEERING MAX | `arena/b698036e` | `d820fae` | PR #153 → ENG `7fa9c6b` → `d820fae` | 104 | 177 | PR нет; только evidence-чеки |
| 3 | GM-02 | `arena/dcd061ab` | `42232aa` (РЕД.53) | ENG `7fa9c6b` | 150 | 190 | PR нет → **app-shell не запускался ни разу**; только `study-evidence` |
| 4 | GM-04 | `arena/71aa156e` | `6380bc3` | ENG `7fa9c6b` | 139 | 176 | PR нет; `session-evidence` + Vercel |
| 5 | GM-03 | `arena/9c1101dc` | `46ec183` | ENG `93566ac` | 90 | 136 | PR нет |
| 6 | ARCHITECT MAX | `arena/065423c6` | `47a638b` | PR #153 | 3 | 17 | влит в ENG (предок `b698`) |
| 7 | REGE (реестр опор) | `arena/f834eeb3` | `d51648b` | `main` | 47 | 37 (+4988/−67) | PR #156: app-shell red (ранний шаг, ~38 c — advisory `next 16.4.3`/lock), iOS red, Swift CodeQL red |
| 8 | MAX AGENT 2 | `arena/e81caa50` | `a273cd0` | `main` (**ручная копия**, не merge) | 32 | 204 (+19269/−2240) | PR #157: app-shell red, **axe (3 engine) red**, **rendered contrast red ×3**, `max2-evidence` green |
| 9 | MAX AGENT 1 / BRAND | `arena/652db278` | `ba9c8af` | `main` | 74 | 193 (+ `brand-evidence` CI) | PR нет |
| 10 | GM-05 | `arena/a74e6946` | `e241db9` | `main` | 1 | 52 | «not for merge» (архив) |
| 11 | SUPER MAX (прежний) | `arena/d6989fbe` | — | — | — | — | **ветки на remote нет**; только решения в #152 |
| 12 | GM-01 | `arena/c8d5de03` | — | — | — | — | **ветки на remote нет**; только отчёт |

Graph: `main → PR#153 → ENG(…93566ac…7fa9c6b→d820fae)`, от ENG ответвляются GM-02 (от `7fa9c6b`), GM-04 (от `7fa9c6b`), GM-03 (от `93566ac`). REGE, MAX2, BRAND, GM-05 — независимо от `main`.

**Вывод по карте:** читательская вертикаль (статья + DIVE) уже едина по происхождению — её несут PR #153 → ENG → GM-02/GM-04/GM-03. Расслоение идёт по трём осям: (а) оболочка/бренд/главная (GM-02 vs MAX2 vs BRAND vs PR #153), (б) интерактивные исследования (DIVE vs Session vs Study vs Investigation), (в) доказательства (REGE vs все).

---

## 2. Инвентаризация идей и их судьба (A — сохранить, B — довести, C — вернуть в план, D — переделать, E — слить с более сильным решением, F — отклонить с записью)

> Атрибуция — по git-доказательствам (кто автор коммитов/файлов), а не по отчётам. В #152 имя
> «Агент 2» двусмысленно: GM-02 («Агент 2» в конкурсе GM) и MAX AGENT 2 (ветка каталога `e81caa50`).

| Идея | Фактический автор | Где лежит | Судьба | Решение SUPER MAX |
|---|---|---|---|---|
| Observatory-главная (видео-заставка, кит, свет, бронзовая эмблема; «Здесь кино становится исследованием») | MAX SOLO (PR #153, 28.11) | `observatory-hero.tsx`, `observatory-artwork.ts` | **A/D** — владелец затем выбрал CAUSTICS; атмосфера сохранена, носитель заменён | Сохранить «механику» (видео-герой, арт-дирекшн mobile/desktop, motion-gating), носитель — Depth-плита GM-02 |
| Журнал → Выпуск → Сеанс наблюдения (обложка номера вместо пустого каталога) | **GM-04** (`71aa156e`, W01 §3, `journal-lead.tsx`) | GM-04; частично ENG `d820fae` | **B** — реализована как WIP-обложка на главной PR#153-эры; не перенесена на CAUSTICS-обложку | **Вернуть в продукт**: страница фильма = «обложка выпуска» (название, год, одна строка смысла, два действия: «Читать» / «Сеанс 01»); главная CAUSTICS остаётся журналом |
| «Три свидетеля одного события» (Труман / аудитория шоу / зритель фильма; аргумент, сильнейшее возражение, «снять выбор») | **GM-04** | `session-vantage.tsx`, `the-truman-show-session.ts` | **A** — единственный экземпляр, не влит ни в одну ветку кроме ENG `d820fae` | Сохранить как каноническую механику «перспективы»; варианты GM-01 («Герой/Зритель/Аппаратная») и GM-03 (Knowledge Fog 3×4) — **E**: слить в свидетелей GM-04, не плодить третий переключатель |
| Сеанс как архитектура данных (`projectFilmSession`, структурная невозможность утечки до порога, `useSyncExternalStore`, sessionStorage-fail-safe) | **GM-04** | `film-session.ts`, `/session`, `/session/[id]` | **A** | Сделать **общей моделью для всех интерактивов** (см. §5): DIVE-акты, Scene Study и свидетели — «сеансы» с типом механики |
| Система уровней спойлеров (NONE→MINOR→MAJOR→ENDING→FULL; локальные раскрытия; кнопка на обрыве; сохранение места) | MAX SOLO (лестница, локальные раскрытия) + MAX AGENT 2 (кнопка обрыва с **одной ступенью**, `5c38d19`) + GM-03 (негативный контроль «NONE не рендерит MAJOR») + GM-04 (порог из трёх вопросов) | PR #153 / `e81caa50` / `9c1101dc` / `71aa156e` | **A + B** | Один контракт: `src/lib/spoilers.ts` + серверная проекция до рендера + тест-негативный контроль GM-03 на **всех** поверхностях + кнопка обрыва MAX2 + порог GM-04 для сеансов |
| Truman Scene Study «Двойная экспозиция» (`/study/kitchen`: таймлайн, «скамья», 5 моментов, кому адресована речь Мэрил) | **GM-02** (`ffec958`…`c5c23e7`) | GM-02 `dcd061ab`; **в PR #157 маршрут удалён** (компоненты-сироты) | **A + D** — инструмент сильный, но: ниже MAJOR пуст (725 симв. при NONE), минифицированный код, не в CI app-shell | Сохранить как есть по смыслу; довести: NONE-версия с честным «что откроется на MAJOR», стиль кода привести к контракту, включить в app-shell |
| Единая читательская статья (страница фильма = статья; главы по развитию мысли; непрерывное чтение с мобильного; локальные предупреждения; приложение-реестр) | MAX SOLO (PR #153) + редактура SUPER MAX | PR #153 → ENG → GM-02 | **A + B** | Канон. Довести: при NONE «досье» всё ещё тяжёлое (10+ H2) — свернуть в приложение по умолчанию |
| DIVE: SIRIUS / FEAR / MEMORY (комнаты, развилки, гипотезы, проверка) | MAX SOLO (`0f37e7a`…`72ce749`) | PR #153 → ENG → GM-02 | **A/B** — владелец: «основная фича сайта»; но две двери в один SIRIUS (MAX2 З3) | Одна дверь — из главы статьи и с обложки выпуска; DIVE = последовательность сеансов (см. §5) |
| Six-act investigation registry + `FilmQuestEngine` | ARCHITECT + ENG (`f767ff7`) | ENG → GM-02 → PR #157 | **E/D** — второй движок на том же маршруте `/dive` | Не удалять данные (реестр актов ценен), но **один движок**: сеанс GM-04 как контейнер, акты ARCHITECT как данные |
| Knowledge Fog (матрица 3×4 «мог знать / не мог / неясно») | GM-03 | `9c1101dc` | **E** — частично дублирует свидетелей GM-04 | Перенести матрицу как один из «вопросов порога» сеанса SIRIUS; отдельный компонент не вносить |
| JournalDepth (3 карточки метода + честные числа издания на главной) | GM-03 | `9c1101dc` | **E** — GM-02 сделал «Один фильм. Шесть линз» + MAX2 «Depth sole cover» | Сохранить принцип «честные числа из реестра» — добавить в главную CAUSTICS как строку-доказательство (см. §6) |
| FilmObservatoryHero (hero страницы фильма, depth-bar «поверхность → смысл») | GM-03 | `9c1101dc` | **E** — перекрывается «обложкой выпуска» GM-04 + `film-entry-plate` GM-02 | Не вносить как отдельный компонент |
| Каталог/обложки: CoverReel 2.39:1 (Truman + «Форсаж» в разработке), Depth-герой, SeamlessLoop (бесшовный кроссфейд, фикс stale-src) | GM-02 (`91182c5`…`42232aa`) | `dcd061ab` | **A** — одобрено владельцем дословно (РЕД.37–53) | Канон оболочки. Довести: бюджет видео (см. §3.10), Litе/print для scroll-анимации, метаданные |
| Бренд CAUSTICS · «— BEYOND THE FRAME —» · SVG-эмблема с бегущим бликом | GM-02 (эмблема/lockup) + MAX AGENT 2 (директива, `site-identity.ts`, rename-gate) | `dcd061ab`, `e81caa50` | **A** | Один источник имени — `site-identity.ts` (MAX2) + гейт `rename-legacy-name.mjs` (MAX2) |
| Обложка-движение BRAND (3 плиты, реел, затвор, бюджеты; handover-pack 14 файлов 2.2 МБ) | MAX AGENT 1 / BRAND | `652db278` + docs/108 | **F/E** — superseded CoverReel GM-02 (слово владельца 29.11) | Не вносить медиа; сохранить docs/108 как историю и тесты бюджетов как идею для гейта `public/` |
| «Day 10 909» — перекрёстный допрос свидетелей (pre-read, NONE) | GM-05 | `a74e6946` | **C** — «not for merge», нигде не продублирован | Вернуть в продуктовый план как сеанс №3 после SIRIUS и Кухни; код — по слову владельца |
| Доказательства: две оси достоверности (материал × подпись), «основа проверки» у тезиса, доля непрочитанных опор, `--strict`-аудит, один словарь меток | REGE | `f834eeb3` (PR #156) | **A** — самая аккуратная ветка; едет первой | Канон Evidence. Решение владельца (через MAX1): **без оценки/грейда**, только факт «опоры прочитаны: N записей» |
| Кнопка на обрыве (одна ступень NONE→MINOR→…; исчезает на FULL), «Обязательный просмотр» удалён, обещание «место сохранится» снято | MAX AGENT 2 (`5c38d19`, `957bcb0`) | `e81caa50` | **A** | Перенести в `article-view` (согласовать с ENG — его зона) |
| Cold anchor: `reader-initial-anchor.ts` (SSR до гидратации), `font-display: optional`, `hash-target` (focus-only) | ENG (`0c86b2b`), MAX2 (`patches/fonts-optional.css`), GM-04 (`hash-target`) | ENG / MAX2 / GM-04 | **A (E внутри)** | Один механизм: SSR-якорь ENG + focus-only `HashTarget` GM-04; патч `optional` — только если гейт ENG докажет необходимость |
| Документы-аудиты 98–118 («Компас, а не клетка», «Золотой фонд», инвентарь золотых идей, DECISIONS) | MAX AGENT 2 (98–100), BRAND (101–118) | `e81caa50`, `652db278` | **A (как история)**, но с коллизией нумерации | Перенести тексты; перенумеровать по единому реестру (см. §3.8) |
| Референс «значок — один носитель, расхождение измеряется» (`rename-legacy-name` + wordmark guard) | MAX AGENT 1 + MAX AGENT 2 | `652db278`, `e81caa50` | **A** | Внести гейт |
| Инженерные квитанции 77–97 (VoiceOver, iOS, cold anchor, negative controls) | ENG | `b698` → GM-02 | **A** как история; часть — рабочие скрипты CI | Скрипты — канон CI; документы — в `docs/engineering/` с перенумерацией |
| Perspective switcher «Знает ли Труман?» | GM-01 | нет ветки | **F/E** — покрыто свидетелями GM-04 | Отклонить как отдельный компонент; сохранить формулировку вопроса в тексте сеанса |
| Главная «Дашборд анализа» (main v1: 10 секций, Living Frame, workbench) | прежняя волна | `main` | **F** — заменяется журналом | Удалить вместе с `analysis-workbench`, `pipeline-spy`, `spoiler-ladder`-дубляжом после проверки ссылок |

---

## 3. Архитектурный диагноз (что найдено самостоятельно, с доказательством)

3.1. **Пять параллельных «интерактивных движков»**: `DiveExperience` (SIRIUS/FEAR/MEMORY, PR #153), `FilmQuestEngine` + `investigation-registry` (ARCHITECT/ENG, **тот же маршрут** `/dive`), `Session` (GM-04, `/session`), `SceneStudy` (GM-02, `/study/[id]`), `Investigation` «Day 10 909» (GM-05, архив). У каждого свой store состояния (`investigation-state.ts`, `useSyncExternalStore` в session, useState в dive) и свой спойлер-шлюз.

3.2. **132 файла изменены ≥2 ветками с разным содержимым** (скрипт по blob-id по 10 веткам). Худшие: `tests/regression.test.ts` — 10 веток, 9 версий (7 499–7 910 строк, 169–186 тестов в одном файле); `the-truman-show-canonical.ts` — 9 веток (добавления аддитивные: чтения сцен и investigation из ENG — не деструктивная вилка, но требует проверки целостности реестра после слияния); `article-view.tsx` — 7 веток, 6 версий; `page.tsx` — 9 веток, 8 версий.

3.3. **Раннер тестов перечисляет файлы явно** (`scripts/run-regression-tests.mjs`): main — только `regression.test.js`; REGE добавляет 3 файла; PR #157 — `investigation-contract.test.js`. Слияние «по одной стороне» молча выключает чужие тесты. Нужно `tests/*.test.ts` глобом + обязательный минимум доменов.

3.4. **PR #157 — не merge, а ручная копия**: 32 коммита поверх `main`, `merge-base` с PR #153 = `main`; 150+ чужих файлов свернуты в «integrate»-коммиты (авторство потеряно). Потери относительно GM-02: **удалён маршрут `/study/[studyId]`** (компоненты Study осиротели, `StudyEntry` более не получает `href`), нет RED.50–53, нет docs 77–97, нет тестов REGE (`evidence-reliability.test.ts`, `evidence-audit.test.ts`, `docs-numbering.test.ts` — при наличии самих модулей), нет Session (GM-04) и спойлер-тестов GM-03, `caustics-cover-hero.tsx` не импортируется, 9.4 МБ `brand-explorations/*.png` в корне репозитория. CI головы `a273cd0`: app-shell red, axe(3) red (`landmark-unique`: хлебные крошки и «Уровень спойлеров» — одинаковые aria-label; «canonical qualifications rendered»), rendered contrast red ×3, «Background PNG must be opaque». Заявленный «CI 100%» относился к собственному `max2-evidence.yml`.

3.5. **GM-02 («единый ствол» по слову владельца 30.11 19:04) не проходил app-shell ни разу** (PR нет). Найденные дефекты головы `42232aa`: (а) метаданные/OG/`<title>`/labs всё ещё «Глубокие воды» (`layout.tsx` ×8, `page-metadata.ts` siteName/alt/суффикс, 6 страниц `/labs/*`, `methodology`) — переименование выполнено только в шапке/подвале/прозе; (б) РЕД.53 `lensReveal` — scroll-driven `animation-timeline: view()` с `opacity:0` подчиняется только `prefers-reduced-motion`, **не** провайдеру (`html[data-reduced-motion]`, `[data-quality-tier="lite"]`) и не имеет `@media print` (нарушение AGENTS.md «не создавать вторую motion state machine»; в полной печати/скриншоте карточки линз невидимы — воспроизведено: серый блок вместо сетки); (в) `/study/kitchen` при NONE — 725 символов и ни одного H2 (инструмент владельца невидим для холодного читателя); (г) стиль кода минифицированный (несколько операторов в строке), противоречит стилю репозитория; (д) `public/` 20.3 МБ, видео 10.4 МБ (`truman-show-motion.mp4` 4.4 МБ в рилсе, `cinematic-nocturnal-light.mp4` 2.8 МБ, `kling-hypnotic-motion.mp4` 1.7 МБ в герое).

3.6. **Страница фильма при NONE** (GM-02/PR #153/PR #157): одна глава «Звезда на тротуаре», обрыв, затем «аналитическое досье» с 10+ H2 («Как читать разбор», «Сцены, таймкоды и опоры», «Путь от тезиса к источнику», «Как устроена история», «Кто есть кто…», «О чём на самом деле этот фильм», «Источники и издание»). Поручение #152: реестр — приложением; сейчас приложение весит больше главы.

3.7. **Спойлер-безопасность серверного HTML** (проверено grep по HTML на GM-02): `/dive` NONE не содержит MAJOR/ENDING-лексики (Christof/EXIT/Марлон отсутствуют; HTML растёт 70→107→151→251 КБ по уровням) — проекция работает. `/films/[slug]` FULL — 1.75 МБ HTML (41 КБ текста): полный режим отдаёт всё одним документом. Нет единого «lexicon-гейта» на всех поверхностях (title/alt/OG/JSON) — тест GM-03 покрывает только свой маршрут.

3.8. **Коллизии нумерации docs**: 77 — ENG (`INVESTIGATION-ARCHITECTURE-CONTRACT`) vs BRAND (`GOLD-SOURCES`); 78–97 — ENG vs BRAND полностью (например 80 `CANONICAL-READER-TRIAGE` vs `COVER-PLATE`); 114 — BRAND (`AUDIT-HISTORY-VS-DIFF`) vs REGE (`EVIDENCE-BRANCH-GOES-FIRST`); 73 у REGE свободен в main. `docs-numbering.test.ts` REGE упадёт на любом слиянии с BRAND/ENG.

3.9. **CI**: ни один PR не зелёный на основном `app-shell`. PR #153: «spoiler controls must precede the article introduction» (старый контракт reader-regression против новой статьи), image intrinsic size (character art), VoiceOver 8-min deadline, iOS XCUITest timeout. PR #156: ранний шаг (advisory `next 16.4.3`; лечится #149/16.4.5 — все ветки уже несут 16.4.5), iOS, Swift CodeQL. PR #157 — см. 3.4.

3.10. **Бюджет медиа**: main 9.3 МБ `public/`; PR #153 11.8; GM-02 20.3; PR #157 20.9 (+9.4 МБ PNG в корне); BRAND 40.2 (37.8 видео). Гейта на вес `public/` и на вес hero-видео нет.

3.11. **Множественные механизмы возврата/якоря**: `spoiler-deep-link-guard.tsx` (раскрытие details + scroll), `reader-initial-anchor.ts` (SSR), `hash-target.tsx` (focus-only), `focusJournal` в `observatory-hero.tsx` (rAF-поллинг `#films`), scroll-spy в `reading-outline.tsx`. Пять владельцев одного сценария «вернуться к месту».

3.12. **Документы опережают код**: `README.md`/`AGENTS.md` main описывают «Film 001 vertical slice» и главную-дашборд (Living Frame, workbench, spoiler ladder); после слияния они будут описывать несуществующий продукт.

---

## 4. Решение об интеграционном стволе

**Решение D-001.** Ствол — не PR #157 (ручная копия с потерями и красным CI) и не «голая» ветка GM-02 (без PR, без app-shell, без reader-консолидации ENG `d820fae`, без Evidence REGE). Ствол — **рабочая ветка SUPER MAX `arena/f9156b61`**, в которую ветки вливаются **git-merge'ами (с сохранением авторства)** в порядке §4.1; каждый пакет — `merge-tree` сухой прогон → merge → гейты → фикс регрессий → коммит. PR #153/#156/#157 закрываются только после подтверждения переноса (чек-лист §7). Force-push и удаление веток не выполняются.

### 4.1 Порядок пакетов

| Пакет | Что вливаем | Ожидаемые конфликты (по замерам REGE/GM-05 и моим `merge-tree`) | Критерий готовности пакета |
|---|---|---|---|
| **P0 Evidence** | `origin/pr/156` (REGE `d51648b`) | 0 с `main` (fast-forward) | tsc 0, regression green, `audit:evidence --strict` green |
| **P1 Core reader** | `origin/pr/153` (MAX SOLO `06c699a`) | ~7 правок руками (REGE Round 39): `composition.css`/`analysis.css` — `.claimLedger` в исключения «плакатных» селекторов; `alt` через `accessibleImageAlt`; `run-regression-tests.mjs` — объединение | tsc 0, lint 0, build, домен green |
| **P2 Engineering** | `origin/arena/b698036e` (ENG `d820fae`: cold anchor, Session GM-04, спойлер-тесты GM-03, HashTarget, docs 77–97, CI `accessibility-axe`) | 4 файла REGE / 4 файла ENG (claim-ledger, module-components, final-synthesis, evidence-map); ci.yml | tsc 0, regression (union) green, `reader-initial-anchor` тесты green |
| **P3 Shell (GM-02)** | `origin/arena/dcd061ab` (`42232aa`: CAUSTICS, Depth hero, CoverReel, SixLenses, Biblical note, Scene Study, FilmEntryPlate) | ~12: `article-view.tsx`, `films/[slug]/page.tsx`, `site-header/footer`, `home/*`, `primitives.css`, `homepage.css`, `ci.yml`, `regression.test.ts` | build, homepage-audit, study route 200, lexicon-гейт spoiler green |
| **P4 Spoiler contract (GM-03)** | `origin/arena/9c1101dc` (`46ec183`) — только тесты-негативные контроли + при необходимости данные | 2–3 в `regression.test.ts` | «NONE never renders MAJOR» green на `/`, `/films`, `/films/[slug]`, `/dive`, `/session`, `/study` |
| **P5 Session provenance (GM-04)** | `origin/arena/71aa156e` (`6380bc3`) — merge ради авторства/истории; контент уже в P2 | 0–2 | tree равен P2 по session-файлам (проверить `diff`) |
| **P6 Brand harvest (MAX2)** | из `origin/pr/157`: `docs/98–100`, `scripts/brand/rename-legacy-name.mjs` (+ гейт в CI), `src/data/site-identity.ts`, `patches/fonts-optional.css` (как кандидат, не применять), `public/og-home.jpg`, `global-error.tsx` | — | rename-гейт green (0 «Глубокие воды» вне исключений) |
| **P7 Brand audit (BRAND)** | из `origin/arena/652db278`: `docs/101–118`, `DECISIONS.md`, `HANDOFF-TO-AGENT-2.md`, `docs/README.md` (реестр нумерации); медиа-пакет docs/108 — **не вносить** | нумерация | единый реестр номеров docs, `docs-numbering` green |
| **P8 Cleanup & docs** | мёртвые компоненты main (`analysis-workbench`, `pipeline-spy`, `living-frame` home, `tilt-surface`?), `caustics-cover-hero.tsx`, `hero-scene.ts` (PR157), дубли CSS; переписать README/AGENTS под канон; `.gitignore` для `supermax/` | — | «нет импортёров» доказано grep'ом; style-contract green |

После P0–P3 открывается **один** PR «Unified release» из ветки SUPER MAX в `main`; PR #153/#156/#157 закрываются со ссылкой на чек-лист переноса.

---

## 5. Целевая архитектура (одно предложение на направление)

- **Routes:** `/` (журнал) · `/films` (каталог) · `/films/[slug]` (= статья + обложка выпуска; `/article` → 308) · `/films/[slug]/dive` (исследования; акты как `/dive/[actId]`) · `/films/[slug]/study/[studyId]` (сеанс типа «сцена») · `/methodology` · `/labs/*` (noindex, R&D). Session-маршрут GM-04 `/session` становится типом акта внутри `/dive` (данные — канон), а не отдельным сайтом.
- **Data:** `film-registry.ts` — единственный вход; `FilmPackage` (+`investigation`, +`sessions`, +`sceneStudies`) — единственный контракт; `evidence-reliability.ts`/`presentation-labels.ts` (REGE) — единственный словарь доказательств; `site-identity.ts` — единственное имя бренда.
- **Spoiler:** `src/lib/spoilers.ts` + серверная проекция **до** построения дерева (правило GM-04: до порога маршруты не строят проекцию вообще) + негативный lexicon-гейт на всех поверхностях + кнопка обрыва MAX2 (одна ступень) + локальные раскрытия PR #153.
- **State:** интерактивы — один store на сеанс (`useSyncExternalStore`, ключ `dmr:session:{id}:{level}`), никаких setState-в-effect; `ExperienceQualityProvider` — единственный владелец motion (CSS-анимации только через `html[data-*]` атрибуты провайдера + `@media print`).
- **Scroll/return:** SSR-якорь ENG + `HashTarget` (focus-only) — единственная пара; `focusJournal`-поллинг удаляется.
- **Motion/GPU:** видео — `SeamlessLoop` (GM-02, с фиксами stale-src) — единственный плеер; Three/R3F — только Labs.
- **Tests:** `tests/*.test.ts` глобом; `regression.test.ts` разделить по доменам (home, reader, spoiler, evidence, study, session) — после релиза, не до.
- **Docs:** один реестр номеров (`docs/README.md`), инженерные квитанции — `docs/engineering/`, аудит-корпус — `docs/audit/`.

---

## 6. Продуктовое видение SUPER MAX (критика + предложения)

**Что работает у текущего кандидата (GM-02 RED.53):** сильный первый экран (Depth-плита, «Look beyond the frame»), выбор фильма сразу под обложкой, единый инструментальный стиль (JetBrains Mono/OsWald, 1px-сетка), честная пометка «в разработке» у «Форсажа».

**Что не работает:**
1. Герой **generic**: «Look beyond the frame» мог бы принадлежать любому киноканалу. Отличие продукта (доказательства с таймкодами, спойлер-порог, сеанс наблюдения) — только в абзаце мелким шрифтом.
2. Ниже обложки — **описание метода** (6 карточек), а не **опыт метода**: читатель читает «что такое шесть линз», вместо того чтобы за 30 секунд увидеть одну сцену Трумана через две линзы.
3. Карточка «Шоу Трумана → Открыть разбор» ведёт на страницу, где при NONE одна глава + тяжёлое досье: обещание «журнал → выпуск → сеанс» не ощущается.
4. Мобильная версия главной: 6 карточек линз столбиком = длинный скролл без смысла; рилс хорош.
5. «Библейский взгляд» — тихая заметка (РЕД.52) — верно; но она не связана ни с одним разбором (нет примера «как это применяется»).

**Предложения (по приоритету):**
- **V1. Три доказательства под CTA.** Вместо общего абзаца — строка фактов из реестра: «22 сцены · 47 опор с таймкодами · спойлеры — по вашему уровню» (числа из `FilmPackage`, не из прозы — принцип GM-03 «честные числа»). Дешево, отличает от «обычного сайта с обзорами».
- **V2. Метод как мини-сеанс.** Блок «Один фильм. Шесть линз» показать на **реальной NONE-сцене** (уже есть акт «Одна сцена — шесть линз» в DIVE): две карточки раскрыты, остальные — «откроются в сеансе». Карточки-описания оставить как сворачиваемое приложение.
- **V3. Страница фильма = обложка выпуска (идея GM-04).** Название, год, одна строка смысла, два действия: «Читать разбор» и «Сеанс 01 · 5 минут» (spoiler-safe). Досье — приложение, свёрнутое по умолчанию.
- **V4. Одна дверь в исследование.** Из главы — «Исследовать сцену» (сеанс), с обложки выпуска — «Сеанс 01». Никаких параллельных кнопок «Начать погружение / Войти в исследование».
- **V5. Мобильная главная:** линзы на <640 px — 2 колонки без summary, либо горизонтальный скролл-ряд; видео-герой на мобильном ≤ 1.8 МБ (сейчас 1.7 МБ — на границе), рилс — poster-first, play в видимости.
- **V6. Библейский взгляд — с примером.** Одна ссылка «как это применено в разборе Трумана → глава» вместо абзаца-описания.
- **V7. Печать и no-JS.** Каждый вход в интерактив имеет текстовый эквивалент (GM-04 уже делает `noscript`); печать статьи — без досье и без анимаций (сейчас `lensReveal` ломает печать).

---

## 7. Матрица приёмки релиза (статусы — только то, что реально запускалось)

| № | Гейт | Где | Статус на ROUND 1 |
|---|---|---|---|
| G1 | `npm ci` (locked, engine-strict, Node 24) | CI | не запускался локально (sandbox Node 22, ставился с `engine-strict=false`) — только CI |
| G2 | `tsc --noEmit` | local + CI | не запускался на сборном дереве (дерева ещё нет) |
| G3 | eslint + oxlint (`--max-warnings=0`) | local + CI | — |
| G4 | `npm test` (style-contract, tooling, domain regression — все файлы) | local + CI | — |
| G5 | `audit:styles` / `style-contract` | local | — |
| G6 | `audit:evidence --strict` (REGE) | local | — |
| G7 | `homepage-audit`, `premium-audit`, `reading-quality-audit`, `investigation-audit` | local | — |
| G8 | Production build (Turbopack) + `next start` smoke всех маршрутов × 5 уровней спойлеров | local | **частично**: сборки `main`, PR #153, GM-02, PR #157, GM-04 — PASS (29 c каждая, Turbopack); smoke — 200 на `/`, `/films`, `/films/[slug]`, `/dive`, `/methodology`, `/study/kitchen`, `/session` |
| G9 | Spoiler lexicon-гейт (server HTML: NONE/MINOR без MAJOR/ENDING-лексики; title/alt/OG) | new test | **не существует** — создать (P4) |
| G10 | Reader: холодный вход, deep links, возврат к месту, no-JS, клавиатура, 320/390/768/1440 | local (Chromium) + CI (3 engine) | Chromium headless поднят в sandbox (`@sparticuz/chromium` 158 + AL2023 libs); сценарии не написаны |
| G11 | axe (3 engine) + rendered contrast | CI | на HEAD кандидатов — red (PR #157), см. §3.9 |
| G12 | NVDA / VoiceOver / iOS Safari | CI (native) | red/timeout на PR #153/#156 — классифицировать: инфраструктура vs приложение |
| G13 | reduced-motion / forced-colors / Lite / print | local | найден дефект 3.5(б) |
| G14 | SEO: `<title>`/OG/canonical/sitemap/robots, одно имя бренда | local | найден дефект 3.5(а); canonical-host gap (GM-05 docs/112) |
| G15 | Медиа: SeamlessLoop src-swap, poster-first, бюджеты (`public/` ≤ 12 МБ, hero ≤ 2 МБ mobile) | CI `loop-src-regression` + новый гейт | не существует гейта бюджета |
| G16 | Dependency audit (`npm audit` level=info, prod) | CI | red на `next 16.4.3` (main/REGE); ветки несут 16.4.5 |
| G17 | Vercel Preview + production | Vercel | **не проверено** — sandbox не имеет доступа к vercel.com; выполняется владельцем/в следующем раунде |
| G18 | Mutation-проверка критических контрактов (спойлер-гейт, evidence reliability, session gate) | local | не выполнялась |

---

## 8. Журнал решений

- **D-001** Ствол интеграции — ветка SUPER MAX; слияния git-merge'ами в порядке P0→P8; PR #157 не мержерится (ручная копия), из него вырезается уникальное (P6). Обоснование: §3.4, §4.
- **D-002** Evidence (REGE) идёт первым: ноль конфликтов с main, от него зависит словарь источников.
- **D-003** Один движок интерактивов: сеанс GM-04 — контейнер и модель данных; DIVE-акты MAX SOLO и реестр актов ARCHITECT — данные; Study GM-02 — тип сеанса «сцена». Поэтапно: в релизе 1.0 маршруты сохраняются, но один спойлер-контракт, один store-подход, одна дверь; слияние движков — релиз 1.1.
- **D-004** Спойлер-контракт: `spoilers.ts` + проекция до рендера + lexicon-гейт на всех поверхностях + негативные контроли GM-03 + кнопка обрыва MAX2 + порог GM-04 для сеансов.
- **D-005** Имя бренда: `site-identity.ts` (MAX2) + rename-гейт; «Глубокие воды» — только в истории документов.
- **D-006** Motion: любое появление/анимирование контента — только через атрибуты `ExperienceQualityProvider` и с `@media print`; `lensReveal` RED.53 — исправить до слияния (P3).
- **D-007** Документы: единый реестр номеров; BRAND 77–81 → перенумеровать; инженерные квитанции ENG → `docs/engineering/`; аудиты BRAND → `docs/audit/`.
- **D-008** Тесты: раннер — глоб; `regression.test.ts` — дробление после релиза.
- **D-009** Медиа-бюджет: новый гейт `public/` ≤ 12 МБ, hero-видео ≤ 2 МБ (mobile-вариант обязателен), рилс — poster-first/lazy.
- **D-010** Главная: сохранить оболочку GM-02 (слово владельца), добавить V1–V2 (доказательства + метод как мини-сеанс) после P3, не перед.
- **D-011** Не вносить: CoverHero BRAND (F), JournalDepth/FilmObservatoryHero GM-03 (E), perspective-switcher GM-01 (F), `caustics-cover-hero.tsx` MAX2 (мёртв), `hero-scene.ts` (удалён в RED.49).
- **D-012** День 10 909 (GM-05) — в продуктовый план как сеанс №3; код не переносится без слова владельца.

---

## 9. Журнал раундов

### SUPER MAX · ROUND 1 (2026-11-30)
1. Изучено: 12 веток/HEAD, 3 PR, 296 комментариев #152 (индекс + ключевые решения владельца: [12], [18], [211], [268]), issue #154, docs AGENTS/README/OWNER/CASE_STUDY, docs 98–118 (BRAND/MAX2), CI-чеки точных HEAD, 5 production-сборок и скриншоты (`supermax/shots/`).
2. Найдено самостоятельно: §3.1–3.12.
3. Восстановлено: §2 (24 идеи, A–F).
4. Реализовано: только этот документ (код не менялся).
5. Файлы/SHA: `SUPER-MAX.md` (новый), `.gitignore` (+`supermax/`); ветка `arena/f9156b61-deepmoviereview`.
6. Тесты фактически выполнены: production build ×5 (PASS), route smoke ×~30 (200), spoiler-HTML grep на `/dive` ×4 уровня, DOM-замеры (`title/h1/h2/imgs/scrollWidth`) на 1440/390, `merge-base`/`is-ancestor`/blob-матрица 10 веток, `gh pr checks` для #153/#156/#157.
7. Устранено: ничего (по поручению — без изменений).
8. Блокирует: нет технических блокеров для P0–P1; внешнее — доступ к Vercel (G17), Node 24 локально (G1).
9. Следующий пакет: **P0 (REGE) + P1 (PR #153)** на ветке SUPER MAX с `merge-tree` сухим прогоном и гейтами G2–G8; затем отчёт ROUND 2.
