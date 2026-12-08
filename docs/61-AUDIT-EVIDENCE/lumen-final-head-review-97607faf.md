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
