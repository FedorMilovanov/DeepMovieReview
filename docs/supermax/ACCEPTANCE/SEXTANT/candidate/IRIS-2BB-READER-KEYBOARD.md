# SEXTANT · цикл 44 · IRIS `2bb8f41`: исправление reader и мобильный гейт

## Стенд и границы

Чистый `git archive 2bb8f418ed79da26de9d71826492dd13ee0750f9`, `npm ci` с engine-strict, Node 24.22.3, Next 16.4.5, production preview (`DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=false`), BUILD_ID `_vUfWOg7DZGZ8DYcEoBP6`, Chromium 153.0.8010.0 / Playwright 1.64.1. Изменение от `0f2b582`: тесты `reader-regression.mjs`, `browser-audit.mjs`, `reading-quality-audit.mjs` и документация; продуктовый код не менялся. Но сборка и аудиты здесь запущены именно на `2bb8f41`, а не перенесены по идентичности. Метаданные и сырые результаты `baseline/iris-2bb-reader/`.

Это проверка Chromium; заявленный в коммите предыдущий timeout WebKit и его исправление в самом WebKit **не воспроизведены**. Реальные AT/устройства, Firefox/WebKit, полный CI, native browser zoom и полная визуальная матрица NOT RUN.

## 1. Полный неизменённый reader-regression

Один запуск `scripts/reader-regression.mjs` целиком: **93/93, exit 0**, completed true; реальные no-JS/scripts-blocked варианты @320/390/1440 и дополнительные hydrated проверки. В том числе `no-js corrected evidence links keep spoiler level and material` и `hydrated corrected evidence links keep spoiler level and material` оба PASS. Эти две конкретные проверки у исходного гейта выполняются на **390 px**, не на всех трёх ширинах. Отдельный `reader-corrected-keyboard.mjs` ниже расширяет точечный диапазон. Отчёт `reader-results.json`, лог `reader-regression.log`.

## 2. Точечная проверка трёх новых keyboard-открытий

Проба извлекает **точный код** `verifyCorrectedEvidenceNavigation`, `reveal`, `readEvidenceBasis` из архивного `reader-regression.mjs` (SHA-256 всего файла `b1d419a4a0eb7e3f33b9e0a06219094d1ef3d4aa347bc8139ee94cd16a0043b7`; трёх функций `b4492461d438989356d1b3c33021b91697140ff836b5118491f911312c5cf181`). Функции выполняются вне полного аудита; wrapper записывает реальные Enter до/после и проверяет исходные assertions по ссылкам, содержимому и spoiler projection.

На 320/390/1440 × JS/no-JS × 2 повтора = **12 контекстов** все три целевых `<details>` (knife-call, reunion-amnesia, escape) открылись клавишей Enter из закрытого состояния, а все исходные assertions прошли: **36/36 конкретных открытий**. Вызов `.focus()` на summary программный — это не тест полного Tab-пути. Pageerror 0 в этих контекстах. Кнопка summary с видимым focus ring и раскрытым текстом показана на снимках `corrected-390.png` и `corrected-1440.png` (просмотрены глазами); это не ручная проверка полного контраста WCAG.

Отрицательный контроль: в **двух отдельных JS-контекстах** @390/1440 capture-listener теста принудительно отменяет Enter на `details.evidenceRegisterBasis > summary`, не меняя источник/файлы. Точная функция оба раза явно падает на `a reader can open this disclosure with the keyboard`; `open` остаётся false на первом knife-call. Harness помечает это ожидаемое падение контрольным `pass=true` — не успех продукта и не проверка аналогичной мутации всех трёх записей. Raw `corrected-keyboard.jsonl`.

## 3. Мобильный гейт и отдельно замеренная геометрия

Исходный `mobile-path-audit.mjs` на том же сервере: **16/16, exit 0**, JS/no-JS 320/390, прочие сценарии и CSS-zoom stress. Это не native browser zoom и не доказывает обязательность sticky: исходный гейт условно учитывает computed `position`.

Независимый `table-sticky-threshold.mjs`, **только `VARIANT=base`, без инъекции**: @320 JS и no-JS первая и таблица поправок имеют row header `position:static`; первая — 8/8 ячеек были целиком видны в разных keyboard-положениях, но вместе с подписью **4/8**, max scroll 105 px; поправки 7/7 с подписью, max scroll 5 px. @390 JS header sticky, 8/8 и 7/7 с подписью. По одному контексту на конфигурацию. Поэтому **16/16 не означает, что подпись закреплена при 320**; решение о допустимости и возможном 14rem+C22 остаётся у владельца. Это геометрия тестовых положений, не реальное устройство или AT. `table-*.jsonl`, `mobile-summary.json`.

## Команды

```sh
BASE_URL=http://127.0.0.1:4155 CHROME_BIN=/path/to/chromium READER_BROWSERS=chromium \
  READER_AUDIT_DIR=/path/to/results node /path/to/exact-iris/scripts/reader-regression.mjs
BASE_URL=http://127.0.0.1:4155 CHROME_BIN=/path/to/chromium MOBILE_BROWSER=chromium \
  MOBILE_AUDIT_DIR=/path/to/results node /path/to/exact-iris/scripts/mobile-path-audit.mjs
READER_SOURCE=/path/to/exact-iris/scripts/reader-regression.mjs PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs \
  CHROME_BIN=/path/to/chromium SCREEN_DIR=/path/to/results \
  node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/reader-corrected-keyboard.mjs http://127.0.0.1:4155 iris-2bb
# Для threshold: VARIANT=base CASE=320-js-1 или 320-nojs-1 / 390-js-1; см. probe.
```

`LD_LIBRARY_PATH` также нужен для sandbox Chromium. Успехи Chromium не доказывают устранения WebKit timeout и не являются полным CI или общей приёмкой #152.
