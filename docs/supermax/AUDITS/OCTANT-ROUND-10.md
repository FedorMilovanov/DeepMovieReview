# SUPER MAX · OCTANT · РАУНД 10

**Роль:** независимый аудитор/советник. Только документы. **Ни один продуктовый файл репозитория не изменён**; веток/PR не создавал; слияний в репозитории не выполнял.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119` (`7378c32`), `CANDIDATES/OCTANT.md` (`5a1408b`), `ROUND-2` (`31127a7`), `ROUND-3` (`08608ce`), `ROUND-4` (`1f30eaa`), `ROUND-5` (`1563da5`), `ROUND-6` (`f313a04`), `ROUND-7` (`8a2bd43`), `ROUND-8` (`01e3a57`), `ROUND-9` (`fb3003c`).

**Тема раунда 10 — проверить рецепт P4 сборкой.** Раунд 7 измерил 33 конфликта ENG×E81 и разложил их на классы A/B/C, но union **не собран и не гейчен**. Раунд 10 закрывает это — как раунд 9 для P2. P4 — самый крупный пакет релиза, и именно ENG несёт фиксы AXE-1/AXE-2 и HashTarget.

**Статус эксперимента.** Одноразовый worktree `/tmp/wt-p4` @ `d820fae` (ENG), merge `a273cd0` (E81). Правки только там, **откачены** (`git reset --hard`), worktree git-clean, сервер `:3919` остановлен. Это **верификация рецепта**, не поставка.

**Главный результат:** P4 собирается и гейтится зелёным (**214/214**, tsc 0, lint 0/0 257, build 0). **ENG исправляет breadcrumbs-дубль и AXE-2** (axe 4→2 FAIL) и **переносит фокус** на якорь (HashTarget, `focused: true`). Но **CLS/приземление N10 остаются** — нужен вариант B раунда 8. Семантическая цена: **merge-born дубль `catalogTeaser`** (пойман tsc) + неиспользуемые импорты (пойманы lint). Остаток: spoilerControl-дубль, предсуществующий в E81.

---

## 1. Сборка: 33 конфликта — предсказание раунда 7 подтверждено

`git merge --no-commit --no-ff a273cd0` в worktree @ `d820fae` ⇒ **ровно 33 конфликта**, тот же список, что `merge-tree` раунда 7. База `4fc661b`. Направление: HEAD=ENG (ours), E81 (theirs).

| Класс | Файлов | Диспозиция | Итог |
|---|---|---|---|
| **A** — homepage/header/observatory (handoff-excluded) | 9 | взять E81 | `checkout --theirs`, механически |
| **B** — ядро читателя/сеанса | 16 | UNION | ручное согласование |
| **C** — инфраструктура/аудит | 8 | UNION / решение | union наборов + решения |

---

## 2. Разрешение (ключевые решения)

Доказательство: `round10-p4-conflict-resolution.txt`.

**Класс C:** раннер — UNION (+ENG `spoiler-contract.test.js`). `regression.test.ts` — union **ENG session-набора** (~265 строк) + **E81 scene-study-набора** (~290 строк); hunk 2 — **E81 rename-safe wordmark-тест** (N11: под caustics-header; ENG hard-code `deep-waters` устарел). `accessibility-audit.mjs` hunk 3 — **ENG `.articleQualifications` = AXE-2 фикс**. `AGENTS.md` — ENG-версия (точнее: исправляет overgeneralization E81 «never from argv»). ios-probe/canonical-reader/style-contract/reading-quality — E81-суперсеты под E81-header/homepage.

**Класс B:** `article-view.tsx` (8 hunks) и `film-article-reading.tsx` (4 hunk) — **полный UNION**: HashTarget + SessionInvitation + sessionInvite/bondsInvite (ENG) **и** FilmEntryPlate + StudyEntry + sceneStudyEntry + articleSpoilerBar (E81) сосуществуют. `spoiler-deep-link-guard` — ENG-суперсет (открывает все вложенные details + scroll). `film-registry` — ENG session-импорты. `visual-assets` — E81 `causticsHeroMasterAsset`. `dive-entry`/`film-quest-engine` — E81 (N11 rename). 7 CSS — E81 (refinement'ы `:not(.claimLedger)` защищают типографику ledger-note, `-webkit-` префиксы, study.css import, reduced-motion guard; косметика — новее E81).

---

## 3. Семантическая цена — урок раунда 9 подтверждён на P4

Доказательства: `round10-p4-semantic-fixes.patch` (30 строк / 2 файла), `round10-p4-gates.txt`.

После разрешения 33 конфликтов авто-мерж **вне конфликтных маркеров** породил:

| Дефект | Кто поймал | Фикс |
|---|---|---|
| **Дубль `catalogTeaser?: string`** в типе `ShellFilm` (`content.ts`, авто-merged) | **tsc** (TS2300 duplicate identifier) | убран голый дубль, оставлен документированный ENG |
| 3 неиспользуемых импорта `layout.tsx` (E81-импорты, тело ENG их не использует) | **lint** | удалены |

**Вывод:** урок раунда 9 («разрешение конфликтов ≠ завершение пакета; ревизовать авто-merged регионы») **подтверждён на P4**. Разница с P2: там дубль `ClaimLedgerNote` был **невидим для tsc/lint** (ловил только ратчет), здесь дубль `catalogTeaser` — **видим tsc** (duplicate identifier в типе). Класс тот же, видимость разная.

**Проверка ledger-дублей P2-паттерна:** детектор по `module-components.tsx` ⇒ **0 дублей**. ENG×E81 **не** воспроизводит паттерн REGE×E81 (module-components не был P4-конфликтом). То есть P2-специфичный дефект не переносится на P4 автоматически.

---

## 4. Axe: ENG исправляет breadcrumbs + AXE-2 (4→2 FAIL)

Доказательства: `round10-p4-axe-summary.json`, `round10-p4-axe-attribution.txt`.

| | База E81 | P4 union |
|---|---|---|
| Сканов | 25 | **31** (ENG сканирует больше reader/session-состояний) |
| FAIL | 4 | **2** |
| landmark-unique узлы | **2**: breadcrumbs + spoilerControl | **1**: только spoilerControl |

**Исправлено ENG:** breadcrumbs-дубль (`#article-top > .breadcrumbs`) — **исчез**; AXE-2 (canonical-qualifications, селектор `.articleQualifications`) — **починен**.

**Остаток (предсуществует в E81, НЕ merge-born):** spoilerControl-дубль — **два render-сайта** `<nav aria-label="Уровень спойлеров">`: `article-view.tsx:484` (E81 articleSpoilerBar) + `films/[slug]/page.tsx:210`. Оба есть в E81 отдельно ⇒ наследуется. Кандидат-фикс (решение владельца): различные aria-label либо один контрол. Единолично не решал.

---

## 5. N10: фокус исправлен, CLS/приземление остаются

Доказательство: `round10-p4-cls.json`.

| Метрика | База E81 | P4 union |
|---|---|---|
| CLS deep-link 1440 / 390 | 0.2893 / 0.5079 | 0.2902 / 0.5135 |
| targetTop 1440 / 390 | −342 / −328 | −342 / −328 |
| **focused** | **false** | **true** |
| no-JS фолбэк | 5 ссылок | 5 ссылок |

**HashTarget ENG переносит фокус** на цель (`focused: true`) — это **отдельный дефект фокуса**, который раунд 8 отметил как нелечимый вариантом B. **P4 его лечит.** Но **CLS и визуальное приземление остаются** (`reading-outline.tsx` в ENG идентичен — 502-px фолбэк всё ещё схлопывается). ⇒ **N10 = два дополняющих дефекта:** фокус (лечит P4/HashTarget) + CLS/приземление (лечит вариант B раунда 8). Применять **оба** средства.

---

## 6. Финальные гейты union

| Гейт | Результат |
|---|---|
| `tsc --noEmit` | **0** (после dedup `catalogTeaser`) |
| `npm run lint` | **0/0, 257 файлов** |
| Доменные тесты (UNION 3 наборов) | **214/214** |
| Продакшн-сборка | **exit 0**, compiled 13.7s |
| Родной axe (chromium) | **31 скан / 2 FAIL** (база 25/4; breadcrumbs+AXE-2 исправлены) |

---

## 7. Что НЕ проверено (честные пробелы)

- Union — **ENG×E81 (P4)**, не полный кандидат. **N1** (study-маршрут 404) и **N8** (арт хедера 404) в P4 **не лечатся** — отдельные пакеты; класс A взял E81-header со ссылками на отсутствующие caustics-ассеты ⇒ N8 наследуется (в этом раунде по HTTP не замерялся).
- spoilerControl-дубль — остаток, **форма фикса за владельцем**; физическим AT не оценивался.
- Косметические CSS-значения (line-height 1.16, footer display-font, filmRowRead gold) взяты у E81 как более новые — **владелец может пересмотреть**; гейты их не ловят.
- Авто-merged регионы вне найденного `catalogTeaser`-дубля **не ревизованы поштучно**; P4-набор (214 тестов) **не содержит** evidence-reliability ратчетов REGE — тихие ledger-дубли, если бы были, не ловились бы (детектор показал 0).
- Firefox/WebKit, rendered-contrast, INP, троттлинг/Lighthouse, нативное AT — вне проверки.
- Эксперимент откачен; интеграция на точном SHA владельца **не выполнялась**. Продакшн (`4fc661b`) не затронут.

---

## 8. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH
git worktree add --detach /tmp/wt-p4 d820fae            # ENG
cd /tmp/wt-p4 && git merge --no-commit --no-ff a273cd0  # E81 => 33 конфликта
# класс A: git checkout --theirs <9 файлов>; B/C: по round10-p4-conflict-resolution.txt
npm ci; npx tsc --noEmit                                 # ловит catalogTeaser-дубль => фикс
npm run lint                                             # ловит unused layout-импорты => фикс
node scripts/run-regression-tests.mjs                    # 214/214
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true npm run build   # 0
# axe: CHROME_BIN=… A11Y_BROWSERS=chromium BASE_URL=:3919 node scripts/accessibility-audit.mjs  # 31/2
# CLS: node /tmp/arena-browser/n10-ab.mjs 3919 p4-union   # focused:true, CLS 0.29/0.51
# ОТКАТ: git reset --hard HEAD   # worktree чист
```

**Файлы доказательств (`evidence/`):** `round10-p4-conflict-resolution.txt`, `round10-p4-semantic-fixes.patch`, `round10-p4-gates.txt`, `round10-p4-axe-summary.json`, `round10-p4-axe-attribution.txt`, `round10-p4-cls.json`.

---

## 9. Рекомендации (приоритет)

1. **P4 — рецепт проверен.** Полный пакет = 33 диспозиции (A9/B16/C8) + **dedup `catalogTeaser`** + **удаление unused layout-импортов**. Патч семантических фиксов — 30 строк / 2 файла. Гейты зелёные: 214/214, tsc 0, lint 0/0 257, build 0.
2. **P4 несёт реальные фиксы:** breadcrumbs-дубль + AXE-2 (axe 4→2) и **перенос фокуса HashTarget** (`focused: true`). Это аргумент в пользу включения ENG в релиз.
3. **N10 лечить двумя средствами:** P4/HashTarget (фокус) **+** вариант B раунда 8 (CLS/приземление). По отдельности каждый закрывает только половину.
4. **Остаток spoilerControl-дубля** (предсуществующий E81): два `<nav aria-label="Уровень спойлеров">`. Решение владельца — различные метки либо один контрол.
5. **Урок раунда 9 работает и на P4:** авто-merged регионы требуют ревизии; tsc поймал `catalogTeaser`-дубль, lint — unused импорты. Гнать **полный** гейт на union, не только разрешение маркеров.
6. **N1/N8 остаются вне P4** — дешёвые победы раунда 6 (study-маршрут 5.9 KB, 2 ассета хедера 83.7 KB) по-прежнему в #157/P3.
7. **Порядок релиза без изменений:** #156 → #157 (AXE-1/2/N8/N11/N1/N10-вариант-B) → P2 (рецепт раунда 9) → P3 → **P4 (рецепт раунда 10)** → P5–P9; родной гейт + lint после каждого пакета на точном SHA.
8. **Не принимать локальный зелёный за продакшн-приёмку.** Финал — развёрнутый кандидат, Firefox/WebKit, физическое AT, полный Lighthouse.

---

*OCTANT, раунд 10. Только документы. Эксперимент вне репозитория, откачен, worktree чист. Точные SHA, сырые доказательства, честные пробелы. Никаких PASS для непроверенного; локальное ≠ продакшн; разрешение конфликтов ≠ завершение пакета.*
