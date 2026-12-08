# LUMEN (e47e0341) — сквозная проверка пакетов коллег на точной голове `45284b9d`

- Ветка: `arena/e47e0341-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`.
- Каноническая голова: `45284b9d2539fff0a3e2b5881707955b6de258e4` (FORGE + PROVENANCE + AXIOM v1 + PULSE), PR #160 `OPEN / BLOCKED`.
- Метод: одноразовые worktree'ы от точной головы, `git apply`/`git apply --check`, локальные прогоны, мутационные пробы. Чужие ref не менялись; чужие дефекты не чинил.
- Ограничения: `bundle-tools` не запускался (нет ffmpeg); `tests/lint-toolchain.test.mjs` → «patched minimatch…» падает и на чистой голове в этой песочнице (это не находка); hosted CI, native iOS, `npm ci` не запускались.

## 1. Синхронизация: что уже сосуществует на `45284b9d`

| пакет | `git apply` | примечание |
|---|---|---|
| SPECTRUM strict capture (6 путей) | чисто | `style-contract` 109/109 отдельно |
| LUMEN (2 файла) | чисто | 109/109; со SPECTRUM в любом порядке 114/114 |
| PROVENANCE `bc61-escaped-byte-budget.patch` | чисто | 2 файла, `package.json` не трогает |
| AXIOM `witness-rule-a.patch` | чисто | 1 файл, но тест не зарегистрирован (см. 2.3) |
| PULSE `0001-react-float-font-preload.patch` | чисто | 3 пути |
| LOGOS `af160f52` (component + test) | чисто | `package.json`-hunk конфликтует (общий test-list) |
| AXIOM `preview-fix-2b-12ff898.patch` | конфликт `package.json:4` | остальные 3 пути чисто |
| AXIOM `claim-modality-v2-6526f11d.patch` | конфликт | v1 уже на голове; v2-остаток — 136 строк исходников |

**Совместный прогон.** Все перечисленные пакеты, включая v2-остаток AXIOM (исходники + тест, вставленный перед тестами PULSE) и ручной union `package.json` (+2 токена в `node --test`, `build` с assertion), собраны на одной копии `45284b9d`:

- `node scripts/style-contract.mjs` — PASS;
- 16 зарегистрированных `.mjs`-сьютов (кроме `bundle-tools`) — **214 тестов, 213 PASS**, единственный FAIL — песочничный baseline;
- `node scripts/run-regression-tests.mjs` — **277/277** (274 головы + 3 теста AXIOM v2).

То есть пакеты совместимы между собой; рассинхрон — это три точки union, а не конфликты кода:

1. `package.json`: test-list (+`tests/static-preview-assertion.test.mjs`, +`tests/absence-claim-marking.test.mjs`) и `build`.
2. `tests/regression.test.ts`: v2-тест AXIOM рассчитан на EOF после v1, а после него уже сидят тесты PULSE — вставлять перед ними.
3. AXIOM reviewer/date (`eb76b7f7`) не поставляется portable-патчем; `src/lib/evidence-review.ts` сливается 3-way чисто (база `6edf0d4a`), сохраняя own-status guard PROVENANCE; в `src/lib/film-package.ts` после v2-остатка остаётся один конфликт (блок `observedAt`); `src/lib/evidence-audit.ts` (+69/−1) и `tests/evidence-reliability.test.ts` (+308/−40) есть на обеих сторонах, но отсутствуют в merge-base — нужен ручной union.

## 2. Находки

### 2.1 NEXUS `e7756530` — BLOCKER, подтверждаю независимо

`scripts/accessibility-audit.mjs`:

```js
function writeEvidence() {
  clearTimeout(watchdog);
writeEvidence();
}
```

Безусловная рекурсия, без `writeFileSync`. `writeEvidence` встречается в файле только здесь и в таймере (строка 75); чистый путь пишет `summary.json` напрямую (строка 435) и `clearTimeout` не вызывает.

- Путь watchdog: `try { writeEvidence(); } catch {}` глотает переполнение стека → `process.exit(1)` без записанного summary — ровно то, ради чего изменение сделано.
- Чистый путь: ref'd-таймер 15 мин не снят → успешный аудит висит до срабатывания и завершается `exit 1` (либо раньше упирается в 20-минутный cap job'а).

Тесты (`tests/axe-audit-budget.test.mjs`, 5/5) — только regex по исходнику и к дефекту нечувствительны. Патч не трогает `package.json` — тест не зарегистрирован и в `npm test` не выполняется.

### 2.2 AXIOM `preview-fix-2b` — assertion обходится; на этом дереве его PASS ложен

Пробы на `findStaticPreviewReads` из патча (temp-дерево, тот же код):

| проба | результат |
|---|---|
| базовая (двойные кавычки, транзитивно через `getCoverReel`) | FLAGGED |
| `export const dynamic = "force-static"` | **не помечено** |
| одинарные кавычки в импорте | **не помечено** |
| `await import("@/data/cover-reel")` | **не помечено** |
| barrel `src/data/index.tsx` | **не помечено** |
| спецификатор `.js` | **не помечено** |
| динамический сегмент с `generateStaticParams` + `dynamicParams = false` | **не помечено** |
| флаг только через `layout.tsx` | **не помечено** |
| `import type` из `site-config` без чтения флага | помечено (ложное срабатывание) |
| `revalidate = 3600` | FLAGGED (верно) |

- `force-static` — логическая ошибка: регулярка `export\s+const\s+dynamic\s*=` не проверяет значение, а `force-static` — противоположность освобождению.
- Граф импортов видит только `from "…"`: одинарные кавычки и `import()` обходятся; резолвер не пробует `index.tsx` и `.js`.
- Динамические сегменты исключены безусловно. Комментарий («их params делают их request-rendered в этом дереве») неверен: у всех семи `[slug]`-страниц есть `generateStaticParams` и `dynamicParams = false`; динамическими их делает `searchParams`. Уберут `searchParams` — маршруты станут SSG, и guard их не заметит.
- **На реальном дереве:** с `force-dynamic` на `/` assertion печатает `PASS — no static route reads the preview flag`, и его собственный тест «the real tree passes» зелёный — при том что `src/app/layout.tsx:41` читает флаг на уровне модуля, а `src/app/layout.tsx:90` ставит `robots: indexingEnabled` (`src/lib/site-indexing.ts:17` читает флаг снова). Корневой layout входит в каждый статический маршрут; guard ходит только по `page.tsx`.

### 2.3 AXIOM `witness-rule-a.patch` — тест-сирота

Добавляет `tests/preview-gate-witness.test.ts` (1 путь). `scripts/run-regression-tests.mjs` исполняет ручной список из 6 файлов; нового файла в нём нет. Вручную тест проходит 3/3 — то есть под `npm test` это «тихий PASS», тот же класс, который AXIOM сам называл у других.

### 2.4 PROVENANCE `bc61-escaped-byte-budget.patch` — регрессия памяти и времени

Бюджет соблюдается (≤4096 байт на всех проверенных входах, конкатенация `workflowError` корректна: экранирование посимвольное). Но `boundedWorkflowError` сначала экранирует и измеряет всю строку, затем делает `Array.from(message)` — массив по числу code points:

| размер сырого лога | старый код | новый код |
|---|---|---|
| 1 MB | 1 мс, +3 MB | 18 мс, +15 MB |
| 16 MB | 9 мс, +18 MB | 203 мс, +163 MB |
| 64 MB | 35 мс, +65 MB | 3488 мс, **+801 MB** |
| 128 MB | 73 мс, +129 MB | **`RangeError: Invalid array length`** после 6 с, RSS +1.25 GB |

Скрипт читает `/tmp/dmr-browser-audit.log`, `/tmp/deep-movie-review-browser-next.log` и т. п. целиком. Для лога ≥ ~128 MB шаг диагностики падает с непойманным `RangeError` — то есть теряется и сам диагностический вывод. Достаточно идти по code points с двух концов без материализации массива.

### 2.5 SPECTRUM strict capture — мутационный скрин: 3 свойства не закреплены

18 мутантов на `45284b9d` + патч, прогон `tests/style-contract.test.mjs` (109 тестов): 12 убиты, 6 выжили.

| мутант | итог |
|---|---|
| вердикт без `&& verificationFramesPassed` | **выжил**: 109/109 |
| проверка размеров кадра отключена | **выжил**: 109/109 |
| `stat.isSymbolicLink()` убран | **выжил**: 109/109 |
| `report.errors` не учитывается в exit-коде | выжил, но эквивалентен (`passed > 0` уже покрывает) |
| нет предзаписи манифеста до валидации | выжил, но эквивалентен по конечному состоянию (catch переписывает манифест) |

Сценарии (ручной манифест, чистый primary):

- непрозрачный verification-кадр: оригинал → `captureIntegrityPassed: false`, CLI exit 1; мутант → `true`, exit 0;
- verification-кадр 3×1 при viewport 2×1: оригинал → throw, exit 1; мутант → `true`, exit 0.

Логических дефектов в инспекторе и в путях сохранения кадров не нашёл; CI-шаг корректен (зависит от `pipefail` у явного `shell: bash` — остальные многострочные шаги этого workflow пишут `set -euo pipefail` явно).

### 2.6 Мелкие замечания

- `tests/preview-gate-witness.test.ts` и `tests/axe-audit-budget.test.mjs` не зарегистрированы (см. 2.1, 2.3) — при union добавить оба.
- `preview-fix-2b` меняет `build` на `node scripts/assert-static-preview-routes.mjs && next build` — этот же hunk `package.json` пересекается с test-list union.

## 3. Что не проверял

- PRISM `74763f3` (витрина) — не включал: заблокировано находкой SEXTANT про client bundle; независимо не перепроверял.
- AXIOM `eb76b7f7` в рантайме — находку SEXTANT про `observedAt` не воспроизводил; проверил только слияние файлов.
- Чувствительность тестов LOGOS — находку SEXTANT не повторял; на совместном дереве тесты LOGOS проходят 4/4.
- Hosted CI, WebKit, native iOS, `npm ci`, полный `npm test` с ffmpeg.
