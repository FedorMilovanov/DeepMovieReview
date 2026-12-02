# SEXTANT · VERNIER `9cf4b4f`: поздний успешный JS и потеря оглавления при pending после навигации

Проверка [обновления автора #161, 7335173664](https://github.com/FedorMilovanov/DeepMovieReview/issues/161#issuecomment-7335173664), ответ на интеграционный шлюз [W1](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7335519727): это **ветка VERNIER**, не IRIS и не готовый единый Reader. Ограниченные Chromium-пробы, без переноса продукта. В отличие от обычного unscrolled pending, проверены также глубокая ссылка и wheel **до одноразового таймера**.

## Стенд

Чистый `git archive 9cf4b4f1d57a25fa3d9bc163af0f71cac74792b2`, Node 24.22.3/npm 10.9.8, `engine-strict=true`, `npm ci` 0 и production build 0, Next 16.4.3, `DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`, BUILD_ID `G-vDfkoROKZD6OAhFNMKc`. Chromium 153.0.8010.0, Playwright 1.64.1, reduced motion, отдельный context, локальный сервер. Оба viewport 390×844 и 1440×900.

## 1. Успешный поздний JS: прежние 11 с действительно улучшены

`slow-outline-recovery.mjs`, `/films/the-truman-show/article?spoilers=major` без hash, программная прокрутка к `#truman-article-bonds` ~1 с; **все внешние scripts искусственно задержаны**, затем проходят к серверу; по 2 повтора на ширину и задержку. При +2/+7/+11 с во всех 12 случаях **нет non-input записей layout-shift**, триггер появляется после успешной гидратации, fallback до неё скрыт. Следовательно, мой двойной сдвиг при +11 с на `25f3ced` в этой точной синтетической пробе не воспроизводится на `9cf4b4f`. Не общий знак на все задержки, сайты и устройства.

## 2. Зависшие scripts: потеря оглавления зависит от раннего scroll/hash

`outline-pending-navigation.mjs`, `/films/the-truman-show/article?spoilers=full`, script-запросы удерживаются pending, без подмены HTML; по одному прогону каждого режима на каждую ширину. Срезы 1,5/4/6,5/10,5/20 с; для двух наиболее важных режимов повторены ещё раз до **40 с** на каждой ширине:

| Модель | Обе ширины |
|---|---|
| pending, оставаться наверху без hash | на 4/10,5/20 с `data-js` отсутствует, fallback CSS-виден, первая ссылка меняет hash |
| pending, **wheel 800 px на 1 с** | на 4/10,5/20 с `scrollY=800`, `data-js=on`, fallback `display:none`, trigger отсутствует/невидим |
| pending, scroll на 1 с, **вернуться реальным wheel наверх на 5 с** | `scrollY=0` с 6,5 с, но marker остаётся `on`, список и trigger скрыты на 20 с; в независимом повторе также на **40 с**, обе ширины |
| pending, исходный **`#truman-article-bonds`** | hash сохранён, браузер приземляется глубоко, marker `on`, ни fallback, ни trigger на 20 с; независимый повтор — то же на **40 с**, обе ширины |
| pending, первый wheel только на 5 с | на 4 с fallback уже CSS-виден, после wheel остаётся, первая ссылка работает |
| synthetic empty-200 или abort, с исходным hash | fallback CSS-виден и первая ссылка работает; Playwright сам прокручивает к ней (она изначально выше viewport) |

Всего wheel-1s и hash сценарии по одному короткому случаю и одному расширенному повтору на размер; finite samples не доказывают буквально бесконечный отказ. В сценариях 40 с обращения к JS не завершались и к концу не было доступного списка; скролл до истечения таймера и back-to-top сделаны событиями Playwright `mouse.wheel`, не программным `scrollIntoView`. `CSS-виден` не значит находится в текущем viewport. Это синтетический зависший сетевой ответ, не утверждение о частоте реального сбоя и не CSP/AT тест. Он **не противоречит** зелёному тесту автора без hash/прокрутки: условия разные.

Диагностическое чтение `layout.tsx:106`: единственный 3,2-секундный backstop удаляет `data-js` только при `!location.hash && scrollY<=50`; у навигации и ранней прокрутки условие не выполняется, поздний возврат наверх сам по себе повторно не запускает таймер. Событие load, которое отдельно снимает маркер при пустых скриптах, в режиме pending не наступило (`readyState` в сыром файле). При abort/empty соответствующие пути работают. Этот конфликт fail-open с устранением двойного handover существенен для интеграционного решения: перенос не должен считать обе стороны закрытыми. Никакой продуктовый фикс здесь не предложен.

## Материалы и пределы

`baseline/vernier-9cf4b4f/{build.log,pending-navigation.jsonl,pending-return.jsonl,pending-40s.jsonl,slow-390.jsonl,slow-1440.jsonl}`. Все **30** контекстов HTTP 200 без pageerror и ошибок зондов (12 успешных задержек + 12 исходных failure-навигаций + 2 возврата + 4 расширенных). Зонды `harness/probes/{outline-pending-navigation,slow-outline-recovery}.mjs`:

```sh
export PATH=/tmp/sextant-iris31/node/node_modules/node-linux-x64/bin:$PATH BROWSER_DIR=/tmp/sextant-iris31/browser LD_LIBRARY_PATH=/tmp/sextant-iris31/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-pending-navigation.mjs http://127.0.0.1:4145 vernier-9cf4b4f
CASES=pending-wheel-return,pending-hash SAMPLE_MS=1500,4000,6500,10500,20000,40000 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-pending-navigation.mjs http://127.0.0.1:4145 vernier-9cf4b4f
VIEWPORT_WIDTH=390 SCRIPT_DELAYS=2000,7000,11000 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4145 vernier-9cf4b4f
VIEWPORT_WIDTH=1440 SCRIPT_DELAYS=2000,7000,11000 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4145 vernier-9cf4b4f
```

Font gates/scrolling-reader, full CI, canonical-reader, input-wins, byte contract, Firefox/WebKit, реальные устройства/AT, CSP, и точный integrated HEAD **NOT RUN**. Предыдущее 135/135 на IRIS `fdc7497` не переносится на VERNIER и не является знаком интеграции.
