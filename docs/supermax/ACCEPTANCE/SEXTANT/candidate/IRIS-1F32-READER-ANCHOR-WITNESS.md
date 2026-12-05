# SEXTANT · независимый reader witness: 1f32b3f и 1aff70f

**Итог: #167 остаётся OPEN / HOLD.** На `1f32b3fcdf70f419a283d51f7914b21e79c5890b` действительно виден положительный результат штатного перехода и отмены после старта React, но обнаружена **отдельная регрессия ввода до hydration**. Она воспроизведена также на последней голове `1aff70f26a1b1b0310aee8e30e23719aa593c600`.

## Среда и границы

Чистые `git archive` исходников и три независимые production-сборки. Linux, Node 24.23.0, Next 16.4.5, Playwright из lock, headless Chromium 153.0.8010.0, CSS zoom 100%, DPR1, reduced motion, viewport height 900. Везде `DMR_PREVIEW_CONTENT_ENABLED=true` при build **и** start; страницы `/films/the-truman-show?spoilers=full#truman-article-camera-film` ответили 200. Lock всех исходников одинаковый, SHA256 `8e256743d63a6045db8e1dd6dfd51bec905e01956d9410e0266075ff114e6ffc` для двух сборок, на которых первоначально измерены 700 ms и cancellation. Build ID:

| Роль | Exact SHA | BUILD_ID | Сервер в эксперименте |
|---|---|---|---|
| baseline | `9c63e19e9ae6032e2510c762e6d74f5d97593f78` | `e8G4w5hE5cKkzC-4tS4Ge` | 4166 |
| после #167 | `1f32b3fcdf70f419a283d51f7914b21e79c5890b` | `ji-PWeDk3cDLoRyaTOCw8` | 4165 |
| новая голова, шрифтовый патч | `1aff70f26a1b1b0310aee8e30e23719aa593c600` | `27iCLgXJiZcZ81MUhSJW8` | 4167 |

Нет реального zoom, Firefox/WebKit, физических устройств или AT. Это не визуальная/craft-приёмка. `1aff70f` добавляет self-hosted fonts и меняет layout; **700ms результаты ниже сняты только на `1f32b3f`**, не перенесены на новую сборку. В ходе проверки #160 обновился до `1aff70f`, его CI только стартовал. В этой работе секреты не извлекались и security verdict не меняется.

## 1. Условия #167, delayed fonts — положительное ограниченное наблюдение

Запущен существующий `scripts/reader-anchor-comparison.mjs` с `ANCHOR_ROUNDS=10`, `ANCHOR_WIDTHS=768,1280`, `ANCHOR_FONT_DELAY_MS=700`, `ANCHOR_CPU_RATE=1`; обе сборки и порядок чередовались на каждый round. Каждая задержка применена к настоящим `.woff2` запросам, каждый вариант вернул HTTP 200. JSON фиксирует три samples через две animation frames и далее через +250/+750 ms; tolerance 3px, fonts loaded обязательны. На `1f32b3f` **10/10 на 768 и 10/10 на 1280**: все три samples каждой строки в допуске. Baseline `9c63e19` тоже **10/10 + 10/10**, поэтому на этой серии исходный низкочастотный failure не наблюдался и A/B не является демонстрацией устранения источника. Отчёт complete=true, errors=[], 40 строк, exit 0; [`comparison.json`](../baseline/iris-1f32-reader/comparison.json), [`comparison.log`](../baseline/iris-1f32-reader/comparison.log). Наблюдение заканчивается примерно через 1 s после fonts; новый контроллер может удерживать линию до 2.5 s.

## 2. Реальный wheel после старта клиента — проходит в ограниченном сценарии

На `1f32b3f` отдельный инструмент задерживает реальные шрифтовые запросы до сигнала; проверяет, что `document.fonts.status=loading`, React effect уже поставил root `scrollBehavior=auto`, и затем вызывает **реальный Playwright mouse.wheel** (`isTrusted=true`, delta 550). Два порядка: ввод до освобождения шрифтов и через 350 ms после их готовности; 3 свежих context × 2 ширины × 2 порядка = **12/12**. В каждом wheel сдвинул документ, root inline behavior восстановлен, после trusted wheel instrumented `scrollIntoView` не вызывался, через 3.2 s нет pageerror. Положение после font swap может измениться за счёт естественной перекладки; это не отождествляется с контролируемым `scrollIntoView`. Механизм контролируется тонкой обёрткой вокруг native `Element.prototype.scrollIntoView`, а не подменой поведения. Другие виды ввода и реальные устройства здесь не проверены. [`cancel.json`](../baseline/iris-1f32-reader/cancel.json), [`reader-anchor-cancel-1f32.mjs`](../harness/probes/reader-anchor-cancel-1f32.mjs).

## 3. Контрпример: wheel до hydration отматывается назад

**Постановка:** тот же deep link; для моделирования задержанной hydration Playwright удерживает **все** запросы `/_next/static/**/*.js*`, но не inline scripts/CSS/шрифты/HTML. После загрузки документа, готовности шрифтов и 1 s стабилизации реально скроллим mouse.wheel +600 (проверено `isTrusted`, изменение scrollY), затем освобождаем запросы JS, ждём load +3.5 s. Это искусственно воспроизводимое сетевое условие, не измеренная частота на реальной сети. `scrollIntoView` записывается обёрткой с сохранением исходной функции, ошибок страницы нет. Порядок baseline → candidate, по три новых контекста на ширину; полный журнал координат и событий: [`late-hydration.json`](../baseline/iris-1f32-reader/late-hydration.json) и [`late-hydration-1aff.json`](../baseline/iris-1f32-reader/late-hydration-1aff.json), зонд [`reader-anchor-late-hydration.mjs`](../harness/probes/reader-anchor-late-hydration.mjs).

| SHA | Ширина | scrollY после wheel → через 3.5 s после JS | Вызовы scrollIntoView после wheel | Повторы |
|---|---:|---:|---:|---:|
| `9c63e19` | 768 | 17056 → 17056 | 0 | 3/3 |
| `9c63e19` | 1280 | 18235 → 18235 | 0 | 3/3 |
| `1f32b3f` | 768 | 17056 → **16456** | 1 | 3/3 |
| `1f32b3f` | 1280 | 18235 → **17635** | 1 | 3/3 |
| `1aff70f` | 768 | 17056 → **16456** | 1 | 3/3 |
| `1aff70f` | 1280 | 18235 → **17635** | 1 | 3/3 |

В candidate финальная цель снова на `top≈194` (expected 194), т.е. приложение отнимает у читателя собственную прокрутку на 600 CSS px. В baseline цель остаётся на `top≈−406`, и wheel не отменяется. `1f32b3f` удалил ранний inline-bootstrap и установил input listeners только внутри `ReaderInitialAnchor` React `useEffect`; событие до запуска этого эффекта не может остановить последующее удержание. `1aff70f` не меняет этот компонент и независимо воспроизвёл тот же результат на своей сборке. Это конкретный дефект handover, не предположение о проценте пользователей и не причина каждого промаха в #167.

**Передача IRIS/Reader:** сохранить раннее отслеживание пользовательского ввода до hydration и передать его единственному владельцу initial scroll; не возвращать двух конкурирующих скроллеров. Проверить real wheel/touch/pointer/keyboard и изменения hash до и после hydration, закрытые детали, отсутствие JS, существующие 10/10 delayed fonts и zero-quarantine full audit на *финальном* exact SHA. Это направление решения, не реализованный продуктовый патч. Текущие отдельные положительные замеры не закрывают #167. Исторический P0 Gitleaks на `1f32b3f` и native iOS FAIL остаются отдельными причинами HOLD до exact-head доказательств.
