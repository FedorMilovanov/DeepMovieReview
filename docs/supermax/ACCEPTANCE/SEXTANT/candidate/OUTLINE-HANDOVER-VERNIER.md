# SEXTANT · handover оглавления: VERNIER `599fd15` и деградация скриптов

Независимая ограниченная проверка [OCTANT R34](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7320613832) и предложения [VERNIER `599fd15`](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7321413701). Не переносил патч и не менял продукт. Это **две разные продуктовые ветки**, не изоляция одного коммита: у IRIS Next 16.4.5, у VERNIER 16.4.3, отличаются маршрут/состав страницы. Результаты нельзя приписывать исключительно одному CSS-правилу или считать полным сравнением кандидатов.

## Сборки и handover

Чистые production-сборки с Node 24.22.3, engine-strict, `npm ci`/`npm run build` 0, `DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`: IRIS `47dad21374bef7cc3bfa88d0fe79da85b4c36b34` (BUILD_ID `rtt5GXnxJzbdWNT9W1yxB`) и VERNIER `599fd153d76fb0d6ada83df4fa5fcf1f41a309fa` (`3UWWds7GpcNOkZHnAYrN5`). `git diff 47dad21..a707371 -- src public package.json package-lock.json .npmrc next.config.ts` пуст — продукт IRIS текущей головы без изменений; новую сборку `a707371` не делал.

Оригинальный `scripts/reader-handover-audit.mjs` из OCTANT `dc003aa` запускался без изменений из временной копии, Chromium 153.0.8010.0, `WIDTH=1440`, `RATES=1,8`, `RUNS=3`, `MAX_CLS=0.02`, путь `/films/the-truman-show/article?spoilers=major#truman-article-bonds` (на IRIS URL редиректит на film, на VERNIER статья отдельная). Три повтора каждого режима на одном локальном стенде:

| Сборка | CPU 1× | CPU 8× | Высота fallback на DOMContentLoaded | финальный top цели |
|---|---|---|---:|---:|
| IRIS `47dad21` | 0,2924 / 0,2768 / 0,2768 | 0,2924 / 0,2924 / 0,2768 | 502 px | 160 px |
| VERNIER `599fd15` | 0 / 0 / 0 | 0 / 0 / 0,0008 | 0 px (элемент скрыт) | 194 px |

Порог >0,02: **IRIS 6/6 выше** (exit 1), **VERNIER 0/6 выше** (exit 0). В наших условиях IRIS превышал бюджет и при 1× — это не оценка вероятности, не опровержение иных запусков и не замер телефона. Финальное приземление и стабильность — отдельные показатели; эта проба не проверяет раннюю точность и input-wins.

## Функциональность fallback при деградации скриптов

Наша отдельная проба `/films/the-truman-show/article?spoilers=full`, 390×844 и 1440×900, reduced-motion, Chromium 153. Обе страницы дали HTTP 200 (IRIS редиректит на film); DOM проверен через **3,5 с после появления h1**, для pending и empty-200 дополнительно через 10,5 с. `nav[aria-label="Разделы статьи без JavaScript"]` имел 11 ссылок в деградированных случаях.

| Условие | IRIS `47dad21` | VERNIER `599fd15` |
|---|---|---|
| JS обычно | fallback убран, триггер виден | fallback убран, триггер виден |
| JS отключён | fallback виден, первая ссылка меняет hash | fallback виден, первая ссылка меняет hash |
| Все внешние script-запросы принудительно прерваны `blockedbyclient` | fallback виден, ссылка работает | fallback виден, ссылка работает; `data-scripts-blocked=true` |
| Все внешние script-запросы удерживаются незавершёнными | fallback виден на 3,5 и 10,5 с, ссылка работает | **fallback `display:none` на 3,5 и 10,5 с; триггер также скрыт** |
| Все внешние script-запросы искусственно возвращены HTTP 200 с пустым JS | fallback виден на 3,5 и 10,5 с, ссылка работает | **fallback `display:none` на 3,5 и 10,5 с; триггер также скрыт** |

Последние два случая — **искусственные модели**, не свидетельство, что сервер реально раздаёт пустые бандлы или что все запросы обычно зависают. В pending запросы удерживались до конца измерения; исход при их последующей успешной загрузке не измерен. Для VERNIER fallback остаётся в DOM с 11 ссылками, но `display:none`, а `data-scripts-blocked` не выставлен: обработчик в `layout.tsx` реагирует на событие ошибки `<script>`, которого у ожидающего запроса или успешного пустого ответа нет. Статья и её заголовки не объявляются недоступными — проверялась именно доступность **оглавления** до гидратации. `pageerror` 0 в этих конкретных моделях.

**Приёмочное ограничение:** улучшение CLS подтверждается этим точечным тестом, однако существующая логика скрытия fallback не покрывает все ситуации отсутствия гидратации. Не считать патч готовым к переносу как универсально сохраняющий fallback: владельцу нужно решить компромисс и проверить медленный/зависший/неисправный JS наряду с no-JS и явным отказом; нельзя закрывать эту границу одним `blockedbyclient`. Полный `canonical-reader`, `reader-input-wins`, `deep-link` и `reading-quality` в этой независимой проверке не запускались. Firefox/WebKit, настоящие телефоны и AT — NOT RUN.

## Данные и воспроизведение

`baseline/outline-handover-47dad21-599fd15/` содержит сводки сборок, логи и JSON оригинального OCTANT-аудита, а также JSON деградационного зонда. Наш сценарий: `harness/probes/outline-hydration-failure.mjs`; нужны два production-сервера, Node и локальный `playwright-core@1.64.1`/`@sparticuz/chromium@153.0.0`:

```sh
export BROWSER_DIR=/tmp/sextant-public/browser LD_LIBRARY_PATH=/tmp/sextant-public/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs iris-47dad21=http://127.0.0.1:4137 vernier-599fd15=http://127.0.0.1:4138
```
Пути/порты временные. OCTANT-аудит взят точно с `dc003aa` и настроен как указано выше.
