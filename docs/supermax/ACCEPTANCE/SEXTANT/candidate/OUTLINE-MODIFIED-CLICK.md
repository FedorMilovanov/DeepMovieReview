# SEXTANT · Ctrl-клик по оглавлению: преждевременное чтение новой вкладки

К пункту `outline: modified click` в [#160, 7317938190](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7317938190). Локальная проверка показывает альтернативное объяснение пустого `opened.hash`: **первичный `about:blank` уже удовлетворяет `waitForLoadState("domcontentloaded")` до навигации новой вкладки**. В этой среде итоговый фрагмент не потерялся. Это ограниченная перепроверка, не пересмотр прочих восьми пунктов и не общий PASS всех deep-link.

## Условия

Production-сборка IRIS `4a09e96` (Node 24.22.3 без обхода engine-strict, BUILD_ID `-nTevD3vKsyiCmBoYbXew2`), Chromium 153.0.8010.0, Playwright, `reducedMotion: reduce`. `/films/the-truman-show?spoilers=NONE` и `FULL`, 390×844 и 1440×900, два повтора каждого. Открыть портал оглавления и Ctrl-кликнуть **первую** ссылку `#truman-article-method`; новую вкладку отслеживать отдельно. Это тот же маршрут и действие, что у проверки `outline: modified click` в `scripts/reading-quality-audit.mjs`, но мы также ждём целевой URL и снимаем состояние через 3 с. Каждому случаю — новый браузерный context. HEAD `520534f`: `git diff 4a09e96..520534f -- src public` пуст; переносим по неизменённому продукту, не по повторной сборке.

## Наблюдения

- **8/8** новых вкладок в течение 15 с достигли точного URL ссылки, включая исходный `spoilers=NONE` или `FULL` и `#truman-article-method`; исходный URL не изменился.
- После дополнительного ожидания 3 с: **8/8** имеют этот hash и существующую цель; top цели 172,94/173,72 px @390 и 194,53/194,22 px @1440 (NONE/FULL). Это не измерение точного допускового гейта приземления и не проверка промежуточной стабильности.
- Сразу после `waitForLoadState("domcontentloaded")` новой вкладки URL был **`about:blank` в 6/8**, уже целевым в 2/8. В предварительном запуске без ожидания URL было 8/8 `about:blank`. Поэтому проверка, которая немедленно берёт `new URL(newPage.url()).hash`, в этих случаях ложно фиксирует пустой фрагмент. Все исходные ответы 200, pageerror 0.

**Рецепт владельцу теста:** после получения `newPage` ждать именно назначения, например `await newPage.waitForURL(expectedHref, { waitUntil: "domcontentloaded", timeout: 15000 })`, где `expectedHref` получен из реальной ссылки до клика; затем отдельно проверять hash, сохранённый query, исходную вкладку и наличие цели. В нашей пробе такое ожидание дало 8/8 целевых URL без искусственной задержки для ожидания навигации; дополнительные 3 с — только для позднего наблюдения. Не удалять утверждение о фрагменте и не подменять его ожиданием произвольного таймаута.

**Границы:** один движок и одна сборка, только первый раздел, два уровня и два размера; Firefox/WebKit, другие ссылки, средний клик, Cmd-click, устройства и реальные AT не проверялись. Полный `audit:reading` не запускался. Сама стабильность других deep-link остаётся открытой (см. находку 21).

```sh
export PATH=/tmp/node24/bin:$PATH LD_LIBRARY_PATH="/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH"
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-modified-click.mjs http://127.0.0.1:4131 iris-4a09e96
```
Нужны локальный production-сервер и `/tmp/arena-browser`; порт временен. Сырые данные: `baseline/iris-4a09e96-node24/outline-modified-click.jsonl`, сценарий `harness/probes/outline-modified-click.mjs`.
