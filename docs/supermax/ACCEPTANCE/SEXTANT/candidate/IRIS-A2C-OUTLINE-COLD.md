# SEXTANT · IRIS `a2c6dbe`: R37 handover, отказ скриптов и холодная ссылка

Проверка актуального интеграционного кандидата. `git diff b73c8f6..a2c6dbe -- src public scripts tests package.json package-lock.json` пуст: `a2c6dbe` содержит документацию поверх `b73c8f6`, но сборка именно `a2c6dbe`. Результаты ниже относятся к ней и не являются полной матрицей. Сопоставить со [сверкой 7328096793](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7328096793): там ранее получены другие серии холодных сдвигов и pending до 15 с. Здесь повторено независимо на Node 24 с отдельной моделью позднего успешного скрипта.

## Стенд

Чистый `git archive a2c6dbe14954ba23c7e543161e67b4ef1e377014`, Node 24.22.3/npm 10.9.8, `.npmrc` engine-strict=true, `npm ci` и production `npm run build` exit 0, `DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`; BUILD_ID `2XyjbGdmoP060k-Oy1uWP`, Next 16.4.5. Chromium 153.0.8010.0 / Playwright 1.64.1, отдельные свежие контексты, reduced motion, локальный `next start`. На `/article` сервер отдаёт 308 на досье; аудитор записывает конечный URL с query и hash.

## 1. Недоступный или очень поздний JS

`outline-hydration-failure.mjs` на `/films/the-truman-show/article?spoilers=full` (после 308 — досье), @390×844 и @1440×900: штатный JS — триггер виден; no-JS и искусственный abort внешних scripts — резервное оглавление видно и первая ссылка меняет hash. Синтетический empty-200: на 3,5 с ни списка, ни триггера, на 10,5 с список виден и первая ссылка работает. Синтетический pending: ни списка, ни триггера на 3,5 и 10,5 с, этот короткий тест не покрывает позднее восстановление. Пустые и зависшие ответы — модель, а не факт реального сервера.

`iris-delayed-outline.mjs`: прямая `/films/the-truman-show?spoilers=major` без исходного hash; программный scroll к `#truman-article-bonds` около 1 с; `PerformanceObserver` пишет отдельные layout-shift без `hadRecentInput`, срезы до 18,5 с. В каждом контексте все внешние script-запросы задержаны или удержаны. **Не путать CSS-видимость списка с нахождением в viewport:** после прокрутки он выше читателя; Playwright перед кликом сам прокручивает к ссылке.

| Модель | @390×844 | @1440×900 |
|---|---|---|
| Скрипты +2 с, затем успешно; по 1 | trigger виден на 4 с; до 2 с шрифтовой/загрузочный сдвиг 0,03106, позже записей нет | trigger виден на 4 с; записи 0,01359 и 0,00079 |
| Скрипты удержаны pending; по 1 | ни fallback, ни trigger на 4/10,5 с; на 15,8/18,5 с fallback CSS-видим, высота 467,72 px, первая ссылка меняет hash; запись 0,49875 на ~15,2 с | то же, высота 501,91 px, запись 0,26141 на ~15,2 с; ссылка работает |
| Скрипты +17 с, затем успешно; по 2 | fallback появляется ~15,2 с, удаляется при гидратации ~17,4 с; **0,49875 и 0,49875** в обоих повторах | то же; **0,26141 и 0,26233** в обоих повторах |

При +17 с каждая из двух отдельных записей >0,02, между ними ~2,1 с; их сумму за всё окно нельзя называть стандартным CLS. На ранних/поздних срезах целевая секция удерживается примерно на 173/194 px, а положение `scrollY` меняется на высоту списка. Поэтому скриншоты на 10,5/15,8/18,5 с (`baseline/iris-a2c6dbe/late-{390,1440}-*.png`) показывают в основном похожую позицию статьи; по ним нельзя утверждать, что читатель глазами увидел прыжок. API при этом отнёс сдвиги к секциям и другим элементам. Это искусственная задержка и программный scroll, не реальная частота и не результат оценки AT. Между таймером и гидратацией fallback находится в потоке выше текущего viewport, а триггера нет.

## 2. Холодные woff2 и глубокая ссылка

`cold-handover.mjs`, `#truman-article-bonds`, 768×1024, 3 свежих context на условие, путь `/article?spoilers=major#…` с конечным 308 на досье; сумма всех записей без `hadRecentInput` до финального среза, **не полевой CLS**:

| woff2 | сумма 3 прогонов | delta цели от ожидаемых 206 px на раннем и финальном срезах |
|---|---|---|
| без задержки | 0,01501 / 0,00147 / 0,01769 | −0,046875 px ×3 |
| +300 мс | 0,31239 / 1,38010 / 0,31239 | −0,046875 px ×3 |
| +700 мс | 1,36626 / 0,31239 / 1,36626 | −524,046875 / −0,046875 / −524,046875 px |
| abort всех woff2 | 0,00141 ×3 | +0,078125 px ×3 |

Во всех прогонах 6 font-запросов, HTTP 200, конечный URL сохраняет `?spoilers=major#truman-article-bonds`. Два промаха +700 — не только более поздний уход: уже на срезе `load → fonts.ready → 2 rAF` верх цели **−318,046875 px**, т.е. выше viewport, вместо 206 px; финал через 3,5 с тот же. Это не покадровое измерение и не canonical-reader CI. Отдельный контроль +700 мс напрямую на `/films/the-truman-show?spoilers=major#…`, без 308: 0,31241 / 1,36626 / 0,31239; delta −0,046875 / **−524,046875** / −0,046875 px. На этих малых сериях промах не ограничен redirect, но частота не установлена.

## Воспроизведение / пределы

`baseline/iris-a2c6dbe/` — JSONL, шесть PNG и build summary. Харнесс: `harness/probes/{iris-delayed-outline,outline-hydration-failure,cold-handover}.mjs`. В последнем `COLD_ROUTE` позволяет выбрать путь; без него прежнее поведение не меняется.

```sh
export BROWSER_DIR=/tmp/sextant-iris30/browser LD_LIBRARY_PATH=/tmp/sextant-iris30/libs/lib:$LD_LIBRARY_PATH
SHOT_DIR=docs/supermax/ACCEPTANCE/SEXTANT/baseline/iris-a2c6dbe node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/iris-delayed-outline.mjs http://127.0.0.1:4142
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs iris-a2c6dbe=http://127.0.0.1:4142
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs iris-a2c6dbe=http://127.0.0.1:4142
FONT_DELAYS=abort node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs iris-a2c6dbe=http://127.0.0.1:4142
FONT_DELAYS=700 COLD_ROUTE='/films/the-truman-show?spoilers=major#truman-article-bonds' node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs iris-a2c6dbe=http://127.0.0.1:4142
```

33 прогона HTTP 200, без pageerror и ошибок harness (8 long outline, 10 failure, 15 cold). Это не полный canonical-reader, frame-window, input-wins, CI или контраст/axe/снимки всех поверхностей. Firefox/WebKit, реальные устройства/AT, CSP и полевой CLS NOT RUN. Продуктовые файлы не менялись.
