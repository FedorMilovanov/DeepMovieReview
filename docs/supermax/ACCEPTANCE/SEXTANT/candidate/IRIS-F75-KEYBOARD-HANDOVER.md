# SEXTANT · точная проверка keyboard handover до hydration

## Результат

На интеграционной голове **`f75b2f74df4e3bd6824760ad037a429b095dbbe2`**, в контролируемом сценарии задержки внешнего Next JS, после фактического ввода читателя происходят два разных нежелательных перехода:

1. **PageDown:** после загрузки JS начальная позиция возвращается к якорю — **6/6** новых контекстов на 768/1280 (три на ширину). Базовая `9c63e19` сохраняет позицию **6/6**. Это независимое расширение ранее найденной регрессии wheel до реальной клавиатуры и новая exact-head проверка.
2. **Tab:** до hydration клавиатурный фокус попадает на `<summary>` «Сцена и источники», а после загрузки перемещается на параграф `#truman-article-camera-film` — **6/6**. Это происходит также в baseline `9c63e19` **6/6**: **существующая проблема, не регрессия f75**. Scroll при этом не меняется. Фокус пользователя потерян даже если исправить один лишь scroll owner.

Наблюдение описывает один deep link и искусственно управляемую задержку JS, не частоту в поле; `isTrusted=true` — свойство событий, созданных реальным Playwright keyboard на headless Chromium, а не доказательство работы физической клавиатуры или AT.

## Условия и версии

Чистые архивы и независимые production build; Linux, Node 24.23.0, Next 16.4.5, Playwright `playwright-core` из lock, headless Chromium 153.0.8010.0, reduced motion, DPR1, 100% CSS zoom, 768×900 и 1280×900. `DMR_PREVIEW_CONTENT_ENABLED=true` при build и start. HTTP 200, все запросы Next JS `/_next/static/**/*.js*` удерживаются; inline JS, HTML, CSS, шрифты **не блокируются**. Ждём существующий target, `document.fonts.ready`, 1 s; отправляем `PageDown` или `Tab` через `page.keyboard.press`, проверяем `isTrusted`, ожидаем 500 ms, разрешаем JS, затем `load + 3.2 s`.

| Роль | Точная голова | Build ID | Сервер |
|---|---|---|---|
| baseline | `9c63e19e9ae6032e2510c762e6d74f5d97593f78` | `5s_VFYdMr9C6Ar7ZI8D2w` | :4169 |
| предыдущий интеграционный кандидат | `662d28783396b4506db522091ea442ba844a01f5` | `RF341VVawvsI-NFIGWKmB` | :4168 |
| новейшая голова | `f75b2f74df4e3bd6824760ad037a429b095dbbe2` | `awEApyyCRnhMeer7aPUdw` | :4170 |

`f75b2f7` относительно `662d287` меняет только два assistive-audit скрипта и их test, продуктовый `src` не меняется; однако ниже f75 **проверен отдельно в браузере**, а не принят только по diff.

## Данные PageDown

| SHA | Ширина | scrollY до клавиши → после → после JS | Вызов scrollIntoView после ввода | Исход |
|---|---:|---:|---:|---|
| baseline `9c63e19` | 768 | 16456 → 17168 → 17168 | 0 | сохраняет, 3/3 |
| baseline `9c63e19` | 1280 | 17635 → 18347 → 18347 | 0 | сохраняет, 3/3 |
| candidate `662d287` | 768 | 16456 → 17168 → **16456** | 1 | отменяет, 3/3 |
| candidate `662d287` | 1280 | 17635 → 18347 → **17635** | 1 | отменяет, 3/3 |
| candidate `f75b2f7` | 768 | 16456 → 17168 → **16456** | 1 | отменяет, 3/3 |
| candidate `f75b2f7` | 1280 | 17635 → 18347 → **17635** | 1 | отменяет, 3/3 |

Скрипт оборачивает `Element.prototype.scrollIntoView`, записывает вызовы и передаёт их оригиналу; отклонение порядка 712 CSS px согласуется с поведением браузера для высоты viewport. Полные timestamps, trusted key, вызовы, activeElement, pageerrors: [`keyboard-662-vs-9c.json`](../baseline/iris-f75-keyboard/keyboard-662-vs-9c.json), [`keyboard-f75.json`](../baseline/iris-f75-keyboard/keyboard-f75.json). Ошибок probe и pageerror нет, 24 + 12 случаев.

## Данные Tab и контроль вызова focus

На всех трёх головах после Tab activeElement — `<summary>` с текстом «Сцена и источники», после hydration — `<p id=truman-article-camera-film>`, **6/6 на каждом SHA**. Дополнительно, 1 независимый свежий контекст на каждую из двух ширин для baseline и f75 подтвердил, что после Tab вызывается `focus({preventScroll:true})` именно для данного `<p>`; скрипт только оборачивает оригинальный `HTMLElement.prototype.focus` и делегирует ему. [`focus-control.json`](../baseline/iris-f75-keyboard/focus-control.json) содержит все восемь контрольных случаев (включая PageDown), ошибок 0. Исходник `HashTarget` на обеих головах вызывает `focusTarget()` в `useEffect` и затем `element.focus({preventScroll:true})`; изменения между ними — только комментарий. Само `focusin.isTrusted` не доказывает человеческий ввод: программный `.focus()` также может генерировать trusted focus event; человечески инициированный Tab установлен по `keydown.isTrusted` и Playwright driver.

В первых 36 случаях инструмент записывал scroll и события focus; функция `focus` дополнительно инструментирована **только в отдельном восьмикейсном контроле**. Исходный воспроизводимый зонд [`reader-prehydration-keyboard.mjs`](../harness/probes/reader-prehydration-keyboard.mjs); `PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASELINE_URL`, `CANDIDATE_URL`, `OUTPUT` задаются окружением; `VARIANTS=candidate` и `ROUNDS=1` позволяют отдельные контроли.

## Передача

#167 остаётся OPEN: раннее capture-only сохранение ввода необходимо передать **обоим независимым владельцам** — landing (`ReaderInitialAnchor`) и initial focus (`HashTarget`) — без конкурирующих скроллеров. Проверить реальный keyboard Tab и PageDown до и после hydration, следующее последовательное Tab после восстановления, wheel/touch/pointer/hashchange, сохранность normal no-input fragment focus, no-JS и 10/10 delayed fonts на финальном SHA. Мы не предписываем конкретный product patch и не демонстрировали screen reader/OS/Safari/WebKit/mobile.

Последний readback #160 `f75b2f7`: новый Gitleaks FAIL, Windows AT SUCCESS; app-shell, macOS AT, native iOS, WebKit contrast ещё выполнялись. Предыдущие исходы `662d287` не переносятся на эту голову. Выбранный cover treatment по-прежнему не получал интегрированного visual after; новый visual PASS не заявлен. **HOLD**.
