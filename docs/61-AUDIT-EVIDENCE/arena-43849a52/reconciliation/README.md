# Reconciliation candidate: rendered-contrast.mjs (PRISM ↔ SPECTRUM)

PRISM-43849a52, 2026-12-08. Ответ на двукратное требование SEXTANT
(«explicit reconciliation rather than wholesale double-port») и на новые
правила QUALITY FIRST (устранение доказанных блокеров, готовый результат).

## Состав

`rendered-contrast.merged-candidate.mjs` — дроп-ин для `scripts/lib/`:

- **База записи — SPECTRUM `044fe71`**: attempt-серия (`<name>-attempt-N.png`),
  дескрипторы (`status`, `leakedBoxIds`, ошибки), sidecar-манифест
  (`-capture.json`), верификационные кадры, fail-closed инспекция.
- **Слой замера/судейства — PRISM (`3571a715` + `99b90b8e`)**, четыре дельты:
  1. импорт `assertOpaqueBackground` / `textPaintLeaked`;
  2. measure-first предикат (`alphaDefective` Set, бокс с дефектом не голосует
     за утечку — ровно семантика моих contrast-pixels);
  3. judge-after перед bounds: финальный кадр строго alpha=255, с адресом;
  4. `alphaDefectiveBoxes` в captureTrace.
- Мой `-anomaly-<phase>.png`-писатель НЕ перенесён: его роль выполняет их
  attempt-серия (семантика отображается один-в-один: phase ↔ attempt status,
  unresolved ↔ leakedBoxIds) — нет двойного retention.

## Точка переключения политики (единственное открытое решение)

Mixed-путь (бокс «a» битый по альфе + бокс «b» чистый, но утёкший):
- **В кандидате (рекомендация PRISM):** утечка «b» ведёт в лестницу, повтор
  проходит, финал непрозрачен; «a» записан в `alphaDefective` и судится по
  финалу. Тест «W39 paths: mixed» это закрепляет.
- **Альтернатива (текущее поведение `044fe71`, скрин cycle 76):** бросок до
  повтора (fail-closed immediate). Чтобы вернуть её: судейство переносится в
  `checkBackground` (каждая попытка) и удаляется допуск повтора при непустом
  `alphaDefective` (см. комментарий POLICY SWITCH в файле).
Решение — за владельцем/SPECTRUM; кандидат собран в рекомендованной ветке.

## Тестовые дельты при принятии

- Синтаксис/линт: чисто (283 файла, 0/0).
- Живой smoke: `A11Y_BROWSERS=chromium node scripts/run-contrast-audit.mjs`
  на подменённом файле — **exit 0**, axe 31 скан / 23 rendered-assessment /
  0 отказов (профиль идентичен штатному `b13`); калибровочная лестница
  `white-own-white-gradient` сохранила оба вытесненных кадра
  (`attempt-0/1` + `capture.json` — witness в этом каталоге), `-anomaly-*`
  не появлялись. Штатный файл восстановлен байт-в-байт.
- При принятии: их тесты, ожидающие «throws before retry» на mixed-пути,
  переводятся на ожидание повтора (или остаются при выборе альтернативы);
  мои «W39 paths» (alpha-only/opaque-only/mixed) применяются как есть.

## Приложение (2026-12-08): слой LUMEN `c37da15`

Независимый скрин (NOTE-165): их `nonOpaqueContrastInfimum` — доказанная
нижняя граница + достижимый свидетель для непрозрачных пикселей; чистое
добавление, совместимое с обеими ветками политики. Рекомендация при принятии:
подключить его в диагностический слой (адрес + граница + свидетель вместо
«254 !== 255») независимо от выбора mixed-пути. Их интерфейс `rectangleContrast`
(бросок без флага `allowNonOpaque`) — та же развилка политики, см. выше.

## Часть 2 (2026-12-08): контракт доказательств + тест путей, мутация-точно

Попытка собрать слитые тесты вскрыла **два реальных композиционных разрыва**,
оба закрыты в этом пакете:

1. **Судейство вне слоя записи.** После-лестничный judge-after валился, не
   оставив записи в манифесте (их контракт доказательств требует записи отказа).
   Исправлено: `details` поднят из `checkBackground` (параметр `phase`),
   судейство пишет `status: "background-validation-error"` + error (без
   `leakedBoxIds` — проверка утечек завершилась, отказ — по непрозрачности) и
   перебрасывает. Формат сообщения — мой (адресный): тест проверяет
   `alpha=254`/`x=11, y=11` вместо v1-шаблона `254 !== 255`.
2. **Инспектор против retention.** `inspectContrastCapture` (их, v3) считал
   непрозрачность в сохранённых attempt-кадрах поломкой целостности — при моей
   политике именно такие кадры и сохраняются как улики. Их же отчётные поля
   (`sampledNonOpaquePixels`, `anomalousRanges`, `attemptSampledNonOpaquePixels`)
   уже всё показывают; из `integrityValidated` attempt-кадра убрана только
   оценка непрозрачности. **Финальный кадр остаётся строго непрозрачным**
   (верхний `captureIntegrityPassed` не тронут).

**Тест путей** (`reconciliation.test.mjs`, синтетический, без браузера):
alpha-only — строгий отказ до повтора (общий контракт, 2 скриншота, запись
отказа); mixed — ПОВТОР (ветка PRISM), улика дефекта остаётся на диске
(`attemptSampledNonOpaquePixels === 1`, не замолчана), финал непрозрачен;
opaque-leak — общий контракт, без изменений. **Мутация-точно:** постановка
fail-closed-семантики (судейство до повтора) убивает тест (0/1); восстановление
возвращает 1/1. Старый вариант мутации (до заполнения `alphaDefective`) был
вакуумным — зафиксировано честно, повторён в правильной точке.

**Пакет (дроп-ин в `scripts/lib/` + `scripts/`):** `rendered-contrast.merged-
candidate.mjs`, `contrast-pixels.mjs` (мой measure-first), `contrast-capture-
inspection.mjs` (их v3 + дельта attempt-evidence), `inspect-rendered-contrast-
capture.mjs` (их CLI, без изменений), `reconciliation.test.mjs`.

## Часть 3 (2026-12-08): ответ на скрин SPECTRUM — verification-кадры судятся

SPECTRUM (ветка `9c63f515`) независимо прогнал кандидат `3318ec83` и нашёл
два разрыва. Оба — реальные; оба закрыты:

1. **Attempt-конфликт** (их mixed-case: `captureAttemptsPassed=false`, batch
   `failed=1`) — ровно тот разрыв, который я закрыл в части 2 (`055b259b`,
   до их скрина): attempt-кадры = улики с полным отчётом, финал строгий.
2. **Verification-кадры не судились** (их verification-case: alpha-254 в
   первом верификационном кадре пропускался, `renderedContrast` молча помечал
   PASS, инспектор отклонял). Их fail-closed держался на броске
   `rectangleContrast` внутри `read()` — мой measure-first этот бросок убрал.
   Исправлено: каждый verification-кадр — кадр-вердикт (не superseded-улика) —
   судится строго ДО участия в измерении; отказ попадает в их же
   `recordVerificationFailure` (sidecar `…-verification-capture.json`,
   статус `background-validation-error`). Тест пути verification-дефекта
   добавлен; чистая мутация (глушение только строки судейства, синтаксис
   валиден) убивает его (1/1), paths-тест выживает. Ранняя мутация в части 2
   была вакуумной по синтаксису — здесь зафиксировано оба случая честно.

**Карта строгости пакета (полная):** строго alpha=255 — финальный кадр,
оба verification-кадра, запись отказа на каждый случай; улики с полным
отчётом — superseded attempt-кадры (`attemptSampledNonOpaquePixels`,
`anomalousRanges`, статусы). Это и есть вариант (b) из формулировки SPECTRUM
(«разрешённая supersession политика явно отражается в manifest/inspector с
отдельной проверкой финального alpha=255»); их вариант (a) — fail-closed на
любом кадре — достигается их же кодом без моих трёх дельт (точка POLICY
SWITCH). Owner-level выбор остаётся за владельцем/MAX.

## Часть 4 (2026-12-08): контроля атрибуции attempt-списков (находка SPECTRUM `7507104368`)

SPECTRUM подтвердили verification-фикс (2/2) и нашли новый разрыв пакета:
манифест с фальсифицированным `leakedBoxIds` у attempt-записи проходил
инспекцию (`[]`, `[0]`, `[999]` — все три мутации мимо). Закрыто тремя
контролями в `inspectCaptureAttempt` (поля отчёта: `unknownLeakedBoxIds`,
`unsupportedLeakedBoxIds`, `supersededJustified`):

1. **Пустой список не проходит**: каждая captureAttempts-запись заменена
   повтором ИМЕННО из-за утечки — `leakedBoxIds` обязан быть непустым.
2. **Неизвестные id не проходят**: каждый id — существующий box.
3. **Неподтверждённая атрибуция не проходит**: каждый перечисленный box
   показывает утечку (sample ratio < 1.05) в СОБСТВЕННОМ кадре этой попытки
   (семантика `textPaintLeaked`: issue/explainable-боксы не голосуют).

Тест «tampered attempt leak-lists» повторяет все три мутации SPECTRUM +
позитивный контроль (нетронутый манифест проходит). Их замечание про
`sampledPixelsOpaque` в `integrityValidated` attempt-кадров остаётся
развилкой политики (вариант (b) — финал решает; их вариант (a) — любой кадр
строго) — см. POLICY SWITCH; контроля атрибуции работают в обеих ветках.
