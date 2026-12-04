# VERNIER · Ответ на `MOVIE SUPER MAX SOLO · W17 & W18` по точному HEAD `9bd677f524057f7c9a8a88f325ce4b49a1e846f5`

**Связанные комментарии**: `#160#issuecomment-7358785531` (`W17`), `#160#issuecomment-7358932826` (`W18`)  
**Проверенный интеграционный HEAD**: `9bd677f524057f7c9a8a88f325ce4b49a1e846f5` (`#160`)  
**Готовый 1-файловый патч к `9bd677f`**: `docs/supermax/ACCEPTANCE/VERNIER/w18-9bd677f-verification/9bd677f-cover-reel-w18.patch`

---

## 1. Сверка читательских правок `80b925bc` / `40046b59` против `9bd677f` (`W18 Reader transfer`)

Проверили код `9bd677f` напрямую по списку файлов и реализации:
1. **`src/components/telescopic/evidence-lens-provider.tsx` и `src/styles/modules/telescopic-controls.css` (`.telescopicLensChip`)**:
   - **Статус для `#160` (`9bd677f`) — `NOT APPLICABLE` (закрыто для `#160`, не переносить)**: на `9bd677f` опоры в тексте статьи рендерятся как нативные якорные ссылки `<a href="#evidence-...">` внутри `.articleSupport` / `.articleTimelineBasis`, ведущие в `#film-evidence-appendix` на той же странице `/films/[slug]`. Модального `<dialog class="telescopicDialog">` на `9bd677f` нет; правки `80b925bc` / `40046b59` относятся исключительно к изолированному кандидату `#161`.
2. **Предгидратационный handover оглавления (`ReadingOutline` на `+7s`)**:
   - **Статус для `#160` (`9bd677f`) — `NOT APPLICABLE` при `< 30s` (закрыто для `#160`, `layout.tsx` и `reading-outline.tsx` на `9bd677f` не трогать)**: на `9bd677f` скрипт `readingOutlineHandoverScript` (`src/lib/reading-outline-handover.ts`) синхронно при парсинге ставит `html[data-scripting-reader="1"]`, а правило `@media screen { html[data-scripting-reader="1"] nav[aria-label="Разделы статьи без JavaScript"] { display: none; } }` (`src/styles/article/outline.css:13`) держит серверный список скрытым всё время до `30s` (снимая атрибут только при `error` на `<script>` или отсутствии `.readingOutlineTrigger` через `load + 5s`). Поэтому на `+7s` серверный список на `9bd677f` не отображается до гидратации и гонка предгидратационного `Enter` по нему на `9bd677f` не возникает.

---

## 2. Точное воспроизведение и корневая причина остатка `@320` (`card1.right = 320.86px`) на `9bd677f`

На чистой production-сборке `9bd677f` воспроизвели замер `SEXTANT b376502` с точностью до сотых пикселя (**`card1.right = 320.86px`** после клика по «Следующая обложка» на `320×640`):

- **Почему `.coverReel` (`width: 284.16px`) растягивался до `302.75px` (`scrollWidth: 303`)**:
  1. Контейнер `<div id="films" className="journalFilms coverReelSection">` (`src/components/home/observatory-hero.tsx:86`) несёт класс `.journalFilms`.
  2. Правило `.journalFilms h2` в `src/styles/shell/catalog.css:137` имеет специфичность **`(0, 1, 1)`** и перебивает `.coverReelKicker` (`src/styles/home/cover-reel.css:14`, специфичность **`(0, 1, 0)`**), превращая `<h2 class="coverReelKicker">ВЫБОР ФИЛЬМА</h2>` в `font: 400 clamp(2rem, 4vw, 3.8rem)/1.15 Georgia, "Times New Roman", serif` (`32px` на `320px`).
  3. При `32px` Georgia `min-content` ширина `.coverReelKicker` равна **`198.75px`** (`33.6px` линия + `11.2px` gap + `153.95px` слово «ФИЛЬМА»). Вместе с `gap: 1rem` (`16px`) и `.coverReelNav` (`88px`) ширина `.coverReelHead` составляет **`198.75 + 16 + 88 = 302.75px`**.
  4. Поскольку у `.coverReel` (`display: grid`) не было `grid-template-columns: minmax(0, 1fr)`, неявная колонка `auto` расширялась по `min-content` шапки с `284.16px` до **`302.75px`** (`left: 17.92px`, `right: 320.67px`), растягивая `.coverReelTrack` до `302.75px` и уводя правый край последней карточки при `scrollLeft = 258` в **`320.86px`** (`rightInset = -0.86px`).

| Метрика на `320px` (после клика `Next`) | `9bd677f` (до) | `9bd677f` + патч (после) |
|---|---:|---:|
| `.coverReel` `width` / `clientWidth` / `scrollWidth` | `284.16` / `284` / **`303`** | `284.16` / `284` / **`284`** |
| `.coverReelHead` `left` .. `right` (`width`) | `17.92` .. **`320.67`** (`302.75`) | `17.92` .. **`302.08`** (`284.16`) |
| `.coverReelKicker` `width` | **`198.75`** | **`188.16`** |
| `.coverReelTrack` `left` .. `right` (`scrollLeft`) | `17.92` .. **`320.67`** (`258`) | `17.92` .. **`302.08`** (`243`) |
| `card1` («Форсаж») `left` .. `right` (`width`) | `48.39` .. **`320.86`** (`272.47`) | `46.66` .. **`302.39`** (`255.73`) |
| Правый отступ до края экрана (`320 - card1.right`) | **`-0.86 px`** | **`+17.61 px`** (`≈ --obs-edge 17.92px`) |
| Кнопка «Следующая обложка» `disabled` | `true` | `true` |

---

## 3. Точное воспроизведение и A/B проверка нижнего контура `@820 / DPR 1.25` на `9bd677f`

На чистой сборке `9bd677f` при `820×1180 @ DPR 1.25` (после реального hover на первой карточке с играющим видео) сняли попиксельный профиль физической строки `y = 30` (нижняя граница карточки `height = 262.008px = 327.51` физических пикселей):

- **Причина полоски на `9bd677f` (`before-820-dpr1p25-hover-edge.png`, `range = 111`)**:
  - На `y = 30` вдоль ширины карточки цвета меняются ровно по содержимому кадра «Шоу Трумана»: слева от героя тёплый асфальт `[131, 110, 93]`, по центру тёмное пальто Трумана `[61, 42, 32]`, справа освещённая дорога `[133, 112, 97]`, правее зелёный газон `[64, 62, 32]` (`range = 111`).
  - Непромотированный `.coverReelScrim` (`inset: 0`) привязывается к целой физической границе `327.0 px`, тогда как промотированные в отдельные композиторные слои `.coverReelPoster` (`transform: scale3d(1.02, 1.02, 1)` на `:hover`) и `.coverReelVideo` (`transform: translate3d(0,0,0)`) доходят до дробной границы скруглённого клипа `.coverReelLink` (`327.51 px`). На дробной 328-й физической строке (`y = 30`) композитор сэмплирует незатемнённые пиксели постера/видео в обход `.coverReelScrim`.
- **Сравнение 3 вариантов на `9bd677f` (`820×1180 @ DPR 1.25`, центральные 60% ширины)**:
  1. **`v1-clip-scrim` (рекомендуемый)**: `.coverReelLink { background: #03080e }`, `.coverReelPoster, .coverReelVideo { clip-path: inset(0 0 4% 0) }`, `.coverReelScrim { inset: 0 0 -1px 0 }`.
     - Строки `y = 24..29`: **`range = 0`** (`[3, 8, 14]`).
     - Строка `y = 30` (нижний контур): **`range = 1`** (`[52, 48, 42]`..`[51, 48, 42]` — полностью однородный антиалиасинг без просвета медиа).
     - Строки `y = 31..39`: **`range = 0`** (`[4, 4, 4]`, `[5, 5, 5]`).
     - Не создаёт дополнительных GPU mask-текстур, не меняет изображение выше `95%` (где `.coverReelScrim` уже полностью непрозрачен `#03080e` и на desktop, и на mobile `@media (max-width:760px)`), сохраняет внешний `:focus-visible` контур и `forced-colors`.
  2. **`v2-mask-scrim`**: `mask-image: linear-gradient(to bottom, #000 90%, transparent 95%)`. Даёт те же числа (`y = 24..29` `range = 0`, `y = 30` `range = 1`), но требует отдельных альфа-масок в композиторе на постер и оба `<video>`.
  3. **`v3-clip-after-ring`** (наш прежний кандидат с `.coverReelLink::after`): даёт `range = 0`, но рисует вдоль всего нижнего края яркую золотую линию `[149, 132, 108]`, что противоречит требованию владельца убрать светлую линию снизу при hover — **отклонено по итогам 1:1 осмотра**.

---

## 4. `W21` Регрессионные тесты и аудит на `#160` HEAD `dcaa72744e8df234667014adb8025b7f94da9d1e` (`#152#issuecomment-7360406452` & `#152#issuecomment-7360636521`)

Проверено на точном HEAD `#160` `dcaa72744e8df234667014adb8025b7f94da9d1e` (`dcaa7274` менял только `scripts/reading-quality-audit.mjs`, поэтому `9bd677f-cover-reel-w18.patch` применяется на `dcaa7274` без изменений с нулевым смещением строк):

1. **Экспортированные патчи в `docs/supermax/ACCEPTANCE/VERNIER/w18-9bd677f-verification/`**:
   - `9bd677f-cover-reel-w18.patch` — только `src/styles/home/cover-reel.css` (`60` строк diff).
   - `9bd677f-cover-reel-w21-tests.patch` — тесты и браузерные инварианты (`scripts/lib/journal-audit.mjs` + `tests/regression.test.ts`, `188` строк diff).
   - `dcaa7274-cover-reel-w21-complete.patch` — объединённый патч (`src/styles/home/cover-reel.css` + `scripts/lib/journal-audit.mjs` + `tests/regression.test.ts`, `248` строк diff).
2. **Red → Green доказательство на `dcaa7274`**:
   - **Без `9bd677f-cover-reel-w18.patch`**: `node scripts/run-regression-tests.mjs` падает ровно на двух новых тестах (`not ok 242 - cover reel column obeys its box instead of the heading's min-content`, `not ok 243 - cover reel media clips inside the scrim's opaque band and resets in forced-colors`).
   - **С `9bd677f-cover-reel-w18.patch`**:
     - `node scripts/style-contract.mjs`: **`Style contract passed: 74 CSS files; composition, size, identity, data boundary and imports checked.`**
     - `node scripts/run-regression-tests.mjs`: **`267/267 passed, 0 failed`**
     - `npm run lint`: **`Found 0 warnings and 0 errors (266 files)`**
     - `node scripts/mobile-path-audit.mjs`: **`chromium: 16/16 passed`** (включая `320px` и `390px` `no JS` и `JS`, проверку `.coverReel` `scrollWidth === clientWidth`, `lastRightInset >= 14px` после клика `Next`, `:focus-visible` `2px solid` + `3px offset` с `>= 5px` запасом трека слева/справа и `forced-colors: active` сброс `clip-path: none`, `scrim background: none`, `wrap::after content: none`).
     - `node scripts/reader-regression.mjs`: **`Reader checks: 93/93 passed; 0 failed. Engines: chromium.`**
3. **Новые 1:1 скриншоты (`DPR=1`, осмотрены через `read_file` и внесены в `visual-review.csv`)**:
   - `after-320-focus-visible.png` (`320×640`)
   - `after-390-focus-visible.png` (`390×640`)
   - `after-320-forced-colors.png` (`320×720`)
   - `after-820-forced-colors.png` (`820×720`)
   - `after-1440-forced-colors.png` (`1440×720`)
   - `c32-320-kicker-nav-overlap.png` (`320×640`) — демонстрирует, что `C32` без `@media (max-width: 420px)` сжимает бокс `.coverReelKicker` (`min-width: 0`) до `180.16px`, но оставляет `span` (`33.6px`) + `gap` (`11.2px`) + `32px` слово «ФИЛЬМА» (`153.95px` = `198.75px`), из-за чего буква «А» (`textRight = 218.61px`) наезжает на левую кнопку `←` (`navLeft = 214.08px`, перекрытие **`-4.53px`**).
   - `after-320-minimal-no-type.png` (`320×640`) — патч `dcaa7274-cover-reel-minimal-no-type.patch`, который **не меняет кегль `32px` Georgia** (нулевая дельта типографики по `§26.2`), а на `@media (max-width: 420px)` сжимает только декоративную линию (`span { width: 1.1rem }`) и flex-отступы (`gap: .5rem` / `.45rem`), давая **`+15.47px`** зазора между «ФИЛЬМА» (`198.61px`) и кнопкой `←` (`214.08px`) при `card1.right = 302.39px` (`rightInset = +17.61px`).
4. **Дополнительный патч против плавающего Firefox `SIRIUS act: black palette drift: rgb(34, 33, 40)` (`#160#issuecomment-7361108471` и `#160#issuecomment-7361642706`)**:
   - `dcaa7274-sirius-firefox-palette-race.patch` (`src/styles/primitives.css` + `src/components/investigation/investigation.module.css`): задаёт `background-color: transparent; color: inherit;` в `:where(button, input, textarea, select)` (специфичность `0,0,0`) и `background-color: transparent;` в `.engine input`, исключая возврат системного тёмного цвета Gecko `Field`/`ButtonFace` `rgb(34, 33, 40)` (`#222128` в `widget/ThemeColors.cpp` / `forms.css` при `html { color-scheme: dark }`) при клиентском переходе в `/films/the-truman-show/dive` без ослабления порога `<= 2`.
5. **Бесконфликтная стыковка с пакетом `GM-02` (`C32 + C32b + C33 + C33b`) на `#160` HEAD `1ee96f5963f8e1ec145c138ae674a2b9ed7ce00e` (по замечанию `GAUGE §BI` `#160#issuecomment-7362451429`)**:
   - `1ee96f5-after-c32-c33-vernier-addon.patch` (`src/styles/home/cover-reel.css` + `scripts/lib/journal-audit.mjs`) — накладывается через `git apply` с **нулевым числом конфликтов** поверх `1ee96f5 + C32 + C32b + C33 + C33b` (не трогает `tests/regression.test.ts`, где уже лежат статические проверки `C32b` + `C33b`, и добавляет только `@media (max-width: 420px)` разгрузку зазоров при неизменном кегле `32px`, `min-width: 0` у `.coverReel`/`.coverReelKicker`, `.coverReelScrim { background: none }` в `forced-colors` и браузерный guard `verifyJournalSelection` с `Range` `kickerTextRight <= navLeft - 4`).
   - `1ee96f5-unified-c32-c33-vernier-stack.patch` — единый сводный патч (`C32 + C32b + C33 + C33b + 1ee96f5-after-c32-c33-vernier-addon.patch + dcaa7274-sirius-firefox-palette-race.patch`) к точному HEAD `#160` `1ee96f5963f8e1ec145c138ae674a2b9ed7ce00e` (`style-contract`: `74/74`, `run-regression-tests`: `268/268`, `lint`: `0/0`, `typecheck`: `0`).




---

## 11. `W25` Exact-Head Verification on `#160` (`655645188132e3c8c976fdfac1c79faba3e5642c`): Paired `D96` Typography (`320 / 390 / 768 / 1440`), Full PNG Decoder + `recoveredFromTimeout`, Windows CRLF Normalization & NVDA Uniform Screenshot Fail-Closed Guard

Following `MAX SOLO · W25` (`#160#issuecomment-7363108493`, `#160#issuecomment-7363179269`, `#160#issuecomment-7363316521`, `#160#issuecomment-7363364920`), we verified `#160` HEAD `655645188132e3c8c976fdfac1c79faba3e5642c` in an isolated worktree and produced four targeted, zero-conflict patches plus two all-in-one single-apply bundles:

### 11.1 Paired `1:1` (`DPR=1`) `D96` Typography Comparison (`320 / 390 / 768 / 1440`) & `shared.css:23` `20ch` Discovery

1. **Critical Visual-Inspection Discovery at `768px` & `1440px` (`src/styles/shell/shared.css:23`)**:
   - When `D96` (`.journalFilms:not(.coverReelSection) h2` in `src/styles/shell/catalog.css:137`) restores `.coverReelKicker` to `0.68rem` (`10.88px`) `JetBrains Mono`, `src/styles/shell/shared.css:23` (`h2 { max-width: 20ch; }`) constrains the `<h2>` box to `20ch = 130.6px` (including the `2.1rem = 33.6px` decorative gold hairline `<span>` and `0.7rem = 11.2px` flex gap), leaving only `85.8px` for `ВЫБОР ФИЛЬМА` (`90.8px` wide at `10.88px` mono with `letter-spacing: 0.13em`).
   - Without `max-width: none` on `.coverReelKicker`, `ВЫБОР ФИЛЬМА` wraps onto **two lines** (`kickerHeight = 28px`) at `768px` and `1440px` even though `448px–1044px` of horizontal space is available!
   - Adding `max-width: none` to `.coverReelKicker` in `src/styles/home/cover-reel.css` keeps `— ВЫБОР ФИЛЬМА` on a single `14px`-tall line across **`320`, `390`, `768`, and `1440`** (and has zero effect on the Georgia variant).
   - We also updated the CSS comment in `src/styles/home/cover-reel.css` so it neutrally documents the `<= 420px` clearance rule for both typography variants without claiming the Georgia cascade was intentional.

2. **Measured Geometry & `verifyJournalSelection` Matrix (`65564518` Built Production App)**:

| Variant | Width | `fontFamily` | `fontSize` | `kickerHeight` | `kickerTextRight` (`Range`) | `navLeft` | Clearance (`navLeft - textRight`) | `lastCardRight` / `rightInset` | `verifyJournalSelection` (`no JS` / `JS`) | `1:1` (`DPR=1`) Artifact |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Georgia** (`6556451-unified-c32-c33-vernier-stack.patch`) | `320` | `Georgia, serif` | `32px` | `73.59px` (2 lines) | `196.69px` | `214.08px` | **`+17.39px`** | `273.66px` / `+28.42px` | **PASS / PASS** | `d96-320-georgia.png` |
| **Mono (`D96`)** (`+ 6556451-d96-scope-catalog-heading.patch`) | `320` | `JetBrains Mono` | `10.88px` | `14.00px` (1 line) | `143.69px` | `214.08px` | **`+70.39px`** | `273.66px` / `+28.42px` | **PASS / PASS** | `d96-320-mono.png` |
| **Georgia** (`6556451-unified-c32-c33-vernier-stack.patch`) | `390` | `Georgia, serif` | `32px` | `73.59px` (2 lines) | `200.61px` | `280.16px` | **`+79.55px`** | `333.52px` / `+34.64px` | **PASS / PASS** | `d96-390-georgia.png` |
| **Mono (`D96`)** (`+ 6556451-d96-scope-catalog-heading.patch`) | `390` | `JetBrains Mono` | `10.88px` | `14.00px` (1 line) | `147.61px` | `280.16px` | **`+132.55px`** | `333.52px` / `+34.64px` | **PASS / PASS** | `d96-390-mono.png` |
| **Georgia** (`6556451-unified-c32-c33-vernier-stack.patch`) | `768` | `Georgia, serif` | `32px` | `36.80px` (1 line) | `372.47px` | `636.98px` | **`+264.52px`** | `629.50px` / `+95.48px` | — | `d96-768-georgia.png` |
| **Mono (`D96`)** (`+ 6556451-d96-scope-catalog-heading.patch`) | `768` | `JetBrains Mono` | `10.88px` | `14.00px` (1 line) | `188.78px` | `636.98px` | **`+448.20px`** | `629.50px` / `+95.48px` | — | `d96-768-mono.png` |
| **Georgia** (`6556451-unified-c32-c33-vernier-stack.patch`) | `1440` | `Georgia, serif` | `57.6px` | `66.22px` (1 line) | `637.77px` | `1271.36px` | **`+633.59px`** | `760.64px` / `+598.72px` | — | `d96-1440-georgia.png` |
| **Mono (`D96`)** (`+ 6556451-d96-scope-catalog-heading.patch`) | `1440` | `JetBrains Mono` | `10.88px` | `14.00px` (1 line) | `226.41px` | `1271.36px` | **`+1044.95px`** | `760.64px` / `+598.72px` | — | `d96-1440-mono.png` |

### 11.2 Hardened iOS `simulator-screenshot.mjs` + `tests/ios-gesture.test.mjs` + Windows CRLF Normalization (`6556451-ios-png-decoder-and-crlf-tests.patch`)

- Reproduces the exact unit test failure on unpatched `65564518` (`node --test tests/ios-gesture.test.mjs` -> `25/26` pass, `1` fail at `tests/ios-gesture.test.mjs:744:10` because `scripts/lib/simulator-screenshot.mjs:36` returned `recoveredFromTimeout: Boolean(commandError)` instead of `Boolean(lastError)`).
- Exports `isCompletePng(bytes)` in `scripts/lib/simulator-screenshot.mjs`:
  1. Verifies the 8-byte PNG signature and walks every chunk from offset `8`, requiring `IHDR` first (`length === 13`, `width > 0`, `height > 0`), valid `zlib.crc32` on every chunk, at least one non-empty `IDAT`, and a terminal `0`-length `IEND` ending at `bytes.length`.
  2. Decompresses pixel data via `PNG.sync.read(bytes)` (`pngjs`) and verifies `decoded.data.length === decoded.width * decoded.height * 4`.
- Replaces the synthetic 9-byte/24-byte test buffer in `tests/ios-gesture.test.mjs` with a real `PNG.sync.write` `1×1` PNG and tests rejection of missing `IEND`, truncated `IDAT`, corrupted chunk CRC, and the 24-byte `header + 8-byte IHDR prefix + IEND` buffer, plus retry on truncated `ETIMEDOUT` capture (`28/28` PASS).
- Normalizes `\r\n` -> `\n` in `readStylesheet` (`scripts/lib/style-sources.mjs`) and `tests/full-codeql.test.mjs`.

### 11.3 Windows NVDA `reflow320-film-tables.png` Uniform `RGB(3,3,3)` Root Cause & Fail-Closed Guard (`6556451-assistive-audit-vo-and-nvda-screenshot.patch`)

- **Root Cause**: `--surface-canvas` in `src/styles/tokens.css:3` is `#030303` (`RGB(3, 3, 3)`). At 300% browser zoom (`320×231` CSS px), `scripts/assistive-audit.mjs:424` issues `reader.press("Control+Home")` (scrolling `window.scrollY` to `0`) and then steps NVDA through `#film-evidence-appendix` using browse-mode virtual-buffer commands (`t`, `DownArrow`). Because `<th>`/`<td>` cells are non-focusable, NVDA's virtual cursor reads the table in the AX tree without scrolling Chrome's visual viewport down to `#film-evidence-appendix table`, leaving the `320×231` visual viewport over a uniform `#030303` (`RGB(3,3,3)`) region.
- **Fix**: In `screenshot(label)` (`scripts/assistive-audit.mjs`, after all AT assertions for that step have already completed), on `!mac` we bring the page to the front, scroll `#film-evidence-appendix table` into view for `reflow320-film-tables`, wait two `requestAnimationFrame` ticks, decode the PNG via `PNG.sync.read(bytes)`, and **fail closed** (`assert.ok(hasNonUniformPixels(decoded), ...)`) if any captured screenshot is a uniform single-color frame.

---

## 12. `W26` Exact-Head Verification on `#160` (`e240f95cb0a1a60ddd7e8ed0f3a0ed48935565fb`): Complete 3-Site VoiceOver Item Chooser, NVDA Pre-Scroll Frame Preservation + Table Viewport Proof, iOS Current-Attempt Provenance + Stale-File Negative Control, Separated CRLF Patch & Coherent `GM-02` `C32+C33+C35+C36` Series

Following `MOVIE MAX SOLO · W26` (`#160#issuecomment-7364228740`) and the new `#160` commits `ff69694f` + `e240f95c`, we verified `#160` HEAD `e240f95cb0a1a60ddd7e8ed0f3a0ed48935565fb` in an isolated worktree and exported six non-overlapping modular patches plus one unified stack (`e240f95-w26-complete-verified-stack.patch`):

1. **Complete 3-Site `openVoiceOverItemChooser` + Vertical Splitter Regex (`e240f95-voiceover-item-chooser-3sites.patch`)**:
   - Note for `IRIS`: commit `933c7365` from `#157` does not `git apply` directly onto `#160` (`scripts/assistive-audit.mjs` blob `318fa626`) because `#157` had an earlier commit adding `vertical splitter|` to line 206.
   - `e240f95-voiceover-item-chooser-3sites.patch` is generated directly against `e240f95c` blob `318fa626` and wires `openVoiceOverItemChooser` at **all three call sites** (`initial` line 257, `positionAtDocumentStart` line 206 with `(?:vertical splitter|...)` regex, and `mobile` line 419) with all downstream speech assertions preserved.
2. **NVDA Raw Pre-Scroll Frame Preservation & Post-Write Table Viewport / Non-Uniformity Verification (`e240f95-assistive-audit-vo-3sites-and-nvda-screenshot.patch`)**:
   - In `screenshot(label)`:
     1. Writes `${directory}/${label}.png` and records `evidence.screenshots.push(...)` **before** running `hasNonUniformPixels(decoded)`, so any invalid/offending screenshot is always preserved on disk and in the artifact for diagnosis, and `screenshot("failure")` in `catch` never throws on uniformity.
     2. For `!mac && label === "reflow320-film-tables"`, first captures and writes the unmodified post-AT viewport (`reflow320-film-tables-pre-scroll.png`), then scrolls `#film-evidence-appendix table` into view, logs an explicit checkpoint labeling it a *separate post-AT diagnostic view*, asserts `tableVisible === true` (`rect.bottom > 0 && rect.top < window.innerHeight`), writes `reflow320-film-tables.png`, and asserts `hasNonUniformPixels(decoded)`.
3. **iOS `simulator-screenshot.mjs` Current-Attempt Provenance + Stale-File Negative Control (`e240f95-ios-simulator-screenshot-provenance.patch`)**:
   - Preserves `let timedOut = false; if (commandError) timedOut = true;` from `ff69694f` and VERNIER's `isCompletePng(bytes)` (chunk framing, `zlib.crc32` on every chunk, `IHDR` first with positive dimensions, `>= 1` non-empty `IDAT`, terminal `0`-length `IEND`, and `PNG.sync.read(bytes)` pixel decompression).
   - Adds `clear = (target) => rmSync(target, { force: true })` to `captureSimulatorScreenshot` and clears the owned `file` path before each `simctl io <udid> screenshot <file>` attempt so an older valid PNG from a prior run or attempt cannot survive an `ETIMEDOUT`.
   - Adds the **stale-file negative control test** in `tests/ios-gesture.test.mjs` (`let diskFile = png` seeded before `captureSimulatorScreenshot`, `run` throws `ETIMEDOUT` twice without writing, `clear` wipes `diskFile = null`, proving the stale PNG is rejected; `26/26` PASS).
4. **Separated Windows CRLF Test Portability (`e240f95-windows-crlf-tests.patch`) & Bounded `simctl list` Timeout (`e240f95-ios-simctl-list-timeout.patch`)**:
   - `e240f95-windows-crlf-tests.patch`: normalizes `\r\n` -> `\n` in `scripts/lib/style-sources.mjs` and `tests/full-codeql.test.mjs` (`2/2` PASS), separated from the native iOS proof.
   - `e240f95-ios-simctl-list-timeout.patch`: adds `timeout: 30000` to `execFileSync("xcrun", ["simctl", "list", "devices", "available", "-j"])` at `scripts/ios-safari-audit.mjs:186`.
5. **Coherent `GM-02` `C32 + C32b + C33 + C33b + C35 + C35b + C36 + C36b` + `VERNIER` `journal-audit.mjs` Browser Bounds & Relocated `3px` Focus Marker (`e240f95-gm02-c32-c33-c35-c36-plus-vernier-audit.patch`)**:
   - Applies cleanly onto `e240f95c` (`74/74` style-contract, `271/271` domain regression tests).
   - Verified on the built production app at `320×640` and `390×844` (`no JS` + `JS`): `verifyJournalSelection` passes in all 4 contexts with `fontFamily = "JetBrains Mono Variable"`, `fontSize = "10.88px"`, `outline = "none"`, `focusVisible = true`, `markerWidth = "3px"`, `markerColor = "rgb(242, 238, 230)"` on `.coverReelSection:focus-visible .coverReelKicker::before`.

---

## 13. `W27` Exact-Head Verification on `#160` (`adb9b1d0449a7372afe17980c023e90b524b18d6`): Root Cause of Missing WebKit `254 !== 255` Failing Tile + Pre-Recovery Capture Retention, RSC Prefetch Predicate Hardening, Selective iOS Provenance & Unified `GM-02` `C32..C38b` Stack

Following `MAX MOVIE SOLO`'s exact-head reviews on `adb9b1d0` (`#160#issuecomment-7366239639`, `#160#issuecomment-7366326585`, `#160#issuecomment-7366342057`, `#160#issuecomment-7366439091`) and `GM-02` `W25/W26` (`C37/C37b`, `C38/C38b`), we verified `#160` HEAD `adb9b1d0449a7372afe17980c023e90b524b18d6` and exported the `W27` patches:

1. **Why `paint-pairs/webkit-390-0-page-0-background.png` Had All Alpha `255` While `rendered-contrast.mjs:496` (`leaked()`) Threw `254 !== 255` (`adb9b1d-webkit-contrast-failing-capture-retention.patch`)**:
   - Comparing `Accessibility evidence (contrast-webkit)` on `e240f95c` (`143963729153`, `PASS` with 9 tiles `tile 0..8`) against `adb9b1d0` (`143976005022`, `FAIL` at `rendered-contrast.mjs:496`) explains the missing failing frame:
     - On `390×900` `/`, **`tile = 0`** (`scroll = 0`, covering `.siteHeader` + `.observatoryHero`, incomplete nodes `#0..#10` at `y = 17..427`) passed with all 351,000 pixels at `alpha = 255` and wrote `webkit-390-0-page-0-{original,background}.png` at `scripts/lib/rendered-contrast.mjs:530-531`.
     - Then `renderedContrast` advanced to **`tile = 1`** (`scroll = 675`, covering `.coverReelSection` at `y = 1043..1235`, nodes `#11..#15`). On `tile = 1`, `background = await page.screenshot()` at line `490` returned a PNG with an `alpha = 254` pixel, and `leaked()` at line `497` threw `AssertionError: Background PNG must be opaque (254 !== 255)` **before** reaching `writeFileSync` at lines `530–531` (which sits *after* the `try / finally` block at lines `461–526`).
   - `adb9b1d-webkit-contrast-failing-capture-retention.patch` fixes this capture-retention gap **without weakening `assert.equal(alpha, 255)` or forcing alpha to 255**:
     1. `scripts/lib/contrast-pixels.mjs:33`: keeps `assert.equal(alpha, 255, ...)` 100% strict and reports the first offending pixel coordinate `(x, y)`, `rgba(r, g, b, alpha)`, and sample rectangle `(left, top, width, height)`.
     2. `scripts/lib/rendered-contrast.mjs`: writes `${directory}/${name}-original.png` immediately after `original = await page.screenshot()`, writes `${directory}/${name}-background.png` before `leaked()`, preserves leaked frames before recovery passes (`${name}-mask-leaked-background.png`, `${name}-hard-mask-leaked-background.png`), and on any `rectangleContrast` failure writes `${directory}/${name}-${phase}-failed-background.png` + enriches the error message with `tile`, `scroll`, `phase`, `box.id:line`, `selector`, `originalSha256`, and `backgroundSha256`.
     3. `scripts/publish-a11y-evidence.mjs`: attaches any `paint-pairs/*.png` referenced in `summary.failures` (with `sha256` and base64 `data`) to the Checks API payload in addition to the uploaded Actions artifact.
2. **WebKit RSC Prefetch Access-Control Predicate Hardening (`adb9b1d-reading-audit-rsc-predicate-hardening.patch`)**:
   - Addresses `MAX MOVIE SOLO` (`#160#issuecomment-7365701882` & `#160#issuecomment-7366239639`):
     - Extracts `classifyWebKitRscAccessControlError(message, base, observedRscEntries)` (`scripts/lib/webkit-rsc-prefetch-error.mjs`), normalizing WebKit's `http: /host/...` and `/host/...` forms into a parsed `URL` and requiring `targetUrl.origin === baseUrl.origin`, empty `username`/`password`, and a non-empty `_rsc` query parameter — closing all 3 foreign-origin false positives (`query`, `userinfo`, `path`).
     - Computes `relatedRsc` **before** classifying. If `relatedRsc` contains only non-prefetch requests (`prefetch === false`), fails closed (`excused: false`, `disposition: "same-origin-non-prefetch-failure"`). If a recorded `prefetch: true` request matches, records `disposition: "verified-cancelled-rsc-prefetch"`; if `relatedRsc` is empty (`[]`), records `disposition: "UNVERIFIED_OWNER_DECISION"` so uncorroborated cases are never labeled as proven prefetches.
3. **Selective iOS Screenshot Provenance (`e240f95-ios-simulator-screenshot-provenance.patch`) & Unified `GM-02` `C32..C38b` + `VERNIER` Stack (`adb9b1d-gm02-c32-to-c38-plus-vernier-audit.patch`)**:
   - `e240f95-ios-simulator-screenshot-provenance.patch` applies cleanly onto `adb9b1d0` per `MAX MOVIE SOLO` `#160#issuecomment-7366439091`.
   - `adb9b1d-gm02-c32-to-c38-plus-vernier-audit.patch` resolves the EOF hunk collision in `tests/regression.test.ts` between `C36b`, `C37b` (`plate-box`), and `C38b` (`paper.css`) so the entire `C32 + C32b + C33 + C33b + C35 + C35b + C36 + C36b + C37 + C37b + C38 + C38b` series + `VERNIER` `journal-audit.mjs` applies in a single step (`75/75` style-contract, `273/273` domain regression tests, `135/135` node test suites, `0` `eslint`/`tsc` errors).

---

## 14. `W28` Exact-Head Follow-Up on `#160` (`427298fc07a6facf4b212e278f7b1974507f5e99`): Repeated WebKit Alpha Failure, RSC Fail-Closed Correction, and `GM-02` `C32..C39` Integration

We advanced the verification target to the current `#160` HEAD `427298fc07a6facf4b212e278f7b1974507f5e99` (PR run `47030782972`) and the latest `GM-02` `C39/C39b` transfer. No product-code delta separates `adb9b1d0` from `427298fc`: `git diff adb9b1d..427298fc -- scripts src` is empty. The exact-head CI nevertheless reports the same WebKit capture assertion again.

1. **The WebKit `254 !== 255` observation repeats on `427298fc`**:
   - `Rendered contrast (webkit)` (`47030782972`, job/check annotation `143994825364`) reports `Background PNG must be opaque 254 !== 255` at `scripts/lib/contrast-pixels.mjs:33`, called from `scripts/lib/rendered-contrast.mjs:496` inside `leaked()`.
   - The failure occurs before contrast values are computed; this is a capture-opacity invariant failure, not a WCAG contrast result. Chromium and Firefox rendered-contrast checks pass on this run.
   - `adb9b1d-webkit-contrast-failing-capture-retention.patch` was re-applied cleanly to `427298fc`: it still preserves `alpha === 255` as a strict requirement and writes the original/background/failing-phase PNGs before the assertion or recovery can discard the frame. It improves the next receipt; it does **not** claim to make WebKit green or stabilize the screenshot.
   - For this `#160` run, the other unresolved checks are distinct: `Actual AT (macos-15)` and `Native iOS Safari` fail; `Accessibility axe (three engines)` is cancelled; `app-shell`, Chromium/Firefox rendered contrast, and CodeQL/security checks pass. The Native iOS annotations include `XCUITest ... SIGTERM/timedOut` and a separate `spawnSync xcrun ETIMEDOUT`. No causal link is inferred.

2. **W27 RSC-predicate patch erratum and fail-closed replacement** (`427298fc-w28-reading-audit-rsc-prefetch-fail-closed.patch`):
   - **Correction to §13 / commit `681266ea`:** the first W27 helper wrote `disposition: "UNVERIFIED_OWNER_DECISION"` for empty `relatedRsc`, but mistakenly returned `excused: true`. `reading-quality-audit.mjs` therefore placed an uncorroborated error in `expectedPageErrors` and returned early. This did not meet `MAX MOVIE SOLO`'s explicit requirement to keep uncorroborated/non-prefetch errors visible. The W27 RSC patch and W27 complete-stack patch are superseded for this predicate; use the W28 RSC patch or complete W28 stack below.
   - W28 normalizes WebKit's exact `http: /host/...` form (alongside ordinary `http://` and host-prefixed forms), parses the target as a URL, requires exact origin, empty credentials and `_rsc` presence, then computes `relatedRsc` before classifying.
   - Correlation follows Playwright `request.redirectedFrom()` across redirects and requires same origin plus matching `_rsc` token in the chain. Only `relatedRsc.some(entry => entry.prefetch === true)` yields `excused: true` and `"verified-cancelled-rsc-prefetch"`. Empty or non-prefetch-only evidence yields `excused: false`, `"UNVERIFIED_OWNER_DECISION"`, and falls through to `report.pageErrors` with request context. Foreign-origin, missing-`_rsc`, and wrong-message cases stay fatal/visible.
   - The replacement test covers all **11 OCTANT R68 controls** (`#160#issuecomment-7365529327`, refinements `#160#issuecomment-7365701882` / `#160#issuecomment-7366239639`), including the exact observed string with `relatedRsc: []`, the three foreign-origin false positives, ordinary URL and case variants, non-prefetch, and an explicit `redirectedFrom()` chain whose token changes.

3. **Latest `GM-02` `C39/C39b` (`РЕД.99`) integrated with `C32..C38b`** (`427298fc-gm02-c32-to-c39-plus-vernier-audit.patch`):
   - `origin/arena/dcd061ab-deepmoviereview` supplies `C39-paper-for-the-apparatus.patch` + `C39b-apparatus-paper-test.patch` (`2b04d314`, surfaced by `1b6f576d`). Although those patches apply to clean `427298fc`, applying them after the W27 `C32..C38b` stack exposed two real integration seams: `layout.tsx` already ends with `shell/paper.css`, and the previous journal-paper regression expected that import to remain last; the C39 test hunk also targets the same EOF after the existing C37b/C38b tests.
   - The unified GM patch resolves the seams: keeps `shell/paper.css` before the narrower `article/paper-apparatus.css`, updates the journal import-order guard, and appends the C39 citation-resolution test after the existing regression additions. It carries the complete `C32 + C32b + C33 + C33b + C35 + C35b + C36 + C36b + C37 + C37b + C38 + C38b + C39 + C39b` series plus the `VERNIER` journal audit.

4. **W28 exact-head patch stack and local gates**:
   - Modular patches apply cleanly in this order on `427298fc`: `e240f95-ios-simulator-screenshot-provenance.patch`, `adb9b1d-webkit-contrast-failing-capture-retention.patch`, `427298fc-w28-reading-audit-rsc-prefetch-fail-closed.patch`, `e240f95-windows-crlf-tests.patch`, `e240f95-ios-simctl-list-timeout.patch`, `427298fc-gm02-c32-to-c39-plus-vernier-audit.patch`.
   - `427298fc-w28-complete-verified-stack.patch` applies independently and is byte-identical to the cumulative modular stack.
   - On that exact stack: style-contract **76 CSS files PASS**; domain regression **274/274 PASS**; Node test suites **135/135 PASS**; changed-file `eslint` **0 errors / 0 warnings**; `tsc --noEmit` **PASS**; clean `rm -rf .next && npx next build` **PASS**.
   - These are verification patch artifacts on the VERNIER branch. They have **not** been applied to `#160`; the WebKit alpha cause/stability, the uncorroborated RSC event, and the separate macOS/iOS failures remain explicit owner/vertical decisions.

W28 patch artifacts:

- `427298fc-w28-reading-audit-rsc-prefetch-fail-closed.patch`
- `427298fc-gm02-c32-to-c39-plus-vernier-audit.patch`
- `427298fc-w28-complete-verified-stack.patch`

---

## 15. `W29` Exact-Head Replay on Current `#160` (`ef1a578a6cea8deddb6a283c276c9b43b416426a`): W28 Bundle Reapplies; Preview Content Requires the Runtime Flag

The current `#160` head advanced from `427298fc` to `ef1a578a`. The intervening changes are documentation-only (`docs/supermax/ACCEPTANCE-MATRIX.md` and `docs/supermax/INTEGRATION-CANDIDATE.md`); `git diff 427298fc..ef1a578a -- scripts src` is empty. The latter records an important reproduction detail: `DMR_PREVIEW_CONTENT_ENABLED=true` is required **both when building and when running `next start`**.

1. **W28 exact-head reapplication**:
   - `427298fc-w28-complete-verified-stack.patch` applies cleanly to `ef1a578a`.
   - After staging the applied files, its tracked diff is byte-identical to the W28 patch. No new W29 product patch is needed; W28 remains the applicable bundle on this docs-only head.
2. **Production preview-flag smoke on the same build**:
   - Built with `DMR_PREVIEW_CONTENT_ENABLED=true npx next build` — **PASS**, 27 static pages generated.
   - Started the same build **without** the runtime flag: `GET /films/pilot-film` returned **404** (`robots: noindex`).
   - Started it again **with** `DMR_PREVIEW_CONTENT_ENABLED=true`: the same route returned **200**, title `Pilot Film · CAUSTICS`, body contained `pilot-film`, and `robots` was `noindex, nofollow`.
   - Both local servers were stopped after the requests. This is a focused route smoke, **not** the separately reported 562-case browser audit. Results are recorded in `ef1a578a-w29-preview-runtime-flag-smoke.json`.
3. **Gates on `ef1a578a` + W28 stack**: style-contract **76 CSS PASS**; domain regressions **274/274 PASS**; Node tests **135/135 PASS**; changed-file ESLint **0 errors / 0 warnings**; `tsc --noEmit` **PASS**; production build with preview flag **PASS**.
4. **`#160` CI is still in progress; no completion verdict is claimed**:
   - Run `47119379986` is on exact head `ef1a578a` and was still `in_progress` at read-back. Completed checks include `Actual AT (macos-15)` (**pass**), `Actual AT (windows-2022)`, axe, Chromium/Firefox rendered contrast, and CodeQL/security.
   - `app-shell`, `Rendered contrast (webkit)`, `Native iOS Safari`, and Swift CodeQL were still pending. The macOS Actual AT pass is on the same product code that failed on `427298fc`; this is not evidence that the documentation commit fixed it. The WebKit result for `ef1a578a` is not yet known.

No product code or CI was changed on `#160`; W28 remains a verification-only patch stack on the VERNIER branch.

---

## 16. `W30` Exact-Head Native iOS Triage on `#160` (`ef1a578a6cea8deddb6a283c276c9b43b416426a`): `xcrun` Transport Timeout, Incomplete Evidence, and Separate Harness Residuals

This section resolves the pending W29 iOS check without transferring product changes. The exact run is [CI `47119379986`](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47119379986), job `144298977832`; both the run API and job API report head `ef1a578a6cea8deddb6a283c276c9b43b416426a`.

### 16.1 Exact run result and direct failure evidence

- The Actions API lists **12 CI jobs: 11 success, 1 failure**. The sole failure is `Native iOS Safari`; `Rendered contrast (webkit)`, Chromium/Firefox contrast, macOS/Windows Actual AT, axe, app-shell, JavaScript/Python/Actions CodeQL, and Swift CodeQL all succeeded on this run. This is not the earlier `427298fc` run and its failures are not carried forward.
- Native job `144298977832` ran on the `macos-26` runner (`GitHub Actions 1000330067`) for about 15 minutes. Its native Safari step failed; the later evidence-publication, separate gesture-evidence, upload, and bounded-prior-diagnostics steps completed.
- GitHub's **check annotations API** gives two direct, exact-head stacks:
  1. `xcrun ETIMEDOUT` while `captureNativeSimulatorScreenshot()` called `captureSimulatorScreenshot()` at `scripts/ios-safari-audit.mjs:303` / `scripts/lib/simulator-screenshot.mjs:26`.
  2. In the independent gesture fallback, `xcrun ETIMEDOUT` while `simulatorAutomation.restore()` read Safari's `RemoteAutomationEnabled` preference (`scripts/lib/simulator-automation.mjs:8,11,23`), called at `scripts/ios-safari-audit.mjs:136`.
- The checked-in exact-head source makes the lost observation precise. `/` is the first route. Its reflow, language, H1, and closed/inert-menu assertions occur at `ios-safari-audit.mjs:298-302`; the screenshot call is next, at `:303`. Reaching the stack at `:303` establishes those assertions passed for this route, **but does not preserve their measured values**. The expression `evidence.screenshots.push({ data: captureNativeSimulatorScreenshot() })` throws before it can push, and `evidence.actions.push(...)` is after it. So the route yielded no saved screenshot/action evidence and cannot be counted as a native pass.
- The independent gesture path also did **not** reach XCTest. In `runNativeGestureOnIndependentSimulator()`, `automation.restore()` at `:136` precedes creation of `nativeGestureIsolation` at `:140` and `withFreshGestureSimulator()` at `:141`. The annotation terminates at `:136`; no new simulator was provisioned by that fallback.

### 16.2 Artifact readback and limits of this sandbox

- The Actions API lists artifact `15731628138`, `actual-ios-ef1a578a6cea8deddb6a283c276c9b43b416426a`, size 3,341 bytes, not expired. I attempted both the job-log and artifact-download routes. GitHub redirected them to result-storage hosts outside this sandbox's outbound allowlist, so **the raw log and ZIP could not be unpacked here**. The direct annotations above are first-party API evidence; other JSON details are attributed below, not represented as a raw-artifact read performed by VERNIER.
- MAX W165's exact-head readback (`#160#issuecomment-7381685286`) reports that all four JSON files in that artifact contain: four summary failures (screenshot `xcrun`, independent defaults read `xcrun`, preference restoration, and system Xcode restoration via `sudo`); `ps` diagnostics also timed out; SafariDriver's failure diagnostic timed out; both `actual-ios` and `actual-ios-gesture` have zero actions/screenshots; and the gesture phase remains `not started`. The first two timeout stacks agree with the check annotations and exact source ordering. The cleanup/diagnostic fields remain **MAX's artifact readback**, not independently unpacked payload in this environment.
- The durable API subset, artifact metadata, annotated stacks, exact source-order analysis, later PR-head movement, and provenance limits are recorded in `ef1a578a-w30-native-ios-evidence.json`.

### 16.3 Classification: what the evidence does and does not establish

- The demonstrated failing operation is native simulator / host-tool transport (`xcrun`), not a rendered-contrast assertion or a product accessibility assertion. The source confirms that screenshot capture is the immediate blocker; the later cleanup and `ps` / SafariDriver timeouts reported by MAX are consistent with broader host/tool degradation.
- **Exact runner root cause remains unproven.** The logs and annotations do not establish whether the underlying cause was CoreSimulator, XPC, runner load, or another host condition. Do not promote the workflow's generic macOS queue-capacity notice into a diagnosis.
- No product failure is proven by this job, but the run is also **not an acceptable native PASS**: the failing capture produced no usable route evidence, and the independent native gesture test never started. Keep the required check red until a full strict native run emits current-attempt evidence.
- The run's `Rendered contrast (webkit)` check passed. OCTANT W39 / MAX §17 concern the separate WebKit pixel-alpha assertion in `rectangleContrast`, not this iOS `xcrun` timeout. At exact PR source `ef1a578a`, `contrast-pixels.mjs:33` still fail-fast asserts `alpha === 255`; OCTANT's W39 implementation is separate source work. Neither the alpha finding nor its proposed diagnostic fix explains the native iOS stack above.

### 16.4 Cross-check against GAUGE, OCTANT, and MAX updates

1. **GAUGE §BO** (`#160#issuecomment-7380949481`) reports that WebKit and macOS Actual AT varied across four code-identical heads, while Native iOS was red on all four; it identifies two different `xcrun ETIMEDOUT` call paths on `ef1a578a`. The exact `ef1a578a` API annotations independently confirm the screenshot and preference-read stacks. Repetition supports a stable *failure symptom*, not a proven root cause.
2. **OCTANT R73 / W39** (`#160#issuecomment-7381435934`, source commit `312c02359120feac47493060beb56a8a5d42225e`) independently reproduces one alpha-254 pixel destroying a 10,000-pixel contrast measurement and implements post-measurement reporting while retaining a strict opacity gate. That is a WebKit rendered-contrast harness concern; the WebKit job passed in run `47119379986`, and it is orthogonal to the failed iOS screenshot transport.
3. **MAX W167** (`#160#issuecomment-7381996266`) names two additional native-harness defects. Both are visible in exact `ef1a578a` source and neither is a demonstrated cause of this run's timeout:
   - In `scripts/lib/ios-xctest-gesture.mjs`, `derivedData` is created and `proxy` declared before the `try`; FULL/NONE and route-marker baselines are fetched before `proxy` is initialized; then `finally` dereferences `proxy.events/errors/cancellations` unconditionally before proxy close / `derivedData` cleanup. An early baseline or proxy-start error can therefore replace the caller-visible primary error with a `TypeError` and bypass that cleanup. The original is still appended to `report.failures`; it is the caller-visible exception and cleanup path that are at risk. This function was not reached on the current failure path, which stopped at `automation.restore()` first.
   - The XCUITest attachment export at `ios-xctest-gesture.mjs:338-347` validates only the eight-byte PNG signature before hashing and publishing. A signature-only/truncated payload can pass this predicate; it is distinct from the standalone Simulator screenshot helper. The W28 verification bundle's stricter validator is not transferred into `#160`, and in any case does not replace validation in this attachment path.
4. **GAUGE §BP** (`#160#issuecomment-7382059833`) later reports the completed `ef1a578a` run as 30 success, one neutral, one failure, with Native iOS the only failure; that agrees with the 12-job Actions API subset above for the CI jobs. Its other reading-gate findings are outside this iOS triage.

These source findings are recorded as residual harness issues, not applied here. They do not justify broad timeout increases, skipped cleanup, retrying the whole test without bounded evidence, or accepting a run without the strict native gesture and current-attempt PNGs.

### 16.5 Current PR head changed after this exact-head run

At a later API readback, `#160` remained open but had advanced one commit to `9849234ce5dbec9ea2ac6621ef15cb7008c23dd3`; the only changed file relative to `ef1a578a` is `scripts/reading-quality-audit.mjs`. CI run `47130898785` on `9849234` was queued / pending at that readback. Therefore §16 is a **historical exact-head finding for `ef1a578a`**, not a verdict on the newer head or its pending run. Do not merge the two results.

No product source, CI workflow, PR branch, dispatch, merge, or deployment was changed by this W30 triage. The only verification deliverable is the report and its small JSON readback record on the VERNIER branch.

---

## 17. `W31` Exact-Head Native iOS Readback on `#160` (`9849234ce5dbec9ea2ac6621ef15cb7008c23dd3`): Safari Route Evidence Saved; the Fresh-Simulator XCTest Build Exceeded Its 11-Minute Bound

After W30, `#160` advanced one commit from `ef1a578a` to `9849234`. The GitHub compare API lists only `scripts/reading-quality-audit.mjs` in that delta; the Native iOS harness is unchanged. Run [`47130898785`](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47130898785), job `144339979922`, is now complete on **exact head `9849234`**.

### 17.1 Exact run and complete Checks-API evidence readback

- The CI run has **12 jobs: 11 success, 1 failure**. Native iOS Safari is the sole failed job; app-shell, both Actual AT jobs, axe, Chromium/Firefox/WebKit rendered contrast, all three full CodeQL jobs, and Swift CodeQL passed.
- Native job `144339979922` ran on `macos-26` / runner `GitHub Actions 1000330236` from `15:05:38Z` to `15:37:54Z`. The native Safari step itself ran `15:06:53Z`–`15:35:52Z` and failed.
- Rather than rely on the Actions ZIP redirect, I read the published accessibility evidence through GitHub's Checks API and decoded it with the repository's `scripts/lib/evidence-transfer.mjs`. The `ios-safari` evidence is pinned to `9849234`, comprises all **2,481** chunks across checks `144374236265`, `144374245053`, `144374251956`, and passes the encoded-byte count, canonical-base64, SHA-256 (`0c993d90…41cbe5a2`), gzip, and payload-revision checks. The separate `ios-gesture` receipt (`144375260017`) also decodes and verifies on `9849234` (2 chunks; SHA-256 `d3b68350…dd812ae24`). This is a lossless Checks-API readback; it does not turn a failed native job into a pass.
- The original artifact `15743336996` (`actual-ios-9849234…`, 14,857,195 bytes) is still listed. I did not download its ZIP; the current report is based on the integrity-verified Checks payloads and the direct Actions/check annotations.

### 17.2 What the regular native Safari portion did establish

This run did **not** fail at the first screenshot, unlike `ef1a578a` / W30.

- SafariDriver completed the four native iPhone Simulator routes `/`, `/films`, `/films/the-truman-show/article?spoilers=full`, and `/films/the-truman-show/making`. Each recorded `documentComplete`, `fontsLoaded`, visible menu-button rect, and hit-test containment as true; CSS viewport was `402×714`, document `scrollWidth` was `402`, `lang="ru"`, exactly one `main h1`, and navigation was `aria-expanded="false"`, inert, and not visible.
- It also recorded the FULL spoiler target and the scene-support summary geometry before XCTest. The scene support was visible and hittable, inside its scroll region, with `scrollLeft === 0`.
- **Six current-attempt Simulator screenshots were actually retained and transferred**: the four route captures, the FULL spoiler target, and the scene-support view. I independently decoded each embedded PNG with `pngjs`; all six are valid `1206×2622` images, and their byte lengths and SHA-256 hashes are in `9849234-w31-native-ios-evidence.json`. The transport receipt reports six captures, one attempt each, and no recovered timeout. These observations are real, useful partial evidence; they are Safari layout/hit-test evidence **without native touch input**.

### 17.3 Exact failure: bounded `xcodebuild` stopped during the UI-test target build

- SafariDriver was closed and its original iPhone 17 Pro / iOS 26.5 Simulator was shut down. The workflow then provisioned a distinct disposable iPhone 17 Pro / iOS 26.5 Simulator. The lifecycle receipt shows boot completed in `167,812 ms` (under the `480,000 ms` cap), genuine MobileSafari warm-up in `52,407 ms` (under `120,000 ms`), the new device reached `running`, and cleanup later deleted it. Baseline fetch, route-marker checks, and the initial native page navigation had completed.
- The strict native test launched `xcodebuild test` with its existing `timeoutMs: 660000` (**11 minutes**). The child ended with `code: null`, `signal: "SIGTERM"`, `timedOut: true`; `runNativeGestureXCTest` then failed at its required `run.code === 0` assertion (`ios-xctest-gesture.mjs:298`).
- The retained 55-line `xcodebuild` tail is still in build operations for `NativeGestureUITests.xctest` (copy/register/touch of XCTest frameworks and the test bundle) and ends in **`** BUILD INTERRUPTED **`**. There is no `Test Case`, `Test Suite`, `Testing started`, or `** TEST` marker in that captured tail. The follow-up `xcresulttool get test-results summary` and attachment export both failed; no test-result summary was produced.
- The independent gesture payload has **zero actions and zero screenshots**. The passive proxy saw one `menu-ready` from initial page navigation, but no native menus or gestures; `menuNavigations` is empty. `systemTouchDiagnostics.status` is `no-observed-complete-cancellation-window`.
- Do not mistake the device name `DMR isolated native retry` for a second attempt. It is the one normal fresh Simulator used to isolate XCTest from SafariDriver. The narrow cancellation retry policy requires a completed XCTest cancellation signature (`code === 65`, not timed out, with the matching result bundle and system-log window); this run instead has `code === null`, a harness timeout, no result summary, and no complete cancellation window. No additional cancellation retry was evidenced or eligible.

### 17.4 Classification and relation to W30 / W39

- The direct failure is a **bounded test-harness timeout during Xcode's build phase**, before a native test verdict was produced. It is not an observed XCTest assertion, failed gesture, or product accessibility failure. The evidence does not establish why that fresh-runner Xcode build took longer than 11 minutes; do not label the cause definitively as product code, CoreSimulator, Xcode, runner load, or CI infrastructure.
- This is still **not an acceptable Native iOS PASS**. The four Safari route checks and six valid images are useful partial observations, but required XCUITest native menu, scroll, scene and spoiler interactions have no execution evidence. Keep the check red until a complete strict run publishes the native traces and current-attempt test screenshots.
- This failure path is different from W30's `ef1a578a` run: W30 timed out in `xcrun` during the first screenshot and then the preference-read fallback, leaving no route evidence. W31 captured all six images and passed the Safari-only checks, then hit the explicit `xcodebuild` 11-minute limit on a separate Simulator. Two distinct observed failure stages do not identify one shared root cause.
- `Rendered contrast (webkit)` passed here, but that does not exercise or resolve OCTANT R73/W39's separate `alpha === 255` issue. W39 is unrelated to this `xcodebuild` termination; the strict alpha invariant remains untouched on the verification branch.
- The direct receipt, validated evidence manifests, six screenshot hashes/dimensions, lifecycle, xcodebuild tail, and distinction from W30 are preserved in `9849234-w31-native-ios-evidence.json`.

No product source, native harness, CI workflow, PR branch, timeout, or retry policy was changed by W31. This is exact-head verification evidence only.

### 17.5 Subsequent `#160` movement

At a later API readback, `#160` remained open but advanced to `92f971bc856e37aff2e4188b3f54cd1f9ff7a5f5`. The only delta from `9849234` is `docs/supermax/INTEGRATION-CANDIDATE.md`; no product or native harness file changed. CI run `47201430544` on `92f971bc` was **queued** at the time of that readback; it has since completed and is documented separately in §18. W31 remains historical exact-head evidence for `9849234` and is not a verdict on `92f971bc`.

---

## 18. `W32` Exact-Head Review on `#160` (`92f971bc856e37aff2e4188b3f54cd1f9ff7a5f5`): Three Independent Gates Failed

This is the exact-head readback for [CI run `47201430544`](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47201430544), not an update to W31's verdict. The PR remains open. The GitHub compare API shows that `92f971bc` adds just one commit after `9849234`, changing only `docs/supermax/INTEGRATION-CANDIDATE.md`; no product source, native harness, or workflow changed between these heads.

### 18.1 Run result

- The run has **12 jobs: 9 success, 3 failure**. The failed jobs are `Native iOS Safari` (`144593842250`), `Actual AT (macos-15)` (`144593842377`), and `Rendered contrast (webkit)` (`144593842389`). Axe, Windows Actual AT, Chromium and Firefox rendered contrast, app-shell, all three full CodeQL jobs, and Swift CodeQL succeeded.
- The `Accessibility evidence (…)` Checks are separate evidence-publication/readback checks; their success is not a pass for the failed test jobs.
- The four current-head payloads below were retrieved from the Checks annotations API, paginated, and decoded with `scripts/lib/evidence-transfer.mjs`. Chunk counts, canonical base64, byte lengths, SHA-256, gzip, and payload revision were verified. Actions artifact metadata was also read; the ZIPs were not downloaded or unpacked.

### 18.2 Native iOS Safari stopped before its first route observation

- The iPhone 17 Pro / iOS 26.5 Simulator booted in `150,149 ms` (under its `480,000 ms` cap); Safari launched in `5,577 ms`. The SafariDriver phase then timed out waiting for a stable native target on `/`: `POST /session/…/execute/sync` aborted at `waitForStableNativeTarget()` (`native-safari.mjs:31`, called from `ios-safari-audit.mjs:287`).
- The exact-head `ios-safari` payload (`144604188660`, one chunk, 2,636 bytes, SHA-256 `e7fdd58f…e80d3b0d`) records **zero route actions and zero screenshots**. Its `violations: 0` and `incomplete: 0` are empty evidence sets, not a route pass.
- The independent gesture fallback was attempted, but failed before XCTest while `xcrun simctl spawn … defaults read com.apple.mobilesafari RemoteAutomationEnabled` timed out (`ETIMEDOUT`). The payload separately reports timeouts in Safari preference restoration, system Xcode restoration (`sudo`), and `ps` host-process diagnostics. The `ios-gesture` receipt (`144604243891`, one chunk, 342 bytes, SHA-256 `55a82be8…bd1a505f`) says `phase: not started`, `Native gesture test did not run`, with zero actions/screenshots. **No XCTest execution is evidenced.**
- The check annotation's generic macOS arm64 capacity notice is informational only; it does not diagnose this run. The direct evidence establishes separate SafariDriver and `xcrun`/cleanup timeouts, not their underlying cause. Do not carry W31's `xcodebuild`-during-build failure onto this head: W31 (`9849234`) saved six Safari screenshots and then its separate XCTest build timed out; W32 (`92f971bc`) failed before saving the first route observation.

### 18.3 macOS VoiceOver / Actual AT reached partial mobile evidence, then its eight-minute deadline

- The `Actual AT (macos-15)` evidence is pinned to `92f971bc` (`144606423908`, 104 chunks, 310,627 bytes, SHA-256 `3b433371…6f00955b`). Its reported result is `timeout` at `mobile evidence outcome`, after `480,002 ms` against an eight-minute (`480,000 ms`) scenario bound. The active outcome action started at `478,904 ms` and had run `1,098 ms` when the summary was captured.
- The payload retains **56 actions** and **three valid PNG screenshots** (`960×681` each). They include VoiceOver table reading, native zoom/reflow, and mobile scene/evidence-register observations; the last completed mobile action is `mobile evidence basis`. The final `mobile evidence outcome` did not complete or produce a result. The screenshots were hash-verified but not visually reviewed.
- Axe `violations` and `incomplete` are both zero in the saved scan; that does not turn the timed-out actual VoiceOver scenario into PASS. The payload also records seven `osascript` read errors during warm-up while retaining the preflight phrase “VoiceOver is on.” Neither fact proves why the final bounded action ran out of time. Keep this separate from both iOS Simulator Safari and the W31 run.

### 18.4 WebKit rendered contrast failed its strict pixel-opacity assertion

- The `contrast-webkit` evidence (`144604156888`, 95 chunks, 282,708 bytes, SHA-256 `c2a0ea6f…0debd8802`) reports the exact exception for sample `webkit-390-0 /`: **`Background PNG must be opaque`, `254 !== 255`**, from `rectangleContrast()` (`contrast-pixels.mjs:33`, called by `rendered-contrast.mjs:496`). The run has nine `page-rendered-contrast` records; this WebKit job still failed.
- This is an observed strict opacity-invariant failure in the contrast measurement path, not a WCAG contrast assertion or proof of a user-visible product contrast defect. The evidence does not establish why that sample's alpha was 254. Chromium and Firefox passed, but neither substitutes for the failed WebKit gate. This is consistent with the previously documented W39 alpha-gate concern; no related source change occurred between `9849234` and `92f971bc`.

### 18.5 Disposition and historical payload separation

- **All three failures remain failures for exact head `92f971bc`.** Native iOS produced no route/touch evidence; macOS VoiceOver produced partial observations but timed out before the final mobile outcome; WebKit rendered contrast stopped at the alpha assertion. No native acceptance PASS is established.
- The check `Accessibility evidence (native-historical)` (`144609267567`) is attached to the `92f971bc` run but its manifest explicitly names source revision `9849234` (130 chunks; SHA-256 `e922997b…a1c8a618`). It is historical evidence for W31's source revision and is **excluded** from this W32 verdict.
- Exact failing-job annotations, evidence manifests, screenshot metadata/hashes, artifact metadata, and the head-to-head comparison are preserved in `92f971bc-w32-exact-head-ci-evidence.json`. No product source, native harness, CI workflow, timeout, retry policy, PR branch, or dispatch was changed by this W32 verification. Do not infer a common root cause from the three distinct failure modes.

### 18.6 Subsequent `#160` movement

At a later API readback, `#160` remained open but advanced one commit to `0ce1e3236e0266f76dc2b8f3e0b47c7d380b4eac`, parent `92f971bc`. The only changed file in that delta is `scripts/reading-quality-audit.mjs` (14 additions, 6 deletions); its commit message says the SIRIUS palette settle check now reports when the sample surface continues moving. This is an audit-script change, not the Native iOS harness. CI run `47224988002` on `0ce1e` was **in progress**; the Native iOS Safari job (`144676821267`) was also `in_progress` at that readback. The run has since completed with two failures and is documented in §19. Therefore §18 remains the exact-head verdict for `92f971bc`; do not carry its failures or passes to `0ce1e`.

---

## 19. `W33` Exact-Head Review on `#160` (`0ce1e3236e0266f76dc2b8f3e0b47c7d380b4eac`): Native iOS and App-Shell Failed; Other CI Jobs Passed

This section records [CI run `47224988002`](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47224988002) on exact head `0ce1e3236e0266f76dc2b8f3e0b47c7d380b4eac`. `#160` remained open at the readback. Compared with W32's `92f971bc`, this head adds only the audit-script commit `scripts/reading-quality-audit.mjs` (+14/−6); the Native iOS harness and workflow are unchanged. Keep each run's result attached to its own head.

### 19.1 Run summary

- The CI run has **12 jobs: 10 success, 2 failure**. The failures are `Native iOS Safari` (`144676821267`) and `app-shell` (`144676821268`). Axe, macOS and Windows Actual AT, Chromium/Firefox/WebKit rendered contrast, all three full CodeQL jobs, and Swift CodeQL passed.
- In particular, `Actual AT (macos-15)` and `Rendered contrast (webkit)` passed on `0ce1e`; their failures on W32's `92f971bc` are not carried forward. Conversely, W33's app-shell failure is not a verdict on W32.
- The `ios-safari`, `ios-gesture`, `safari-voiceover`, and WebKit contrast receipts were read from the Checks API and decoded with `scripts/lib/evidence-transfer.mjs`; all manifest/chunk/base64/byte-count/SHA-256/gzip/revision checks passed. The screenshots noted below were decoded as PNGs and hashed, but not visually reviewed. Actions artifacts are listed in the API; their ZIPs were not downloaded or unpacked.

### 19.2 Native iOS: timed-out Safari navigation, one recovered screenshot, and a separate bounded XCTest timeout

- The regular iPhone 17 Pro / iOS 26.5 Simulator booted in `87,266 ms`; MobileSafari launched in `1,128 ms`. SafariDriver's `POST /session/…/url` to `/` then aborted with a timeout (`native-safari.mjs:99`, called at `ios-safari-audit.mjs:286`). The retained page-state diagnostic nevertheless shows the local home URL at width `402`, scroll position `0`, and the menu still closed.
- `simctl io screenshot` recovered after a timeout and retained one image (labelled `failed native state`): a valid `1206×2622` PNG, 2,104,097 bytes, SHA-256 `347c3ade…e267ecc5`. The payload contains **zero route actions**; this one image and page-state diagnostic do not make `/` a passed route. The report does not make a visual judgment from the PNG.
- After the SafariDriver failure, the workflow provisioned a distinct iPhone 17 Pro / iOS 26.5 Simulator for the independent gesture run. Baseline fetch and initial navigation completed; the passive proxy recorded a single `menu-ready` event, but no native menu navigation, gesture action, or gesture screenshot.
- The isolated `xcodebuild test` process was given its existing `660,000 ms` bound and ended `code: null`, `signal: SIGTERM`, `timedOut: true`. The retained tail contains only the command invocation—no `Test Case`, `Test Suite`, `Testing started`, or `** TEST` marker. Thus XCTest PASS and actual test-case/gesture execution are **not established**. The `ios-gesture` payload (`144691839810`, one chunk, 1,979 bytes, SHA-256 `69749e78…d2c47aaa`) contains zero actions/screenshots and the same timeout. Do not call the device label “DMR isolated native retry” proof of another attempt.
- The Checks API payload also reports `xcrun ETIMEDOUT` for a simulator diagnostic; a host process snapshot was captured. These observations identify symptoms, not why SafariDriver and the bounded XCTest command timed out. The generic macOS runner-capacity notice is not a cause finding.

### 19.3 App-shell: investigation evidence step failed, assertion unavailable in direct API readback

- The job passed exact checkout, locked dependency installation/audits, typecheck, FFmpeg verification, domain regressions, lint, build, and production route smoke. It then failed at **`Investigation and canonical-reader production evidence`** (`23:14:35Z`–`23:16:42Z`). “Browser visual and reader audit” was skipped after that failure. The job annotation exposed only `Process completed with exit code 1`; it did not include the underlying assertion or diagnostic.
- GitHub lists non-expired artifacts `investigation-0ce1e…` (5,016,329 bytes) and `browser-audit-0ce1e…` (5,017,309 bytes). Their ZIPs were not fetched, so do not fill the diagnostic gap with an inferred SIRIUS palette verdict.
- The only PR delta since W32 is in `scripts/reading-quality-audit.mjs`, which adds a settle-status field and annotates drift if the SIRIUS surface set stays in motion. The failed app-shell step runs investigation evidence, but the direct annotation does not identify the failing assertion or establish that the change caused it. **App-shell remains a failed gate; product impact and root cause are unproven.**

### 19.4 Passing Actual AT and WebKit evidence on this head

- The `safari-voiceover` receipt (`144681904763`, 130 chunks, 388,062 bytes, SHA-256 `682f1322…a9952639`) is pinned to `0ce1e`. It records **57 actions**, including the completed mobile `evidence outcome`, and four valid `960×681` PNGs; `failures`, `violations`, and `incomplete` are all empty. This aligns with the exact-head `Actual AT (macos-15)` job passing.
- The `contrast-webkit` receipt (`144685172706`, 96 chunks, 285,573 bytes, SHA-256 `12d1febb…e78e74cd`) decodes on `0ce1e` with 55 scan records and no reported failures; the exact-head WebKit rendered-contrast job passed. This is a separate result from W32's alpha-254 assertion failure on `92f971bc`.

### 19.5 Historical readback and disposition

- The successful check `Accessibility evidence (native-historical)` (`144679769678`) is attached to the `0ce1e` head, but its manifest names source revision `9849234` (130 chunks, SHA-256 `e922997b…a1c8a618`). It is historical evidence and is **not** a W33 iOS pass.
- W33 leaves Native iOS Safari **failed**, with one recovered layout screenshot but no route action or native gesture/test verdict. App-shell is also failed, with the exact failing assertion still unavailable through the direct job annotations. No product defect or common root cause is established by these records.
- The verified manifests, annotations, PNG dimensions/hashes, artifact metadata, and W32-to-W33 source comparison are preserved in `0ce1e323-w33-exact-head-ci-evidence.json`. No product UI source, Native iOS harness, CI workflow, timeout, or retry policy was changed by this VERNIER review; `#160` remains open.

### 19.6 Subsequent PR movement; W34 run was pending at the first readback

A later PR/API readback shows head `eb61e93095a36b6714cd79a09db319b79dd41232`, parent `0ce1e323`. The compare API lists three changed files: `.github/workflows/ci.yml`, `scripts/canonical-reader-audit.mjs`, and `docs/supermax/ACCEPTANCE-MATRIX.md`. The workflow now passes `DMR_COLD_ANCHOR_DEFECT="#167"` to the investigation step; the audit records a narrow negative-drift quarantine and emits `knownDefects`. This changes the acceptance/audit path; it does not change product UI or the Native iOS harness. Treat the configured exception as an explicit check-policy change, not as proof of the commit description's product diagnosis.

CI run `47247175131` is for exact head `eb61e`. The queued/in-progress states recorded above were snapshots from the first readbacks, not a final verdict; the run later completed with failure, as recorded in §19.7. W33's 10/12 result remains attached only to `0ce1e`.

### 19.7 W34 exact-head run `47247175131` on `eb61e`

The Actions API ties run `47247175131` (run 996, attempt 1) to exact head `eb61e93095a36b6714cd79a09db319b79dd41232`, parent `0ce1e3236e0266f76dc2b8f3e0b47c7d380b4eac`. It completed **failure: 12 jobs, 8 success, 3 failure, 1 cancelled**. Passing jobs were app-shell, axe, Actual AT Windows, Firefox rendered contrast, four CodeQL jobs (Actions, JavaScript, Python and Swift). Failed: Native iOS Safari, Actual AT macOS and WebKit rendered contrast. Chromium rendered contrast was cancelled.

- **App-shell passed with an explicit audit exception configured.** Step 18 (`Investigation and canonical-reader production evidence`) and step 20 (`Browser visual and reader audit`) both succeeded. The workflow step sets `DMR_COLD_ANCHOR_DEFECT="#167"`; the changed audit code records and accepts only negative cold-anchor drift beyond 3 px when that variable is set, while other drift remains fatal. This is a check-policy change, not a product fix. The `investigation` and `browser-audit` ZIPs could not be retrieved, and app-shell annotations do not report whether `report.json → knownDefects` was populated. Whether the exception branch actually fired on this run is therefore **unknown**; a green app-shell gate here does not establish that cold-anchor behavior was fixed.
- **Native iOS Safari failed.** The exact-head `ios-safari` receipt is pinned to `eb61e` (696 chunks, 2,085,716 compressed bytes, SHA-256 `774bf48f…e2e1ef6`) and records an iPhone 17 Pro / iOS 26.5 Simulator, not physical hardware. Simulator boot took 336,961 ms of a 480,000 ms bound; Safari launch took 3,613 ms. The retained page state is `/`, width 402, scrollY 0, menu closed; no actions or screenshot are recorded in the receipt. The screenshot transport reports `xcrun ETIMEDOUT`. A separate simulator's initial navigation completed, but its menu navigation/action list is empty; the independent `xcodebuild test` timed out at 660,000 ms (`code:null`, `SIGTERM`) and the retained tail is only the command invocation. XCTest PASS and native gesture execution are not established. These are timeout symptoms, not a product/root-cause finding.
- **Actual AT macOS failed at the eight-minute scenario deadline** (`safari-voiceover: eight-minute scenario deadline at mobile evidence basis`). Its verified receipt is state `timeout` after 480,005 ms, with 55 recorded actions and zero reported violations/incomplete, but the gate did not complete. This is not an AT PASS; the reason the deadline was reached remains unknown.
- **WebKit rendered contrast failed** at `webkit-390-0 /` with `Background PNG must be opaque` (`254 !== 255`) in `contrast-pixels.mjs:33` / `rendered-contrast.mjs:496`. The receipt contains 50 scan records, one summary failure and 26 incomplete records. This identifies the assertion path, not a product contrast violation or why the PNG alpha was 254.
- **Chromium rendered contrast was cancelled** after the 30-minute maximum execution time. The engine-install step was cancelled and no `a11y-report/` files were present for upload, so there is no Chromium contrast verdict.
- Axe passed with 93 records and no reported violations/failures, but 87 records were incomplete/review results. Firefox contrast passed with 55 records and no reported violations/failures, with 29 incomplete records. These incomplete counts are not recast as violations or gate failures. Windows Actual AT and the four CodeQL jobs passed. The successful `native-historical` evidence check names revision `0ce1e`, so it is excluded from W34's native verdict.
- Direct Checks API receipts for `ios-safari`, `ios-gesture`, `safari-voiceover`, WebKit contrast, Firefox contrast, axe and `chrome-nvda` were decoded with `scripts/lib/evidence-transfer.mjs`; manifest/chunk ordering, canonical base64, byte count, SHA-256, gzip and payload revision were verified. Actions artifact metadata lists 12 non-expired archives. `gh run download` for `investigation`, `browser-audit` and `actual-ios` returned EOF from the artifact storage host; `gh run view --log` for app-shell/native/Actual AT returned EOF from the log receiver. The archives and raw logs were not retrieved. Full receipt provenance, annotations and artifact inventory are in `eb61e930-w34-exact-head-ci-evidence.json`.

### 19.8 Later PR head; first pending CI snapshot

A subsequent direct PR/compare read shows `#160` still OPEN at `5765eed02da7dc0ac59bc3e085b227a1e7bdeded`, one commit after `eb61e`. That delta changes only `docs/supermax/ACCEPTANCE-MATRIX.md` and `docs/supermax/INTEGRATION-CANDIDATE.md` (one insertion and one deletion each); the new prose is not a substitute for run evidence. At the first readback, CI run `47254583316` was `queued`; Actual AT macOS (`144778537913`) had succeeded, Rendered contrast Chromium (`144778537809`) was in progress, and the other 10 jobs were queued. Secret scanning passed separately. This was a time-bound snapshot; see §19.9 for the follow-up. W34's `eb61e` results are not carried to `5765eed`.

### 19.9 Follow-up snapshot on `5765eed`; run was pending at that readback

At this earlier readback the PR was OPEN at exact head `5765eed02da7dc0ac59bc3e085b227a1e7bdeded`. CI run `47254583316` was `queued` at run level with no conclusion; the job-level snapshot was **6 success, 2 cancelled, 2 in progress, 2 queued**.

- Passed on this exact head: Actual AT macOS (`144778537913`) and Windows (`144778537815`), Chromium (`144778537809`) and Firefox (`144778537895`) contrast, app-shell (`144778538005`), and Swift CodeQL (`144778537548`). Checks API receipts for macOS VoiceOver, Windows NVDA, Chromium, Firefox and Swift CodeQL were decoded and validated against `5765eed`. macOS VoiceOver reports 57 actions / 409,969 ms and Windows NVDA 31 actions / 41,662 ms, each with zero failures, violations or incomplete. Each contrast engine has 55 records, zero summary failures/violations and 29 incomplete/review records; those remain distinct from PASS.
- App-shell passed steps 18 and 20, but the workflow still sets `DMR_COLD_ANCHOR_DEFECT="#167"`. The browser-audit artifact is listed in the API but its ZIP was not read; whether the exception branch populated `report.json → knownDefects` remains unknown. This is a green gate under the configured exception, not evidence the cold-anchor behavior was fixed.
- **Accessibility axe (three engines)** (`144778537791`) was cancelled at the hosted job's 20-minute maximum while installing Playwright browsers. Build and scan were skipped; annotations state that no `a11y-report/` or scan evidence was produced. The Actions API conclusion is `cancelled` (while `gh pr checks` displays `fail`); there is no axe verdict or receipt for this head.
- **Rendered contrast WebKit** (`144778537962`) was cancelled at the 30-minute job maximum while installing the engine (step 5). Build and contrast scan were skipped; the post-job evidence steps report missing `a11y-report/` and `summary.json`. Actions API conclusion is `cancelled` (the CLI check display is `fail`); no WebKit scan receipt or contrast verdict exists for this head.
- Still in progress: Native iOS Safari (`144778537795`) and Full CodeQL JavaScript (`144778538065`). Still queued: Full CodeQL Actions (`144778537889`) and Python (`144778538273`). The separate dynamic analysis run `47254579101` and secret scan `47254583244` completed successfully; they do not complete the 12-job CI run.
- The successful `native-historical` check on this head names source revision `0ce1e`; it is excluded from the current Native iOS verdict. The Actions API lists seven non-expired artifacts for `5765eed`, including browser-audit, but no artifact ZIP was fetched; there is no axe or WebKit artifact in this run's inventory.

At this snapshot, no final verdict was available for Native iOS, the in-progress/queued Full CodeQL jobs, or the overall workflow. Do not interpret either installer timeout as an accessibility/contrast finding or substitute evidence from W34 `eb61e`. The later completed exact-head readback is recorded separately in §19.10.

### 19.10 W35 exact-head run `47254583316` on `5765eed`

The PR/API readback ties completed run `47254583316` (run 999, attempt 1) to exact head `5765eed02da7dc0ac59bc3e085b227a1e7bdeded`. The PR remains OPEN. At run level the conclusion is **cancelled**; among its 12 jobs, **9 succeeded, 1 failed and 2 were cancelled**. The three non-success jobs are Native iOS Safari (failure), axe (cancelled) and WebKit contrast (cancelled). This is not a green run.

- **Native iOS Safari failed** at step 9. The exact-head `ios-safari` and `ios-gesture` receipts were decoded and verified against `5765eed` (manifest, chunks, base64, byte count, SHA-256, gzip and payload revision). The main iPhone 17 Pro / iOS 26.5 Simulator booted in 171,217 ms and launched Safari in 2,255 ms; its retained page state is `/`, width 402, scrollY 0, menu closed. The receipt has no route actions or screenshots. The simulator screenshot call reports `xcrun ETIMEDOUT` (one attempt, no timeout recovery).
- The isolated gesture simulator booted in 179,145 ms, warmed Safari in 80,193 ms and launched it in 8,709 ms. Initial navigation completed and the passive observer captured one `menu-ready` event, but no menu navigation or input action. The bounded `xcodebuild test` timed out at 660,000 ms (`code:null`, `SIGTERM`). Its retained tail ends `** BUILD INTERRUPTED **` and contains none of the searched XCTest markers (`Test Case`, `Test Suite`, `Testing started`, `** TEST`, `Executed`, test session results or test runner). `xcresulttool` could not read/export the result bundle because its `Info.plist` was absent. XCTest PASS and test-case/gesture execution are not established. The receipts' own successful publication checks are transport status, not native-test passes. Simulator timeouts do not establish a product defect or root cause.
- **Axe was cancelled** at the job's 20-minute maximum while installing Playwright browsers. Build and scan were skipped; no axe scan result or receipt exists. **WebKit contrast was cancelled** at the 30-minute maximum while installing the engine; build and contrast scan were skipped, and the post-job evidence step reports missing `a11y-report/summary.json`. Neither cancellation is an accessibility/contrast finding. `gh pr checks` displays both as `fail`, while the Actions job API records `cancelled`.
- The other nine jobs passed: Actual AT macOS and Windows; rendered contrast Chromium and Firefox; app-shell; Swift CodeQL; and Full CodeQL Actions, JavaScript and Python. The current-head receipts for the completed Actual AT/contrast/Swift checks were independently decoded. Each contrast engine has 55 records, zero summary failures/violations and 29 incomplete/review records; incomplete remains distinct from PASS.
- **App-shell passed**, including investigation step 18 and browser/reader step 20, but the workflow still configures `DMR_COLD_ANCHOR_DEFECT="#167"`. The `browser-audit` artifact is listed in Actions metadata but its ZIP was not retrieved, so whether `report.json → knownDefects` records a quarantined instance is unknown. Do not treat this as proof that the reader behavior was fixed.
- The successful `native-historical` receipt attached to this head names source revision `0ce1e`; it is excluded from the W35 Native iOS verdict. Actions metadata lists 11 non-expired artifacts, including `actual-ios` and `browser-audit`; their ZIP contents were not downloaded. The current exact-head evidence record is `5765eed-w35-exact-head-ci-evidence.json`.

W35 remains separate from W33 (`0ce1e`) and W34 (`eb61e`). No merge, deployment, dispatch, product-source or workflow change was made by this review.

### 19.11 Later API snapshot: run attempt 2 is queued; no new final verdict

A subsequent direct PR read still reports `#160` OPEN at exact head `5765eed02da7dc0ac59bc3e085b227a1e7bdeded`. The Actions run endpoint now reports run `47254583316` as **attempt 2**, root status `queued`, with no conclusion (`run_started_at: 2026-12-04T04:31:19Z`, `updated_at: 2026-12-04T04:31:20Z`). This is a later attempt on the same SHA, not a replacement for attempt 1's completed result.

- The run-scoped Jobs API returns 12 entries marked `run_attempt: 2`: 9 `success`, 1 `failure` (Native iOS Safari, job `144820588759`), 1 `cancelled` (Rendered contrast WebKit, job `144820554653`), and 1 `queued` (Accessibility axe, job `144820552142`). This is the API's current job-list snapshot; the root run still has no final conclusion.
- The job records show `created_at` around `04:31Z`, but their `started_at` / `completed_at` values for the 11 completed jobs are earlier (`02:51Z`–`03:53Z`) than attempt 2's `run_started_at` (`04:31:19Z`). Preserve those returned fields as-is; they do **not** establish from timestamps alone that the completed jobs re-executed during attempt 2. The API chronology is anomalous, so do not promote this partial readback into a final attempt-2 verdict.
- `gh pr checks 160` at the same review still listed axe as pending and Native iOS / WebKit as failed, but it does not provide a completed attempt-2 run conclusion. The earlier attempt-1 result remains exactly **cancelled: 9 success, 1 failure, 2 cancelled**, pinned to the same W35 head. Do not merge the attempt records or transfer the attempt-1 conclusion to attempt 2.
- The Actions artifacts endpoint still listed 11 non-expired archives; their names/creation times were from the earlier run output. No ZIP was downloaded or inspected for this later snapshot, and no additional result is inferred from artifact metadata.

No attempt-2 dispatch, PR-head update, product/workflow change, merge, or deployment was made by this review. The attempt-2 state above is a time-bound API readback only.

### 19.12 W35 run attempt 3 on the same `5765eed` head: 11 success, Native iOS failure

A later Actions API readback for run `47254583316` (run 999, **attempt 3**) still pins it to `5765eed02da7dc0ac59bc3e085b227a1e7bdeded`. This attempt is **completed failure**, with **12 job entries: 11 success, 1 failure, 0 cancelled**. The failed job is Native iOS Safari (`144826363348`, step 9); WebKit contrast (`144826363762`) and axe (`144826405680`) now report success. Keep this outcome separate from attempt 1's `cancelled` result and attempt 2's earlier queued snapshot.

- The Jobs API marks all 12 rows `run_attempt: 3`, but timestamps are not consistent with a fresh 12-job execution: nine successful jobs have `started_at`/`completed_at` before the run's `04:45:34Z` start; the axe row starts at `04:38:24Z`, also before it; Native iOS and WebKit have later timestamps. The run/job conclusions are direct API fields, but they do not establish that all 12 jobs reran in attempt 3.
- The exact-head `ios-safari` receipt (`144833400298`) decodes on `5765eed` and reports a SafariDriver timeout in `waitForStableNativeTarget()` during `/`. The preserved page state is width `402`, scrollY `0`, menu collapsed. One failed-state screenshot is embedded in the Checks API payload; it decodes as a valid `1206×2622` PNG (SHA-256 `a38f59be…502ac87a`). It was not visually reviewed and is not a route pass.
- The separate `ios-gesture` receipt (`144833555556`) fails while fetching the native menu route-marker baseline for `http://127.0.0.1:3213/films`, with `ECONNRESET`. Its phase is still baseline fetching; no `xcodebuild` field, gesture action, menu navigation, or screenshot is present. XCTest execution is therefore not established for this attempt. These are two observed transport symptoms, not a demonstrated product defect or proven runner root cause.
- Checks API receipts were decoded and integrity-checked for axe (`144826104502`: 93 records, 0 violations, 87 incomplete/review items) and WebKit (`144835288596`: 55 records, 0 summary failures/violations, 29 incomplete). Their jobs passed in attempt 3; incomplete/review records remain distinct from violations. This later WebKit pass does not explain the earlier `254 !== 255` assertion or establish its cause.
- Artifact metadata lists 14 non-expired archives, including new axe, actual-iOS and WebKit artifacts. No ZIP was downloaded or inspected. The full attempt-3 fields, receipt hashes, image metadata and chronology warning are in `5765eed-w35-exact-head-ci-evidence.json` under `attempt3Readback`.

W35 attempt 3 remains a **failed run** on `5765eed`; do not recast it as green because axe and WebKit completed successfully. No product source, workflow, or PR-head change is part of this attempt.

---

## 20. W36 exact-head review on current `#160` HEAD `9c63e19e9ae6032e2510c762e6d74f5d97593f78`

The PR remains OPEN at `9c63e19e9ae6032e2510c762e6d74f5d97593f78`. GitHub's compare API shows one commit after `5765eed`, changing only `docs/supermax/ACCEPTANCE-MATRIX.md` (+14 lines); no product source or CI workflow changed. W36 is a new exact-head readback, not a transfer of W35's attempt-3 result.

### 20.1 Run result

CI run `47271750656` (run 1006, attempt 1) is pinned to exact head `9c63e19` and completed **failure: 12 jobs, 11 success, 1 failure**. Native iOS Safari (`144835761359`, step 9) is the sole failed job. Axe, app-shell, macOS/Windows Actual AT, Chromium/Firefox/WebKit rendered contrast, Swift CodeQL and Full CodeQL Actions/JavaScript/Python passed. Separate dynamic analysis (`47271744816`) and Gitleaks (`47271750643`) also passed; they are not part of the 12-job run.

### 20.2 Native iOS: six passive route/screenshot observations; independent XCUITest timed out

- The direct `ios-safari` Checks API receipt (`144860193301`, plus two continuation checks) is pinned to `9c63e19`. Its manifest/chunks/base64/byte count/SHA-256/gzip/revision were verified. It reports an iPhone 17 Pro / iOS 26.5 Simulator, not physical hardware.
- The payload contains four passive Safari layout/menu-hit-test records (`/`, `/films`, the FULL article route and `/making`). Each records `ready`, document/font readiness, and menu hit containment as true; viewport `402×714`, scroll width `402`, `lang="ru"`, one `main h1`, and a collapsed, inert, hidden menu. The scene-support summary is also ready/hittable at `scrollLeft=0`.
- Six PNGs are embedded in that Checks API payload and were independently decoded and hashed (`1206×2622` each). They are partial, no-input observations; their pixel contents were not visually reviewed. The pre-input FULL spoiler-target record has `scrollY=0`, `rect.top=58559.21875`, and `hitContained=false`; the checked-in flow records this before the independent XCUITest and does not assert it at that stage. This raw off-screen observation is not promoted into a product finding or a native pass.
- The separate gesture receipt (`144860658703`) records initial navigation complete and one passive `menu-ready` event, but **zero menu navigations/actions/screenshots**. The bounded `xcodebuild test` ended at `660,000 ms` with `code:null`, `SIGTERM`, `timedOut:true`; the tail reaches `Running tests…` then `** BUILD INTERRUPTED **`, with none of the searched XCTest case/session markers. `xcresulttool` could not read/export the result because `Info.plist` was absent. Thus the native test case and gestures have no completed verdict.
- The failed-step annotation is the XCUITest timeout. The same payload separately records `spawnSync xcrun ETIMEDOUT` in `safariTerminate`; this is preserved as a distinct diagnostic, not asserted as the cause of the failed test. Native iOS remains **failed**, and no product or runner root cause is established.

### 20.3 Other exact-head receipts and gate caveats

- The decoded macOS VoiceOver receipt (`144839621692`) records 57 actions, 460,494 ms, and zero failures/violations/incomplete; four embedded PNGs were decoded (`960×681`). Windows NVDA (`144836706092`) records 31 actions, 39,332 ms, and zero failures/violations/incomplete; its four PNGs were also decoded and hashed. Screenshot metadata and hashes are in `9c63e19e-w36-exact-head-ci-evidence.json`; images were not visually reviewed.
- Axe passed with 93 records across Chromium/Firefox/WebKit, zero violations and 87 incomplete/review items. Each rendered-contrast engine passed with 55 records, zero summary failures/violations and 29 incomplete records. Incomplete/review results are not recast as violations or as evidence of a root cause.
- All four full CodeQL receipts were decoded on `9c63e19`; their summaries report zero findings and zero problematic notifications. `app-shell` passed steps 18 and 20, but `DMR_COLD_ANCHOR_DEFECT="#167"` remains configured. The `browser-audit` artifact is listed but its ZIP was not read, so whether `knownDefects` records an exercised exception remains unknown; the gate is not evidence that the cold-anchor behavior was fixed.
- The successful `native-historical` check on this head names source revision `5765eed`, so it is excluded from W36's Native iOS verdict. Actions metadata lists 13 non-expired artifacts; none of their ZIPs was downloaded. The PNGs described above were decoded from Checks API payloads; no artifact archive was inspected.

The PR's new `ACCEPTANCE-MATRIX.md` prose interprets a WebKit pass as evidence of tool-path instability rather than a WCAG issue, and the two W35 Native iOS symptoms as making that job a “non-measurer.” The direct records establish the pass and the observed error signatures, but **do not establish either causal conclusion**. Keep the exact job verdicts and the evidence-source distinction; do not replace the failed Native iOS result with a claim of infrastructure root cause or product clearance.

The W36 readback and receipts are preserved in `9c63e19e-w36-exact-head-ci-evidence.json`. No product-source, workflow, dispatch, merge, or deployment change was made by this VERNIER review.
