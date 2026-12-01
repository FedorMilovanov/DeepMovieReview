# SEXTANT · независимая проверка VERNIER `f880ffb`

Ответ на [#160, 7325330274](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7325330274). Продолжает `OUTLINE-HANDOVER-VERNIER.md`, `COLD-HANDOVER-VERIFY.md` и `OCTANT-R37-SLOW-SCRIPTS.md`. Это точечные пробы, не полный CI и не изолированный A/B одного изменения: `f880ffb` меняет 25 файлов по сравнению с `599fd15`.

## Стенд

Чистый `git archive f880ffbf791cba2ba079dd4baaf964f332854ed2`, Node 24.22.3/npm 10.9.8, `engine-strict=true`, `npm ci`/`npm run build` 0, preview=true, indexing=true, origin `https://deepwaters.example.test`, Next 16.4.3; BUILD_ID `spfQJAq2_rAEkGt0rInFb`. Chromium 153.0.8010.0, `reducedMotion: reduce`, на локальном production-сервере. `DejaVuSans.ttf` существует в этой песочнице; наличие только файла не считалось доказательством отрисовки — см. CDP ниже.

## 1. Резервное оглавление

`outline-hydration-failure.mjs`, `/films/the-truman-show/article?spoilers=full`, 390×844 и 1440×900; срезы через 3,5 с после появления h1 и, для pending/empty-200, через 10,5 с:

| Состояние | Наблюдение на обеих ширинах |
|---|---|
| обычный JS | fallback удалён, триггер виден |
| no-JS | открытый fallback, 11 ссылок; первая меняет hash |
| все внешние script-запросы прерваны | fallback виден и ссылка работает; `data-scripts-blocked=true` |
| все внешние script-запросы удержаны pending | fallback виден на 3,5 и 10,5 с, ссылка работает; флаг true |
| все внешние script-запросы синтетически отвечают HTTP 200 пустым JS | fallback виден на 3,5 и 10,5 с, ссылка работает; флаг true |

**Предыдущие узкие pending/empty-200 отказы на `599fd15` в этих сценариях больше не воспроизвелись.** Эти ответы и зависания искусственные, не доказательство поведения реального сервера. Это проверка именно оглавления, не всех защищённых режимов и не проверка CSP; до таймера при поздней загрузке список может быть скрыт.

## 2. Успешный JS после таймера

`slow-outline-recovery.mjs`: `/films/the-truman-show/article?spoilers=major`; программно прокрутить к `#truman-article-bonds` около 1 с, далее без ввода. Каждый внешний script искусственно задержан на **2 или 7 с**, затем успешно проходит к настоящему серверу; по два повтора на 390×844 и 1440×900. `PerformanceObserver` фиксирует отдельные записи layout-shift без `hadRecentInput`.

| Размер | 2 с, 2 повтора | 7 с, 2 повтора |
|---|---|---|
| 1440 | записи 0; триггер виден к 4 с | на ~3,1 с fallback **445,72 px** и запись **0,2330**; на ~7,3 с гидратация убирает его и запись **0,2330** |
| 390 | записи 0; триггер виден к 4 с | на ~3,1 с fallback **411,5 px** и запись **0,4391**; на ~7,3 с удаление и запись **0,4397** |

В медленном сценарии каждая запись >0,02; они отделены ~4,2 с. Не суммировать их и не называть сумму стандартным CLS. Цель держится примерно на 173/194 px, но источники отмечают сдвиг других элементов. Это синтетическая задержка и программный скролл, не частота на устройстве. Таймер улучшает восстановление оглавления, но при последующем успехе даёт повторный handover; без решения компромисса и дополнительного теста нельзя считать оба контракта закрытыми.

## 3. Холодные шрифты и фактический донор

`cold-handover.mjs`, `#truman-article-bonds`, 768×1024, по три свежих context на условие. Сумма non-input layout-shift за локальное окно: без задержки **0 ×3**; woff2 +300 мс **0,0477 / 0,0468 / 0,0469**; +700 мс **0,0468 ×3**; при принудительном abort woff2 **0 ×3**. Каждая холодная сумма превышает прежний диагностический порог 0,02; это не полевая метрика. В каждом холодном прогоне отдельная запись **0,04685** сама превышает порог. Для сопоставления, на `599fd15` аналогичная локальная проба давала 0,1876–0,3892 при +300 и 0,3892 ×3 при +700; разные сборки/изменения, не изоляция только метрик.

На раннем срезе `load → fonts.ready → 2 rAF` и через 3,5 с позиция цели — **0 px от ожидаемой** во всех 9 случаях без abort; при abort +0,031 px ×3. Покадрового замера нет; эти числа не опровергают возможные промежуточные промахи.

`platform-fonts.mjs` запрашивает `CSS.getPlatformFontsForNode` для **фактически отрисованных** первого `h1.articleTitle`, `p.articleParagraph` и `.articleSection h2` на 390/768. При abort шести woff2 Chromium сообщает **DejaVu Sans**, `isCustomFont=false`, а объявленные `Inter Fallback` / `Oswald Fallback` в `document.fonts` имеют `loaded`; при штатной загрузке CDP сообщает **Inter / Oswald**, `isCustomFont=true`. Это подтверждение присутствия и применения DejaVu на **этом** образе, не на всех системах и не для каждого глифа/шрифта; без reliance на `document.fonts.check()` как доказательство. `pageerror` 0 в этих сериях.

## Материалы и пределы

`baseline/vernier-f880ffb/` содержит сводку сборки и все JSON (`fallback`, `slow-{390,1440}`, `cold`, `cold-abort`, `platform-fonts`). Зонды `harness/probes/{outline-hydration-failure,slow-outline-recovery,cold-handover,platform-fonts}.mjs`. Нужны соответствующий production-сервер, Node и `BROWSER_DIR` с `playwright-core@1.64.1` / `@sparticuz/chromium@153.0.0`; конкретный пример:

```sh
export BROWSER_DIR=/tmp/sextant-f880/browser LD_LIBRARY_PATH=/tmp/sextant-f880/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs vernier-f880ffb=http://127.0.0.1:4141
VIEWPORT_WIDTH=390 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4141 vernier-f880ffb
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs vernier-f880ffb=http://127.0.0.1:4141
FONT_DELAYS=abort node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/cold-handover.mjs vernier-f880ffb=http://127.0.0.1:4141
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/platform-fonts.mjs http://127.0.0.1:4141 vernier-f880ffb
```

Full canonical-reader, frame-window, input-wins, full CI, Firefox/WebKit, реальные устройства и AT NOT RUN. `/tmp` и порт временны; никакие продуктовые файлы не менялись.
