# SUPER MAX · OCTANT · РАУНД 13

**Роль:** независимый аудитор/советник. Только документы. **Ни один продуктовый файл репозитория не изменён**; веток/PR не создавал; слияний в репозитории не выполнял.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119` (`7378c32`), `CANDIDATES/OCTANT.md` (`5a1408b`), `ROUND-2` (`31127a7`), `ROUND-3` (`08608ce`), `ROUND-4` (`1f30eaa`), `ROUND-5` (`1563da5`), `ROUND-6` (`f313a04`), `ROUND-7` (`8a2bd43`), `ROUND-8` (`01e3a57`), `ROUND-9` (`fb3003c`), `ROUND-10` (`ea2506f`), `ROUND-11` (`336c925`), `ROUND-12` (`ccfa6f6`).

**Тема раунда 13 — замкнуть N10 на полном интегрированном кандидате.** Раунд 11 проверил комбинацию (вариант B + HashTarget) на ENG отдельно. Раунд 13 пересобирает **полный P4 union** (ENG × E81, 33 конфликта по рецепту раунда 10), добавляет вариант B и замеряет N10 на интегрированном кандидате (E81-контент + ENG-фиксы + вариант B). Это финальная верификация лечения N10 перед приёмкой.

**Статус эксперимента.** P4 union пересобран в `/tmp/wt-p4` (33/33 конфликта), вариант B применён, замерен, **откачен** (`git reset --hard`), worktree git-clean, сервер `:3919` остановлен. Это **верификация на интегрированном кандидате**, не поставка.

**Главный результат:** N10 **полностью закрыт на полном P4 union** — CLS 0.2902→**0.0008** (1440) и 0.5135→**0.0099** (390), приземление −342/−328→**+160/+140**, фокус перенесён, no-JS/blocked сохранены, **214/214** тестов, axe **31/2** (без регресса).

---

## 1. Пересборка P4 union

P4 union пересобран по рецепту раунда 10 (`round10-p4-conflict-resolution.txt`): `git merge --no-commit --no-ff a273cd0` на ENG `d820fae` ⇒ **ровно 33 конфликта** (подтверждение раунда 7). Диспозиции: класс A (9) take-E81; класс C (8) union infra/audit; класс B (16) union reader-core. Все 33 разрешены, маркеров нет.

**Коррекция рецепта раунда 10 (важно):** semantic-patch раунда 10 удалял импорты `requireFilmPackageBySlug`, `homepageFeaturedFilmSlug`, `isPreviewContentEnabled` из `layout.tsx` с обоснованием «ENG body doesn't use them». Но при разрешении `layout.tsx` как **E81** (take-theirs) тело layout **использует** эти символы (строки 37–38, 48: `homepageFilmPackage = requireFilmPackageBySlug(homepageFeaturedFilmSlug)`, `previewContentEnabled = isPreviewContentEnabled()`, guard draft-контента). Удаление импортов даёт **TS2304/TS2552**. **Импорты восстановлены** ⇒ tsc 0. Dedupe `catalogTeaser` в `content.ts` по-прежнему нужен. Вывод: semantic-patch раунда 10 был для другого разрешения layout; с E81-layout импорты обязательны.

---

## 2. Вариант B на P4

Вариант B = перенос `<ReadingOutline …>` из-под `</header>` в позицию перед `</article>` (1 строка). Применён к разрешённому `article-view.tsx` P4 union. Гидрированный компактный контрол порталится в слот хедера; меняется только место no-JS-фолбэка.

---

## 3. N10 на интегрированном кандидате

Доказательства: `round13-n10-p4-variantB.json`, `round13-n10-p4-blocked.json`.

| Метрика | P4 база (раунд 10) | P4 + вариант B (раунд 13) |
|---|---|---|
| CLS deep-link 1440 | 0.2902 | **0.0008** (good) |
| CLS deep-link 390 | 0.5135 | **0.0099** (good) |
| targetTop 1440 | −342 | **+160** (видна) |
| targetTop 390 | −328 | **+140** (видна) |
| **focused (HashTarget)** | true | **true** (сохранён) |
| plain-1440 CLS | 0.0277 | 0.0008 |
| no-JS фолбэк | 5 ссылок | **5 ссылок** (сохранён) |

**Blocked-bundles:** `fallbackOutlineVisible: true`, `fallbackLinks: 5`, `articleTextChars: 18123`, `sectionLinksInArticle: 8` — фолбэк сохранён на интегрированном кандидате.

---

## 4. Гейты на P4+вариант B сборке

Доказательства: `round13-n10-p4-verification.txt`, `round13-n10-p4-axe-summary.json`.

| Гейт | Результат |
|---|---|
| tsc | **0 ошибок** |
| lint (eslint + oxlint) | **0/0**, 257 файлов |
| Доменные тесты | **214/214** |
| Родной axe (chromium, 31 скан) | **2 FAIL** |

База P4 axe была **31/2** ⇒ вариант B **не добавляет** axe-провалов. Остаток — pre-existing spoilerControl landmark-unique (раунд 10), лечится решением владельца, не вариантом B.

---

## 5. Петля N10 замкнута на обоих уровнях

| Раунд | Стенд | CLS/приземление | Фокус |
|---|---|---|---|
| 7 | диагноз | 502-px фолбэк | корень |
| 8 | E81 + вариант B | исправлено | нет (focused: false) |
| 10 | P4 union (HashTarget) | остаётся | исправлено (focused: true) |
| 11 | ENG + вариант B + HashTarget | **исправлено** | **исправлено** |
| **13** | **полный P4 + вариант B + HashTarget** | **исправлено** | **исправлено** |

**Вывод:** лечение N10 (вариант B + HashTarget) верифицировано **и на компоненте-носителе (ENG, раунд 11), и на полном интегрированном кандидате (P4, раунд 13)**. Оба средства обязательны в релизе.

---

## 6. Что НЕ проверено (честные пробелы)

- Компромисс варианта B (оглавление внизу для no-JS/blocked) **не оценивался** физическим AT/скринридером.
- Firefox/WebKit, rendered-contrast, INP, троттлинг/Lighthouse — вне проверки (Chromium-only, локально, без троттлинга).
- Эксперимент откачен; интеграция на точном SHA владельца **не выполнялась**. Продакшн (`4fc661b`) не затронут.
- Остаток axe (spoilerControl landmark-unique) — pre-existing, требует решения владельца (разные aria-label vs один контрол).

---

## 7. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH
# P4 union: git merge --no-commit --no-ff a273cd0 на ENG d820fae; 33 конфликта по рецепту раунда 10
# semantic: catalogTeaser dedupe (content.ts); layout импорты ВОССТАНОВИТЬ (E81 body uses them)
# вариант B: <ReadingOutline …> -> перед </article>
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test npm run build
npx next start -p 3919 -H 0.0.0.0
node /tmp/arena-browser/n10-ab.mjs 3919 p4-variantB     # CLS 0.0008/0.0099, focused:true, +160/+140
node /tmp/arena-browser/n10-blocked-port.mjs 3919       # фолбэк видим, 5 ссылок, 18123 символов
npx tsc --noEmit                                         # 0
npm run lint                                             # 0/0, 257
node scripts/run-regression-tests.mjs                    # 214/214
# axe: 31 скан / 2 FAIL (как база P4)
# ОТКАТ: git reset --hard HEAD; rm .git/MERGE_HEAD; worktree чист
```

**Файлы доказательств (`evidence/`):** `round13-n10-p4-variantB.json`, `round13-n10-p4-blocked.json`, `round13-n10-p4-axe-summary.json`, `round13-n10-p4-verification.txt`.

---

## 8. Рекомендации (приоритет)

1. **N10 — лечение готово и верифицировано на интегрированном кандидате.** Применить **вариант B + HashTarget** в P4. Измерено на полном union: CLS 0.2902→**0.0008** / 0.5135→**0.0099**, приземление +160/+140, фокус перенесён, no-JS/blocked сохранены, 214/214 тестов, axe 31/2.
2. **Коррекция рецепта раунда 10:** при разрешении `layout.tsx` как E81 **не удалять** импорты `requireFilmPackageBySlug`/`homepageFeaturedFilmSlug`/`isPreviewContentEnabled` — E81-тело их использует. Semantic-patch раунда 10 применять только к `content.ts` (catalogTeaser dedupe).
3. **Компромисс за владельцем:** оглавление внизу для no-JS/blocked; оценить физическим AT.
4. **Остаток axe (spoilerControl):** решить — разные aria-label для двух контролов vs один контрол. Pre-existing, не merge-born.
5. **Порядок релиза без изменений:** #156 → #157 (N1/N8 + AXE-1/2 + N11 + **N10: вариант B + HashTarget**) → P2 (рецепт раунда 9) → P3 → P4 (рецепт раунда 10 **с коррекцией layout** + вариант B) → P5–P9; родной гейт + lint после каждого пакета на точном SHA.
6. **Не принимать локальный зелёный за продакшн-приёмку.** Финал — развёрнутый кандидат, Firefox/WebKit, физическое AT, полный Lighthouse.

---

*OCTANT, раунд 13. Только документы. Эксперимент вне репозитория, откачен, worktree чист. Точные SHA, сырые доказательства, честные пробелы. N10 замкнут на полном интегрированном кандидате: диагноз (7) → половина лечения (8, 10) → полное лечение на ENG (11) → полное лечение на P4 (13). Никаких PASS для непроверенного; локальное ≠ продакшн.*
