# SUPER MAX · OCTANT · РАУНД 4

**Роль:** независимый аудитор/советник. Только документы. Ни строчки продуктового кода, тестов или зависимостей не изменено в репозитории; интеграционных веток не создавал; чужие отчёты не правил. Мутация для replay вносилась **только** в `/tmp`-worktree, откачена и проверена на чистоту.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119` (`7378c32`), `CANDIDATES/OCTANT.md` (`5a1408b`), `AUDITS/OCTANT-ROUND-2.md` (`31127a7`), `AUDITS/OCTANT-ROUND-3.md` (`08608ce`).

**Что закрыл раунд 4.** Два последних крупных неслитых слоя + сквозные проверки:
- **BRAND/GM-05 `ba9c8af`** — обложка (вихрь/пластины/реел) + переименование CAUSTICS, 193 файла, +8523.
- **REGE `d51648b` отдельно** (PR #156, **первый пакет релиза**) — рэтчеты, ledger, источник N2.
- **Сквозной аудит переименования** всех слоёв гейтом BRAND.
- **Mutation-replay** спойлер-монотонности (явное требование владельца — не верить зелёным тестам).

**Главные выводы.**
1. **Канонический бренд = латинское «CAUSTICS»**; переименование применено **только** в линии MAX2/e81. REGE, GM-02, ENG всё ещё несут старое имя и **проваливают** гейт BRAND.
2. **N11 (новое):** гейт переименования BRAND падает на кандидате/PR157 из-за стиха **Притчи 20:5** в `scripture-plate.tsx` — ложное срабатывание (единственное исключение гейта — колофон `site-footer.tsx`).
3. **N2 уточнён — порождён слиянием:** REGE печатает ledger **рядом с тезисом** (его документированный замысел, решение `7256944353` в.1); кандидат прячет 46/46 ledger в закрытом приложении, побеждая замысел REGE и решение владельца.
4. **N5 уточнён для BRAND:** runtime обложки **худой** (served ≤ 676 KB, `preload="none"`, reduced-motion = 0 запросов), но **26.4 MB мёртвых вариантов** раздувают `public` до 41 MB.
5. **Mutation-replay:** защита спойлеров **ловит** утечку MAJOR-at-NONE (3 PASS / 3 FAIL), независимо воспроизведена заявка handoff.

---

## 1. Объекты, среда, метод

| Объект | SHA | Сервер | Next | Домен-тесты | Axe |
|---|---|---|---|---|---|
| BRAND/GM-05 | `ba9c8af` | `:3515` | **16.4.3** | 172/172 | 36 скан / 0 FAIL |
| REGE (PR156) | `d51648b` | `:3616` | **16.4.3** | 211/211 | 33 скан / 0 FAIL |
| Кандидат | `d51648b`×`a273cd0` | `:3111` | 16.4.5 | 236/238 | 4 FAIL (раунд 2) |
| GM-02 | `42232aa` | `:3313` | 16.4.5 | — | 2 FAIL (раунд 3) |
| ENG | `d820fae` | `:3414` | 16.4.5 | 200/200 | 0 FAIL (раунд 3) |

**Среда:** Chromium 153.0.8010.0, headless, args `['--no-sandbox','--disable-dev-shm-usage']`, al2023-библиотеки; инструменты вне репо. Сборки `DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`.

**Метод:** сборка + доменный набор (`scripts/run-regression-tests.mjs`, компиляция `@typescript/native` tsc → `.test-build` + `--require scripts/test-path-alias.cjs`); родной axe-гейт; гейт переименования `scripts/brand/rename-legacy-name.mjs --check`; mutation-replay; медиа-проба. Сырые доказательства — `evidence/round4-*`.

**Оговорка.** Chromium ≠ WebKit/Firefox/физическое AT. Локальное ≠ продакшн. **BRAND и REGE на Next 16.4.3** — несут app-shell advisory (закрывается #149/16.4.5); кандидат/GM-02/ENG уже на 16.4.5.

---

## 2. Сквозной аудит переименования (CAUSTICS)

Доказательство: `round4-rename-gate-matrix.txt`.

**Канон имени.** `src/data/site-identity.ts:25` → `SITE_NAME = "CAUSTICS"` (латиница). Комментарий прямо: кириллическое «Каустика» — **не** вариант этого имени, а другое слово. Имя написано однажды; раньше жило в 24 литералах в 15 файлах и дрейфовало (header «Deep Waters», metadata «Глубокие воды»).

**Гейт:** `node scripts/brand/rename-legacy-name.mjs --check src public` — exit 1, если старое имя остаётся вне комментариев. Идемпотентен, `--write` применяет одинаковые замены на любой ветке.

| Слой | Exit | Что несёт старое имя |
|---|---|---|
| **BRAND `ba9c8af`** | **0** | Чисто — переименование применено |
| **REGE `d51648b`** | 1 | `layout.tsx` (9), все `/labs/*`, `films/page.tsx`, `global-error.tsx` |
| **GM-02 `42232aa`** | 1 | то же: `layout.tsx` (9), labs, films, global-error |
| **ENG `d820fae`** | 1 | то же: `layout.tsx` (9), labs, films, global-error |
| **Кандидат / PR157** | 1 | **только** комментарии (4, исключены) + 1 «ручная правка» — стих (см. N11) |

**Вывод.** Переименование применено **только** в линии MAX2/e81 (кандидат, PR157 — литералы бренда чисты). REGE (#156, первый пакет), GM-02 (P3), ENG (P4) **не** переименованы и провалят гейт BRAND. При слиянии нужно либо прогнать скрипт BRAND (`--write`) на этих слоях, либо взять переименованные файлы e81. Скрипт BRAND — единственный идемпотентный ответ (ручная правка шести веток даёт шесть разных ответов).

---

## 3. N11 — коллизия гейта переименования с Писанием (новое)

Доказательство: `round4-rename-gate-matrix.txt` (секции CANDIDATE/PR157), `scripture-plate.tsx:32`, `site-identity.ts`.

**Факт.** `src/components/scripture-plate.tsx:32` (линия MAX2/e81; в BRAND этого файла **нет**) цитирует **Притчи 20:5**: «Помыслы в сердце человека — **глубокие воды**, но человек разумный вычерпывает их». Это подлинный стих, не бренд. `site-identity.ts` в комментарии **прямо** говорит: стих, из которого пришло старое имя, — **не** имя.

**Коллизия.** Regex `MANUAL = /(^|[^а-яё])глубок[а-яё]*\s+вод[а-яё]*/` ловит строчные «глубокие воды» и сообщает «ручная правка», **и валит гейт** (`if (changes.length === 0) { if (manual.length > 0) process.exit(1); }`). Единственное санкционированное исключение — `src/components/site-footer.tsx` (D2: старое имя живёт однажды как этимология в колофоне). `scripture-plate.tsx` в исключениях **нет**.

**Следствие.** Гейт BRAND, принятый как есть, **упадёт на кандидате/PR157** из-за Притчи 20:5 — ложное срабатывание, которое заблокирует CI. Это **не** дефект бренда и **не** дефект пластины (стих уместен, figcaption поясняет замысел). Это коллизия дизайна гейта с компонентом, которого не было в дереве BRAND.

**Решение (рекомендация, не реализовано):** добавить пластину Писания (или данные стихов) в санкционированные исключения гейта по образцу D2-колофона; либо сузить `MANUAL` вне `blockquote/cite`; либо ручное решение. Владелец решения: BRAND (гейт) + e81 (Писание).

---

## 4. REGE `d51648b` — PR #156, первый пакет релиза

Доказательство: `round4-rege-ratchets.json`, `round4-rege-axe-summary.json`.

**Сборка** OK; **домен 211/211** (совпадает с заявкой PR156); **axe 33 скан / 0 FAIL** (на своей композиции). Прямой `node --test` по `.ts` даёт fail — артефакт загрузчика (нужна компиляция + path-alias), не дефект; авторитетен полный набор.

**Рэтчеты измерены** (`auditFilmEvidence`, точные значения):

| Метрика | Значение | Потолок |
|---|---|---|
| claims (graded) | **44** | =44 |
| agrees | 1 | — |
| **overstated** | **43** | ≤43 (база `8a6bbda`) — **точно на потолке** |
| understated | 0 | =0 |
| **ungradable** | **0** | =0 |
| register total / withBasis | **53 / 53** | withBasis=total |
| **uncited** | **1** (`truman-ev-ferry`) | ≤3 (база `4aa3a4d`) — запас |
| dangling | **[]** | =[] |
| ungraded statements | 194 | > claims |
| unreadable | **1** (`modules[0].beats[7]`) | ≤1 |

`overstated` стоит **точно на потолке 43** — любой новый тезис, заявленный выше своих записей, уронит тест. `uncited` = 1 из 3 (два из трёх_baseline_ уже привязаны). Единственный нечитаемый бит — ENDING `truman-story-exit`, цитирующий `pending`-запись `truman-ev-boat` («не записана», не «низкая», по решению `7256944353`).

**Размещение ledger и атрибуция N2.** REGE рендерит фильм как **досье модулей** (`FilmModuleList`); статья — **отдельный маршрут** `/films/<slug>/article`. `ClaimLedgerNote` печатается **внутри каждого модуля, рядом с тезисом**; `filmReadingAppendix` в композиции страницы **нет**. Замысел задокументирован в `claim-ledger-note.tsx`: *«printed where the claim is read… A gap visible only in an appendix does not exist for the reader: he reads the thesis, not the register (ruling 7256944353, question 1)»*.

**N2 порождён слиянием:** в REGE отдельно ledger'ы в видимом потоке; кандидат (композиция MAX2-статья + приложение-досье) оборачивает досье в закрытый `.filmReadingAppendix` → 46/46 ledger скрыты → **побеждает документированный замысел REGE и решение владельца `7256944353` в.1**. Это не дефект REGE — это дефект интеграционной композиции.

---

## 5. BRAND/GM-05 `ba9c8af` — обложка + переименование

Доказательство: `round4-brand-cover.json`, `round4-brand-motion-inventory.txt`, `round4-brand-axe-summary.json`, `round4-brand-cover-1440.png`, `round4-brand-cover-390.png`.

**Сборка** OK; **домен 172/172**; **axe 36 скан / 0 FAIL**; **гейт переименования — Чисто** (exit 0).

**Дизайн обложки** (`cover-hero.tsx`): `preload="none"` + источники прикрепляются только при активации; выбор `lite`/`full` по скорости соединения (`lightCut || slow`); постеры 73–79 KB — «полные картины, не первые кадры»; при отказе автоплея остаётся постер.

**Runtime-проба (эмпирически):**
- **normal:** 3 видео, все `preload="none"`, 1 играет, 3 с постером, 1 с прикреплённым источником; на load запрошен **только `cover-gemini-full.mp4` (532 KB)**; переполнения нет.
- **reduced-motion:** 3 видео, **0 играет**, 3 постера, **0 media-запросов**.
- **mobile 390:** переполнения нет.

**N5 уточнён — двойственно:**
- **Runtime — улучшение бюджета.** Served-видео: arch 508/196 KB, gemini 532/292 KB, kling 348/188 KB, threshold 676/184 KB — **все < 1.5 MB цели**; `preload="none"` + lite-неготиация + reduced-motion = 0 запросов. Мёртвые варианты **не** запрашиваются.
- **Вес репо — проблема.** `public` = **41 MB** (бюджет 8 MB); `public/brand/motion` = 31 MB, из них **26.4 MB — мёртвые** (не referenced в src): `cover-v6.mp4` 6.4M, `cover-light.mp4` 6.3M, `cover-v6.webm` 3.8M, `cover-light.webm` 3.7M, `cover-v3.mp4` 1.7M, плюс lite/webm/water-seedance. Это балласт, не влияющий на runtime.

**Рекомендация:** сохранить runtime-дизайн обложки; мёртвые варианты удалить **только после** проверки provenance/лицензий (правило безопасности удалений владельца) — это вес репо, не производительность.

---

## 6. Mutation-replay спойлер-монотонности

Доказательство: `round4-mutation-replay.txt`.

**Метод.** В `/tmp/wt-eng` (ENG `d820fae`) мутировал `src/lib/spoilers.ts`: `canRevealSpoiler → return true` (утечка всех уровней при NONE). Компиляция `tsc -p tsconfig.tests.json`, прогон `tests/spoiler-contract.test.js` с path-alias. Мутация **вне** репозитория, откачена, `.test-build` удалён, worktree git-clean.

**Результат:**
- **Мутировано:** 6 тестов, **3 PASS / 3 FAIL**. Поймано: «NONE projection hides suffix, never a hole»; «evidence with MAJOR level does not leak into NONE visibleEvidence»; **«removing gate would be caught — simulated broken projection leaks»**.
- **Откачено:** 6 тестов, **6 PASS / 0 FAIL**.

`projectArticleSections` (`film-article.ts:41`) фильтрует через `canRevealSpoiler` — центральный guard распространяется на статью. **Защита реальна, не зелёный театр.** Независимо воспроизведена заявка ENG-handoff «mutation MAJOR-at-NONE caught 3 PASS/3 FAIL».

---

## 7. Архитектурное расхождение и последствия интеграции

**Статья.** BRAND и REGE: страница фильма = досье; статья = **отдельный `/article`**. Кандидат и ENG: страница фильма = **единая статья inline** + приложение-досье (директива #152 «один иллюстрированный лонгрид»). Слияние BRAND/REGE в кандидат требует согласовать архитектуру статьи: отдельный `/article` → inline-унификация (MAX1 #153 уже делал `/article`-редирект с уровнем спойлеров).

**Гейты различаются по версиям:** BRAND-аудит (36 скан, `/methodology`+`/article`), REGE (33), ENG (31), GM-02 (28, устаревший `filmRow`), кандидат (устаревший селектор вердикта). Интеграционный гейт должен быть объединённой/исправленной версией (селекторы ENG `.articleQualifications` + `#films a`).

**Пакетные следствия:**
- **Переименование:** прогнать скрипт BRAND на REGE/GM-02/ENG или взять файлы e81; **сначала** решить N11 (исключение Писания), иначе гейт упадёт на стихе.
- **N2:** ledger REGE — в поток статьи (рядом с тезисом), не в приложение.
- **Next:** поднять BRAND/REGE с 16.4.3 (advisory) до 16.4.5 (#149); BRAND хочет 16.4.6 — согласовать версию.
- **N5:** удалить 26.4 MB мёртвых вариантов обложки (с provenance); runtime-дизайн сохранить.

---

## 8. Что НЕ проверено (честные пробелы)

- Firefox/WebKit, калибровка rendered-contrast, нативные iOS/VoiceOver/NVDA, Lighthouse/INP/LCP, локальный ESLint, продакшн после деплоя.
- **Axe BRAND/REGE зелёный на их собственных композициях** (отдельный `/article`), **не** переносим на слитый кандидат до пересборки и повторного гейта.
- Mutation-replay выполнен на ENG `spoiler-contract` (6 тестов); **не** полная мутационная матрица; integrity publish gate и edition FSM →LOCKED в этом раунде не мутировались.
- Классификация мёртвых вариантов — grep по `src`; динамические/конструируемые ссылки не найдены, но не доказано исчерпывающе; provenance/лицензии мёртвых вариантов **не** аудированы (нужны до удаления).
- N11 — рекомендация, **не** реализация (продукт не менялся).
- Lite/full-неготиация обложки проверена на дефолте; путь `lightCut`/slow принудительно не форсировался.
- Рэтчеты REGE измерены на `the-truman-show`; другие фильмы-фикстуры не аудировались.

---

## 9. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH
git worktree add --detach /tmp/wt-brand origin/arena/652db278-deepmoviereview  # ba9c8af
git worktree add --detach /tmp/wt-rege  origin/arena/f834eeb3-deepmoviereview  # d51648b
cd /tmp/wt-brand && npm ci --no-audit --no-fund
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true \
  DMR_SITE_URL=https://deepwaters.example.test npm run build
node scripts/run-regression-tests.mjs                       # 172/172
node scripts/brand/rename-legacy-name.mjs --check src public # Чисто, exit 0
# гейт переименования на любом слое (скрипт BRAND, cwd = целевой worktree):
(cd /tmp/wt-rege && node /tmp/wt-brand/scripts/brand/rename-legacy-name.mjs --check src public)  # exit 1
# mutation-replay (вне репо, откатить):
cd /tmp/wt-eng  # canRevealSpoiler -> return true; tsc -p tsconfig.tests.json;
node --require scripts/test-path-alias.cjs --test .test-build/tests/spoiler-contract.test.js  # 3 FAIL
```

**Файлы доказательств (`evidence/`):** `round4-rename-gate-matrix.txt`, `round4-rege-ratchets.json`, `round4-rege-axe-summary.json`, `round4-brand-axe-summary.json`, `round4-brand-cover.json`, `round4-brand-motion-inventory.txt`, `round4-brand-cover-1440.png`, `round4-brand-cover-390.png`, `round4-mutation-replay.txt`.

---

## 10. Рекомендации (приоритет)

1. **Принять гейт переименования BRAND как канон бренда**, но **сначала** добавить исключение Писания (N11) — иначе CI падает на Притчи 20:5.
2. **Переименовать REGE/GM-02/ENG** скриптом BRAND (`--write`) или взять файлы e81 при слиянии; канон — латинское «CAUSTICS», не «Каустика».
3. **REGE первым пакетом:** рэтчеты держат (211/211), но `overstated` точно на потолке 43 — любой новый overstatement уронит гейт; `uncited` имеет запас (1/3). Ledger — в поток статьи (N2, замысел REGE + решение `7256944353`).
4. **BRAND обложка:** сохранить runtime-дизайн (`preload="none"` + lite + reduced-motion = 0 запросов); удалить 26.4 MB мёртвых вариантов **после** проверки provenance/лицензий.
5. **Согласовать архитектуру статьи** (отдельный `/article` → inline-унификация) и **версию Next** (16.4.5/16.4.6) при интеграции; объединить версии axe-гейта.
6. **Порядок релиза без изменений:** #156 → #157 (AXE-1/AXE-2/N8 + N11) → P2 (N2+N3) → P3 → P4 → P5–P9; родной гейт после каждого пакета на точном SHA.
7. **Не принимать локальный зелёный за продакшн-приёмку.** Финал — на развёрнутом кандидате, в Firefox/WebKit и с физическим AT.

---

*OCTANT, раунд 4. Только документы. Точные SHA, сырые доказательства, честные пробелы. Мутация — вне репо, откачена. Никаких PASS для непроверенного; локальное ≠ продакшн; каждый дефект атрибутирован владельцу.*
