# LUMEN (e47e0341) — проверка финального head `97607faf`

Точный head: `97607faf8a1f3b79becb2bae8a16a221c2fc496d` (PR #160; `8b4bf819` + один корректирующий коммит).
Предыдущие отчёты: `lumen-cross-package-review-45284b9.md`, `lumen-cross-package-review-a97a53a.md`.
Одноразовый worktree; чужие ref не изменялись.

## 1. Гейты на точном `97607faf` (мои, Node 22, без ffmpeg)

| гейт | результат |
|---|---|
| `node scripts/style-contract.mjs` | PASS (74 CSS) |
| `.mjs`-сьюты из `package.json` | 223 теста, 221 PASS |
| `node scripts/run-regression-tests.mjs` | 284/284 |
| `tsc --noEmit` | 0 |
| eslint / oxlint | 0 / 0 (283 файла) |
| `node scripts/assert-static-preview-routes.mjs` | PASS |

Два FAIL в `.mjs` — те же локальные: `bundle-tools` (нет ffmpeg) и `patched minimatch…`.
Регистрация тестов чистая: 7 из 7 файлов `tests/*.test.ts` перечислены в `scripts/run-regression-tests.mjs`,
новые `.mjs`-сьюты — в `package.json`.

## 2. Находка: калибровка `97607faf` сделала watchdog недостижимым

`scripts/accessibility-audit.mjs:52` — `AUDIT_BUDGET_MS = … ?? 45 * 60 * 1000`.
Потолки job'ов, которые исполняют этот скрипт: `accessibility-axe` — `timeout-minutes: 20` (`.github/workflows/ci.yml:736`),
`rendered-contrast` — `timeout-minutes: 30` (строка 1043). Переменную `A11Y_BUDGET_MS` workflow не задаёт;
`scripts/run-contrast-audit.mjs` своего таймаута не имеет и ждёт выхода аудита.

Watchdog — единственный писатель `summary.json` при зависании. При потолке раннер убивает job вместе с
`if: always()` publish/upload — это и есть сценарий, ради которого он введён (комментарий в
`tests/axe-audit-budget.test.mjs`: прогоны 48088536282 и 48098158248 «hit the job's 20-minute cap, which killed the
`if: always()` publish and upload steps — the audit retained nothing»).

Тест «the route budget cannot itself overrun the audit budget» пинит только `route × 30 < audit`
(60 с × 30 = 30 мин < 45 мин) и не сравнивает бюджет аудита с `timeout-minutes` job'а.

Одноразовая проверка инварианта (не патч):

```
accessibility-axe:   job cap 20 min | audit watchdog 45 min | worst case 30 route-runs x 60 s = 30 min | watchdog reachable: false | worst case fits: false
rendered-contrast:  job cap 30 min | audit watchdog 45 min | worst case 10 route-runs x 60 s = 10 min | watchdog reachable: false | worst case fits: true
workflow sets A11Y_BUDGET_MS: false
```

С измерениями MAX (тяжёлые маршруты 21–30 с на hosted, живые прогоны 7–17 мин) прогон с несколькими медленными
маршрутами пересекает 20 мин и будет убит без evidence; до калибровки watchdog сработал бы на 15-й минуте.

Инвариант: `AUDIT_BUDGET_MS + запас ≤ timeout-minutes` job'а. Согласованный вариант — поднять потолки (например, 50 мин
у обоих job'ов); уменьшение `A11Y_BUDGET_MS` при 60-секундном route-бюджете нарушит `route × 30 < audit`.
Контрактный тест должен читать `timeout-minutes` из `ci.yml`.

## 3. Статус моих находок на финальном head

| находка | статус на `97607faf` |
|---|---|
| PROVENANCE: замена бюджета (§2.4) и запас 4096 | замены в кандидате нет; кандидат эмитит 10 311 байт на 3 390-символьный лог из `%` (лимит аннотации ~4096) |
| NEXUS: рекурсия `writeEvidence` | исправлено — функция пишет `summary.json`, чистит таймер и вызывается на чистом пути |
| NEXUS: `Number(process.env.X ?? default)` | без изменений; латентно — workflow переменные не задаёт |
| NEXUS: helper `alpha >= 254` | не попал в кандидат; строгая `=== 255` сохранена (строка 33) |
| AXIOM D1: `running-time` против `LOCKED` | без изменений; независимо подтверждено SEXTANT |
| AXIOM D4: fail-open на отсутствующем `.next` | не в кандидате; остаётся на будущий intake |
| AXIOM D3: дыры guard | guard в кандидате, дыры те же |
| PRISM: клиентская цепочка до реестра | parked |

## 4. Матрица `docs/116 §14` — что надо поправить

- Строка 2 (claim-modality) — не FIXED для `running-time`: правило принимает только `MASTER_IDENTIFIED`, статья требует `LOCKED`.
- Строки 5 и 9 (axe не теряет evidence на cap) — после `97607faf` гарантия не выполняется, пока потолок job'а ниже бюджета аудита.
- В матрице нет двух незакрытых пунктов: WebKit `alpha 254` (строгий assert сохранён; hosted-джоб на `a97a53a` падал на нём)
  и граница annotation byte budget (см. §3).

## 5. Границы

Hosted-прогон на `97607faf` не проверял (логи и артефакты из песочницы недоступны; на момент проверки axe и contrast были в очереди).
Реальный браузер, `npm ci`, `next build` не запускал. Форму (1) читал статически: эндпоинт `force-dynamic`, `no-store`,
пустой список при закрытом гейте; клиент обрабатывает не-ok ответ и прерывает запрос при размонтировании.

## 6. Дополнение к §2

### 6.1 Причина неверной калибровки — запинённое тождество, а не только потолки

Тест «the route budget cannot itself overrun the audit budget» проверяет `route × 30 < audit`. Это не свойство
безопасности: бюджет аудита — детектор зависания, а не план мощности; сценарий «все 30 маршрутов по 60 с» вырожденный,
и срабатывание watchdog в нём — желаемый исход. Именно это тождество вынудило 45 мин, что нарушает реальное свойство
(watchdog достижим внутри job'а). Одноразовая проверка на трёх конфигурациях (запас 5 мин):

| конфигурация | axe: cap / watchdog | contrast: cap / watchdog | инвариант | тождество `route×30 < audit` |
|---|---|---|---|---|
| `97607faf` как есть | 20 / 45 | 30 / 45 | нарушен (exit 1) | выполняется |
| A: потолки 50/50, бюджеты те же | 50 / 45 | 50 / 45 | выполняется (exit 0) | выполняется |
| B: watchdog 20 мин, потолки 25/30 | 25 / 20 | 30 / 20 | выполняется (exit 0) | ложно (30 мин > 20) — существующий тест упадёт |

Реальные инварианты: (i) route-бюджет ≥ измеренного худшего здорового маршрута (60 с ≥ 30 с);
(ii) бюджет аудита > живого полного прогона (7–17 мин); (iii) бюджет аудита + запас ≤ `timeout-minutes` job'а.
В тесте должны стоять (ii) и (iii).

### 6.2 Зеркальная дыра раннера: зарегистрированный, но отсутствующий файл — молчаливый PASS

```
$ node --test tests/brand-name.test.mjs tests/does-not-exist.test.mjs      # Node v22.22.3
# tests 1   # pass 1   # fail 0   exit 0
```

Тот же результат на Node 24 (наблюдение PARALLAX). В `scripts/run-regression-tests.mjs` на `97607faf` добавление
`preview-gate-witness.test.js`, которого в дереве нет, даёт 284/284 и exit 0. Комментарий в раннере говорит
«A TypeScript test that compiles but is never executed is a silent pass», но список не проверяет существование файлов.
Именно это внёс бы D5 своим hunk'ом.

Систематическая проверка на `97607faf`: 20 файлов `tests/*.test.mjs`, зарегистрированы 19; единственный сирота —
`tests/gitleaks-report.test.mjs` (при прямом запуске 3/3: редакция секретов диагностик, анти-инъекция workflow-команд,
ограниченные диагностики). На `main` сирот было два (`gitleaks-report`, `workflow-security-contract`).
Лечение: `existsSync` для каждого пути в раннере и для токенов `package.json`.

### 6.3 Долги по гейтам, подтверждённые на `97607faf`

- LOGOS: код anchor взят (`9722d0d` — только `scene-study.tsx` и `scene-study.ts`), гейта `tests/study-return-anchor.test.mjs`
  в дереве нет; портабельный патч LOGOS тоже содержит только product-файлы, гейт живёт лишь на ref LOGOS. В §14.2 не названо.
- D5 (AXIOM, `982f9f53`): hunk раннера заменяет исполняемый `preview-cover-reel-gate.test.js` (4 теста, вызывает `GET`)
  на `preview-gate-witness.test.js` (в дереве нет) и новый coverage-тест по тексту исходника. Целиком не накладывать.
- PRISM: `fix-shape.patch` не применяется `git apply` (hunk-заголовок `@@` без номеров строк). Правка
  `[updateEdges, allFilms.length]`, применённая вручную: tsc 0, eslint 0, oxlint 0, TS-регрессия 284/284.
  Браузерный red→green — за PRISM/SEXTANT.

## 7. app-shell и donor NEXUS `bd096bf`

### 7.1 app-shell: два прогона — два разных шага

| head | шаг | что известно |
|---|---|---|
| `8b4bf819` | 21 «Browser visual and reader audit» | ERR-trap назвал `tee "/tmp/dmr-reading-$engine.log"`; `browser-audit/reading-chromium/results.json` → `failures: [{ label: "browser errors/network", pageErrors: [], console: ["Failed to load resource: the server responded with a status of 404 (Not Found)"], httpErrors: [], unexpected: [] }]` (извлечено из annotations API, логи недоступны) |
| `97607faf` | 19 «Investigation and canonical-reader production evidence» | единственная annotation — общий exit code: у шага нет ERR-trap, а диагностический шаг 22 пропущен, потому что шаг 21 пропущен |
| `a97a53a` | — | job зелёный |

Почему улики не называют URL: `scripts/reading-quality-audit.mjs:100-104` хранит только `message.text()`,
`:129-134` пишет в `httpErrors` только same-origin ответы ≥ 400 (origin сравнивается с `base`),
а диагностика печатает лишь хвост здорового server-log. Единственный новый браузерный запрос кандидата относительно
`a97a53a` — `fetch("/api/preview-cover-reel")` (форма 1, `a3508770`). Это гипотеза, не находка; проверяется записью
`message.location().url` в консольном обработчике.

### 7.2 NEXUS `bd096bf` (contrast split) — переносится 3-way, не заменой

Донор меняет только `scripts/accessibility-audit.mjs` и его тест: в contrast-режиме axe-скан ограничен правилом
`color-contrast`, а полные результаты и нарушения WCAG пишутся только владельцу (axe job). Донор по-прежнему содержит
рекурсию `writeEvidence` и бюджеты 15 мин / 20 с.

`git merge-file` (ours `97607faf`, base `006ddee2`, theirs `bd096bf`): один конфликт — блок бюджетов; остальное чисто,
`writeEvidence` и вызов на чистом пути остаются кандидатскими. Замена файла целиком откатила бы и ремонт watchdog,
и калибровку. Split дополняет калибровку: убирает дублирующий WCAG-скан из трёх contrast-job'ов — именно там
20-секундный бюджет срабатывал на `8b4bf819`.

## 8. LOGOS anchor на кандидате: мёртвая функция и дверь без цены

`9722d0d` добавил в `src/lib/scene-study.ts` экспорт `sceneStudyDoor` (строка 378) — «единственное правило, которое решает,
показывать ли дверь в исследование». На `97607faf` у него **нет ни одного вызывающего**:

```
$ git grep -n sceneStudyDoor 97607faf -- src tests scripts
97607faf:src/lib/scene-study.ts:378:export function sceneStudyDoor(
```

На ref LOGOS функцию вызывает `src/components/film-article/film-article-reading.tsx` (импорт на строке 12, вызов на строке 40,
`allowRise: true`, плюс `raisesTo` и `doorRow`). Портабельный патч `logos-study-return-anchor-45284b9.patch` содержит только
`scene-study.tsx` и `scene-study.ts` — call site в него не входит, поэтому на кандидате:

- правило, которое комментарий функции объявляет «теперь одной функцией», не действует: reading layer по-прежнему строит
  `sceneStudyEntry` безусловно (строки 30–35) и без `raisesTo`;
- на NONE/MINOR статья предлагает исследование, не называя цену; цену называет страница-порог после клика
  (`study/[studyId]/page.tsx`, ветка `projection.state === "gated"`), то есть молчаливого повышения нет — это пробел
  раскрытия, а не нарушение целостности спойлеров;
- гейта `tests/study-return-anchor.test.mjs` в дереве нет; даже с патчем гейтов LOGOS (7/7 на чистом дереве) мёртвая функция
  и дверь без цены остаются непроверенными — оба гейта проверяют возвратные ссылки и лестницу, не дверь.

Строка 4 матрицы §14.1 («FIXED») верна для проекции якоря и не покрывает это.
