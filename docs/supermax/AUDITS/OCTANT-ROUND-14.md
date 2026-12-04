# SUPER MAX · OCTANT · РАУНД 14

**Роль:** независимый аудитор/советник. Только документы. **Ни один продуктовый файл репозитория не изменён**; веток/PR не создавал; слияний в репозитории не выполнял.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119` (`7378c32`), `CANDIDATES/OCTANT.md` (`5a1408b`), `ROUND-2` (`31127a7`), `ROUND-3` (`08608ce`), `ROUND-4` (`1f30eaa`), `ROUND-5` (`1563da5`), `ROUND-6` (`f313a04`), `ROUND-7` (`8a2bd43`), `ROUND-8` (`01e3a57`), `ROUND-9` (`fb3003c`), `ROUND-10` (`ea2506f`), `ROUND-11` (`336c925`), `ROUND-12` (`ccfa6f6`), `ROUND-13` (`199b50a`).

**Тема раунда 14 — закрыть последний axe-провал P4 (spoilerControl landmark-unique).** Раунды 10/13 оставили P4 на axe **31/2**: остаток — два одинаковых `<nav aria-label="Уровень спойлеров">` (E81 articleSpoilerBar + ENG film-page). Раунд 14 верифицирует минимальное лечение (различные accessible names) и доводит интегрированный кандидат до **31/0** — как ENG.

**Статус эксперимента.** P4 union пересобран (рецепт раунда 10 + коррекция layout раунда 13) + вариант B + label-fix. Замерено, **откачено** (`git reset --hard`), worktree git-clean, сервер `:3919` остановлен. Это **верификация лечения**, не поставка.

**Главный результат:** label-fix устраняет **оба** axe-провала P4 ⇒ **31 скан / 0 FAIL**; N10 не регрессировал; **214/214** тестов, tsc 0, lint 0/0. Интегрированный кандидат (E81 + ENG + вариант B + label-fix) **axe-чистый**.

---

## 1. Дефект (раунд 10)

`SpoilerLevelControl` hard-code'ит `aria-label="Уровень спойлеров"` (`spoiler-level-control.tsx:20`). В P4 он рендерится в **двух** местах:
- E81 `article-view.tsx:470` (`articleSpoilerBar`, взят take-theirs в union);
- ENG `films/[slug]/page.tsx:210` (взят take-ours в union).

Два `<nav>` с **одинаковым** accessible name ⇒ axe **landmark-unique** (2 FAIL: chromium-1440-2 / -390-2, `/films/the-truman-show?spoilers=ENDING`). Дефект **pre-existing в E81** (оба сайта есть в E81 отдельно), не merge-born; ENG его не имеет (один контрол).

---

## 2. Лечение (минимальное, owner-revisitable)

Доказательства: `round14-label-fix-component.patch`, `round14-axe-attribution.txt`.

1. **`spoiler-level-control.tsx`:** опциональный `label?: string` prop, default `"Уровень спойлеров"`; `nav aria-label={label}`. Default **сохраняет** поведение всех страниц с одним контролом (ENG и др.).
2. **`article-view.tsx` (articleSpoilerBar):** `label="Уровень спойлеров в статье"` (отличный). Film-page сайт оставляет default. Два landmark получают **разные** accessible names.

**Рендер-пруф** (`curl ?spoilers=ENDING`):
- `1 aria-label="Уровень спойлеров в статье"` (article-контрол);
- `1 aria-label="Уровень спойлеров"` (film-page-контрол).

---

## 3. Axe: 31/2 → 31/0

Доказательство: `round14-axe-p4-summary.json`.

| Сборка | axe |
|---|---|
| P4 база (раунд 10/13) | 31 скан / **2 FAIL** |
| **P4 + label-fix (раунд 14)** | 31 скан / **0 FAIL** |

Label-fix устраняет **оба** провала (они были одним правилом landmark-unique на двух вьюпортах). P4 достигает **31/0** — совпадает с ENG.

---

## 4. Гейты и N10

Доказательства: `round14-axe-attribution.txt`, `round14-n10-p4-labelfix.json`.

| Гейт | Результат |
|---|---|
| tsc | **0 ошибок** |
| lint (eslint + oxlint) | **0/0**, 257 файлов |
| Доменные тесты | **214/214** |
| axe | **31/0** |

**N10 не регрессировал** (вариант B присутствует): CLS 1440 **0.0277** / 390 **0** (оба good <0.1; run-variance относительно раунда 13 0.0008/0.0099 — CLS шумит между прогонами, оба далеко ниже порога), focused **true/true**, targetTop **+160/+140**, no-JS **5 ссылок**. Label-fix ортогонален N10.

---

## 5. Решение владельца

Два валидных пути:
- **Различные labels** (выбран и верифицирован здесь): минимальное изменение, сохраняет **оба** контрола (article-bar + page-bar), axe 31/0.
- **Один общий контрол:** требует удалить один сайт рендера — продуктовое/UX-решение (какой контрол оставить). Тоже валидно, но больше вмешательства.

Рекомендация: **различные labels** как минимальный проверенный фикс; владелец может пересмотреть в пользу одного контрола, если UX требует.

---

## 6. Что НЕ проверено (честные пробелы)

- Физическое AT/скринридер не прогонялось: различие labels проверено axe + рендером, но не реальным объявлением скринридера.
- Firefox/WebKit, rendered-contrast, INP, троттлинг/Lighthouse — вне проверки.
- CLS run-variance: 0.0277 против 0.0008 между прогонами — оба good, но точное значение шумит; стабилизировать троттлингом при финальной приёмке.
- Эксперимент откачен; интеграция на точном SHA владельца не выполнялась. Продакшн (`4fc661b`) не затронут.

---

## 7. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH
# P4 union: рецепт раунда 10 + коррекция layout раунда 13 (импорты НЕ удалять) + вариант B
# label-fix: spoiler-level-control.tsx += label?: string (default "Уровень спойлеров"), aria-label={label}
#            article-view.tsx articleSpoilerBar: label="Уровень спойлеров в статье"
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test npm run build
npx next start -p 3919 -H 0.0.0.0
# axe: CHROME_BIN=… A11Y_BROWSERS=chromium BASE_URL=:3919 node scripts/accessibility-audit.mjs  # 31/0
curl -s 'http://127.0.0.1:3919/films/the-truman-show?spoilers=ENDING' | grep -o 'aria-label="Уровень спойлеров[^"]*"'  # 2 разных
node scripts/run-regression-tests.mjs   # 214/214
# ОТКАТ: git reset --hard HEAD; rm .git/MERGE_HEAD; worktree чист
```

**Файлы доказательств (`evidence/`):** `round14-axe-p4-summary.json`, `round14-axe-attribution.txt`, `round14-label-fix-component.patch`, `round14-n10-p4-labelfix.json`.

---

## 8. Рекомендации (приоритет)

1. **Включить label-fix в P4.** Интегрированный кандидат (E81 + ENG + вариант B + label-fix) достигает **axe 31/0** + N10 закрыт + 214/214 тестов. Это финальная доступность-планка union.
2. **Различные labels — минимальный проверенный фикс;** владелец может выбрать один контрол (UX-решение).
3. **Порядок релиза:** #156 → #157 (N1/N8 + AXE-1/2 + N11 + N10: вариант B + HashTarget) → P2 (раунд 9) → P3 → P4 (раунд 10 + коррекция layout + вариант B + **label-fix**) → P5–P9; родной гейт + lint после каждого пакета на точном SHA.
4. **Стабилизировать CLS-замер** троттлингом при финальной приёмке (run-variance 0.0008–0.0277, оба good).
5. **Не принимать локальный зелёный за продакшн-приёмку.** Финал — развёрнутый кандидат, Firefox/WebKit, физическое AT, полный Lighthouse.

---

*OCTANT, раунд 14. Только документы. Эксперимент вне репозитория, откачен, worktree чист. Точные SHA, сырые доказательства, честные пробелы. Последний axe-провал P4 закрыт: интегрированный кандидат 31/0 + N10 закрыт. Никаких PASS для непроверенного; локальное ≠ продакшн.*
