# SEXTANT · цикл 37 · VERNIER `02d9c72`: старт optics и L2/L3 доказательства

Это независимый узкий browser check **другой ветки**, не интеграционный знак IRIS. Точная сборка `02d9c725880ac883559f17fc3941fdd4d2f50521` из `git archive`, Node 24.22.3, `npm ci` engine-strict, production preview `DMR_PREVIEW_CONTENT_ENABLED=true`, indexing=false, BUILD_ID `vu2e4znOUTir68LG3JhJZ`, Next 16.4.3. Playwright 1.64.1, headless Chromium 153.0.8010.0, software environment, 390×844 / 1440×900. Product code не менял.

## 1. VerdictCore — системный/ручной reduce, forced-colors и ранние кадры

На этой ветке verdict находится в **открытом потоке** старой film-страницы `/films/the-truman-show?spoilers=full`, а не внутри `#film-evidence-appendix` IRIS. Старая проба с этим селектором тайм-аутнулась (4 незавершённых контекста `obsolete-selector-timeout.jsonl`); она не является результатом по анимации. Новые probes используют реальное положение VerdictCore, без выдуманного раскрытия.

`vernier02-optics-startup.mjs` регистрирует rAF до скриптов страницы и считает `running` длительностью ≥1000 ms только на optics:

* system reduce, заранее сохранённый manual reduced, эмулированный forced-colors: по 2 повтора × 2 размера, отдельно без прокрутки и со скроллом до реально видимого verdict — **0 running во всех 24 контекстах**, HTTP 200, pageerror 0 (`startup-visible.jsonl`, `startup-offscreen.jsonl`). Последняя выборка была после 1.5 с видимого положения или 2.5 с offscreen. rAF-сэмплирование не гарантирует отсутствие события между кадрами.
* Независимый повтор тех трёх режимов + обычное движение (`startup-four-modes.jsonl`, 16 контекстов) тоже даёт **0 running в 12/12 ограниченных режимах**. При последнем срезе @1440 system/manual reduce были **MEDIUM / WebGL2**, forced-colors — LITE; @390 финальный уровень LITE, так что нули @390 не изолируют вклад reduce от tier. Метаданные tier/backend записаны по кадрам.
* Normal — положительный контроль: при скролле внутрь @1440 2×12000 ms running у обоих, финальный tier MEDIUM. @390 в двух быстрых заходах кратко появились running в 2–4 снятых кадрах при временном MEDIUM/WebGPU, затем 0 при LITE/WebGL2; это **normal**, не утечка reduce. Контроль normal без скролла 0/4 (`startup-normal-offscreen.jsonl`). Число rAF ограничено нагрузкой и является числом сэмплов, не частотой реального устройства.

`vernier02-optics-lifecycle.mjs` в 2 повторениях/размер: @1440 MEDIUM normal-visible **2**, у обоих `currentTime` растёт между срезами; system reduce и ручное reduced **0**, возвраты normal **2**; forced-colors **0**, возврат **2**; offscreen **0**, возврат **2**. Синтетическое подменённое `visibilityState` hidden даёт 0, восстановление 2. @390 во всех устойчивых срезах LITE и 0, поэтому это не положительный контроль включённой анимации. Две серии `lifecycle.jsonl` / `lifecycle-tier.jsonl`, 8 контекстов, без pageerror.

По сравнению с моим замером IRIS `8c1f896` (2–4 стартовых rAF с running вне viewport под reduce), здесь в описанных условиях раннее окно **не поймано**, но деревья, размещение, тайминги и среда не полностью идентичны; не переносить это на IRIS. Реальное переключение вкладки, freeze/resume, физический GPU, WebKit и AT NOT RUN.

## 2. Навигация на одной опоре — hydrated и no-JS

Проба `vernier02-evidence-flow.mjs`, `#evidence-truman-ev-daycount`, по 390/1440 и JS/no-JS, HTTP 200 / pageerror 0:

* В статье соседняя ссылка `.articleTimelineBasis a` ведёт на **старый** `/films/the-truman-show?spoilers=full#evidence-truman-ev-daycount`, не новый `/evidence`; у самой ссылки `data-evidence-lens` нет. Enter переводит на тот старый маршрут, видимую целевую строку и её фокус во всех 4 случаях. Это не полное доказательство для всех ссылок.
* При JS отдельная SSR кнопка «Карточка» открывает настоящий dialog с названием «День 10 909»; фокус в нём, Escape закрывает и возвращает фокус на кнопку, 2/2. Прямой `/evidence?spoilers=full#evidence-truman-ev-daycount` отдаёт 200 и видимую строку, кнопка также открывает dialog. Состав выбранной карточки ограничен видимыми данными в `evidence-flow.jsonl`, не оцениваю полноту шести линз.
* При **выключенном JS** SSR кнопка скрыта, ссылка доступна и работает; в `/evidence` кнопка тоже скрыта. В первой версии пробы я неверно пытался взаимодействовать со скрытой кнопкой и получил timeout (`evidence-flow-first-attempt.jsonl`); исправленная проба различает no-JS и сбой ресурсов. Не считать скрытую no-JS кнопку мёртвым контролом.

## 3. Находка: при abort JS visible SSR кнопка остаётся мёртвой

`vernier02-evidence-script-abort.mjs` блокирует **все** `/_next/**/*.js`, оставляя inline bootstrap (синтетический полный отказ, не замер его частоты), затем Enter по реальной кнопке той же опоры на статье и L3. **4/4** (390/1440 × article/evidence): кнопка видима, `:focus-visible`, enabled, но Enter не открывает dialog и не меняет URL, и это сохраняется в повторе через ~16 с. `data-js` к срезам отсутствует, ожидаемые 10–21 внешних script abort, pageerror 0, HTTP 200. На article соседняя настоящая ссылка работает, ведёт на старый film#record и фокусирует строку. На evidence значение в самой строке доступно, но кнопка остаётся обещающим действие мёртвым контролом. Скриншоты `article-abort.png`, `evidence-abort.png`; сравнить скрытую в no-JS `article-nojs-link.png` и работающий `article-js-dialog.png`. `aria-label` этой кнопки появляется только при гидратации: в abort он отсутствует, видимое название «Карточка» остаётся.

Это уже не тот же контур, что no-JS: `@media (scripting: none)` в `telescopic-controls.css:195` скрывает кнопки при отключённом JS, но **не** при JS enabled + сетевом отказе. Нужно предложить корректное прогрессивное поведение без мёртвых SSR-контролов и не ухудшать реальную ссылку; такой фикс мною не сделан. Pending/empty/частичное падение, все кнопки, AT, реальная сеть, полный интеграционный и spoiler-byte аудит NOT RUN.

## Воспроизведение

Зонды и сырые логи — `harness/probes/vernier02-*`, `baseline/vernier-02d9c72/`. Требуются `BROWSER_DIR` с Playwright и `@sparticuz/chromium`, `LD_LIBRARY_PATH` для его NSS libs; например `node .../vernier02-evidence-script-abort.mjs http://127.0.0.1:4150 vernier-02d9c72`, опционально `SCREEN_DIR`. При запуске фонового сервера задать те же preview env. Это не полный CI/общая приёмка.
