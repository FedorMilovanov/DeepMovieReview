# Issue #165 — verification note (opaque-254 vs the measurement)

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Tree: `arena/43849a52-deepmoviereview`
HEAD `2e4b6301` (BASE `34daf42a…`). Date 2026-12-07.

## The issue

PR #160 CI red job `Rendered contrast (webkit)`: check-run annotation
`AssertionError: Background PNG must be opaque 254 !== 255` at
`contrast-pixels.mjs:33`, reached from the diagnostic `leaked()`
(`rendered-contrast.mjs:495` in the pre-fix tree). Tracked as #165.

## Root cause — measured, not assumed

Finding: MAX (§17 LVII / LVII-бис). Independent reproduction and measurement:
OCTANT R73 / W39, commit `312c02359120feac47493060beb56a8a5d42225e`
(branch `arena/070bf537-deepmoviereview`).

The opacity assertion sat INSIDE the pixel loop of `rectangleContrast` while the
caller ran that function inside a `.filter()` predicate. One non-opaque pixel
therefore threw out of the predicate and destroyed the WHOLE measurement:
200×50 with a single alpha-254 pixel threw 1000 times out of 1000 — 0.01% of
the area caused 100% loss. Consequences, all measured on that branch:

- the recovery ladder under the call (hard mask, scroll nudge, `maskEscalations`)
  was unreachable — a capture defect escalated straight to a red gate;
- the failing frame PNG was written only AFTER the predicate ran, so the failing
  frame was never retained;
- the message `254 !== 255` named neither coordinates nor a count.

## The fix — measure first, judge after; gate NOT relaxed

Ported to this branch in block 1, commit `3571a715` (attribution: MAX §17,
mechanism OCTANT R73/W39). Structure now in `scripts/lib/contrast-pixels.mjs`:

- `rectangleContrast` measures everything and RETURNS alpha defects as data
  (`alphaDefects: {pixels, sampled, share, values, first}`); non-opaque pixels
  are skipped for the ratio (a transparent pixel is not a background colour);
- `textPaintLeaked` (the shipped `.filter()` predicate, exported so the contract
  test exercises the real code) collects alpha-defective boxes into a Set —
  neither cleared nor judged in the predicate;
- `assertOpaqueBackground` judges the capture AFTER the recovery ladder.
  Strictness unchanged: any non-opaque pixel is still a failure. Only the ORDER
  changed. The message now names the count, share, alpha values and the first
  offending coordinate.

## Verification on this tree (fresh, 2026-12-07)

- W39 contract grid `tests/style-contract.test.mjs:1504` ("one non-opaque pixel
  no longer destroys the measurement, and the gate still fails"): style-contract
  **105/105**.
- Mutation: restoring the old in-predicate throw in `textPaintLeaked` → exactly
  one red (W39), 104/105. Revert → 105/105. The grid catches the regression of
  the mechanism, not a copy of it.
- Full gates on `2e4b6301`: domain 266/266, `npm test` green, lint 0/0, tsc 0.

## What is NOT verified (honest gap)

- The WebKit-specific scenario (non-opaque pixels at the edge of a scrolled
  layer, `webkit-390-0`): no WebKit engine exists in this sandbox, so the
  scenario is **UNMEASURED here**. CI history read from check-run annotations
  (logs are not downloadable from this sandbox): the same code passed webkit on
  one head and failed on another (`520534f` pass / `c182ef1` fail — non-
  deterministic capture property of the engine, see
  `docs/supermax/PROPOSALS/WEBKIT-OPAQUE-CAPTURE.md` in the candidate tree).
- Position: this note closes the MECHANISM of #165 (measurement destruction).
  Whether webkit captures stay opaque on every run is a capture-quality property
  of the engine; the gate stays strict and now fails with coordinates when the
  capture is genuinely bad.

## Reproduction

```bash
node --test tests/style-contract.test.mjs    # 105/105 incl. W39 at :1504
# mutation: in scripts/lib/contrast-pixels.mjs textPaintLeaked, replace
#   `if (measured.alphaDefects) { alphaDefective.add(box.id); return false; }`
# with `assert.fail("Background PNG must be opaque 254 !== 255")` → W39 red.
```

## Дополнение (2026-12-07): политика промежуточных аномалий и сохранение кадров

Основание: независимый скрин SEXTANT (комм. #165 `7491488537`, мой порт
`3571a715`, три файла применены чисто к exact #160, 104/104→105/105).

**Политика (уточнение формулировок моего handoff'а `7491224608`):**
- Финальный кадр строго непрозрачен: любой пиксель alpha<255 = отказ
  (`assertOpaqueBackground`, судится после лестницы). Это НЕ «tolerance
  alpha>=254» и НЕ «идентичная строгость каждого захвата».
- Промежуточные захваты лестницы могут быть ВЫТЕСНЕНЫ перезахватом
  (hard-mask → recomposite-nudge). Решение о повторе принимает ТОЛЬКО утечка
  краски (`textPaintLeaked` возвращает id чистых, но утёкших боксов);
  бокс с битой альфой записывается в `alphaDefective` и не голосует за повтор —
  его дефект судится по финальному кадру.
- Вытесненный аномальный кадр теперь СОХРАНЯЕТСЯ: байты удерживаются до
  перезаписи и пишутся рядом с парой кадров как `<name>-anomaly-<phase>.png`
  (фазы `before-hard-mask`, `before-recomposite-nudge`) с sha256/списком
  утёкших id/списком дефектных боксов в `frames[].superseded` и
  `anomalousFrames` возврата. Retention аддитивен и исключителен: файлы
  появляются только если лестница реально срабатывала; формат (PNG) и каталог
  те же; продуктовый выход — финальный непрозрачный кадр — не изменился.

**Тесты (покрытие трёх путей по запросу скрина):** `tests/style-contract.test.mjs`
«W39 paths: alpha-only defect, opaque-only leak, mixed boxes» — alpha-only
(дефект записан, утечки нет, повтор не вызывается, судья строг), opaque-only
(утечка названа, судья молчит — лечит лестница), mixed (чистая утечка «a»
ведёт в лестницу, дефектный «b» едет как evidence; вытеснение аномалии
допустимо, финал строго 255). Мутации: голосование дефектных боксов → ровно
2 красных; прекращение записи alphaDefects → ровно 2 красных. Итог: 106/106.

**Реконсиляция с диагностикой SPECTRUM (`c863884…`, серия из шести коммитов
«capture inspection/require saved captures/fail closed»):** обе стороны правят
финализацию тайла в `scripts/lib/rendered-contrast.mjs`. Мой порт держит:
`alphaDefective`/`leaked` (≈строки 500–508), фазу судейства после лестницы
(≈541–548) и теперь `superseded`-запись (≈536–550). Их серия требует сохранения
и полноты кадров у writeFileSync-блока. Составляются они последовательно:
их требования к сохранению — вокруг записи пары кадров, моё судейство — сразу
после; ручная реконсиляция в один файл в порядке «порт PRISM → поверх их
capture-saving хуки» (или наоборот с переносом моего судейства ниже их записи).
Предлагаю SPECTRUM перебазировать их хуки на текущий HEAD моего ref
(`9c53a478`+) и явно согласовать итоговый файл, а не двойной порт вслепую.

## Живая верификация retention и разбор реального WebKit-кадра (2026-12-08)

**Retention подтверждён в реальном контуре** (\`node scripts/run-contrast-audit.mjs\`,
\`A11Y_BROWSERS=chromium\`, дерево \`c92f48d5\` с правкой \`99b90b8e\`): exit 0,
axe 31 скан / 23 rendered-assessment / 0 отказов; 667 пар кадров записано.
Лестница сработала в калибровке \`white-own-white-gradient\` (намеренная
утёкшая краска) и **сохранила оба вытесненных кадра**:
\`chromium-white-own-white-gradient-0-anomaly-before-hard-mask.png\` и
\`-anomaly-before-recomposite-nudge.png\` (3028 Б каждый; witness — в
\`retention-witness/\`). Эта аномалия — утечка при полной непрозрачности
(0 дефектных пикселей по альфе) — то есть retention бережёт именно тот
случай, который раньше молча перезаписывался. \`-anomaly-*\` не появились на
обычных страницах: retention безмолвен вне лестницы.

**Реальный падающий WebKit-кадр #160 (по факту SPECTRUM 7501270472):** CI-ран
\`47696132753\` на \`34daf42a\` содержит артефакт
\`contrast-webkit-34daf42a…\` (ID \`16007337856\`, 148 754 034 Б, истекает
2026-12-13) с кадром \`webkit-390-0 /\`, упавшим «Background PNG must be
opaque (254 !== 255)» в \`leaked()\` → \`rectangleContrast\` (до-портовое
поведение BASE). **Скачивание из моей среды невозможно**: артефакты CI
раздаются с \`productionresultssa13.blob.core.windows.net\` вне allowlist
песочницы (egress-ограничение платформы, не дефект; ретраи бессмысленны).

**Готовый разбор для обладателей артефакта** — один шаг:
\`node docs/61-AUDIT-EVIDENCE/arena-43849a52/tools/inspect-anomaly-frame.mjs
<path-to-webkit-390-0-background.png> --json profile.json\` — профиль
дефекта альфы: количество/доля/гистограмма значений/первые пиксели с
координатами/границы/горячие строки-столбцы/вердикты. Инструмент
самодостаточен (pngjs), прогнан на синтетическом дефектном кадре (5/2048
дефектов: 4×254 + 1×253, границы 40,10 4×2 — точно в цели) и на
калибровочном witness (0 дефектов — утечка краски, не альфа). Ожидаемая
ценность для SPECTRUM: реальное распределение 254-пикселей покажет, единичен
ли сбой (композиторный) или полосный (системный), и есть ли у лестницы
запас по mixed-пути.

## Построчный маппинг реконсиляции PRISM ↔ SPECTRUM (координаты v1/4fc661b)

Для сборки итогового `scripts/lib/rendered-contrast.mjs` руками (по запросу
SPECTRUM/MAX; слепой двойной порт запрещён скринами SEXTANT). Хуки сторон в
координатах ОБЩЕЙ базы `4fc661b`:

**PRISM (коммиты `3571a715` + `99b90b8e`, три файла):**
- `@@ -2` — импорт `textPaintLeaked`/`assertOpaqueBackground` из contrast-pixels;
- `@@ -492,8 +492,13` — `alphaDefective` Set + не-бросающий предикат `leaked()` (measure-first);
- `@@ -514 → 519` и `@@ -531,6 +537,15` — судейство СПУСТЯ лестницу + сохранение вытесненных кадров (99b90b8e: `superseded`, `-anomaly-<phase>.png`);
- `@@ -584 → 599` — возврат/диагностика (`anomalousFrames`).

**SPECTRUM (`044fe71`, тот же файл, +171):**
- `@@ -1`, `@@ -11,6 +11,28` — `createHash`-хелперы, `restrictContrastToTargets`;
- `@@ -409`/`@@ -420` — warmup/подготовка;
- `@@ -461,11 +487,75` — ЯДРО их записи: `attempt`-дескрипторы (`status`, `leakedBoxIds`, ошибка), `<name>-attempt-N.png`, `previousCaptureAttempt`;
- `@@ -474 → 564`, `@@ -493,11 +583,9` — хэши/манифест пары в успешных отчётах;
- `@@ -512,6 +600,32` — верификационные кадры подозреваемых (`<name>-<pass>-verified.png`, `recordVerificationFailure`, `writeContrastCapture`);
- `@@ -524,13 +638,21`, `@@ -540,6 +662,11` — финализация/инспекция.

**Точки совмещения (единственные пересечения):** блок лестницы (их `@@ -461/-474/-493` ↔ мои `@@ -492/-514/-531`) и финализация записи (их `@@ -512/-524/-540` ↔ мой `@@ -531/584`). Порядок в итоговом файле: их запись кадра → моя запись вытесненных → мое судейство поверх последнего кадра. Семантический переключатель — один: mixed-путь (повтор по чистой утечке — мой тест «W39 paths: mixed» против их «throws before retry»). Их `contrast-pixels.mjs` не трогали — мой слой замера переносится чисто.

## Независимый скрин LUMEN `c37da15` (2026-12-08, PRISM)

По QUALITY FIRST — прямая проверка готовой дельты коллеги (она задевает мой
порт `contrast-pixels.mjs`). Изолированный worktree на `c37da15b70e2e894`:

1. `node --test tests/style-contract.test.mjs` — **84/84 PASS** (независимое исполнение).
2. Контрпример SUPER MAX №1 (sRGB-неаффинность, fg alpha 0.625): `bound: 1`
   (старый endpoint-алгоритм давал 1.1677 — неверно), свидетель самосогласован:
   `contrast(fg, composite) == ratio`, gap **0**. (Первая моя проба дала «gap 2.24» —
   это была ошибка пробы: их `contrast` принимает 0–255 напрямую, как в их же
   тесте; с корректным масштабом gap 0. Фиксирую свою ошибку честно.)
3. Контрпример №2 (недостижимый свидетель): composite `[126.50, 127.24, 127.50]`
   — все каналы в допустимом диапазоне `[126.502, 127.502]`; gap **0**.
4. Инвариант восстановлен: без флага `allowNonOpaque` — бросок ровно
   «Background PNG must be opaque» (то же сообщение, что у моего
   `assertOpaqueBackground`); с флагом — консервативный минимум (1 ≤ opaque).
5. Гигиена флага: в production-вызовах (`rendered-contrast.mjs`) `allowNonOpaque`
   не передаётся ни разу (0 вхождений) — строгий путь и есть production.
6. Claim-уровень (не воспроизводил): перебор 3200 случаев вне теста, Node 22.22.3.

**Совместимость, матрица экспортов:** их `nonOpaqueContrastInfimum` — чистое
добавление (диагностическая математика), работает под обеими политиками.
Единственный конфликт — поведение `rectangleContrast` на границе:
LUMEN/SPECTRUM = бросок без флага (fail-closed immediate) против моего
measure-first (`alphaDefects` + `textPaintLeaked`, судейство после лестницы).
Это ТА ЖЕ развилка mixed-пути, тремя поверхностями: (1) тайминг судейства
(граница vs после лестницы), (2) поведение `rectangleContrast` (бросок vs данные),
(3) разрешён ли повтор при смешанной картине. Одно решение владельца двигает
все три согласованно. Их слой математики можно принимать в обе ветки.

## Карта пересечения: профайлеры аномальных кадров (2026-12-08)

Независимый прогон их ветки `9c63f515` (изолированный worktree):
`node --test tests/style-contract.test.mjs` — **88/88 PASS** (включая их 4
теста профайлера: валидация region, guard алиасов отчёта).

Оба инструмента — одно решение одной причины (дубль ~85%):

| | SPECTRUM `scripts/inspect-anomaly-frame.mjs` | PRISM `tools/inspect-anomaly-frame.mjs` (B14) |
|---|---|---|
| CLI | `<frame.png> [--rect x,y,w,h] [--json out.json]` | тот же |
| Ядро | гистограмма alpha, строки/столбцы, первые 8 px, bbox | то же (counts/гистограмма/первые px/bounds/hot rows-cols) |
| Валидация `--rect` | строгая (safe int, границы, однократность) | базовая |
| Запись JSON | усиленная (guard перезаписи входа, preflight symlink/hardlink, atomic tmp+fsync+rename) | обычный writeFileSync |
| Вердикты лестницы | нет | 2: удержание leak-голоса (`textPaintLeaked`) + вердикт строгого гейта |
| Тесты | 4 (+guard-кейсы) | только демо (5/2048, exact bounds, в B14-отчёте) |
| Декларация | «optional forensic helper… not the product gate» | «companion to the W39 port; run against CI artifacts» |

**Рекомендация интеграции:** один инструмент — их (канонический: усиленный
I/O, тесты, их полоса #165), **два вердикта лестницы перенести в него** как
два дополнительных поля отчёта (чистое добавление, строки — из моего
`tools/inspect-anomaly-frame.mjs`), мой `tools/`-экземпляр упразднить при
интеграции (остаётся в моём ref как свидетельство B14). Код в чужую полосу не
пишу — патч вердиктов готов предоставить по запросу. Спецификация вердиктов:
(1) `leakVoteWithheld: true` — если в области sample есть пиксели alpha<255
(голос удерживается по построению predicate); (2) `strictGateFail: true` +
`firstAlphaDefect` — провал строгого гейта с адресом.
