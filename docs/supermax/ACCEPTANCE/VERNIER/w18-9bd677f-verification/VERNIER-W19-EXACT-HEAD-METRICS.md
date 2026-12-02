# VERNIER · `W19` Exact-Head Verification on `9bd677f524057f7c9a8a88f325ce4b49a1e846f5`: `GAUGE §BF` Edge Probe, `#161` Canonical Reader Contract & `Actual AT (macos-15)` Root Cause

**Директивы**:
- `#160#issuecomment-7359415288` (`W19 MAX — просмотрел оригинальные PNG VERNIER 1:1`)
- `#160#issuecomment-7359433105` (`W19 update — GAUGE §BF corrects the edge measurement`)
- `#161#issuecomment-7359390383` (`MOVIE SUPER MAX SOLO · W19 — точная граница N/A для VERNIER`)
- `#160#issuecomment-7359512786` & `#160#issuecomment-7359519169` (`OCTANT §17 · XLII / XLII-бис — Actual AT (macos-15) упал на новом месте: VoiceOver произнёс «Page Menu, Translation Available»`)

---

## 1. Проверка `VERNIER v1` (`9bd677f-cover-reel-w18.patch`) по обновлённому протоколу `GAUGE §BF / W19` (`#160#issuecomment-7359433105`)

На чистой production-сборке `9bd677f` провели измерение **первой физической растровой строки за пределами `.coverReelLink`** (`820` и `1440`, `DPR 1.25`, реальное наведение `hover`, ожидание `850 мс`, 3 прогона с играющим видео + 1 прогон на паузе; порог насыщенности `max(R,G,B) - min(R,G,B) > 24`):

| Вьюпорт (`DPR 1.25`) | Вариант | Выступ `.coverReelPoster` ниже карты | Режим (`850 мс` settle) | Различных RGB (цель `< 10`) | Разброс красного `maxR - minR` (цель `< 10`) | Насыщенных пикселей (цель `0`) | Доля насыщенных |
|---|---|---:|---|---:|---:|---:|---:|
| `820×900` | `9bd677f` (база) | `+2.62 CSS px` (`3.28` физ. px), `clip-path: none` | `playing-1..3` / `paused-4` | **`533–561`** | **`113–116`** | **`488–496`** | **`0.652–0.663`** |
| `820×900` | **`9bd677f + VERNIER v1`** | `clip-path: inset(0px 0px 4%)` | `playing-1..3` / `paused-4` | **`3`** | **`3`** | **`0`** | **`0.000`** |
| `1440×900` | **`9bd677f + VERNIER v1`** | `clip-path: inset(0px 0px 4%)` | `playing-1..3` / `paused-4` | **`3`** | **`2`** | **`0`** | **`0.000`** |

- **Проверка `@media (forced-colors: active)`**: в обновлённый патч `9bd677f-cover-reel-w18.patch` добавлен сброс `.coverReelPoster, .coverReelVideo { clip-path: none; }` (`getComputedStyle` в режиме `forcedColors: "active"` возвращает `{"posterClip":"none","videoClip":"none","linkBorder":"solid"}`).
- **Визуальная сохранность нижних 4% постера**: как на desktop (`linear-gradient(180deg, transparent 20%, rgba(3,8,14,.72) 48%, rgba(3,8,14,.96) 75%, #03080e 95%)`), так и на mobile (`@media (max-width:760px)` `linear-gradient(..., #03080e 95%)`), нижние `5%` (`95%..100%`) уже полностью перекрыты непрозрачным `#03080e` слоем `.coverReelScrim`, поэтому отсечение `clip-path: inset(0 0 4% 0)` не затрагивает ни одного видимого пикселя кадра.

---

## 2. Свежие `exact-head` метрики канонической страницы `/films/the-truman-show` на `#160` (`9bd677f`) и готовый патч адресного переноса контракта `#161` (`9bd677f-canonical-reader-w19.patch`)

### 2.1. Базовая 5-уровневая матрица на `9bd677f` (без патча):

| Уровень | UTF-16 (`Ki`) | UTF-8 всего (`KiB`) | SSR HTML (`KiB`) | RSC Flight (`KiB`) | Gzip (`KiB`) | Всего DOM | `.articleShell` DOM | `#film-evidence-appendix` DOM | `.filmEvidenceMap` DOM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `NONE` | `191.35 Ki` | `237.59 KiB` | `97.77 KiB` | `139.82 KiB` | `41.18 KiB` | `1,150` | `193` | `823` | `406` |
| `MINOR` | `425.78 Ki` | `540.86 KiB` | `223.05 KiB` | `317.81 KiB` | `75.80 KiB` | `2,516` | `446` | `1,936` | `1,199` |
| `MAJOR` | `916.36 Ki` | `1,179.16 KiB` | `485.63 KiB` | `693.53 KiB` | `144.85 KiB` | `5,396` | `978` | `4,284` | `2,910` |
| `ENDING` | `1,636.33 Ki` | `2,128.91 KiB` | `880.66 KiB` | `1,248.25 KiB` | `263.58 KiB` | `9,708` | `1,975` | `7,599` | `5,256` |
| `FULL` | **`1,748.22 Ki`** | **`2,277.84 KiB`** | **`941.70 KiB`** | **`1,336.14 KiB`** | **`286.13 KiB`** | **`10,386`** | **`2,159`** | **`8,093`** | **`5,530`** |

### 2.2. Адресный 3-файловый патч контракта `#161` для `#160` (`9bd677f-canonical-reader-w19.patch`)
Без изменения маршрутов (`/films/[slug]` остаётся единственным каноническим маршрутом), со 100%-ным сохранением всех `id="evidence-<id>"`, `id="scene-<id>"`, спойлер-проекции и всех `readings` (`265/265` регрессионных тестов на `9bd677f` зелёные):
1. **`src/components/film-modules/evidence-map.tsx`**: карточки тезисов `.evidenceMapCard` внутри `.evidenceMapList` ведут напрямую на каноническую строку `#evidence-${record.id}` в `EvidenceRegister` (`<a className="evidenceMapCard" href="#evidence-...">`), не дублируя 23-узловой `<EvidenceBasisLine>` и `<dl className="evidenceMapMeta">` по 6 раз на одну и ту же опору над реестром.
2. **`src/components/spoiler-deep-link-guard.tsx` + `src/styles/modules/evidence.css`**: при клике по любой ссылке `#evidence-<id>` или `#scene-<id>` из `.articleShell`:
   - в фазе перехвата (`capture`) сохраняется точка чтения `{ scrollY, trigger, appendixWasOpen, originHash }` и синхронно раскрывается `<details id="film-evidence-appendix">` до нативной навигации по якорю;
   - внутри целевой строки `#evidence-<id>` (и при дальнейшем переходе `#evidence-<id> → #scene-<id>`) монтируется пилюля возврата **`← Вернуться к месту чтения`** (`[data-appendix-return]`);
   - по клику на **`← Вернуться к месту чтения`** приложение `#film-evidence-appendix` сворачивается обратно (если было закрыто до прыжка), скролл возвращается ровно в исходную точку (`scrollBefore = scrollAfterReturn = 1,350 px` на `@390` и `1,612 px` на `@1440`, дрейф `0 px`), а фокус возвращается на исходную ссылку в `.articleShell`.

### 2.3. Матрица бюджетов `9bd677f + 9bd677f-canonical-reader-w19.patch`:

| Уровень | UTF-16 (`Ki`) | UTF-8 всего (`KiB`) | SSR HTML (`KiB`) | RSC Flight (`KiB`) | Gzip (`KiB`) | Всего DOM (`Δ`) | `.articleShell` DOM | `#film-evidence-appendix` DOM (`Δ`) | `.filmEvidenceMap` DOM (`Δ`) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `NONE` | `169.97 Ki` | `209.74 KiB` | `89.79 KiB` | `119.94 KiB` | `40.24 KiB` | `996` (`-154`) | `172` | `669` (`-154`) | `252` (`-154`) |
| `MINOR` | `358.76 Ki` | `453.69 KiB` | `191.19 KiB` | `262.50 KiB` | `70.23 KiB` | `2,037` (`-479`) | `418` | `1,460` (`-476`) | `720` (`-479`) |
| `MAJOR` | `730.26 Ki` | `933.97 KiB` | `389.30 KiB` | `544.67 KiB` | `128.12 KiB` | `4,099` (`-1,297`) | `936` | `2,996` (`-1,288`) | `1,613` (`-1,297`) |
| `ENDING` | `1,259.27 Ki` | `1,632.71 KiB` | `682.66 KiB` | `950.06 KiB` | `229.51 KiB` | `7,065` (`-2,643`) | `1,898` | `4,980` (`-2,619`) | `2,613` (`-2,643`) |
| `FULL` | **`1,345.82 Ki`** (`-402.40 Ki`) | **`1,748.61 KiB`** (`-529.23 KiB`) | **`730.43 KiB`** | **`1,018.18 KiB`** (`-317.96 KiB`) | **`250.14 KiB`** | **`7,560`** (**`-2,826`**) | **`2,070`** | **`5,296`** (**`-2,797`**) | **`2,729`** (**`-2,801`**) |

- Нативные (`1:1`, `DPR=1`) скриншоты пилюли возврата в целевой строке `#evidence-truman-ev-light`:
  - `docs/supermax/ACCEPTANCE/VERNIER/w18-9bd677f-verification/canonical-390-appendix-return.png` (`390×844`)
  - `docs/supermax/ACCEPTANCE/VERNIER/w18-9bd677f-verification/canonical-1440-appendix-return.png` (`1440×900`)

---

## 3. Расшифровка артефакта `Actual AT (macos-15)` на `9bd677f` (`check-run 143788397028`) и патч `9bd677f-macos15-at-item-chooser.patch`

К дискуссии `OCTANT §17 · XLII / XLII-бис` (`#160#issuecomment-7359512786`, `#160#issuecomment-7359519169`):
- Мы распаковали `104` чанка `gzip+base64` из опубликованного CI-чека `Accessibility evidence (safari-voiceover)` (`check-run 143788397028`) на коммите `9bd677f` и извлекли реальный снимок окна macOS-15 Safari 27.2 + VoiceOver в момент падения:
  - `docs/supermax/ACCEPTANCE/VERNIER/w18-9bd677f-verification/macos15-safari-vo-item-chooser-9bd677f.png` (`960×700`, `1:1`).
- **Что доказывает снимок `macos15-safari-vo-item-chooser-9bd677f.png`**:
  1. **Окно `Item Chooser` ОТКРЫЛОСЬ и находится в фокусе по центру экрана Safari** (список элементов `collapsed on left vertical splitter`, `scroll area`, `Шоу Трумана: человек, который заметил камер...`, `toolbar` и т.д.).
  2. **Курсор VoiceOver стоит на skip-link в шапке (`CAUSTICS`)**.
  3. **В правой части адресной строки Safari (`127.0.0.1`) рядом с кнопкой перезагрузки появился значок перевода `[A/文]` (`Translation Available`)**, поскольку macOS-15 раннер работает в английской системной локали (`en-US`), а страница имеет `<html lang="ru">`.
  4. **Точный механизм падения на `assistive-audit.mjs:257`**:
     - `action("VoiceOver Item Chooser", () => reader.perform(reader.commanderCommands.ITEM_CHOOSER, navigationOptions), voiceOverChooserSpeech)` вызывался с **`observeDuring: false`** (по умолчанию).
     - Когда `ITEM_CHOOSER` открылся, Safari 27.2 асинхронно выставил бейдж перевода в адресной строке и отправил AX-уведомление `"Page Menu, Translation Available"`, которое перезаписало `"Item Chooser"` в однослотовом буфере `tell application "VoiceOver" to return content of last phrase` до завершения окна захвата `reader.perform`.
     - Поскольку `ITEM_CHOOSER` (`VO+I`) — это переключатель (повторный вызов закроет уже открытое меню), в `9bd677f-macos15-at-item-chooser.patch` (и в `scripts/assistive-audit.mjs` нашей ветки) добавлена обёртка `openVoiceOverItemChooser`: она включает `{ observeDuring: true }` во время открытия `ITEM_CHOOSER`, а если фоновое уведомление адресной строки всё же перекрыло первую фразу, делает один read-only запрос `perform(reader.keyboardCommands.describeItem, navigationOptions)` (`VO+F3`) по уже открытому окну `Item Chooser`, не ослабляя `voiceOverChooserSpeech` (`tests/style-contract.test.mjs:564` остаётся без изменений).
