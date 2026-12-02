# SEXTANT · цикл 43 · VERNIER `2dfa8da`: восстановление оглавления и фокус

## Область

Это **отдельная ветка VERNIER**, не кандидат IRIS и не согласие на перенос дерева маршрутов. Чистый `git archive 2dfa8da106f28be3be316c92b7bdc38da4982f56`, Node 24.22.3, `npm ci` (engine-strict), Next 16.4.3, production preview `DMR_PREVIEW_CONTENT_ENABLED=true`, BUILD_ID `sS8zFHIASi9P_p1dgfGr0`. Chromium 153.0.8010.0, Playwright 1.64.1, reduced motion, 390×844 / 1440×900. Сетевые сбои и задержки искусственные. Продуктовый код не менялся. Scripts и снимки: `harness/probes/` и `baseline/vernier-2dfa-browser/`.

## 1. Улучшение pending и задержанной гидратации

`outline-pending-navigation.mjs`: по одному контексту на 7 сценариев × 2 размера = **14**: external scripts pending без действия, wheel @1s, wheel @5s, wheel @1s с возвратом, начальный `#truman-article-bonds`, а также empty HTTP 200/abort с этим hash. К срезу ~4 s fallback **CSS-visible во всех 14**, содержит 11 ссылок; в срезах 6.5/10.5/20 s остаётся виден, на последнем срезе первая ссылка действительно кликается и изменяет hash 14/14. CSS-visible не означает видимости в текущем viewport — Playwright перед кликом может прокрутить её в экран. JS marker в проверенных срезах снят. HTTP 200 / pageerror 0 во всех. Это независимо подтверждает заявленный fail-open для этих конечных условий и размеров; старый `9cf4b4f` имел зависание после wheel/hash до 40 s, но здесь проба ограничена 20 s.

`slow-outline-recovery.mjs`: все внешние scripts +2/+7 s затем успешно продолжены, программный scroll к bonds ~1 s; по два повтора на размер = **8**. Сумма наблюдённых non-input LayoutShift 0 в каждом до 12 s, без pageerror. В +7 s fallback виден @4/5.5 s, к 10/12 s trigger виден и fallback удалён 4/4. В одном из четырёх +7 s @1440 на срезе 7.55 s fallback уже удалён, но trigger ещё не прошёл `checkVisibility`; к 10 s виден. Срезы разреженные, длительность возможного промежутка не измерена; остальные +7 наблюдения показывали trigger к 7.5 s. Оценка rAF/performance entries не является полевым CLS и не описывает каждый промежуточный кадр.

## 2. Новый риск: активный фокус уничтожается при handover

Новый `outline-handover-focus.mjs`: для `FULL` задерживаем **все external scripts на 7 s** и затем успешно выпускаем; ждём появления fallback, около 4.2 s **программно фокусируем первую реальную ссылку**, отправляем настоящий `Tab` на следующую и больше не взаимодействуем до 10 s. Это искусственно ставит читателя посреди доступного fallback, не измеряет частоту. В 2 повторах ×390/1440 = **4/4** фокус во fallback сохранялся на срезах 4.5/5.5/7.5 s, но на 10 s прежний anchor **отсоединён от DOM**, `document.activeElement=BODY`, trigger виден. Следующий реальный Tab попал на `/films/the-truman-show?spoilers=full#truman-mod-sources`, **не на trigger или соответствующий пункт оглавления** (4/4). До и после snapshots и снимки `handover-delay7-{4500,10000}.png`; точные времена и URL в JSONL. Не утверждаем, что focus навсегда потерян или что все способы ввода ведут себя так же.

Контроль те же 2×2, но scripts остаются pending: на 10 s исходная вторая ссылка сохраняет фокус и соединение с DOM, следующий Tab идёт на третью ссылку fallback (4/4). Этот контроль отделяет сам факт ожидания от успешного перехода на интерактивный вариант. Новый эффект относится к удалению сфокусированного fallback при гидратации, а не обязательно к одному конкретному commit или к IRIS. Рекомендация: определить явную политику focus handover для уже сфокусированной fallback-ссылки (например, сохранить её до безопасного перехода либо передать фокус без неожиданной смены задачи) и включить keyboard regression с задержанной доставкой. Готовый патч не проверялся.

## 3. Карточка опоры — прежний риск ещё наблюдается

Точечный повтор `vernier02-lens-hydration.mjs`: одна опора `truman-ev-daycount`, article и `/evidence`, 390/1440. Pending external Next JS: кнопка видима/focusable, Enter не открывает dialog в срезах до **~31.8 s** (4/4); DOM-узел и focus сохраняются. Это искусственный конечный интервал, не реальная частота или бесконечный отказ. В отличие от прежнего `02d9c72`, marker `data-js` к 10.5 s отсутствует в этих четырёх пробах, но кнопка остаётся неработающей: marker не индикатор готовности карточки.

Успешная доставка +7 s: ранний Enter не открывает, до нового Enter @8.5 s dialog закрыт, повторный Enter открывает и Escape возвращает focus (4/4). Это не означает, что прежний Enter был воспроизведён. Отдельные 2 pending-контекста article после ~31.5 s: соседняя ссылка работает, переводит на **старый film#record** и фокусирует цель 2/2. `vernier02-evidence-flow.mjs`: штатная JS-кнопка открывает dialog; при настоящем JS-disabled кнопка скрыта, соседняя ссылка работает, прямой `/evidence` 200 (2 размера). Один record, не полный обзор всех опор.

## Ограничения и воспроизведение

Не выполнены полная матрица, интеграционный IRIS, полный CI, native zoom, Firefox/WebKit, реальные устройства, AT, мышь/сенсор, другие задержки/частичные отказы и все комбинации маршрутов. `node --check` для новой пробы; путь к Chromium обеспечен `BROWSER_DIR=/tmp/sextant-audit41/browser`, `LD_LIBRARY_PATH=/tmp/al2023/lib`.

```sh
BROWSER_DIR=/path/to/browser-prefix LD_LIBRARY_PATH=/path/to/libs \
  WIDTH=390 MODE=delay7 RUNS=2 SCREEN_DIR=/path/to/output \
  node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-handover-focus.mjs http://127.0.0.1:4154 vernier-2dfa
# Повторить WIDTH=1440 и MODE=pending. Данные остальных probes — в baseline.
```
