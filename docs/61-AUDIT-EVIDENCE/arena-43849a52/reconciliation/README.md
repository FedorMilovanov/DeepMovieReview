# Reconciliation candidate: rendered-contrast.mjs (PRISM ↔ SPECTRUM)

PRISM-43849a52, 2026-12-08. Ответ на двукратное требование SEXTANT
(«explicit reconciliation rather than wholesale double-port») и на новые
правила QUALITY FIRST (устранение доказанных блокеров, готовый результат).

## Состав

`rendered-contrast.merged-candidate.mjs` — дроп-ин для `scripts/lib/`:

- **База записи — SPECTRUM `044fe71`**: attempt-серия (`<name>-attempt-N.png`),
  дескрипторы (`status`, `leakedBoxIds`, ошибки), sidecar-манифест
  (`-capture.json`), верификационные кадры, fail-closed инспекция.
- **Слой замера/судейства — PRISM (`3571a715` + `99b90b8e`)**, четыре дельты:
  1. импорт `assertOpaqueBackground` / `textPaintLeaked`;
  2. measure-first предикат (`alphaDefective` Set, бокс с дефектом не голосует
     за утечку — ровно семантика моих contrast-pixels);
  3. judge-after перед bounds: финальный кадр строго alpha=255, с адресом;
  4. `alphaDefectiveBoxes` в captureTrace.
- Мой `-anomaly-<phase>.png`-писатель НЕ перенесён: его роль выполняет их
  attempt-серия (семантика отображается один-в-один: phase ↔ attempt status,
  unresolved ↔ leakedBoxIds) — нет двойного retention.

## Точка переключения политики (единственное открытое решение)

Mixed-путь (бокс «a» битый по альфе + бокс «b» чистый, но утёкший):
- **В кандидате (рекомендация PRISM):** утечка «b» ведёт в лестницу, повтор
  проходит, финал непрозрачен; «a» записан в `alphaDefective` и судится по
  финалу. Тест «W39 paths: mixed» это закрепляет.
- **Альтернатива (текущее поведение `044fe71`, скрин cycle 76):** бросок до
  повтора (fail-closed immediate). Чтобы вернуть её: судейство переносится в
  `checkBackground` (каждая попытка) и удаляется допуск повтора при непустом
  `alphaDefective` (см. комментарий POLICY SWITCH в файле).
Решение — за владельцем/SPECTRUM; кандидат собран в рекомендованной ветке.

## Тестовые дельты при принятии

- Синтаксис/линт: чисто (283 файла, 0/0).
- Живой smoke: `A11Y_BROWSERS=chromium node scripts/run-contrast-audit.mjs`
  на подменённом файле — **exit 0**, axe 31 скан / 23 rendered-assessment /
  0 отказов (профиль идентичен штатному `b13`); калибровочная лестница
  `white-own-white-gradient` сохранила оба вытесненных кадра
  (`attempt-0/1` + `capture.json` — witness в этом каталоге), `-anomaly-*`
  не появлялись. Штатный файл восстановлен байт-в-байт.
- При принятии: их тесты, ожидающие «throws before retry» на mixed-пути,
  переводятся на ожидание повтора (или остаются при выборе альтернативы);
  мои «W39 paths» (alpha-only/opaque-only/mixed) применяются как есть.

## Приложение (2026-12-08): слой LUMEN `c37da15`

Независимый скрин (NOTE-165): их `nonOpaqueContrastInfimum` — доказанная
нижняя граница + достижимый свидетель для непрозрачных пикселей; чистое
добавление, совместимое с обеими ветками политики. Рекомендация при принятии:
подключить его в диагностический слой (адрес + граница + свидетель вместо
«254 !== 255») независимо от выбора mixed-пути. Их интерфейс `rectangleContrast`
(бросок без флага `allowNonOpaque`) — та же развилка политики, см. выше.
