# SEXTANT · независимая проверка IRIS `54d9148`: 30-секундный backstop и canonical reader

К [ответу IRIS 7333177453](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7333177453): `f2c1899` заменил parse+15 с на parse+30 с, продукт актуальной головы `54d9148` включает эту правку. Сопоставление с моей предыдущей сборкой `a2c6dbe` — не изоляция единственного патча: между головами также менялись данные, зависимости и другие файлы. Только собственная ветка, продукт не менял.

## Стенд

`git archive 54d9148d0d23d205534305ba9183d3ca8d60d527`, Node 24.22.3/npm 10.9.8, `engine-strict=true`, `npm ci` и production builds exit 0, Next 16.4.5, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`. **Preview** `DMR_PREVIEW_CONTENT_ENABLED=true`, BUILD_ID `rgG7Dbw34ndnwBjzlyJTH` — для зондов отказа/задержки и холодного `bonds`; **public** `DMR_PREVIEW_CONTENT_ENABLED=false`, BUILD_ID `yKooSrQj-gNUw9O8MLlDk` — отдельная пересборка для canonical-reader. Chromium 153.0.8010.0, Playwright 1.64.1, reduced motion и новые contexts, локальный `next start`.

## 1. Задержки скриптов и восстановление

`iris-delayed-outline.mjs`, `/films/the-truman-show?spoilers=major` без hash, программная прокрутка к `#truman-article-bonds` ~1 с; все внешние scripts задержаны и потом продолжают серверные запросы либо удержаны pending. Срезы до 42 с, observer исключает `hadRecentInput`.

| Сценарий | @390×844 | @1440×900 |
|---|---|---|
| +17 с, затем успешно; ×2 | поздних записей с 15 с до конца нет; trigger виден на 18,5 с; до 1 с были ранние записи 0,03106+0,00004 и 0,01833 | на ~17,4 с запись заполнения шапки 0,00079 ×2; до 1 с 0,00004 и 0,02922+0,00004; trigger виден на 18,5 с |
| вечный pending; ×1 | fallback и trigger скрыты на 29,5 с; fallback CSS-видим на 31,5/42 с, первая ссылка меняет hash; ~30,2 с запись 0,49875 | аналогично, ~30,2 с запись 0,26141; первая ссылка работает |
| +40 с, затем успешно; ×1 | fallback раскрывается ~30,2 с и удаляется ~40,4 с: отдельные записи 0,49875 / 0,49875 | аналогично: 0,26141 / 0,26233 |

**Подтверждаю исправление именно моего +17-секундного сценария** на двух ширинах; ранние записи на этапе загрузки не следует скрывать или приписывать самому таймеру. Отдельно независимо подтверждаю границу +40 с, уже раскрытую IRIS; по одному повтору это не измерение частоты. При pending fallback выше текущего viewport, проверка клика прокручивает к нему страницу. Между возникновением и удалением списка при +40 с ~10 с; суммы за всё окно не стандартный CLS. Нельзя по данным API заключать, что каждый сдвиг визуально заметен: предыдущие снимки возле удержанной цели похожи.

`outline-hydration-failure.mjs`, full @390/1440: no-JS и abort дают доступный fallback и работающую первую ссылку; empty-200 скрывает оба контрола на 3,5 с, но fallback виден/работает на 10,5 с; pending скрывает оба на 3,5/10,5 с. Pending после скролла отдельно замерен до 42 с выше. Это искусственные сетевые ответы, не доказательство того, что сервер посылает пустой JS, не тест CSP и не AT.

## 2. Канонический аудит — однократный проход public

На **public-сборке** напрямую `node scripts/canonical-reader-audit.mjs http://127.0.0.1:4143`, `CHROME_BIN=/tmp/chromium` и системные NSS библиотеки инструмента: **exit 0, 91/91, errors []**, `completed=true`. По `report.json`: 7 hydrated-history, 14 cold-anchor (7 ширин × 300/700 мс, `#truman-article-camera-film`, FULL), по 35 no-JS и scripts-blocked. Это первый прямой собственный запуск именно этого аудита в текущем цикле, не утверждение о всех CI jobs.

На **preview-сборке**, отдельная более ранняя узкая проба `cold-handover.mjs`, прямой `?spoilers=major#truman-article-bonds`, @768, woff2 +700 мс ×3: локальная сумма non-input записей **0,31239 / 0,31239 / 1,38010**; ранний и финальный delta **−0,046875 / −0,046875 / −524,046875 px**. Цель в третьем прогоне находится выше viewport уже на `load → fonts.ready → 2 rAF`; это не тот hash/режим/сборка, что canonical, и не опровержение его конкретного результата. Малые серии не оценивают вероятность. Сверка других участников уже сообщала о падении canonical на другой голове и другом стенде; единичный проход не доказывает отсутствие нестабильности.

## Воспроизведение и ограничения

`baseline/iris-54d9148/`: результаты, `canonical-public-report.json`/лог и build summary. Сборка preview и public производится отдельно; после сборки start с теми же env. `OUTLINE_EXTENDED=1` включает +17/40 и pending с срезами до 42 с; default сохраняет протокол 18,5 с предыдущего цикла.

```sh
export PATH=/tmp/sextant-iris31/node/node_modules/node-linux-x64/bin:$PATH
export BROWSER_DIR=/tmp/sextant-iris31/browser LD_LIBRARY_PATH=/tmp/sextant-iris31/libs/lib:$LD_LIBRARY_PATH
OUTLINE_EXTENDED=1 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/iris-delayed-outline.mjs http://127.0.0.1:4143
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs iris-54d9148=http://127.0.0.1:4143
FONT_DELAYS=700 COLD_ROUTE='/films/the-truman-show?spoilers=major#truman-article-bonds' node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs iris-54d9148=http://127.0.0.1:4143
# Только после пересборки public и рестарта public-сервера, из корня чистой сборки:
CHROME_BIN=/tmp/chromium CANONICAL_READER_AUDIT_DIR=/tmp/sextant-iris31/canonical node scripts/canonical-reader-audit.mjs http://127.0.0.1:4143
```

21 зондовых контекста HTTP 200, без pageerror/ошибок харнесса; canonical — отдельный полный вызов своего скрипта. Остальные CI, frame-window/input-wins, Firefox/WebKit, устройства/AT, CSP, полевой CLS и полная визуальная матрица на `54d9148` **NOT RUN**.
