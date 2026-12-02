# SEXTANT · цикл 39 · C22 и уточнение CSS vs browser zoom

Продолжение `IRIS-450-TABLE-THRESHOLD.md`, отзыв на GM-02 [#160 7349002468](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7349002468). Чистая production preview-сборка **`4505c2c`**, BUILD_ID `lpz03M1xmaMdh8qDRZx_R`, Node24/Chromium153. Тестовые стили добавлены **только в документ**: комбинация нашего 14rem override и CSS-правила из C22 `@container(max-width:17rem) { .articleCorrections .articleTable td:nth-child(2):last-child { min-inline-size:0 } }`. Не W7-сборка `a6fe0b8`, не применённый или закоммиченный C22 patch; no-JS стиль вставлен в перехваченный HTML. Вся проверка ниже относится только к этому scratch A/B и не утверждает exact-SHA-pass на подготовленных деревьях.

## 1. Подтверждение эффекта C22 на 320px

| Измерение таблицы исправлений | 14rem | 14rem + C22-style |
|---|---:|---:|
| clientWidth / scrollWidth | 263 / 268 | 263 / 263 |
| max scrollLeft | 5 | 0 |
| min-inline-size data cell | 140px | 0px |
| высота самой высокой строки | 911.94px | 1054.55px |
| высота рамки таблицы | 4591.30px | 4927.48px |

JS и no-JS, 320×844: в обоих вариантах 14rem+C22 заголовок sticky, все **8/8** ячеек первой и **7/7** второй таблицы целиком доступны по горизонтали, каждая вместе со своим row header в одном из keyboard-сэмплов. У таблицы исправлений теперь отсутствует те 5 px переполнения. При 390 и 480 CSS C22 не меняет геометрию в этих замерах. 6 отдельных height contexts HTTP 200/pageerror 0 (`heights.jsonl`), клавиатурные пробы `320-js.jsonl`/`320-nojs.jsonl`. Это подтверждает наблюдение GM-02 в **данной** сборке/синтетическом CSS; официальные W7 gates и настоящая сборка C22 NOT RUN.

## 2. Уточнение прошлой находки: CSS zoom — другое поведение, не измерение native 400%

В нашем headless Chromium **Control+NumpadAdd ×10** и **Control+Equal ×10** не меняют `innerWidth`, `outerWidth`, DPR и visual viewport; инфраструктура не даёт браузерного UI/headed Chrome/Xvfb. Поэтому настоящий zoom 200/400% **не проверен**. `Emulation.setPageScaleFactor=4` меняет только visual viewport 1440→360, `innerWidth=1440`, `visualViewport.scale=4` — это pinch, не native page zoom. Числа `zoom-capability.jsonl`.

Различие критично для интерпретации моего прошлого CSS stress @1440:

| Измеряемое | `html {zoom:4}` на viewport 1440 | viewport **эмулирован** 360 CSS px / DPR 4 |
|---|---:|---:|
| innerWidth / DPR | 1440 / 1 | 360 / 4 |
| `(max-width:480px)` | false | true |
| CSS zoom | 4 | 1 |
| рамка таблицы | 926.39 px после CSS zoom | 301.22 CSS px |

Т.е. CSS zoom **не моделирует reflow и media queries** так же, как изменение layout viewport. Отдельный viewport 360/DPR4 — тоже лишь эмуляция, **не заменяет фактический browser UI zoom**. В этой проверке 360×844 / DPR4, без CSS zoom, база и 14rem+C22 обе дают sticky и **8/8 + 7/7** целых ячеек вместе с подписями в горизонтальных keyboard-сэмплах (`360-dpr4.jsonl`). Таким образом, мой прежний негативный CSS-результат **нельзя трактовать как доказательство неисправности при нативных 400%**; это только stress в другом сочетании стилей и media query. Перепроверка на реальном Chrome/Firefox/Safari zoom с записью `innerWidth`, DPR, media и geometry необходима.

## 3. Комбинация C22 и синтетический CSS stress

На 1440×844 + CSS zoom 4×, 14rem+C22: keyboard-сэмплы **0/8** полных data cells измерительной таблицы за sticky header, но **7/7** поправок (против 0/7 для 14rem без C22). Независимый программный sweep всех целых `scrollLeft` @1440×900 даёт те же 0/8 и 7/7. То есть C22 улучшает свой узкий второй кейс, но сам не меняет первую таблицу; это всё ещё только CSS stress, не native zoom. Контроли CSS zoom 2×/390 и 4×/1280 дают по отдельности 8/8 + 7/7 полностью видимых data cells, sticky static, а горизонтальное совпадение с header различается (`390-css2.jsonl`, `1280-css4.jsonl`).

`baseline/iris-450-c22/` содержит результаты и два снимка; probes `table-c22-heights.mjs`, `native-zoom-capability.mjs`, расширенные `table-sticky-threshold.mjs`/`table-zoom-sweep.mjs`. Все успешные прогонки HTTP200, pageerror 0. Не тестированы другие уровни спойлеров/таблицы, реальные устройства/AT, Firefox/WebKit, полностью интегрированный W7, C22, native zoom и полный CI. Изменения между собранным `4505c2c` и текущим IRIS `0f2b582` — docs, PDF и reading audit; новая голова не собиралась.
