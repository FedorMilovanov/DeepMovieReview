# SEXTANT · цикл 42 · отрицательный контроль реальных кадров IRIS `0f2b582`

## Вывод

На чистой Node-24 production preview-сборке IRIS `0f2b582d073ddab4be7ad827dcea12680bf65ef8`, BUILD_ID `Ljxlz87snWwp07gHunwCf`, Chromium 153.0.8010.0, Playwright 1.64.1 воспроизведён **конкретный пробел контроля reading**: реальным кадрам статьи искусственно подставлены повреждённые байты с HTTP 200; видимый кадр не декодируется, а инструментированный вариант полного reading-аудита проходит 33/33. Это синтетическая подмена сети, **не утверждение, что реальные файлы сервера повреждены**.

Важно: оба полных прогона — **не побайтово исходный аудит**. Из exact `reading-quality-audit.mjs` (SHA-256 `b46b41346aa6fecce3c493f717991f63ae53fa5ec2dfc7a2973ea6ac87e0b22a`) `build-reading-still-control.mjs` создаёт scratch-копию; в обеих версиях до прежнего ожидания DOM вставлено ожидание точного предназначенного URL/query/hash для устранения известной гонки popup, а после drain снимается пассивный снимок `document.images`. Только в варианте corrupt добавлен Playwright route на `/film-stills/**`. Сам observer/drain и остальные проверки не изменены. Source SHA, SHA копии и перечень изменений — `baseline/iris-0f-still-mutation/scratch-metadata.json`. Исходный точный аудит в цикле 41 завершился 32/33 на popup, не был зелёным.

## A/B полного инструментированного чтения

Один прогон baseline и один corrupt, каждый в свежих контекстах, на одном сервере. В corrupt обработчик на всех запросах `/film-stills/**` отдаёт HTTP 200, `content-type: image/avif`, тело `SEXTANT synthetic corrupt image bytes`. Запросы остального продукта не подменяются; real build и продуктовые файлы не меняются.

| Показатель | baseline | corrupt 200 |
|---|---:|---:|
| Reading checks / exit | 33/33 / 0 | 33/33 / 0 |
| console errors / pageerrors / HTTP errors | 0 / 0 / 0 | 0 / 0 / 0 |
| Post-drain snapshots | 55 | 55 |
| Наблюдения images со `complete` и `naturalWidth>0` | 325 | 0 |
| Наблюдения images со `complete` и `naturalWidth=0` | 0 | 325 |
| `complete=false` | 184 | 184 |
| Отданные искусственные ответы | 0 | 423, 17 различных URL |

Числа изображений — **повторные DOM-наблюдения по страницам/контекстам, не 325 уникальных картинок**. Незавершённые lazy в отдельной категории: их качество этим снимком не определено. Автоматически заданного assertion по изображениям в scratch нет: snapshots служат свидетельством того, что уже завершённые картинки в corrupt стали невалидными, не новым гейтом. Raw `*-events.jsonl`, `*-results.json`, `*-audit.log`, `exit-status.txt`.

Оба JSON ошибочно записывают revision SEXTANT `9439060…` и dirty flag своего cwd, так как скрипт вызывает git по рабочей директории; это не SHA сборки IRIS. Архив и сервер — `0f2b582`; metadata JSON не подменялся. Отдельная причина popup-гонки и исходный полный прогон в `candidate/IRIS-0F-READING-IMAGE-DRAIN.md`.

## Видимый контроль одного кадра

Независимая probe `reading-still-visual.mjs` открывает `?spoilers=FULL`, прокручивает к реальному `truman-rain-750` и дожидается попытки `decode()`; baseline против той же сетевой подмены на 390×844 и 1440×844:

- baseline: `currentSrc=/film-stills/truman-rain-750.avif`, `complete=true`, естественный размер **800×450**, кадр виден;
- corrupt: тот же URL и занимаемый размер, `complete=true`, естественный размер **0×0**, вместо изображения виден alt-текст и пустая область. Screenshots `baseline-390.png` / `corrupt-390.png`, а также 1440; `visual.jsonl`. Скриншоты на 390 просмотрены глазами.

Это проверка **одного** кадра и искусственной коррупции всех затронутых URL, не оценка реальной частоты. Не доказано, что другой скрипт, CI или интеграция не поймают такую ошибку. Отдельный delayed 404/close из цикла 41 был синтетическим элементом; эти два сценария не следует смешивать.

## Воспроизведение

```sh
# Node 24, Chromium; сервер точной production preview-сборки IRIS запущен на :4153
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/build-reading-still-control.mjs \
  /path/to/iris/scripts/reading-quality-audit.mjs /path/to/iris/scripts/sextant-reading-scratch.mjs
export BASE_URL=http://127.0.0.1:4153 READING_BROWSER=chromium CHROME_BIN=/path/to/chromium
export LD_LIBRARY_PATH=/path/to/chromium/libraries
# Повторить отдельно для baseline и corrupt с разными каталогами результатов/логами:
export SEXTANT_STILL_MODE=corrupt SEXTANT_STILL_LOG=/path/to/events.jsonl READING_AUDIT_DIR=/path/to/audit-output
node /path/to/iris/scripts/sextant-reading-scratch.mjs
export PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/reading-still-visual.mjs "$BASE_URL" /path/to/visual-output
```

Рекомендация: выбрать действительно обязательные для проверенных путей кадры, вызывать bounded decode/проверять естественные размеры на них, добавить контроль HTTP 200 с недекодируемым телом; отдельно сохранить защиту от бесконечно queued lazy. Не возвращать безусловный drain всех изображений. Патч не реализован и не верифицирован.

PDF инспекция, Firefox/WebKit, реальные AT/устройства, native zoom и полный CI **NOT RUN**. Во время измерения опубликован новый VERNIER `2dfa8da`; это отдельная ветка, данными этого цикла она не проверена и не принимается автоматически.
