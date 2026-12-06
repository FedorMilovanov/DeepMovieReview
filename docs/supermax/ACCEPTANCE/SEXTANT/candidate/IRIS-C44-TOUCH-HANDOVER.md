# SEXTANT · мобильная touch-эмуляция и pre-hydration handover

## Результат

Независимая проверка теперь включает **swipe в mobile-эмуляции**, а не только wheel и клавиатуру. На точных `f195391` и новейшей голове `c44c89f` отложенная загрузка внешнего Next JS приводит к отмене прокрутки, выполненной до hydration: **6/6 на каждой голове** (3 fresh context × 390 и 768 CSS px). В тех же условиях baseline `9c63e19` сохраняет прокрутку **6/6**. Когда тот же автоматический свайп выполнен **после hydration** и effect уже активен, все три головы сохраняют его **6/6 на каждую голову**; на кандидатах root `scrollBehavior` до свайпа был `auto`, после ввода поздних `scrollIntoView` не было.

**Важно:** это Playwright + Chrome DevTools Protocol `Input.dispatchTouchEvent` на headless Chromium с `isMobile:true`, `hasTouch:true`, не физический touch, не iOS Simulator и не Safari. События `pointerdown`/`touchstart` имеют `isTrusted=true`, однако они созданы автоматизацией; они происходят вместе, поэтому эти данные не разделяют причинно механизм pointer и touch. Физическое устройство, другая скорость свайпа, AT и частота сетевого сценария не проверены. Никакой visual PASS или native iOS PASS.

## Условия

Чистые архивы и раздельные production build, Node 24.23.0, Next 16.4.5, Playwright из lock, Chromium 153.0.8010.0, Linux, reduced motion, DPR1. Viewports 390×844 и 768×1024. `DMR_PREVIEW_CONTENT_ENABLED=true` на build и запуске. Deep-link `?spoilers=full#truman-article-camera-film`; HTTP 200, исходные шрифты готовы; HTML, CSS, шрифты и inline scripts не блокируются. До сценария перехватываем `/_next/static/**/*.js*`, затем для after-hydration варианта отпускаем запросы и ждём load +350 ms; before-hydration вариант удерживает их до свайпа. CDP проводит 8-шаговый свайп снизу вверх, ждём 700 ms, разрешаем JS, ждём load +3200 ms. `scrollIntoView` инструментируется обёрткой, вызывающей оригинальный метод. Значения фиксируются до и после жеста и после hydration; `pageerror` и ошибки зонда пусты.

| Роль | Exact SHA | BUILD_ID | Порт |
|---|---|---|---|
| baseline | `9c63e19e9ae6032e2510c762e6d74f5d97593f78` | `cn4SGHk9BJc_RK06Kk4bw` | 4172 |
| candidate | `f195391bd7b56a9af3414475545af42284e43d97` | `DF4To7b8uIc5Z3DfhqZDE` | 4171 |
| newest candidate | `c44c89f2d6a65e10c4a62c9e58c9cf6fb1b2920e` | `yzEvAolbMufd89k6Gugae` | 4173 |

`f195391 → c44c89f` меняет только audit/test/docs, не `src`; `c44` **отдельно построен и испытан**, не принят по diff. Во всех трёх архивах `package-lock.json` SHA256 `8e256743d63a6045db8e1dd6dfd51bec905e01956d9410e0266075ff114e6ffc`.

## Перед hydration: обратный ход

| SHA | Ширина | scrollY до swipe → после → после JS | Вызовы scrollIntoView после ввода | Повторы |
|---|---:|---:|---:|---:|
| `9c63e19` | 390 | 19643 → 19991 → 19991 | 0 | 3/3 |
| `9c63e19` | 768 | 16444 → 16869 → 16869 | 0 | 3/3 |
| `f195391` | 390 | 19643 → 19991 → **19643** | 1 | 3/3 |
| `f195391` | 768 | 16444 → 16869 → **16444** | 1 | 3/3 |
| `c44c89f` | 390 | 19643 → 19991 → **19643** | 1 | 3/3 |
| `c44c89f` | 768 | 16444 → 16869 → **16444** | 1 | 3/3 |

На `c44c89f` фактический ход составил соответственно 348 и 425 CSS px, затем полностью отменён. **После hydration** все соответствующие строки остаются на 19991 и 16869; поздних вызовов после свайпа 0. На всех кандидатных after-hydration строках `scrollBehavior=auto` до свайпа; после — восстановлен. Это ограниченный положительный контроль, а не свидетельство стабильности всех жестов.

Исходные результаты 24 случаев [`f195-vs-9c.json`](../baseline/iris-c44-touch/f195-vs-9c.json) и 12 случаев [`c44.json`](../baseline/iris-c44-touch/c44.json); воспроизводимый инструмент [`reader-prehydration-touch.mjs`](../harness/probes/reader-prehydration-touch.mjs), переменные `PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASELINE_URL`, `CANDIDATE_URL`, `OUTPUT`, опционально `VARIANTS`, `ROUNDS`. Raw JSON содержит trusted touch и pointer events, координаты прокрутки, recorded calls и ошибки.

## Диспозиция

#167 остаётся OPEN. Ранее на f75 независимо показаны реальный автоматизированный PageDown rollback и **отдельная предсуществующая** поздняя кража Tab focus через `HashTarget`; новый swipe подтверждает иной класс ввода в мобильной эмуляции, но не устраняет необходимость защитить **оба** владельца (`ReaderInitialAnchor` и initial `HashTarget` focus). Интегратор/Reader должен проверить реальное устройство/native, заранее сохранённый ввод, no-input фокус, hash, queued frames, 10/10 delayed fonts после исправления. Не переносить наблюдение на будущий SHA без проверки.

При readback `c44c89f` Gitleaks SUCCESS, основные app-shell/AT/iOS/contrast jobs ещё в очереди/работе. Предыдущий `f195391` завершил 11/12, Native iOS FAIL; ранее обнаруженное широкое allowlist по `generic-api-key` остаётся отдельным предметом security-review ([MAX W51](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7458495780)), не делаем собственных выводов о секретах. **HOLD**.
