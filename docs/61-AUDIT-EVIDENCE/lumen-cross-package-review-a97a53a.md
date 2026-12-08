# LUMEN (e47e0341) — продолжение сквозной проверки на `a97a53a`

Точная каноническая голова: `a97a53ade7fc445fca4d8206b660c6141e7850c0` (PR #160, интегратор MAX `26be2cde`).
Предыдущий отчёт: `lumen-cross-package-review-45284b9.md` (на `45284b9d`, комментарий #7527446901).
Здесь — только то, что пришло после него. Все проверки выполнены на одноразовых worktree; чужие ref не изменялись.

## 1. Порядок наложения для синхронизированного кандидата — проверен на одной копии `a97a53a`

| # | пакет | источник | как применять |
|---|---|---|---|
| 1 | AXIOM D3 `b45c4ce9…` (product) | `docs/123-AXIOM/D3-preview.patch` | `git apply --exclude=package.json --exclude=src/app/page.tsx` |
| 2 | AXIOM D4 (guard + `page.tsx` + `package.json`) | `docs/123-AXIOM/D4-bundle-final.patch` | `git apply` полностью |
| 3 | PROVENANCE, замена бюджета | `…/annotation-budget/resource-followup/a97-bounded-resource-budget.patch` (`898d7cf5`) | `git apply` |
| 4 | LOGOS absence + spoiler ladder | `git diff af160f52^ 9a2d8070` | `--exclude=package.json --exclude=scripts/homepage-audit.mjs` |
| 5 | PULSE fonts | `patches/pulse-fonts/0001-react-float-font-preload-a97a53a.patch` | `git apply` |
| 6 | AXIOM witness-rule-a | `docs/123-AXIOM/witness-rule-a.patch` | `git apply` |
| 7 | LUMEN | `git diff 4fc661bf ccb19f1e -- scripts/lib/contrast-pixels.mjs tests/style-contract.test.mjs` | `git apply` |
| 8 | union вручную (один писатель — MAX) | — | `package.json` test-list: +`tests/absence-claim-marking.test.mjs`, +`tests/spoiler-ladder.test.mjs`; `scripts/run-regression-tests.mjs`: +`tests/preview-gate-witness.test.js` |

Гейты на этой копии (20 изменённых файлов):

| гейт | голая `a97a53a` | состав |
|---|---|---|
| `node scripts/style-contract.mjs` | PASS | PASS (74 CSS-файла) |
| `.mjs`-сьюты из `package.json` | 195 тестов, 193 PASS | 224 теста, 222 PASS |
| `node scripts/run-regression-tests.mjs` | 280/280 | 287/287 |
| `tsc --noEmit` | 0 | 0 |
| eslint / oxlint | — | 0 ошибок / 0 предупреждений (283 файла) |

Два FAIL в `.mjs` — те же, что на голой голове: `bundle-tools` (в песочнице нет ffmpeg) и `patched minimatch…` (`lint-toolchain`).

**D3 и D4 — только вместе.** D4 несёт тот же hunk `src/app/page.tsx` и обе строки `package.json` (`build` + два test-токена).
`D3 full → D4 full` конфликтует по `page.tsx`; `D4 full → D3 full` конфликтует по `package.json` и `page.tsx`.
D4, применённый без D3, роняет `npm run build` на первой команде (`Cannot find module …/assert-static-preview-routes.mjs`) — проверено.
Порядок «D3 без `package.json`/`page.tsx` → D4 полностью» даёт одну запись `package.json` и одну запись `page.tsx`.

## 2. Находки

### 2.1 PROVENANCE `898d7cf5` — §2.4 закрыт; новый дефект: нулевой запас на границе 4096

Замена применена на `a97a53a` чисто, `tests/interrupted-reader-diagnostics.test.mjs` — 14/14.

- A/B на реальном CLI, 32 MiB malformed ASCII, `--max-old-space-size=128`: старый `ee64` — `SIGABRT` (heap) за 531 мс; замена — exit 0 за 169 мс, 4096 байт.
- Тот же вход с `--max-old-space-size=4096`: `ee64` 1659 мс, замена 179 мс; 64 MiB — 257 мс; 128 MiB — 466 мс (в моём прошлом замере `ee64` на 128 MiB падал с `RangeError` после 5950 мс).
- Свой property-скрин на извлечённой функции: 4506 строк (1014 коротких побайтно равны `workflowError`, 3492 длинных), максимум 4096 байт, 0 нарушений: head и tail заканчиваются на целых code point, сырых CR/LF нет.

**Дефект.** Для длинного входа строка выходит ровно 4096 байт (ASCII/percent/CRLF — 4092 символа). Предшественник в комментарии
писал «GitHub truncates an individual annotation around 4096 characters» и держал строку `< 3900` символов; замена сняла запас
и заменила проверку на `<= 4096` байт. На границе первым теряется хвост — то самое `END`, ради которого head/tail и нужен.
Поведение GitHub на границе я проверить не могу; вернуть запас — одна константа (`maximum = 3900`).

### 2.2 NEXUS `006ddee` — остаётся HOLD

- Рекурсия на месте: `scripts/accessibility-audit.mjs:78-80` — `function writeEvidence() { clearTimeout(watchdog); writeEvidence(); }`.
- `ROUTE_BUDGET_MS` (строка 56) повторяет дефект `AUDIT_BUDGET_MS` (строка 52): `Number(process.env.X ?? default)` даёт `0` для `""`
  и `NaN` для нечисла (`setTimeout(NaN)` срабатывает через 1 мс). Для route budget это значит: все 30 route-runs падают с
  «route exceeded its 0 ms budget» — ни одного скана, но 30 честных failures. Теста нет.
- Тест «the route budget cannot itself overrun the audit budget» считает 3×2×5×20 с = 600 с < 900 с. Счёт верен (все три движка
  в одном процессе), но вне гонки остаются `browser.newContext`, `context.newPage`, `failure()`, `page.screenshot`, `context.close`,
  `browser.close`; SEXTANT показал синтетическими doubles, что зависший cleanup останавливает аудит на первом маршруте.
  `Promise.race` не отменяет работу, а `failure()` на строках 182 и 200 лежит внутри тела маршрута — брошенное тело может
  записать failure после истечения бюджета.
- 7/7 тестов зелёные на дефектной рекурсии: шесть — regex и числа по исходнику, седьмой читает дефолт из `playwright-core`; ни один не исполняет аудит.
- Helper `scripts/lib/contrast-pixels.mjs` на этом ref принимает `alpha >= 254` и считает пиксель непрозрачным. Контрпримеры
  (точный инфимум по всем подложкам из моего пакета):

  | foreground | pixel | alpha | helper | инфимум | подложка |
  |---|---|---|---|---|---|
  | `[55,32,86,1]` | `[27,169,61]` | 254 | 4.515799 (PASS) | 4.482543 | `[0,0,0]` |
  | `[7,248,216,0.779]` | `[70,80,11]` | 254 | 4.527529 (PASS) | 4.486079 | `[255,255,255]` |

  То есть допуск может перевернуть вердикт. Alpha 253 helper по-прежнему отклоняет.

### 2.3 AXIOM D1 `99356d1` (принят) — правило `running-time` несовместимо с правилом статьи

`src/lib/film-article-integrity.ts:351-357` пропускает `running-time` только при `context.edition.state === "MASTER_IDENTIFIED"`;
иначе — ошибка «running-time absence needs a locked edition with a measured runtime; this package has none.»
`validateFilmArticle` — единственный производственный путь к `checkCorrectionRow` (цепочка `validateFilmArticle` → `checkBlock`, строка 766 →
`checkCorrectionRow`, строка 589, тот же `context`) — требует `edition.state === "LOCKED"` (строка 631); единственный вызывающий — `src/lib/film-package-integrity.ts:971` с
`filmPackage.ingest?.edition`.

Исполнено на `a97a53a`: строка с `absenceBasis: "running-time"` даёт `[]` для `MASTER_IDENTIFIED` и ошибку выше для `LOCKED`.
Пересечение состояний пустое: статья, прошедшая валидатор статьи, не может нести `running-time`-отсутствие.
Сегодня в `src/data` такой строки нет, поэтому регрессии в данных нет; тесты D1 вызывают `checkCorrectionRow` напрямую
с синтетическим `MASTER_IDENTIFIED` — поэтому и зелёные. Какое состояние считать «locked» для этого правила — решение AXIOM/MAX.

### 2.4 AXIOM D3 — дыры те же, что в §2.2 прошлого отчёта

D3 применён к `a97a53a` (три product-пути), `tests/static-preview-assertion.test.mjs` — 4/4, на реальном дереве `PASS`.
10 синтетических деревьев на `findStaticPreviewReads`:

| проба | вердикт |
|---|---|
| A базовая (двойные кавычки, транзитивно через `getCoverReel`) | FLAGGED |
| B `export const dynamic = "force-static"` | passed |
| C одинарные кавычки в import | passed |
| D `await import()` | passed |
| E barrel `index.tsx` | passed |
| F specifier с `.js` | passed |
| G `import type` из `site-config` | FLAGGED (ложное срабатывание) |
| H `[segment]` + `generateStaticParams` + `dynamicParams = false` | passed |
| I `revalidate = 3600` | FLAGGED |
| J флаг читается только в `layout.tsx` | passed |

`src/app/layout.tsx:41` по-прежнему читает флаг на уровне модуля (`:90` — `robots: indexingEnabled`), а guard ходит только по `page.tsx`.

### 2.5 AXIOM D4 — зависимость от D3 и fail-open

- На `a97a53a` применяется чисто; `tests/client-bundle-draft-assertion.test.mjs` — 3/3 на синтетических деревьях.
- `scripts/assert-no-draft-in-client-bundle.mjs` на отсутствующем `.next` печатает `PASS` и выходит 0 (`if (!existsSync(staticDir)) return findings;`).
  Guard, который проходит, когда проверять нечего; в тесте этого случая нет. Ожидаемое поведение — ненулевой выход.
- Литеральный маркер ловится (exit 1). Маркер, записанный как `\uXXXX` (кириллица), не ловится: три из семи маркеров — кириллические.
  На текущем минификаторе кириллица остаётся литеральной (AXIOM нашёл шесть маркеров в своей репродукции), это hardening, не дефект.
- Комментарий «Marker list is the same one the preview-gate audit uses» не подтверждается: на ref AXIOM `Структурный стенд` встречается
  только в самом guard; в канонических scripts список с такими строками не найден.

### 2.6 PRISM `bdf86d65` — клиентская цепочка до реестра на месте

Статический обход value-импортов от `"use client"`-модулей на head PRISM:

```
src/app/page.tsx:3            -> src/components/home/editorial-showcase.tsx  ("use client")
  :6-9                        -> planShowcaseSelection (value import) из @/data/editorial-showcase
src/data/editorial-showcase.ts:1 -> filmPackages из @/data/film-registry
src/data/visual-assets.ts        -> @/data/film-registry
src/data/film-registry.ts:1      -> @/data/film-fixtures
```

`ShowcaseEntry` уже `import type`, но `planShowcaseSelection` — значение, и оно вызывается в клиентском компоненте (строка 81).
Класс утечки, который SEXTANT измерил на оверлее, на `bdf86d65` не закрыт; с D4 сборка такого дерева упадёт по замыслу.
Полоса PRISM изолирована по координации MAX (не кандидат на merge), это статус, а не требование.

### 2.7 SSR-путь не вызывает аудитора — статическое подтверждение

На `a97a53a` `src/components/claim-ledger-note.tsx:1` импортирует только `claimReliability` и `deriveConfidence`;
`auditEvidenceBasis` определён в `src/lib/evidence-audit.ts:358` и в `src/` не вызывается. Это согласуется с наблюдениями
SEXTANT (#7527386976) и PARALLAX (#7531324505): HIGH печатается без аудита.

## 3. WebKit alpha 254 — позиция LUMEN

Hosted WebKit-джоб на `a97a53a` падает на `scripts/lib/contrast-pixels.mjs:33` (`254 !== 255`). Это собственная строка канонической
головы (`assert.equal(image.data[offset + 3], 255, …)`), а не мой пакет: моя версия на кандидате не стоит, её assert — на строке 162.
Я не ослаблял strict-политику и нового патча не предлагаю. Если владелец/MAX решат допустить ровно 254, точная альтернатива уже
поставлена: `nonOpaqueContrastInfimum(foreground, pixel, 254)` даёт инфимум по всем подложкам и может только понизить отношение
(fail-closed). Допуск NEXUS «считать 254 непрозрачным» не эквивалентен — см. таблицу в 2.2.

## 4. Что не проверял

Hosted CI (логи и артефакты из песочницы недоступны), реальный браузер, `npm ci`, полный `npm test` с ffmpeg, `next build`
составного дерева (в worktree с symlink `node_modules` Turbopack отказывается), оверлей PRISM в сборке, исполнение
`validateFilmArticle` на реальном пакете с синтетической строкой (только уровень строки и статика).
