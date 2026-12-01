# SEXTANT — точечная проверка двух источников дельт против кандидата (цикл 19)

Контекст: «единый ствол» (#160 7315676686) — #160 единственная линия консолидации, #157 (e81) и `dcd061ab` (GM-02) — источники ограниченных переносов; OCTANT ведёт реестр disposition. Эти две головы заявляют фиксы моих находок **19** (подъём при гидратации) и **12b** (`<noscript>`-only контент), GM-02 дополнительно — РЕД.74 «deep links land on their target». Проверял только заявленное, не широким аудитом.

Все три сборки — **Node 24.22.3, `engine-strict=true` без обхода** (правило OCTANT #160 7315025190 п. 7), `npm ci` exit 0, 0 EBADENGINE, `next build` exit 0 (Turbopack). Браузер — только Chromium 153.0.8010.0 (Playwright 1.64.1).

| ветка | HEAD | BUILD_ID | сервер | что проверено |
|---|---|---|---|---|
| IRIS #160 (кандидат) | `4a09e96a5102164998b601711d89788c3fea56f7` (`src` = `3d51ada`) | `-nTevD3vKsyiCmBoYbXew2` | :4131 | 19, 12b, deep-link — как «до» |
| e81 #157 | `6602e844c5a7697f52fe159a3ea5737a30cc6447` | `QAziyKjn2Ek_E5Dj42_OD` | :4132 | 19, 12b, deep-link |
| GM-02 `dcd061ab` | `c94918f65be597402b9d30b7cb5398ecb0c1fc70` | `OUf4iy9HLuif-tTc3GV7x` | :4133 | 19, 12b, deep-link |

## 1. Находка 19 — «подъём при гидратации» (film-full, blocked vs hydrated)

Метод: `harness/probes/liftdiag.mjs` (новый) — позиции `h1`, первой секции `#truman-article-method` и `footer` статьи при scripts-blocked (SSR без гидратации) и после гидратации, 390 и 1440; плюс `hydratedlift.mjs` (ключ-пути, Δ документа).

| ветка | @390: h1 / firstSec / footer, blocked → js | @1440: то же | Δ docH | вывод |
|---|---|---|---|---|
| IRIS `4a09e96` | 525→525 / **2081→1290** / 56026→55235 | 895→895 / **2395→1608** / 48481→47694 | −791 / −787 | ❌ как раньше: no-JS-оглавление (791 px) стоит **перед** секциями и уходит в портал шапки при гидратации — все секции прыгают на 791 px |
| e81 `6602e84` | 463→463 / **1463→1463** / 51816→51816 | 895→895 / **1751→1751** / 44503→44503 | −56 / −56 | ✅ всё, что выше footer, стоит на месте; fallback — **закрытый** `<details class="articleOutlineFallback">` (57 px) **после** footer, удаляется при гидратации → короче только конец документа |
| GM-02 `c94918f` | 749→749 / **1514→1514** / 51819→51819 | 895→895 / **1608→1608** / 44242→44242 | −791 / −787 | ✅ то же: открытый список оглавления стоит **после** footer, при гидратации удаляется; выше footer — 0 px |

Пояснение к сводке `hydratedlift.mjs` для e81 («shifted=2761, Δ −22/−23»): эти элементы — внутренности блока «Приложение» (`details.filmReadingAppendix`) ниже статьи, на глубине ≈54 000 px (документ 52,6 тыс. px); сдвиг происходит в момент гидратации (<1 с после загрузки), пользователь туда ещё не доскроллил. Для критерия находки 19 (прыжок контента вверху статьи при загрузке) — не существенно; помечено как остаток, не как блокер.

Оба фикса разные по конструкции (e81 — закрытый `<details>`; GM-02 — открытый список, «visible without interaction» по docs/09 §37). Выбор — за владельцем/интегратором; по измерению оба закрывают 19 на film-full. Остаток: `/catalog` — 0 на всех трёх; film-minor у e81 −57 (тот же закрытый `<details>`), у GM-02 −333, у IRIS −333/−404 — та же природа (fallback в конце).

## 2. Находка 12b — `<noscript>`-only контент

Метод: `noscriptscan.mjs` (инвентарь `<noscript>` в сыром HTML + слова main при js | no-JS | scripts-blocked) и `studynoscript.mjs` (индекс Study — инструмент «Двойная экспозиция», 390/1440).

| маршрут | IRIS `4a09e96` | e81 `6602e84` | GM-02 `c94918f` |
|---|---|---|---|
| Study, индекс (`studynoscript`, слова main js/no-JS/blocked) | **356 / 1029 / 356** — 5 статей, **673 слова** только в `<noscript>` ❌ | **359 / 359 / 359** ✅ | **359 / 359 / 359** ✅ |
| `/study/kitchen` | 52\|52\|52 — чисто | 52\|52\|52 — чисто | 52\|52\|52 — чисто |
| dive | **693 / 711 / 693** — 19 слов только в `<noscript>` ❌ | 693\|712\|712 — в blocked те же 712, что и в no-JS → не `<noscript>`-only ✅ (в js 19 слов скрыты за переключателем) | 694\|713\|713 ✅ |
| session, session-entry (`?spoilers=full`) | **788 / 812 / 788**, **712 / 736 / 712** — по 25 слов только в `<noscript>` ❌ | 404 (маршрута нет) — N/A | 404 — N/A |

Итог: на кандидате 12b по-прежнему открыта на четырёх маршрутах (study-индекс, dive, session-full, session-entry-full); e81 `6602e84` закрывает study и dive (session на ветке отсутствует); GM-02 `c94918f` чиста (session отсутствует).

## 3. Deep-link «приземление на цель» (новая находка 21)

Метод: `harness/probes/deepland.mjs` (новый) — загрузка `/films/the-truman-show/article#<id>` для трёх секций (`truman-article-method`, `truman-mod-story`, `truman-mod-meaning`), 390 и 1440, замер `top` цели относительно вьюпорта на 300 мс, 1500 мс и 4000 мс. «Приземлилось» = цель видна в верхних 40 % вьюпорта; дрейф = |top(4000) − top(1500)|.

| ветка | приземлений | финальное `top` цели | дрейф 1,5→4 с | комментарий |
|---|---|---|---|---|
| IRIS `4a09e96` | **0 / 6** | **−125…−211 px** (цель выше вьюпорта; заголовок секции −31/−19 px — не виден) | 0 (method) · **644–968 px** (4 из 6) | ❌ читатель попадает ниже начала секции, заголовок срезан; на 4 из 6 страница дополнительно уезжает на 0,6–1 тыс. px (механизм находки 19) |
| e81 `6602e84` | 6 / 6 (в итоге) | 53…160 px (заголовок 176…367 — виден) | 0 (method) · **491–604 px** (4 из 6) | ⚠ финально верно, но через ~1,5 с после загрузки страница прыгает на полтысячи пикселей — читатель, начавший читать, теряет место |
| GM-02 `c94918f` (РЕД.74, hold из OCTANT R26) | **6 / 6** | 144…194 px (заголовок 267…401 — виден) | **0 ×6** | ✅ прокрутка срабатывает после `fonts.ready`+120 мс, держит линию приземления; дрейфа нет |

Ограничения: маршрут `/article` (spoiler-limited); film-full/reader-уровни, 320, троттлинг, реальный ввод пользователя (остановка hold) — NOT RUN; Chromium только.

## 3a. Дополнение: e81 перенесла конструкцию GM-02 (HEAD `1220750`), GM-02 `3932691` — только deps

После моей проверки `6602e84` e81 сделала `8e96d60` «port GM-02 R74 / OCTANT R26 deep link single-owner hold and open no-JS outline» и `1220750` «land immediately when fonts.ready resolves before quiet hold» (`fadb128` — cross-spawn). Проверено на Node-24 сборке `1220750073ff5affe08d6957d7c5f2e0068f9706` (:4135):

| что | e81 `1220750` (после порта) | GM-02 `3932691` (РЕД.75) |
|---|---|---|
| 19, film-full | ✅ h1 463/895, первая секция 1463→1463 @390, 1751→1751 @1440, footer 51816/44503 без изменений; Δ docH −791/−787 — открытый список после footer удаляется при гидратации (fallback = открытый `nav`, не `<details>`) | `src` относительно `c94918f` — 0 строк отличий (только `cross-spawn`); результат `c94918f` переносится |
| 12b | ✅ study-индекс 359\|359\|359 ×6 (390/1440), dive 693\|712\|712, session 404 (N/A) | то же, что `c94918f` |
| deep-link `/article#id` | ✅ **6/6, дрейф 0 px**, top 144…194 px, заголовок 267…401 — совпадает с GM-02 `c94918f` | 6/6, дрейф 0 (измерено на `c94918f`) |

Вывод для реестра OCTANT: оба источника сошлись на **одной** конструкции (единственный владелец прокрутки с hold из R26 + открытое no-JS оглавление в конце статьи); поздний прыжок `6602e84` (491–604 px) в `1220750` отсутствует. У e81 это порт, у GM-02 — оригинал; переносить в #160 можно из любого, blob-идентичность не проверял. Логи `baseline/e81-1220750/`.

## 4. Команды

```
export PATH=/tmp/node24/bin:$PATH   # node-linux-x64@24.22.3 из registry.npmjs.org; engine-strict не обходить
# сборки — как в baseline/*/build-node24.env.log; серверы :4131 (IRIS) :4132 (e81) :4133 (GM-02)
cd /tmp/arena-browser && export LD_LIBRARY_PATH="/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH"
P=docs/supermax/ACCEPTANCE/SEXTANT/harness/probes
node $P/liftdiag.mjs <label:port> [path] [width]            # blocked vs js: header/h1/firstSec/footer/fallback/docH
node $P/hydratedlift.mjs <label:port> film-full=/films/the-truman-show?spoilers=full film-minor=/films/the-truman-show?spoilers=minor catalog=/films
node $P/noscriptscan.mjs http://127.0.0.1:<port> <label> /tmp/acc/routes-12b.json
node $P/studynoscript.mjs <label:port> [...]
node $P/deepland.mjs <label:port> /films/the-truman-show/article [ids...]
```

Логи: `baseline/iris-4a09e96-node24/liftdiag-film-full-blocked-vs-js-390-1440-three-servers.log`, `…/noscriptscan-12b-study-dive-session-e81-gm02-iris.log`, `…/studynoscript-index-e81-gm02-iris.log`, `…/deepland-article-390-1440.log`; `baseline/e81-6602e84/` и `baseline/gm02-c94918f/` — `hydratedlift-…`, `deepland-…`, `build-node24.*.log`.
