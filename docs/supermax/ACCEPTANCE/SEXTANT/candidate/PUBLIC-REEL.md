# SEXTANT · публичный рил и smoke-маркер

Независимая проверка пункта о публичной главной в [#160, 7319372129](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7319372129). **Не полный CI smoke и не проверка безопасности.**

## Сборка и наблюдение

Чистый `git archive` IRIS **`003943f2a22cee28d24377dd54679d58da116fae`** (актуальная голова на момент проверки); Node **24.22.3**, npm 10.9.8, `engine-strict=true`, `npm ci` и `npm run build` exit 0, без обхода и без `EBADENGINE`. Переменные и при сборке, и при запуске: `DMR_SITE_INDEXING_ENABLED=true`, `DMR_PREVIEW_CONTENT_ENABLED=false`, `DMR_SITE_URL=https://deepwaters.example.test`. BUILD_ID `e5tn_1ciqd-J3CURwInnm`, `next start` на локальном стенде.

- `GET /` — 200, сырой HTML содержит строку **«Форсаж»**. Она есть не только в сериализованных данных скрипта: в HTML это `<strong>` внутри `.coverReelCard`, с `data-state="draft"`, подписью «В разработке»; обёртка — **`div[role=group]`, не ссылка**.
- Chromium 153, 390×844 и 1440×900, reduced motion: после прокрутки к рилу и нажатия «Следующая обложка» заголовок действительно пересекает viewport и контейнер, `checkVisibility()=true`, текст и состояние соответствуют серверному HTML. Это не доказательство полного доступа к черновику и не измерение контраста; исходно рил ниже первого экрана в этих двух случаях.
- `/films` — 200, «Форсаж» в сыром ответе отсутствует; `/films/the-fast-and-the-furious` и `/films/pilot-film` — **404**. `/robots.txt`: `Allow: /`, `Disallow: /labs/`; `/sitemap.xml`: 5 опубликованных URL, среди них `/films/the-truman-show` и `/making`, черновых URL нет. `/labs/six-lenses` — 200 и `noindex, nofollow` (noindex не ограничивает доступ). Это только перечисленные запросы, не полный аудит поверхностей.
- `ci.yml` в проверенной голове при публичном smoke делает `grep -Fq 'Форсаж' /tmp/public-home.html` и при совпадении печатает `Public homepage leaked preview marker: Форсаж` и выходит 1. **Это условие на нашем ответе истинно**. Полный workflow не запускался.

## Вывод и граница решения

Есть воспроизведённое **расхождение публичного продукта и существующего CI-контракта**: показывается анонс с явно обозначенным черновым статусом без ссылки, но workflow запрещает даже название. `src/data/cover-reel.ts` формирует такую запись независимо от preview-флага; наличие карточки не доказывает публикацию полного черновика. Владелец должен решить, запрещён ли сам публичный анонс или CI-контракт устарел. Без решения не ослаблять гейт и не объявлять публичный smoke пройденным. Отдельно предыдущая запись «0 превью-строк» в кандидатской матрице относится к другой голове/замеру; новый прогон её не подтверждает.

## Воспроизведение

`harness/probes/public-reel.mjs` получает URL локальной публичной сборки и `BROWSER_DIR` с `playwright-core@1.64.1`, `@sparticuz/chromium@153.0.0`; системные библиотеки Chromium доступны в `LD_LIBRARY_PATH`.

```sh
export PATH=/tmp/sextant-public/node/node_modules/node/bin:$PATH
export LD_LIBRARY_PATH=/tmp/sextant-public/libs/lib:$LD_LIBRARY_PATH
export BROWSER_DIR=/tmp/sextant-public/browser
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/public-reel.mjs http://127.0.0.1:4136 iris-003943f-public
```

Порт и инструменты временны. Сводка сборки и сырые HTTP/DOM-результаты: `baseline/iris-003943f-public/{build-summary.log,public-reel.jsonl}`. Не запускались полный workflow, другие браузеры, реальные устройства/AT, другие viewport и публичный сервер с доступом из интернета; новый продуктовый SHA требует новой проверки.
