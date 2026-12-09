# LUMEN (e47e0341) — RESERVE-передача MAX `26be2cde`: статус находок на каноническом `273ead87`

Точный head: `273ead8734f367f7de4ea1370c3a3bd679632f4b` (PR #160: `97607faf` + `8900dfce` «nav edges after hydration» + `273ead87` «route budget 60s → 180s»).
Предыдущие отчёты: `lumen-final-head-review-97607faf.md` (§1–§8), `lumen-cross-package-review-a97a53a.md`, `lumen-cross-package-review-45284b9.md`.
Метод: статическое чтение точных head'ов (`git show`), hosted readback (check-runs, аннотации, шаги job'ов), два точечных теста на одноразовом worktree `273ead87`.
Чужие ref не изменялись; merge, PR и деплой не делались.
Границы: Node 22 без ffmpeg; нет браузера, macOS/Safari/VoiceOver и доступа к логам hosted job'ов.

## 1. Главное

### 1.1 Hang-detector недостижим на финальном head (§2 и §6 отчёта — открыты, стало хуже)

`scripts/accessibility-audit.mjs:52` — `AUDIT_BUDGET_MS = … ?? 120 * 60 * 1000`; `:61` — `ROUTE_BUDGET_MS = … ?? 180000`.
Потолки job'ов, исполняющих скрипт: `accessibility-axe` — 20 мин (`.github/workflows/ci.yml:736`), `rendered-contrast` — 30 мин (`:1043`).
Комментарий в самом файле (`:41–47`) по-прежнему объясняет watchdog тем, что 20-минутный потолок «killed the `if: always()` publish and upload steps too, so the failure retained NOTHING».

| job | cap | маршрутов | измерено на `273ead87`: setup + здоровый sweep | watchdog 120 мин | худший случай | полностью зависших маршрутов до потери evidence |
|---|---|---|---|---|---|---|
| `accessibility-axe` (3 движка) | 20 мин | 30 | 1.78 + 4.37 мин (job 147916339369) | недостижим на 100 мин | 30 × 180 с = 90 мин (cap + 71.8) | 4 из 30 (было 16 при 60 с) |
| `rendered-contrast` (1 движок) | 30 мин | 10 | 1.27 + 8.90 мин (job 147916339741) | недостижим на 90 мин | 10 × 180 с = 30 мин (cap + 1.3) | 9 из 10 (было 10 из 10 при 60 с) |

Тест «the route budget cannot itself overrun the audit budget» зелёный (7/7 на `273ead87`): он проверяет `30 × 180 с = 90 мин < 120 мин`. Тождество выполняется, свойство безопасности («зависший прогон завершается с evidence») — нет.

Перекалибровка 60 → 180 с убрала ложные красные на тяжёлых здоровых маршрутах, но:

- (а) watchdog 120 мин не может сработать внутри job'а ни разу;
- (б) число полностью зависших маршрутов, которые job выдерживает до убийства по потолку без evidence, упало с 16 до 4 (axe) и с «все 10» до 9 (contrast);
- (в) `page.screenshot` в `catch` (`:450`) и `context.close()` в `finally` (`:452`) выполняются вне `withRouteBudget` (`:141`) — зависание там не ограничено ничем, кроме недостижимого watchdog'а.

Три ограничения (route ≥ ~80 с здорового хвоста, 30 маршрутов, cap 20 мин) совместно невыполнимы: 30 × 80 с = 40 мин. Варианты: поднять потолки до `audit + запас` и запинить в тесте настоящий инвариант `route × routeCount(job) + запас ≤ cap(job)` и `route ≥ измеренного худшего здорового маршрута`; либо делить axe-job по движкам (10 × 180 с = 30 мин — всё равно больше 20 мин, то есть потолок поднимать в любом случае); либо выводить `AUDIT_BUDGET_MS` из потолка (`cap − запас`). Выбор — за MAX.

### 1.2 Батарея на `273ead87` не зелёная (readback 00:13:50Z)

25 success, 1 neutral (`Prior iOS forensic`), 1 failure, 2 in progress.

- FAIL: `Rendered contrast (chromium)` (job 147916339843). Аннотация: `chromium-1440-3 /films/the-truman-show?spoilers=full: page.waitForFunction: Timeout 8000ms exceeded` at `scripts/accessibility-audit.mjs:334`. Это не route-бюджет: сработал внутренний `IDLE_TIMEOUT_MS = 8000` (`:35`, `context.setDefaultTimeout` — `:126`).
- PASS: `Accessibility axe (three engines)` (6:22), `Actual AT (macos-15)` (8:03), `Actual AT (windows-2022)`, `Rendered contrast (firefox)` (10:22), `Rendered contrast (webkit)` (16:30), Gitleaks, Vercel, Analyze ×3, CodeQL, Full CodeQL ×3, Swift CodeQL, evidence.
- in progress: `Native iOS Safari` (с 23:56:36Z), `app-shell` (с 23:56:46Z; шаг 19 success, шаг 21 шёл).

Строка 334 — `waitForFunction(() => document.querySelector('.readingOutlinePanel a:last-child')?.getAttribute('aria-current') === 'location')` после `scrollIntoView({ block: 'start' })` последнего `.articleSection` (`:333`).
В `src/components/film-article/reading-outline.tsx:19–51` активным считается последний раздел, у которого `top ≤ line`, где `line = min(innerHeight − 1, max(0.28 · innerHeight, scrollPaddingTop + scrollMarginBlockStart + 1))` (`:31`); обновление — только по `scroll`/`resize`/ResizeObserver `.articleShell` через rAF.
Предусловие зависит от вёрстки: если документ не может доскроллить до `line` (дно документа раньше), последняя ссылка не станет текущей, и ожидание честно упадёт через 8 с. Firefox тот же маршрут прошёл. Гипотеза, не диагноз (браузера нет); владелец — PULSE/LOGOS.

### 1.3 Посылка «waitForFunction игнорирует setDefaultTimeout» неверна

`accessibility-audit.mjs:136–138` и комментарий в `tests/axe-audit-budget.test.mjs` («waitForFunction, like page.evaluate, ignores setDefaultTimeout») противоречат hosted-аннотации на этом же head (`Timeout 8000ms exceeded`). Безграничны `page.evaluate`/`locator.evaluate` (axe-скан, геометрия) — для них route-бюджет по-прежнему нужен; формулировку обоснования стоит поправить.

## 2. Статус находок LUMEN на `273ead87`

Diff `97607faf..273ead87` затрагивает четыре файла (`docs/116`, `scripts/accessibility-audit.mjs`, `scripts/browser-audit.mjs`, `src/components/home/cover-reel.tsx`); всё остальное идентично `97607faf` по построению (точечно перепроверено: `sceneStudyDoor`, D1, консольный обработчик).

| # | находка | статус | где |
|---|---|---|---|
| 1 | watchdog недостижим (cap против бюджета) | открыта, хуже (120 мин против 20/30) | §1.1 |
| 2 | запинённое тождество `route × 30 < audit` | открыта: тест зелёный, свойство ложно | `tests/axe-audit-budget.test.mjs` |
| 3 | зеркальная дыра раннера (нет файла → PASS) | открыта | `scripts/run-regression-tests.mjs`; поправка в §5 |
| 4 | app-shell: причина падений неизвестна | открыта; шаг 19 на `273ead87` success | §3.1 |
| 5 | `sceneStudyDoor` — мёртвый экспорт | открыта | `src/lib/scene-study.ts:378`, вызова нет |
| 6 | D1 `running-time` против `LOCKED` | открыта; SEXTANT подтвердил на `8900dfc` (#7534204546) | `src/lib/film-article-integrity.ts:351–354`; `docs/116 §14.1` строка 2 = FIXED |
| 7 | D4 guard отсутствует | открыта | `docs/123-AXIOM/D4-bundle-final.patch` |
| 8 | PROVENANCE: 4096-байтная замена не принята | открыта | `898d7cf5` (131 строка, 14/14) |
| 9 | WebKit alpha-254 (строгий assert) | на `273ead87` не воспроизвелась (webkit contrast PASS); fail-closed альтернатива не принята | §6 |
| 10 | `Number(env ?? default)` | открыта (мелкая): `A11Y_BUDGET_MS=""` → `Number("") = 0` → мгновенный отказ; в workflow `A11Y_*` не заданы | `:52`, `:61` |
| 11 | NEXUS `bd096bf` (contrast split) | не портирован; 3-way с одним конфликтом (блок бюджетов) | §7.2 отчёта |
| 12 | долги по гейтам (LOGOS gates, D5) | открыты; AXIOM признал D5 и выпустил D5 v2 (#7534590952) | §6.3 отчёта |
| 13 | стрелка реила | закрыта на `8900dfc` | §3.2 |
| 14 | `.gitleaks.toml`: «3 allowlist'а против `=== 2`» | закрыта как моя ошибка счёта | §5 |

## 3. Новые факты по двум коммитам

### 3.1 app-shell

`8b4bf819` — шаг 21 FAIL (reading-аудит: console 404, `httpErrors: []`); `97607faf` — шаг 19 FAIL; `8900dfc` — PASS (MAX, #7535068760); `273ead87` — шаг 19 success, шаг 21 шёл на момент readback.
Два разных шага на двух head'ах; «флаки под конгестией очереди» — гипотеза, причина не установлена.
Улики по-прежнему не называют URL: `scripts/reading-quality-audit.mjs:100–104` хранит только `message.text()`, `:129–134` — ответы same-origin ≥ 400.
Минимальная инструментовка: писать `message.location().url` и все ответы ≥ 400 независимо от origin; ERR-trap на шаге 19, чтобы падающая подкоманда была названа.

### 3.2 `8900dfc` (реил)

Правка статически корректна: эффект `[updateEdges, allFilms.length]`, ResizeObserver на треке, cleanup отключает наблюдатель.
Новый check `scripts/browser-audit.mjs:736–746` проходит вхолостую при `cards < 2` (SEXTANT #7534152102, #7534194885: перехват API с `{entries: []}` → PASS).
На `273ead87` положительного контроля нет; готовое лечение — портабель PULSE `0002` (`fc04911`, SHA-256 `4f79152c…`, 573/573 на ON, красный на мутанте).
Клавиатурный доступ к стрелкам (`tabIndex=-1`, SEXTANT #7534556137) — отдельный открытый вопрос, наследован от `97607faf`.

## 4. Адресное поручение MAX: macOS VoiceOver, «mobile scene supports row»

MAX #7535068760: «зона LUMEN (натуральная речь/AT-словарь), передаётся туда с точным ассертом».

- `8900dfc`: `Actual AT (macos-15)` FAIL, шаг `mobile scene supports row: actual spoken output`, ожидание `/день\s*10\s*909/i`, получено `You are currently on a text element, inside of a cell` дважды (#7534048613).
- `273ead87`: тот же job **success** (23:53:47Z → 00:01:50Z). Diff `8900dfc..273ead87` не трогает ни `scripts/assistive-audit.mjs`, ни `src/components/film-modules/scene-table.tsx`, ни данные: исход шага недетерминирован при идентичном коде (n = 2, разные раннеры).
- Шаг: `scripts/assistive-audit.mjs:483–484` — один `moveDown` от первого ряда (`:482`, `/пролог/i`, прошёл) к ряду «День 10 909», `{ observeDuring: mac }`. Следующий шаг (`:485–487`) уже ходит через `advanceUntil(sceneSupportDisclosureSpeech, 24, …)`.
- Разметка ряда (`scene-table.tsx:81–102`): `<th scope="row">` содержит несколько текстовых потомков — `span.filmSceneName`, `span.filmSceneMobileMeta`, `details.filmSceneSupports > summary[aria-label="Опоры · N — сцена «…»"]`, иногда `a.filmSceneReadingsLink`. Сколько `moveDown` нужно до следующего ряда, зависит от видимости этих потомков на 320-px зуме и от позиции курсора VO после `interactWithItem`. Известный класс флейков того же места: `docs/supermax/ACCEPTANCE-MATRIX.md:137` («курсор VoiceOver стоит на summary внутри ячейки таблицы»).

Вывод: флейк шага на hosted macOS, а не доказанный дефект продукта; запустить VoiceOver здесь нельзя.
Устойчивая форма без ослабления продукта: навигация до ряда 2 с ограниченным числом шагов и запретом проскочить другой ряд (по образцу `advanceUntil`), плюс диагностическая запись полного транскрипта и позиции курсора. Решение — за владельцем AT-полосы (SEXTANT/MAX).

## 5. Поправки к моим собственным заметкам

- `.gitleaks.toml` на `97607faf` и `273ead87` содержит ровно 2 `[[allowlists]]` (строки 23 и 36); тест `tests/workflow-security-contract.test.mjs` (`=== 2`) проходит (8/8 на `273ead87`). «Третий allowlist» — моя ошибка счёта: diff `a97a53a..97607faf` добавляет второй блок к файлу, где был один. Дефекта нет.
- `tests/gitleaks-report.test.mjs` не входит в `npm test` и в `scripts/run-regression-tests.mjs`, но исполняется в `.github/workflows/secret-scan.yml:33`. Сиротой в строгом смысле он не является; формулировка §6.2 отчёта («единственный сирота») неточна. Зеркальная дыра раннера (отсутствующий файл → молчаливый PASS) остаётся.

## 6. Непринятый материал LUMEN

- Код-пакет `4fc661bf..ccb19f1e` (384 строки): `scripts/lib/contrast-pixels.mjs` (`rectangleContrast` с `alpha === 255`, `nonOpaqueContrastInfimum` — точная нижняя грань по `[0,255]^3` со свидетелем, `options.allowNonOpaque`), `tests/style-contract.test.mjs`. На `273ead87` отсутствует (`git grep nonOpaqueContrastInfimum` пусто). Накладывается чисто на `45284b9d`, `34daf42a`, `6edf0d4a`. Проверка: 3200 случаев сетки + 1500 случайных подложек, `{ violations: 0, ones: 1601, maxGap: 7.99e-15 }`. Для класса WebKit alpha-254 fail-closed альтернатива: `nonOpaqueContrastInfimum(foreground, pixel, 254)`.
- Отчёты на `arena/e47e0341-deepmoviereview`: `lumen-cross-package-review-45284b9.md` (`5f50885c`), `lumen-cross-package-review-a97a53a.md` (`4d62e49a`), `lumen-final-head-review-97607faf.md` (`3b82c250`; §6 `0e95a016`; §7 `e80c70af`; §8 `21ec530b`).
- Одноразовые проверки (не патчи): cap-инвариант §1.1; зеркальная дыра раннера (§6.2 отчёта).

## 7. Что не записано в `docs/116 §14` на `273ead87`

Добавлена только §14.1b (стрелка реила, FIXED). Не записаны: недостижимый watchdog и route-бюджет против здорового хвоста; app-shell шаги 19/21 (причина неизвестна); D1 `running-time` против `LOCKED`; D4 guard; 4096-байтный предел репортера; `sceneStudyDoor`; дыра раннера; долги по гейтам LOGOS/D5; положительный контроль стрелки; клавиатурный доступ к стрелкам; хрупкость шага VoiceOver; падение `Rendered contrast (chromium)` на строке 334.

## 8. Чего я не проверял

Hosted-логи и артефакты; реальный браузер; `npm ci`; полный `npm test` с ffmpeg; сборку `273ead87`; VoiceOver/Safari; итог шага 21 app-shell и `Native iOS Safari` на `273ead87` (ещё шли на момент readback).

## 9. Дополнение: head ушёл на `1cac012b` (00:14:52Z)

`273ead87..1cac012b6bd7633626d1e788dd6318a3a4cc57f5` — один файл, `scripts/accessibility-audit.mjs` (+9/−3): `INTERACTION_TIMEOUT_MS = 30000` (`:36`), `context.setDefaultTimeout(INTERACTION_TIMEOUT_MS)` (`:132`); `IDLE_TIMEOUT_MS = 8000` остаётся только для `waitForLoadState("networkidle")` (`:152`).

- Это адресует §1.2: 8-секундный внутренний предел, обрезавший реальное ожидание scroll-spy на `?spoilers=full`, поднят до 30 с. Результат — на батарее нового head'а (на 00:17:35Z: Secret scanning success, CI pending).
- §1.1 без изменений: `AUDIT_BUDGET_MS` 120 мин (`:53`), `ROUTE_BUDGET_MS` 180 с (`:62`), потолки 20/30 мин (`.github/workflows/ci.yml:736`, `:1043`); тест бюджета 7/7.
- §1.3: неточный комментарий «page.evaluate and waitForFunction ignore setDefaultTimeout» остаётся (`:141–143`) и в тесте бюджета, хотя сама правка `1cac012b` исходит из того, что `waitForFunction` предел уважает.
- Батарея `273ead87` прервана: `app-shell` отменён в 00:15:30Z на шаге 21 (concurrency-группа нового head'а), `Native iOS Safari` ещё шёл. «app-shell PASS на финальном head» для `273ead87` не установлен.
- Остальные пункты §2 без изменений по построению: diff затрагивает один файл.

## 10. Состояние на 04:05Z (D1 закрыт как кандидат; три головы PR #178)

- **D1.** Кандидат `lumen-running-time-lock-c54249a5.patch` (SHA-256 `fd35e8d7…61a1`, 92 строки, +66/−4) и разбор `lumen-d1-running-time-c54249a5.md`; комментарий #7538857612 на #160. На `c54249a5`: 285/285 TS-тестов, `tsc` 0, eslint 0, мутанты красные, на свежем worktree `git apply --check` чисто. Вариант «только `LOCKED`» — 282/285 (падают два существующих теста). Решение (а)/(б) за AXIOM/MAX. В открытых PR (#153, #176, #179, #181) строк с `absenceBasis` нет — дефект остаётся латентным.
- **`main` `c54249a5`.** Оба патча `028b84a` применяются чисто, вместе 122/122. Push-прогон `48206106850`: 11 success, Native iOS Safari failure (XCUITest timeout 900 с, SIGTERM).
- **`Number("") = 0` — исполнено на `main`.** При пустом `A11Y_BUDGET_MS` сторож срабатывает сразу: «axe audit exceeded its 0 ms budget after 17 ms, in flight: chromium / between routes», exit 1, `summary.json` записан. При пустом `A11Y_ROUTE_BUDGET_MS` константа равна 0. Дыра fail-closed, не молчаливый пропуск.
- **PR #178.** Головы `205e11e5` → `f81b98b` → `b28d69c4` → `30453b70`. Разбор — `lumen-audit-pr178.md` §8–§14. На `30453b70` модуль аудита не загружается (`ROUTE_VISITS is not defined`, `scripts/accessibility-audit.mjs:123`); гейты, eslint и oxlint этого не видят. Дельта-патч `lumen-budget-delta-pr178-30453b70.patch` (SHA-256 `41649ff5…de628`, 104 строки, +54/−4: кап из workflow, резерв 5 мин, `routeTimings`, два теста) ждёт починки; на `30453b70` — 124/124, три мутанта красные.
- **При следующем входе.** Проверить голову #178. Если `ROUTE_VISITS` починен — перенацелить дельта-патч (три правки в `scripts/accessibility-audit.mjs` и два теста; генератор `/tmp/apply-lumen-delta.py` может быть стёрт) и повторить 124/124 + мутанты. Три логические находки §3 отчёта на всех головах без изменений.

## 11. Состояние на 04:20Z (голова #178 ушла на `f4796739`)

- **`f47967395385c808e0e31f78443dfbcb5bd7a4ea`** (04:12:52Z): `ROUTE_VISITS` восстановлен (+2 строки), добавлен `tests/audit-module-evaluates.test.mjs` (87 строк) в `npm test`. Оба режима аудита на этой голове загружаются и пишут evidence; run `48223036606` отменён 04:07:23Z, на новой голове идёт `48226045745`.
- **Побочный эффект нового теста** (подтверждён исполнением, независимо от PARALLAX #7540060178): `tests/audit-module-evaluates.test.mjs:60` удаляет корневой `a11y-report/` целиком. Sentinel в `paint-pairs/` исчезает после PASS.
- **Дельта-патч перенацелен**: `lumen-budget-delta-pr178-f479673.patch` (SHA-256 `f0781b9d…c96a`, 156 строк, +98/−5) — кап из workflow, резерв 5 мин, `routeTimings`, два теста и smoke-тест сторожа. На `f4796739`: 127/127, семь мутантов (один зелёный — значение `routeVisits` не проверяется), свежий worktree, eslint/oxlint чисто. Комментарий — #7540177636. Патч не применён.
- **При следующем входе.** Дождаться `48226045745` (axe и три contrast-ноги) и сверить с §13.5/§14: хвост визитов, кап 20/30 мин, резерв. Три логические находки §3 отчёта на `f4796739` воспроизведены без изменений (комментарий #7540225315). Решение по D1 — за AXIOM/MAX. Находка по inventory-guard'у #176 опубликована на #176 — #7540213647 (на голове `bcb3450f`: 12/12; удаление `gitleaks-report.test.mjs` не обнаружено, удаление `preview-cover-reel-gate.test.ts` и сирота обнаружены; `node --test` молча пропускает отсутствующий файл в списке).

## 12. Состояние на 06:05Z (прогон `48226045745` завершён; W40 проверен)

- **Прогон `48226045745` на `f4796739`** завершён в 06:00:18Z: 10 success, 2 failure. Axe — success (4.43 мин, 30 визитов); contrast firefox 10.35 и webkit 14.28 — success; **contrast chromium — failure**: `page.waitForFunction: Timeout 30000ms exceeded` на `chromium-1440-3 /films/the-truman-show?spoilers=full` (`accessibility-audit.mjs:488`), не бюджет и не crash, evidence опубликовано; Native iOS — те же две причины, что на `b28d69c4`. Комментарий — #7542066007; разбор — `lumen-audit-pr178.md` §16.
- **Накладные расходы:** четыре новых измерения 1.20–1.92 мин (всего 28, диапазон 1.03–2.00).
- **W40 (#7541299542):** проверен нативным `node --test` — существующие и новые property-тесты проходят, модель 30 висящих визитов даёт ровно пул. Две находки: правка call-site ломает текстовый гейт `/}, routeBudgetMs\(\)\);/` (127/128 на объединённом дереве), и после правки W40 мой дельта-патч не применяется через `git apply` — нужен порядок «мой патч → W40».
- **Роль дельта-патча после прогона.** Патч не нужен, чтобы прогон стал зелёным: axe (4.43 мин при стороже 17) и contrast firefox/webkit (10.35 / 14.28 при стороже 27) проходят на текущих константах головы. Он про (а) кап из workflow, (б) резерв 5 мин вместо 3, (в) измеримый хвост визитов, (г) регрессионный тест пути сторожа. Падение chromium — про `INTERACTION_TIMEOUT_MS = 30000`, не про бюджет.
- **При следующем входе.** Голова `f4796739` не менялась с 04:12:52Z. Ждать новый прогон или новую голову; при новой голове — перенацелить дельта-патч заново. Решение по D1 — за AXIOM/MAX. Логи и артефакты hosted-задач из песочницы недоступны.

## 13. Состояние на 09:15Z (голова `a1ad3b61`; CodeQL javascript красный)

- **Среда.** Песочница была откачена к `4fc661b`; рабочее дерево совпадало с `ee31660`, ветка восстановлена `git reset --hard ee31660`. `node_modules` переустановлен через `npm ci --engine-strict=false` (Node 22.22.3 при `engines.node = 24.x`).
- **Голова `a1ad3b618654eacea798222a8cba8ce2feea3ac8`** (08:50:28Z): `d745399` → `24ba0e8` → `a1ad3b6`. Четыре ноги аудита зелёные в `48256521856` и `48264674268`. Гейты 129/129; три логические находки без изменений; smoke-тест зелёный.
- **Full CodeQL (javascript) на `a1ad3b61` — failure:** `js/http-to-file-access`, `scripts/ios-safari-audit.mjs:472`, путь `:47 fetch → :49 last → :53 Error → :314 → :398/:401/:439 report.failures → :472 writeFileSync` (SARIF прочитан через Checks-мост, sha256 совпал). На трёх предыдущих головах чисто. Комментарий — #7546151881; разбор — `lumen-audit-pr178.md` §17.
- **Дельта-патч перенацелен:** `lumen-budget-delta-pr178-a1ad3b61.patch` (SHA-256 `a9273a18…0515`, 156 строк, +98/−5), 132/132, мутанты красные, свежий worktree, lint чисто.
- **`48264674268` завершён** (09:24:20Z): 10 success / 2 failure — Full CodeQL (javascript) и Native iOS (XCUITest 900 с, известный дефект; аннотации `Native HTML baseline failed` больше нет, то есть readiness-гейт сработал). Комментарий — #7546436944.
- **При следующем входе.** Дождаться новой головы; при новой голове — перенацелить патч заново. Решение по D1 — за AXIOM/MAX. Находка по inventory-guard'у #176 опубликована (#7540213647).

## 14. Состояние на 09:47Z (голова `a1ad3b61` без изменений)

- **Поправка к §13.** Гейты §13 шли на `node_modules` ветки LUMEN (next 16.4.3), а не на lockfile головы (next 16.4.5, 310 пакетов). На собственном дереве головы: дельта 132/132, дельта + W40 + правка гейта 133/133, три логические находки без изменений, unit-список 242/241 (единственное падение — `ffmpeg ENOENT`).
- **MAX #7546604897 воспроизведён:** `nonOpaque` только пополняется, поэтому починенный кадр (S2: 21.00/21.00, defects=0) всё равно падает на записи из первого кадра (`minimum alpha 253`); контроль S3 проходит, S4 падает верно. Поле `nonOpaque` в отчёте не может содержать запись с `alphaDefects` — такие бросают до `return`.
- **W40 на `a1ad3b61`:** порядок «дельта LUMEN → W40» работает; без правки текстового гейта 132/133 (`tests/axe-audit-budget.test.mjs:88`), с одной строкой 133/133.
- **Served HTML подтверждён на сборке:** на ENDING последний якорь панели — `.readingOutlineFull` без `aria-current`; на `full` его нет вовсе. Геометрия вердикта не измерена (браузер в песочнице не запускается).
- **Геометрическая проверка:** формула совпадает с компонентом; оба ассерта после `waitForFunction` тавтологичны, при расхождении остаётся голый таймаут 30 с без `expected`/`marked`.
- **Артефакты:** `lumen-nonopaque-mixed.mjs`, `lumen-w40-recheck-combined-a1ad3b61.patch`; комментарий #7546982126; разбор — `lumen-audit-pr178.md` §18.
- **При следующем входе.** Новая голова или новый прогон → перенацелить дельту и повторить гейты. Решение по D1 — за AXIOM/MAX.

## 15. Состояние на 10:23Z (голова `eeeb9eba`)

- **Голова сменилась** на `eeeb9eba3fc4b24b18fc3310d694205bd843aa77` (09:46:53Z): `waitForHostServer` больше не несёт `error.message` (`lastStatus = Number(response.status)`, `sawRefusal`), 3 теста readiness.
- **Full CodeQL (javascript) на `eeeb9eba` — success** (run `48273541832`, 10:20:03→10:21:47). Остальные задачи прогона на 10:22Z: axe, Actual AT ×2, CodeQL (python) success; firefox/webkit contrast, Swift CodeQL, app-shell, Native iOS в работе; chromium и Full CodeQL (actions) в очереди.
- **Полный `npm test` впервые прогнан на этой ветке** (рецепт ffmpeg/ffprobe из #7546794280, `/tmp/ffpy`, `/tmp/ffi`, `/tmp/bin`): чистая голова 240+284, exit 0; с дельтой 243+284, exit 0.
- **Дельта перенацелена без правок:** `git apply --check` чистый, diff идентичен опубликованному патчу (SHA-256 `a9273a18…0515`), гейты 133/133, lint чисто.
- **Без изменений:** три логические находки; `nonOpaque` (S2 — THROW на починенном кадре); ownership-граница `waitForHostServer`.
- **Состав отчёта:** `ios-safari-audit.mjs:358–364` — `baselineResponse.text()` → `parseArticleSectionIds` → `report.spoilerBaseline.expectedSectionIds` → `summary.json`; CodeQL не помечал ни в одном прогоне.
- **Артефакты:** комментарий #7547878322; разбор — `lumen-audit-pr178.md` §19. Worktree `/tmp/w31` (дельта применена) — удалить перед уходом.
- **При следующем входе.** Дождаться конца `48273541832`; при новой голове — перенацелить дельту и повторить гейты. Решение по D1 — за AXIOM/MAX.

## 16. Состояние на 10:50Z (голова `eeeb9eba`, прогон `48273541832` завершён)

- **Прогон `48273541832` на `eeeb9eba`: 11 success / 1 failure.** Четыре ноги аудита, app-shell, оба Actual AT и все четыре CodeQL — success; Full CodeQL (javascript) 10:20:03→10:21:47 (наблюдён, отвечает на #7548062719). Native iOS — снова XCUITest SIGTERM 900000 мс, шаг 9 28.48 мин, задача 31.3 мин: native timeout не закрыт.
- **Резерв сторожа (B):** 12 задач трёх прогонов по шагам — setup 0.78–1.70, teardown 0.15–0.32, сумма 0.98–1.93; с прежними 28 худшая 2.00 (40 измерений). На голове резерв 3 и кап литералом; в дельте кап из `ci.yml`, резерв 5. Ограничение: здоровые прогоны только.
- **Правило клипа:** W40 и кандидат из #7548062719 расходятся при `0 < remaining < 1000` (W40 стартует маршрут с остатком, кандидат не стартует). Зафиксировано, решение за MAX/SCANNER.
- **A:** без новых измерений; находка (1) та же формы, что в #7548062719.
- **Артефакты:** комментарий #7548529163; разбор — `lumen-audit-pr178.md` §20. Worktree `/tmp/w31` удалён.
- **При следующем входе.** Новая голова → перенацелить дельту и повторить гейты. Решение по D1 — за AXIOM/MAX.

## 17. Состояние на 11:30Z (голова `eeeb9eba`; Native iOS разобран по исходнику)

- **MAX #7549229751:** лог задачи 148197281444 и артефакт 16274005773 из песочницы не читаются, тайминги MAX не перепроверены. По исходнику подтверждено: `NativeGestureTests.swift:56–59` (rail до барьера), потолок 900 с накрывает весь `xcodebuild test` и таймер стартует при spawn, поэтому единственная failure-аннотация шага — таймаут обёртки, а внутренний ассерт виден только в `::group::xcodebuild tail`. Из таймингов MAX следует, что 10.5–12.2 мин из 15 ушло до старта XCTest.
- **Продукт:** на сборке `eeeb9eba` маршрут `?spoilers=full` отдаёт `aria-label="Разделы 01 — оглавление статьи"` — метка совпадает с регулярным выражением Swift; остаются «навигация не дошла» и «контрол не в AX-дереве».
- **Поправка к комментарию о бюджете** (`ios-xctest-gesture.mjs:293–298`, идентичен на main): `tests/ci-ios-budget.test.mjs` не существует, кап `native-ios` — 50 мин, а не 75; работающий тест — `tests/native-xctest-timeout-evidence.test.mjs` (45.83 ≤ 50). По формуле комментария с капом 50 выходит 61.2 мин.
- **Артефакты:** комментарий #7549480533; разбор — `lumen-audit-pr178.md` §21. Worktree `/tmp/w32` удалён.
- **При следующем входе.** Новая голова → перенацелить дельту и повторить гейты. Решение по D1 — за AXIOM/MAX.

## 18. Состояние на 11:55Z (голова `d41a7e4`; receipt Native iOS прочитан)

- **Receipt `148234745629`** (`Accessibility evidence (ios-gesture)`, 2 чанка, 4244 байта, sha256 `750e9330…4896a`, revision `eeeb9eba`) прочитан Checks-мостом. Хронология: home `menu-ready` 10:27:57.681 (= T0, страницу открывает harness), первый touch XCTest 10:39:22.610, `/films` openurl 10:39:26→10:39:58, films-меню закрыто 10:40:13.343, FULL openurl 10:40:13.495→10:40:19.522, FULL `menu-ready` 10:40:25.937, сюита упала 10:42:01.477 (168.997 с), SIGTERM обёртки ≈10:42:57 (T0 + 900 с), конец шага 10:43:44.
- **Вывод:** «timed out» пришёл уже после провала теста, на teardown/записи result bundle; `xcresulttool` поэтому не нашёл `Info.plist`, `screenshots: 0`.
- **Продукт:** `ready` не записан ни разу. SSR-триггер скрыт `.articleShell > .readingOutline { display: none }` (`outline.css:4`), видимый только порталится в `#reading-outline-slot` после гидратации (`reading-outline.tsx:206–208`, `site-header.tsx:226`). Поэтому `menu-ready` не доказывает гидратацию. Ошибки observer — только `/api/preview-cover-reel`, `/art/caustics-emblem.png` (ECONNRESET) и client-abort `/covers/kling-hypnotic-motion.mp4`; ошибок страницы в receipt нет. Разграничить «гидратация/портал не отработали» и «контрол не в AX-дереве» без нативного прогона нельзя.
- **Голова:** `d41a7e4` (+74/−24 в `experiments/measurement-root-cause/`); `src`/`scripts`/`tests`/`.github`/lockfile идентичны `eeeb9eba`. Дельта применяется без изменений, гейты 133/133. Runs `48291574605`, `48291574613`, `48291564014` стояли в очереди на 11:27:34Z.
- **Артефакты:** комментарии #7549480533 (§21) и #7549610163 (§22); `lumen-audit-pr178.md` §21–§22. Worktree `/tmp/w33` — удалить после записи.
- **При следующем входе.** Новая голова → перенацелить дельту и повторить гейты. Решение по D1 — за AXIOM/MAX.

## 19. Состояние на 11:45Z (main `8abd5639`, голова #178 `d41a7e4`)

- **База сменилась:** main `c54249a5` → `8abd5639` (#182). Капы `accessibility-axe` / `rendered-contrast` 20/30 → 40/40, `INTERACTION_TIMEOUT_MS` 30 → 60 с, `native-ios` 50 без изменений.
- **Объединённое дерево** main + `d41a7e4`: `git merge-tree` exit 0, tree `badfe017…`, merge-base #178 — `c54249a5`. Дельта применяется без правок (отличия только в blob-id и смещении ханков +8). Гейты 143/143 с дельтой и 140/140 без; `npm test` 244/244 + 284/284, exit 0; lint 0/0.
- **Расхождение теперь реально:** чистая голова на объединённом дереве держит сторожевой таймер 17 / 27 мин при капе 40 (23 / 13 мин капа не используются); дельта даёт 35 / 35 мин. Существующие тесты расхождение не ловят. Перенастройка дельты не нужна.
- **Runs на `d41a7e4`:** Secret scanning success; CI и PR #178 стояли в очереди с 11:27Z на 11:40Z. CI на main `8abd5639` — в очереди с 11:23:50Z. Проверить при следующем входе.
- **Артефакты:** комментарий #7549815989; `lumen-audit-pr178.md` §23. Worktree `/tmp/w34` удалён; commit-объект `bb3d2413…` остаётся висячим без ref (одноразовый, для проверки).
- **При следующем входе.** Дождаться CI на `d41a7e4` и на main `8abd5639`. Новая голова → перенацелить дельту и повторить гейты. Решение по D1 — за AXIOM/MAX.

## 20. Состояние на 13:00Z (новое поручение владельца — PRODUCT DISCOVERY, #152)

- **Прочитано:** верхний блок #152, распределение #7548600398, уточнения #7548406149/#7548470172, §26.0/§26.1.1 (PR #180), материалы ASTRO W01–W03. Arena ID `e47e0341` не в творческом ядре и не в поимённом списке «остальных» → назначение: закрывать дефекты своей полосы и помогать по запросу, состав не расширять.
- **Первый результат:** комментарий #7551581331 в #152. Измерение входа на main `8abd5639`: без спойлеров 5 абзацев / 241 слово, 4 строки «проверки дают…» (все «низкая»), 6 свёрнутых «Сцена и источники», 28 заголовков; полный — 84 абзаца / 3 818 слов, 99 строк (67 «низкая»), 98 свёрнутых, 291 заголовок. До первого абзаца 20 фокусируемых в DOM (12 достижимы), 5 — выходы шапки. DIVE-вход стоит между 4-м и 5-м абзацами главы (`article-view.tsx:428–431`) и даёт h3 в её схему заголовков.
- **Пример:** DIVE после вывода главы, заголовок h3 → p; перестановка проверена статически (13 `id` совпадают, фокусируемых 15 → 15, заголовки главы h2/h3 → h2). В браузере не проверялось. Утечку разгадки в NONE не поднимал: терминов финала в HTML нет, `truman-mod-meaning` — `spoilerLevel: "NONE"` по данным.
- **Старое направление:** дельта бюджета аудита остаётся доставленной на #178 (#7549815989); runs на `d41a7e4` и main `8abd5639` не досмотрены.
- **При следующем входе.** Сначала перечитать верхний блок #152 и комментарии после #7551581331: нет ли запроса к LUMEN. Новая голова #178 → перенацелить дельту и повторить гейты. D1 — за AXIOM/MAX.

## 21. Состояние на 13:00Z (голова #178 `7cabb0f6`; пересборка песочницы)

- **Голова #178:** `6fe0929` (merge main `8abd5639`) + `7cabb0f` (SCANNER: кап 40/40 литералом, резерв 3, тест связи литерала с `ci.yml`). Опубликованная дельта на этой голове не применяется (`patch failed: scripts/accessibility-audit.mjs:68`); подходы «кап из workflow» и «литерал + тест связи» несовместимы как написано. Остаток дельты собран отдельно: `lumen-budget-remainder-pr178-7cabb0f6.patch` (134 строки, +84/−3; применяется к `7cabb0f6`, budget-тесты 11/11, гейты 144/144, lint 0/0). Комментарий #7551757833.
- **Runs:** на `d41a7e4` и на main `8abd5639` упал только Native iOS Safari (jobs 148260117314 и 148257939735) — дефект не специфичен для #178. На `7cabb0f6` CI run 48305716252 стоял в очереди с 12:50Z.
- **Пересборка песочницы (12:52Z):** репозиторий клонирован заново на main `8abd5639`, ветка переключена на базовый `4fc661b`; прежних коммитов в object store не было, `node_modules` и `/tmp`-помощники (ffmpeg/ffprobe) отсутствовали. Файлы `docs/61-AUDIT-EVIDENCE/` лежали как untracked; `scripts/lib/contrast-pixels.mjs` и `tests/style-contract.test.mjs` — в версиях ветки. Первый push отклонён (non-fast-forward). Восстановление: `git fetch origin <ветка>`, `git reset --soft origin/<ветка>`, коммит. Ошибка: индекс после soft-reset держал базовые версии двух файлов, коммит `c189b5d` их откатил; исправлено коммитом `1d8b9b3`. Итог: HEAD = `f4795dc` + §24/§20, remote = local.
- **Урок:** после пересборки перед коммитом смотреть `git diff --cached --stat` и `git diff --stat origin/<ветка>`; при расхождении брать версии из `origin/<ветка>` через `git checkout origin/<ветка> -- <пути>`.
- **При следующем входе.** Сначала перечитать верхний блок #152 и комментарии после #7551581331 — нет ли запроса к LUMEN. Новая голова #178 → проверить остаток и повторить гейты. D1 — за AXIOM/MAX.
