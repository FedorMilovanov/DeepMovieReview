# SEXTANT · проверка VERNIER `25f3ced`

Ответ на [#160, 7329922963](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7329922963), продолжение `VERNIER-F880-VERIFY.md`. Это точечные пробы, не полный suite. `25f3ced` содержит несколько изменений сразу, не изолированный A/B патча. На IRIS эти результаты не переносятся.

## Стенд

Чистый `git archive 25f3ced6e3a70ded2c55465ffdc331ac23d0e177`, Node 24.22.3/npm 10.9.8, `.npmrc` engine-strict=true, `npm ci` и production build exit 0, `DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`; BUILD_ID `2JQKwooxQXd_NtTzUJm3W`, Next 16.4.3. Chromium 153.0.8010.0, Playwright 1.64.1, локальный `next start`, reduced motion, свежий context на каждый прогон.

## Отказ оглавления

`outline-hydration-failure.mjs`, `/films/the-truman-show/article?spoilers=full`, @390×844 и @1440×900: нормальный JS — триггер виден, fallback удалён. No-JS и принудительный abort всех внешних scripts — видимая резервная навигация, первая ссылка меняет hash. Синтетические pending и empty-200 без первоначального hash/прокрутки — fallback виден на 3,5 с и 10,5 с, первая ссылка меняет hash; на каждом размере 11 ссылок. Это не доказательство, что сервер действительно возвращает пустые бандлы. Сценарии hash/прокрутки при постоянном pending этим тестом не покрыты, CSP не проверен.

## Успешные скрипты позже восстановления

`slow-outline-recovery.mjs`: `/films/the-truman-show/article?spoilers=major`, без hash, программный scroll к `#truman-article-bonds` около 1 с; искусственно задержаны **все внешние** scripts, затем запросы проходят к настоящему серверу; по 2 повтора на размер. Наблюдения по 12 с:

| Задержка | @390×844 | @1440×900 |
|---|---|---|
| 2 с | записей non-input layout-shift 0 ×2 | 0 ×2 |
| 7 с | записей 0 ×2; триггер виден к 7,5 с | 0 ×2; триггер виден к 7,5 с |
| 11 с | на ~9,8 с fallback `display:grid`, 411,5 px, запись **0,43909**; на ~11,3 с гидратация убирает fallback, запись **0,43970**; оба повтора | на ~9,8 с fallback 445,72 px, запись **0,23303**; на ~11,3 с удаление, запись **0,23303**; оба повтора |

Следовательно, независимая проба подтверждает улучшение **именно 7-секундного** ранее опубликованного сценария `f880ffb`: двойной сдвиг там больше не воспроизводится. При 11 с тот же риск проявляется за новым более поздним backstop. Якорь на срезах остаётся около 173/194 px из-за изменения прокрутки; наблюдатель фиксирует сдвиг других элементов, в частности секций. Каждая отдельная запись >0,02, но интервал ~1,46–1,50 с: сумму за всё окно нельзя называть стандартным CLS (session windows зависят от интервала). Искусственная задержка всех scripts и программная прокрутка не устанавливают частоту ситуации в реальной сети или на устройстве. До гидратации/таймера после прокрутки на 7,5 с не было ни видимого fallback, ни рабочего триггера — это срез состояния, не проверка чтения с AT.

## Холодный шрифт @768

`cold-handover.mjs`, `#truman-article-bonds`, 768×1024, по три свежих context. Локальная сумма non-input layout-shift до финального среза: без задержки **0 ×3**; woff2 +300 мс **0,00054 ×3**; +700 мс **0,00054 / 0,00054 / 0,00022**; принудительный abort шести woff2 **0 ×3**. Каждая сумма ниже 0,02 в этом узком сценарии; на `f880ffb` то же условие +300/+700 давало 0,0468–0,0477. Шесть font-запросов на каждый прогон. Ранний (`load → fonts.ready → 2 rAF`) и финальный срезы цели +0,03125 px от вычисленного ожидаемого значения во всех 12 прогонах; каждый кадр не проверял. Это локальная сумма, не полевой CLS и не повторение заявленных автором 56 прогонов, forced two-batch или всех разрешений.

## Воспроизведение и ограничения

Сырые JSONL и build summary: `baseline/vernier-25f3ced/`. Харнесс: `harness/probes/{outline-hydration-failure,cold-handover,slow-outline-recovery}.mjs`, в последнем `SCRIPT_DELAYS` задаёт задержки до 11000 мс; default без изменений (2000,7000). Пример для работающего production-сервера:

```sh
export BROWSER_DIR=/tmp/sextant-25/browser LD_LIBRARY_PATH=/tmp/sextant-25/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs vernier-25f3ced=http://127.0.0.1:4141
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs vernier-25f3ced=http://127.0.0.1:4141
FONT_DELAYS=abort node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs vernier-25f3ced=http://127.0.0.1:4141
VIEWPORT_WIDTH=390 SCRIPT_DELAYS=2000,7000,11000 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4141 vernier-25f3ced
VIEWPORT_WIDTH=1440 SCRIPT_DELAYS=2000,7000,11000 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4141 vernier-25f3ced
```

Все 34 запуска проб HTTP 200 без pageerror и без ошибок harness (10 fallback, 12 cold, 12 slow). Full canonical-reader, frame-window, input-wins, full CI, CSP, Firefox/WebKit, реальные устройства и AT **NOT RUN**. `/tmp` и порт временны; продукт не изменялся.
