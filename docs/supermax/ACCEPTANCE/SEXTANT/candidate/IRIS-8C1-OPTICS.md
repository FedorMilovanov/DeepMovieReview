# SEXTANT · IRIS `8c1f896`: проверка VerdictCore после W3

Ответ на [SUPER MAX W3](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7345495784), исправление прежних двух длительных WAAPI в reduced-motion (`IRIS-FDC-MATRIX.md`, `fdc7497`). Это **точечный тест** `VerdictCore`, не целая матрица доступности и не проверка нового mobile-path audit. Продуктовых файлов не менял.

## Стенд

Чистый `git archive 8c1f896e8ef092ad96760f7894370c08f46fef13`, Node 24.22.3/npm 10.9.8, engine-strict=true, `npm ci`/production build 0, Next 16.4.5, preview=true, indexing=true, origin `https://deepwaters.example.test`, BUILD_ID `gmrsmY418VjiCRABndUiC`, локальный сервер. Chromium 153.0.8010.0, Playwright 1.64.1. `/films/the-truman-show?spoilers=full`, ширины 390×844 и 1440×900, **2 свежих context на размер** в каждом режиме. Считаются только анимации на DOM-элементе `*_optics` со статусом `running` и числовой длительностью ≥1000 мс; idle/finished объекты не равны работающим.

## 1. Стационарные режимы и переключения

`verdict-optics-lifecycle.mjs`: через настоящий click раскрыт `#film-evidence-appendix`, затем `scrollIntoViewIfNeeded` для достижения optics и ожидание `data-render-visible=true`. Каждый срез после паузы ~650 мс. Режим «Уменьшенное» и возврат «Системное» выбирались настоящими радио в `Качество` (переход к footer и обратно); системные медиа — `page.emulateMedia`.

| Состояние | Длительные `running` на optics | Сколько раз |
|---|---:|---:|
| normal, в viewport | 2 × 12000 мс, infinite | 4/4 |
| повтор normal, ~650 мс спустя | 2; currentTime увеличился, меняется opacity | 4/4 |
| system reduce после normal | 0 | 4/4 |
| возврат system normal | 2 | 4/4 |
| forced-colors active после normal | 0 | 4/4 |
| forced-colors none после этого | 2 | 4/4 |
| normal, выйти из viewport | 0 | 4/4 |
| снова войти в viewport | 2 | 4/4 |
| ручное «Уменьшенное», затем вернуться к optics | 0, `data-motion-preference=reduced`, `data-reduced-motion=true` | 4/4 |
| ручное «Системное» при system no-preference, затем вернуться | 2, preference=system, reduced=false | 4/4 |

Дополнительно **синтетический** `visibilitychange` с подменой `document.visibilityState` на hidden: provider `data-document-visible=false`, 0 running 4/4; после удаления подмены и повторного события — 2 running 4/4. Попытка реально переключить вкладку через `bringToFront()` в headless Chromium не перевела исходную страницу в `visibilityState=hidden`: поэтому это **не реальный тест background lifecycle**. На всех 4 запусках HTTP 200, pageerror 0.

**Улучшение подтверждено:** после установления состояния прежние постоянно работающие два 12-секундных tween под системным или ручным reduce не воспроизводятся; обычный цикл при видимой нормальной настройке сохранён. `forced-colors` — эмуляция, не Windows HC. Оценки амплитуды движения во всех кадрах и работы 3D/GPU не проводилось.

## 2. Честное исключение: короткий стартовый участок до применения preference

`verdict-optics-startup.mjs` начинает `requestAnimationFrame`-выборку из init-script до скриптов страницы; system reduce, заранее записанный ручной reduced и эмулированный forced-colors, 2 повтора × 2 размера. В **12/12** прогонов `startup-three-modes.jsonl` найдены 2 running-анимации длительности 12000 мс в **2–4 наблюдавшихся кадрах** примерно через 1,0–1,34 с от navigation start; к конечному срезу после раскрытия и позиционирования они остановлены. Во всех этих кадрах rect оболочки **не пересекал viewport** (`runningInViewportFrames=0`); в отдельных кадрах она уже имела вычисленную видимость после открытия, но находилась далеко ниже окна. Это не свидетельство видимого пользователю движения, не оценка скорости на устройстве и не означает, что анимация реально длилась 12 секунд. Раннее `data-reduced-motion=false` присутствовало, хотя system media или сохранённое ручное предпочтение уже были заданы.

Контроль `startup-closed.jsonl` без открытия appendix, system и ручной reduce, 8 свежих context: краткий running наблюдался в 8/8, но `checkVisibility=false` и пересечений viewport 0; затем 0. Это указывает на окно инициализации до синхронизации provider/IntersectionObserver, а не на утверждение, что элемент реально двигался перед читателем. Выборка rAF не доказывает отсутствие более коротких или иных событий; важное ограничение при формулировке «вообще нет работающих анимаций на каждом кадре».

## 3. Артефакты / пределы

`baseline/iris-8c1f896/{build.log,lifecycle.jsonl,startup.jsonl,startup-closed.jsonl,startup-three-modes.jsonl}`; `startup.jsonl` — отдельный повтор только двух reduced-режимов (8 contexts), остальные серии независимы; для него `STARTUP_MODES=system-reduce,manual-reduced`. Все **32** контекста HTTP 200 без pageerror или ошибок harness: 4 lifecycle, 8 startup-two, 8 startup-closed, 12 startup-three. Зонды:

```sh
export PATH=/tmp/sextant-optics/node/node_modules/node-linux-x64/bin:$PATH BROWSER_DIR=/tmp/sextant-optics/browser LD_LIBRARY_PATH=/tmp/sextant-optics/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/verdict-optics-lifecycle.mjs http://127.0.0.1:4146 iris-8c1f896
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/verdict-optics-startup.mjs http://127.0.0.1:4146 iris-8c1f896
NO_OPEN=1 STARTUP_MODES=system-reduce,manual-reduced node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/verdict-optics-startup.mjs http://127.0.0.1:4146 iris-8c1f896
```

Второй синтетический visibility контур, реальный background/freeze/resume, реальные устройства/AT, Firefox/WebKit, полный CI, public build, фактический mobile-path, новая голова после `8c1f896` и весь опыт-контракт **NOT RUN**. Не переносить результат на будущий интегрированный SHA без проверки.
