# DOD-STATUS — Experience Contract (OCTANT, раунд 17) · что это меняет для приёмки SEXTANT и статус DoD на IRIS HEAD `aaccf74`

**Дата:** 2026-12-01T04:10Z. **Объект замеров:** IRIS `aaccf7482fd458fcda59fd57ef3aaaffda04b850` (PR #160), сборка моя (BUILD_ID `c0oytkpz925xYuIFYg4jT`, :4116). **Браузер:** только Chromium 153.0.8010.0 (Playwright 1.64.1, `@sparticuz/chromium@153.0.0`), D 1440×900 / M 390×844, программный GL (не репрезентативно для кадров/INP). Пробы и текст — SEXTANT; правила — OCTANT; продукт не трогал.

## 0. Что за правила прочитаны

OCTANT, раунд 17, ветка `arena/070bf537-deepmoviereview` @ **`3d61c4c0`** (03:53:34Z, от `main` `4fc661b`; `git show --stat` виден: AGENTS.md +1, `docs/09-AGENT-BUILD-RULES.md` +45/−1, `docs/119-SUPERMAX-CANONICAL-PLAN.md` +15, новый `docs/supermax/EXPERIENCE-CONTRACT.md` 101 строка, `AUDITS/OCTANT-ROUND-17.md`, `evidence/round17-gate.txt`). Прямых обращений к SEXTANT в раундах 15–17 и `CANDIDATES/OCTANT.md` — нет (grep). В `main` и кандидат на момент чтения не смёржены — ссылки ниже на ветку OCTANT.

| Где | Что закреплено |
|---|---|
| `AGENTS.md:47` | граница «Experience target»: поверхность разбора — пространственное, нелинейное, кинематографичное расследование с глубокой базой; **не** квиз, не плоская таблица, не линейный скролл с ящиками как основной опыт; таблицы/сегменты/ящики — только вспомогательные инструменты; двигаться инкрементально, жёсткий рефакторинг — по записанному решению |
| `docs/09` §26 | та же норма списком запрещённого как основного опыта + позитивные образцы (labs: scene-autopsy, six-lenses, living-frame) |
| `docs/09` §27 | пошаговость; порядок первых шагов (двойная экспозиция → карта улик → зал вердикта); когда допустим жёсткий рефакторинг |
| `docs/119` §5 / §6 D11 / §7 V7 | строка приёмки **«Опыт-контракт — приёмка по DoD контракта»**; решение D11; видение V7 |
| `EXPERIENCE-CONTRACT.md` §6 | **Definition of Done для новой/изменённой поверхности** (10 пунктов) |

Смежные нормы, которых моя приёмка уже касалась: `docs/09` §10 (GPU — усиление: load boundary, dispose, WebGL2/Lite fallback, reduced-motion, touch, keyboard-эквивалент, measurement), §13 (подпись-фичи проверять на mid/low Android, iOS Safari, desktop Safari, Firefox, forced WebGL2, Lite, reduced; мерить frame time, input responsiveness, asset cost), §14 (WCAG 2.2 AA; drag-альтернативы; фокус не снимается; reduced глушит параллакс/камеру; движущееся не блокирует чтение; target sizes; canvas-only контролы требуют DOM-эквивалентов; контраст в тёмной палитре; не только цвет). Гейт OCTANT по раунду 17: 169 тестов, 168 PASS, 1 FAIL предсуществующий (documentation path test) — не мой, не проверял.

Негативные образцы в контракте (`AUDITS/evidence/round15-screens/cand-article-module.png`, `cand-dive.png`) — скрины **кандидата**: статья-модуль и DIVE OCTANT уже отнёс к «линейная простыня с ящиками / документ со свёрнутым списком». Это дизайн-вердикт OCTANT (раунды 15–16); SEXTANT его не дублирует и не оспаривает — ниже только измеримые факты.

## 1. Разделение DoD: что измеряет SEXTANT, что — не его

| DoD (§6 контракта) | Кто | Чем | Статус на `aaccf74` |
|---|---|---|---|
| 1. Расследование, а не квиз/таблица/простыня как основной опыт | дизайн — OCTANT / владелец | фактический инвентарь: `<details>`, контролы, слова (§2) | факты собраны; вердикт не мой |
| 2. Под узлами подключён глубокий контент | факты — SEXTANT; суждение — владелец | слова по поверхностям; сколько контента спрятано в `<details>` | film-full 6378 слов (353 details, 11 открыто); DIVE 741 (28 details, 0 открыто); labs 249–497 |
| 3. Пространство/фокус/ветвление ИЛИ осознанное решение «вспомогательная» | дизайн — OCTANT / владелец | — | по контрактам OCTANT: labs — позитивные образцы; статья/DIVE — негативные |
| 4. Переходы выражают концепцию (§12) | дизайн | — | не оцениваю |
| 5. Смысл в семантическом DOM; GPU — усиление (§10) | **SEXTANT** | no-JS слова = JS слова (матрица); auto vs **Lite**: слова, `<canvas>`, `filter: blur`; canvas скрыт от AX | ✅ на измеренном: Lite убирает canvas оптики (1→0) и blur (17→0), слова не меняются (6378/6376); canvas без role, скрыт через `div[aria-hidden=true]`-обёртку; no-JS слова = JS на всех 6 маршрутах `aaccf74` |
| 6. reduced-motion / Lite / touch / keyboard-эквивалент; фокус не теряется в blur | **SEXTANT** (кроме touch) | `data-reduced-motion`, `getAnimations()`, Lite-переключатель, tab-цели/axe, focusable-inside-blur | reduced: film-full/reader-full **2** твинa 12 000 мс (находка 4, открыт), home/DIVE/labs 0; Lite — работает как тир; keyboard: axe 0, tab-цели 11–24, skip-link ✓; **focusable-inside-blur = 0** на всех 6 поверхностях (пункт n/a — размывание нигде не содержит фокусируемых); touch — NOT RUN |
| 7. Тиры качества + бюджет кадров + измеренная стоимость (§13) | SEXTANT — только тир/режим; кадры/INP — GAUGE/CI, устройства — NOT RUN | `<html data-quality-tier|data-graphics-backend|data-experience-mode>`; htmlBytes | в headless backend `webgpu`, тир `high` @1440 / `medium` @390 (правило `viewportWidth<760 → MEDIUM`), `lite` по переключателю; ULTRA недостижим (cores < 8) — NOT RUN; htmlBytes film-full 2 330 928; кадры/INP — NOT RUN (программный GL) |
| 8. CLS/INP/axe-гейты на точном SHA | **SEXTANT** (CLS, axe); INP — NOT RUN | `accept.mjs`, `dod.mjs` (load CLS), `backnav.mjs` (Back CLS) | axe 0 на 6 маршрутах `aaccf74`; load CLS max **0.0871** (`scene-autopsy` @390), film-full 0.030/0.010, home 0.0001; **Back-CLS находка 12 открыта** (0.41/0.84; у GM-02 `3e2224b` 0.0009/0); INP — NOT RUN |
| 9. Эффект маппится на визуальный примитив (§9); нет декоративного overengineering (§11) | дизайн | — | не оцениваю |
| 10. Решение/дивергенция задокументированы (§25; docs/119 §6) | OCTANT / IRIS | наличие записей | в docs/119 есть D1–D11 — наличие видел, содержание не оценивал |

## 2. Факты на `aaccf74` — проба `harness/probes/dod.mjs` (04:04:54Z → 04:07:15Z, exit 0, console errors 0, h1 = 1, overflowX false на всех 36)

6 поверхностей × {auto, **Lite** (`localStorage['dmr:experience-mode']='lite'`), reduced (`prefers-reduced-motion: reduce`)} × {1440, 390}. «running» — число WAAPI-анимаций `playState === running` через 3,5 с после `load`.

| Поверхность | Слова 1440/390 | `<details>` всего/открыто | контролы 1440/390 | `<canvas>` auto → Lite | `filter: blur` auto → Lite | running auto → Lite → reduced | load CLS 1440 / 390 |
|---|---|---|---|---|---|---|---|
| home `/` | 363 / 361 | 1 / 0 | 17 / 16 | 0 → 0 | 0 → 0 | 11 → 8 → **0** | 0.0001 / 0.0001 |
| film-full | 6378 / 6376 | **353 / 11** | 515 / 514 | **1 (732×1444 @1440, 326×318 @390) → 0** | **17 → 0** | 69 → 65 → **2** (12 000 ms ×2) | 0.0302 / 0.0099 |
| DIVE `?spoilers=full` | 741 / 739 | 28 / 0 | 79 / 78 | 0 → 0 | 0 → 0 | 3 → 0 → 0 | 0.0018 / 0.0192 |
| labs/scene-autopsy | 371 / 369 | 1 / 0 | 15 / 14 | 0 → 0 (CSS-сцена) | 0 → 0 | 3 → 0 → 0 | 0.0539 / **0.0871** |
| labs/six-lenses | 249 / 228 | 1 / 0 | 18 / 17 | 0 → 0 | 0 → 0 | 3 → 0 → 0 | 0.0041 / 0.0022 |
| labs/living-frame | 481 / 479 (reduced 497 / 495) | 1 / 0 | 16 / 15 | **0 → 0** | 2 → 2 | 3 → 0 → 0 | 0.0025 / 0.0300 |

Пояснения: «running» в auto включает три бесконечные (14 000 / 40 000 / 5 000 ms) и до 65 анимаций с `duration: auto` (NaN в `getComputedTiming()` — scroll-driven/reveal), которые в reduced не выполняются; в Lite бесконечные на film-full тоже не выполняются (65 = только auto-анимации). `living-frame` не создала `<canvas>` ни в одном режиме за 3,5 с после load — возможно load boundary по скроллу; глубже не проверял (NOT RUN). `<canvas>` оптики без `role`/`aria-hidden`, скрыт от AX обёрткой `div[aria-hidden=true]` (цепочка `canvas < div < div < div.*_canvas[aria-hidden=true]`, вывод виден). Сырые данные: `dod/dod.json`, `dod/dod-4116.log`.

## 3. Что это меняет в приёмке SEXTANT (с этого момента)

1. В подотчёты по кандидату добавляется **DoD-блок** из измеримого подмножества: тир/бэкенд/режим с `<html data-*>`; auto vs Lite (слова равны, canvas/blur инвентарь); reduced (running); focusable-inside-blur; load CLS + Back CLS; axe/контраст на точном SHA; инвентарь details/контролов как факт. Проба — `harness/probes/dod.mjs` (VERIFIED в сессии).
2. Дизайн-пункты DoD (1, 3, 4, 9) — OCTANT/владелец; SEXTANT даёт факты и не ставит дизайн-вердикт.
3. INP, frame time, input responsiveness, touch, реальные устройства/браузеры, forced WebGL2 — **NOT RUN** в этом sandbox (программный GL); не подменять PASS. Для них — GAUGE CI / ручная проверка владельца.
4. Ничего в критериях владельца (контраст 0, axe 0, reduced, forced-colors, клавиатура, no-JS, маршруты storage/back-nav) не отменяется — DoD-блок **добавляется** к ним.

## 4. NOT RUN

Touch (жесты на устройстве), INP / frame intervals / input responsiveness (программный GL headless не репрезентативен; не измерял), тир ULTRA (cores < 8), forced WebGL2, mid/low Android / iOS Safari / desktop Safari / Firefox, dispose- lifecycle GPU-модулей, `living-frame` canvas после скролла, article/DIVE как «основной опыт» (дизайн-вердикт), содержание docs/119 §6 D1–D11, DoD на других SHA (кроме `aaccf74`), Session (`/session/truman-session-02` на `aaccf74` — 404, в пробу не входил).

## 5. Как воспроизвести

```bash
export LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH
PORT=4116 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/dod.mjs   # → /tmp/acc/dod/dod.json (нужен mkdir -p /tmp/acc/dod)
# правила OCTANT (читать по ветке, пока не смёржены):
git fetch origin "+refs/heads/arena/070bf537-deepmoviereview:refs/remotes/origin/arena/070bf537-deepmoviereview"
git show origin/arena/070bf537-deepmoviereview:docs/supermax/EXPERIENCE-CONTRACT.md
git show 3d61c4c0 -- AGENTS.md docs/09-AGENT-BUILD-RULES.md docs/119-SUPERMAX-CANONICAL-PLAN.md
```
