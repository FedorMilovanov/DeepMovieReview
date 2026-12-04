# SUPER MAX · OCTANT · РАУНД 12

**Роль:** независимый аудитор/советник. Только документы. **Ни один продуктовый файл репозитория не изменён**; веток/PR не создавал; слияний в репозитории не выполнял.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119` (`7378c32`), `CANDIDATES/OCTANT.md` (`5a1408b`), `ROUND-2` (`31127a7`), `ROUND-3` (`08608ce`), `ROUND-4` (`1f30eaa`), `ROUND-5` (`1563da5`), `ROUND-6` (`f313a04`), `ROUND-7` (`8a2bd43`), `ROUND-8` (`01e3a57`), `ROUND-9` (`fb3003c`), `ROUND-10` (`ea2506f`), `ROUND-11` (`336c925`).

**Тема раунда 12 — проверить дешёвые победы релиза N1/N8 на #157.** Раунд 6 назвал их самыми дешёвыми (study-маршрут 5.9 KB + 2 ассета хедера 83.7 KB), но они **не применялись и не замерялись**. Раунд 12 применяет их к E81 (PR157), замеряет 404→200 и регресс-гейты, затем откачивает. Это шаг «#157 pre-fixes» плана релиза.

**Статус эксперимента.** E81 (`a273cd0`) + N1 (маршрут из GM-02 `42232aa`) + N8 (ассеты из GM-02). Применено, замерено, **откачено** (файлы удалены), worktree git-clean, сервер `:3212` остановлен. Это **верификация фикса**, не поставка.

**Главный результат:** обе дешёвые победы **закрывают 404 и работают** — study-маршрут рендерит контент со спойлер-порогом и noindex, ассеты хедера отдают 200 с верными байтами/типом; **196/196** тестов, axe **25/4** (как база E81 — регресса нет).

---

## 1. Что применено

| Фикс | Источник (GM-02 `dcd061ab` / `42232aa`) | Размер |
|---|---|---|
| **N1** study-маршрут | `src/app/films/[slug]/study/[studyId]/page.tsx` | 5859 B |
| **N8** эмблема хедера | `public/art/caustics-emblem.png` | 38544 B |
| **N8** hover-видео хедера | `public/art/caustics-hover.mp4` | 45221 B |

Все импорты маршрута **разрешимы в E81**: `filmPackages`, `getFilmPackageBySlug`, `getSceneStudyConfig`, `getSceneStudyStills`, `listSceneStudies`, `resolveStudyIllustration`, `projectSceneStudy`, `EPISTEMIC_LABELS`, `getArticleMeasurementBundle`, `filmStillsServable`, `isPreviewContentEnabled`, `siteIndexingEnabled`; компоненты `SceneStudy`, `SpoilerLevelControl`, `Breadcrumbs` — на месте. Сборка exit 0, маршрут `/films/[slug]/study/[studyId]` зарегистрирован.

---

## 2. N8 — ассеты хедера: 404 → 200

Доказательство: `round12-n1n8-verification.txt`.

| URL | База E81 | E81 + N8 |
|---|---|---|
| `/art/caustics-emblem.png` | 404 | **200**, 38544 B, `image/png` |
| `/art/caustics-hover.mp4` | 404 | **200**, 45221 B, `video/mp4` |

**Ссылки хедера подтверждены в исходнике E81 (`site-header.tsx`):**
- `:175` `poster="/art/caustics-emblem.png"` (width 144, height 144, muted, loop, playsInline, preload="none") — эмблема как SSR-poster (1 ссылка в HTML).
- `:165` `if (!video.getAttribute("src")) video.src = "/art/caustics-hover.mp4";` — видео ставится **лениво при наведении** (0 ссылок в SSR, ожидаемо).

Оба URL теперь 200 с верными байтами/типом ⇒ poster и hover-видео хедера больше не битые. Кодек hover-видео проверен ffprobe в раунде 4 (h264 baseline) — совместим с Chromium.

---

## 3. N1 — study-маршрут: 404 → 200

Доказательство: `round12-n1n8-verification.txt`.

**Корректный studyId = `kitchen`** (`trumanSceneStudies = [trumanKitchenStudy]`, `id: "kitchen"`). Ранние 404 были от **неверных id** (`truman`, `duel-kitchen`), не от маршрута.

| URL | Код | Что |
|---|---|---|
| `/films/the-truman-show/study/kitchen?spoilers=MAJOR` | **200** | контент |
| `/films/the-truman-show/study/kitchen?spoilers=FULL` | **200** | 75366 B, SCENE STUDY, kitchen-cocoa кадры |
| `/films/the-truman-show/study/kitchen` (без спойлеров) | **200** | спойлер-порог (`Порог спойлеров`, `study-gate-title`) |
| `/films/the-truman-show/study/bogus` | **404** | корректный notFound для неизвестного study |

**noindex присутствует** (`robots noindex`) — study есть исследовательский инструмент, каноническая статья остаётся индексируемой (canonical `/films/the-truman-show`). Спойлер-монотонность сохранена: без спойлеров — порог, со спойлерами — контент.

---

## 4. Гейты на E81+N1/N8 сборке

Доказательства: `round12-n1n8-verification.txt`, `round12-n1n8-e81-axe-summary.json`.

| Гейт | Результат |
|---|---|
| Доменные тесты | **196/196** |
| Родной axe (chromium, 25 сканов) | **4 FAIL** |

База E81 axe была **25/4** ⇒ N1/N8 **не добавляют** axe-провалов. Остаются pre-existing landmark-unique (spoilerControl) + AXE-2 — их лечат ENG/P4 (раунд 10), не N1/N8.

---

## 5. Что НЕ проверено (честные пробелы)

- **N8:** проверено достижимость URL + ссылка в HTML + кодек (раунд 4). Фактическое воспроизведение hover-видео при наведении **визуально не замерялось** (ленивая загрузка требует события hover).
- **N1:** проверено HTTP + контент + спойлер-порог + noindex. Физическое AT/скринридер на study-странице **не прогонялось**.
- Эксперимент откачен; интеграция на точном SHA владельца **не выполнялась**. Продакшн (`4fc661b`) не затронут.
- study-маршрут взят из GM-02 как есть; его собственная доступность/производительность вне этого замера.

---

## 6. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH
# E81 собран в /tmp/wt-e81 @ a273cd0; база: оба ассета 404
mkdir -p "src/app/films/[slug]/study/[studyId]"
cp /tmp/wt-dcd/src/app/films/[slug]/study/[studyId]/page.tsx "src/app/films/[slug]/study/[studyId]/page.tsx"
cp /tmp/wt-dcd/public/art/caustics-emblem.png /tmp/wt-dcd/public/art/caustics-hover.mp4 public/art/
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test npm run build
npx next start -p 3212 -H 0.0.0.0
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3212/art/caustics-emblem.png   # 200
curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:3212/films/the-truman-show/study/kitchen?spoilers=FULL'  # 200
node scripts/run-regression-tests.mjs    # 196/196
# axe: 25 сканов / 4 FAIL (как база E81)
# ОТКАТ: rm маршрут + 2 ассета; worktree чист
```

**Файлы доказательств (`evidence/`):** `round12-n1n8-verification.txt`, `round12-n1n8-e81-axe-summary.json`.

---

## 7. Рекомендации (приоритет)

1. **N1/N8 — включить в pre-fixes #157.** Самые дешёвые победы релиза подтверждены: N1 = восстановить 1 файл маршрута (5859 B), N8 = восстановить 2 ассета (83765 B). Оба закрывают 404, рендерят корректно, сохраняют спойлер-порог + noindex, не добавляют тест/axe-регрессов.
2. **N1 studyId = `kitchen`** — при интеграции убедиться, что ссылки на study используют корректный id (не `truman`/`duel-kitchen`).
3. **N8 hover-видео** — ленивая загрузка при наведении; проверить фактическое воспроизведение в браузере при финальной приёмке (кодек совместим, URL достижим).
4. **Порядок релиза без изменений:** #156 → #157 (**N1/N8** + AXE-1/2 + N11 + **N10: вариант B + HashTarget**) → P2 (рецепт раунда 9) → P3 → P4 (рецепт раунда 10) → P5–P9; родной гейт + lint после каждого пакета на точном SHA.
5. **Не принимать локальный зелёный за продакшн-приёмку.** Финал — развёрнутый кандидат, Firefox/WebKit, физическое AT, полный Lighthouse.

---

*OCTANT, раунд 12. Только документы. Эксперимент вне репозитория, откачен, worktree чист. Точные SHA, сырые доказательства, честные пробелы. Дешёвые победы N1/N8 проверены и готовы к включению в #157. Никаких PASS для непроверенного; локальное ≠ продакшн.*
