# SUPER MAX · OCTANT · РАУНД 3

**Роль:** независимый аудитор/советник. Только документы. Ни строчки продуктового кода, тестов или зависимостей не изменено; интеграционных веток не создавал; чужие отчёты не правил.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119-SUPERMAX-CANONICAL-PLAN.md` (`7378c32`), `docs/supermax/CANDIDATES/OCTANT.md` (`5a1408b`), `docs/supermax/AUDITS/OCTANT-ROUND-2.md` (`31127a7`).

**Что закрыл раунд 3.** Два крупнейших неслитых слоя проверены *в источниках*, на точных SHA, рабочим Chromium:
- **GM-02 `42232aa` (РЕД.53)** — источник пакета **P3** (исследование кадра, `/study`).
- **ENG `d820fae` (`b698036e`)** — источник пакета **P4** (читательская вертикаль + сеансы), самый большой неслитый слой, без PR (N4).

**Главный вывод.** Оба источника **здоровы**. Вертикаль ENG дополнительно несёт исправления **трёх** дефектов кандидата (фокус глубокой ссылки, AXE-1, AXE-2). Два «падения» axe у GM-02 — **устаревший селектор аудита**, а не дефект доступности. Новое наблюдение **N10** (сдвиг якоря на 502 px) — **общее и предсуществующее**, не порождено слиянием и не специфично для ENG.

---

## 1. Объекты, среда, метод

| Объект | SHA | Сервер | Сборка/ось |
|---|---|---|---|
| Кандидат (REGE×MAX2) | `d51648b`×`a273cd0` | `:3111` | Next 16.4.5, preview-content **false** |
| PR #157 отдельно | `a273cd0` | `:3212` | CI-env |
| GM-02 источник | `42232aa` | `:3313` | CI-env, РЕД.53 |
| ENG источник | `d820fae` | `:3414` | CI-env |

**Среда браузера:** Chromium **153.0.8010.0** (`@sparticuz/chromium` 153.0.0 + `playwright` 1.64.1), headless, args ровно `['--no-sandbox','--disable-dev-shm-usage']`, библиотеки al2023 распакованы в `/tmp/arena-browser/libs/lib` (инструменты **вне** репозитория). Сборки: `DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`.

**Метод:** (а) родной гейт репозитория `scripts/accessibility-audit.mjs` с `CHROME_BIN`/`A11Y_BROWSERS=chromium`/`BASE_URL`; (б) целевые Playwright-пробы. Сырые JSON/PNG — в `docs/supermax/AUDITS/evidence/` (префикс `round3-`). Судьба axe-гейта: скрипт завершается с кодом 0 даже при провалах — вердикт выносится по строкам `FAIL` и `summary.json`, не по коду выхода.

**Оговорка среды.** Chromium ≠ WebKit/Firefox и ≠ физическое AT. Локальная сборка ≠ продакшн-приёмка (последний продакшн `4fc661b`, 06.11). Внешние ресурсы, заблокированные egress, заменялись точечно и это отмечено.

---

## 2. Кандидат `d51648b×a273cd0` — дополнительная батарея

Доказательство: `round3-candidate-battery.json`, `round3-candidate-forced-colors.png`, `round3-candidate-media-error.png`.

| Проверка | Результат | Факты |
|---|---|---|
| **forced-colors: active** | **PASS** | `forcedActive=true`; h1 видим, цвет `rgb(0,0,0)`; видимы боксы lenses/reel/header/proverbs; `videosPlaying=0`; `pageErrors=[]` |
| **Инъекция обрыва mp4** | **PASS** | 7 видео → `withPoster=7`, `visiblePosters=7`; `brokenLayout=false`; `heroImgFallback=true`; `pageErrors=[]` |
| **Клавиатурный путь** | **PASS** | outline: Enter→`aria-expanded=true`, Escape→`false`; appendix Enter→`open=true`; 10 ссылок спойлер-контрола |
| **Глубокая ссылка + назад** | **частично** | скролл и уровень PASS; **фокус остаётся `BODY`** — дефект (см. ниже) |

**Дефект фокуса (подтверждён).** `?spoilers=MAJOR#truman-article-method`: цель существует, скролл происходит (`scrollY=2059`), но `document.activeElement` = **BODY**. Причина установлена в исходниках: в кандидате **нет `src/components/hash-target.tsx` вообще**; `film-article-reading.tsx` импортирует только `readerInitialAnchorScript` (скролл-бутстрап), без переноса фокуса. Исправление приходит из ENG (§4, §6).

**Назад:** URL после `goBack` сохраняет `?spoilers=MAJOR` (`spoilerPreservedOnBack=true`).

**Честная правка пробы.** Первая пересъёмка дала `outlineOpens:"false"` — это **артефакт тайминга пробы**: кнопка `.readingOutlineTrigger` по контракту «скрыта до гидрации», а замена `networkidle→load` нажала Enter до гидрации. После ожидания видимости триггера (+1200 ms) — `outlineOpens:"true"`. `reading-outline.tsx` в кандидате и ENG **побайтово идентичен** (diff пуст); родной axe-гейт ENG тестирует эту кнопку и проходит. Дефекта здесь **нет**.

---

## 3. GM-02 `42232aa` — аудит источника P3

Доказательство: `round3-gm02-study.json`, `round3-gm02-study-gate.json`, `round3-gm02-keyboard.json`, `round3-gm02-axe-summary.json`, `round3-gm02-study-full.png`, `round3-gm02-study-gate.png`.

**Сборка:** OK; маршрут `/films/[slug]/study/[studyId]` присутствует.

**Исследование кадра `/study/kitchen`** («КУХНЯ: ОДНА СЦЕНА — ДВА ФИЛЬМА»):
- **NONE (гейт):** HTTP 200, 725 символов, `mentionsEnding=false` — финал не утекает; 3 ссылки на статью; переполнения нет.
- **FULL:** `gatePresent=false`; **5 битов**, bench=true, porthole=true, покрытие **«1 из 15 связок «момент × позиция»»**; 1 ссылка-опора + 2 ссылки на статью; 1 стоп-кадр; переполнения нет.
- Стоп-кадры gated правами (`filmStillsServable()`), как и положено.
- Мобильный 390: переполнения нет.

**Axe-гейт GM-02:** 28 сканов, **2 FAIL** — оба на главной (`chromium-1440-0 /` и `chromium-390-0 /`), `accessibility-audit.mjs:158`: «published film can be selected by keyboard».

**Это устаревший селектор, а не дефект доступности.** Доказательство (`round3-gm02-keyboard.json`): после РЕД.49 `#films a.filmRow` = **0**; карточка фильма — `.coverReelLink`, достижима с клавиатуры за **9 Tab** (`href=/films/the-truman-show`). Скрипт аудита GM-02 ещё ожидает старый `a.filmRow`; в `e81`/`a273cd0` эта проверка **уже исправлена** (`#films a` с guard). Маршруты фильма проходят.

**Косметика (P3/BRAND).** `<title>` исследования всё ещё несёт старый бренд: «Кухня: одна сцена — два фильма — Шоу Трумана · **Глубокие воды**» — переименование CAUSTICS не применено к метаданным study-маршрута.

**Вердикт:** источник **P3 здоров**. study-вертикаль работает, гейт спойлеров держит NONE, права на кадры соблюдены. Единственные «падения» — устаревший селектор аудита (уже исправлен в линии #157) и старый бренд в title.

---

## 4. ENG `d820fae` — аудит источника P4

Доказательство: `round3-eng-session.json`, `round3-eng-reader.json`, `round3-eng-axe-summary.json`, `round3-eng-session-full.png`, `round3-eng-session-gate-none.png`, `round3-eng-article-anchor.png`.

**Сборка:** OK; маршруты `/films/[slug]/session` и `/session/[sessionId]`. **Доменный набор: 200/200** (`node scripts/run-regression-tests.mjs`). **Axe-гейт: 31 скан, 0 FAIL.**

### 4.1 Сеанс — идея MAX2 жива

`truman-session-01`, **«Дверь, которой нет»** (глава 02, `minSpoilerLevel: MINOR`):
- **NONE:** гейт `#session-gate`, h1 «СЕАНС 01», 991 символ, `leaksEnding=false`; ссылка возврата `/films/the-truman-show` (уровень NONE = дефолт, сохраняется).
- **FULL:** пластина «Кадр 00:35:10 · дверь служебного лифта», 5 маркеров, **«Три свидетеля одного события»** (лицо Трумана / служебное помещение / человек в служебной рубашке / разъём / кабели), зоны «внутри/шов/площадка», моральный шарнир **«Кто платит за чужое неведение?»**, «Протокол сеанса»; 25 кнопок, 4 radio, 5 `aria-pressed`; переполнения нет (1440 и 390).

**Судьба идеи:** «Три свидетеля одного события» из MAX2 — **ЖИВА и функциональна** в ENG (категория A/B таксономии судеб идей). Сохранена, не потеряна.

### 4.2 Возврат из сеанса сохраняет уровень и главу

`round3-eng-reader.json`: все ссылки возврата = **`/films/the-truman-show?spoilers=full#truman-article-machine`** (уровень **и** якорь главы). В исходниках: гейт `backHref = withSpoilerQuery('/films/<slug>', spoilerLevel)`; порог `backHref = withSpoilerQuery('/films/<slug>#<articleAnchor>', raised ? required : spoilerLevel)` — подъём уровня видимый, не «переход в пустоту». Контракт возврата сеанса выполнен.

### 4.3 HashTarget — фокус-онли, ремонт глубокой ссылки и ручного скролла

`src/components/hash-target.tsx`: `element.focus({ preventScroll: true })`, без таймеров, без владения скроллом; слушает `hashchange`. `readerInitialAnchorScript` скроллит на `load`+`fonts.ready` и **отменяется первым `wheel`/`touchstart`/`pointerdown`/`keydown`** — читателя не тянет назад.

Эмпирически (`round3-eng-reader.json`):
- **Фокус:** `activeElement` = `<section id="truman-article-method" tabindex="-1">`, `targetIsFocused=true` — **исправляет** дефект кандидата (BODY).
- **Колесо после якоря:** `scrollY` 1291 → 2491, `snappedBack=false` — дефект ручного скролла (3780→wheel→таймеры→3780) **исправлен**.
- **Назад:** сохраняет `?spoilers=MAJOR#truman-article-method`.

### 4.4 ENG структурно снимает AXE-1 и AXE-2

- **AXE-1 (дубли ландмарок).** В ENG `SpoilerLevelControl` ровно **один** (`page.tsx:210`, в досье-приложении); `article-view.tsx` его **не** дублирует; хлебные крошки досье условны (`!filmPackage.article` → подавлены при наличии статьи). Axe appendix-open проходит. В кандидате — дубль (`article-view.tsx:470` + `page.tsx:178`).
- **AXE-2 (устаревший селектор вердикта).** Аудит ENG берёт **`#article-verdict .articleQualifications`** и проверяет `li` (строки 227/232) — исправленная версия. Кандидат берёт `.articleVerdictContext.first()` = `<dl>` (0 `li`).

**Вердикт:** источник **P4 здоров** и несёт ремонты фокуса, AXE-1, AXE-2. Но зелёный axe ENG получен на **его собственной композиции** и **не переносим** на слитый кандидат, пока union P4 не собран и не перегнан (§6, §8).

---

## 5. N10 — общий предсуществующий сдвиг якоря (CLS)

Доказательство: `round3-cls-compare.txt`.

| | `load` (t0) | осадка +2500 ms (t1) | сдвиг |
|---|---|---|---|
| Кандидат | top=160, focus=**BODY**, scrollY=2059 | top=**−342**, focus=BODY, scrollY=2059 | **502 px** |
| ENG | top=160, focus=BODY, scrollY=1291 | top=**−342**, focus=**SECTION**, scrollY=1291 | **502 px** |

**Факт:** на **обоих** объектах заголовок целевой секции после осадки оказывается на 342 px **выше** верхнего края вьюпорта при неизменном `scrollY` — контент над якорем сжимается на 502 px (вероятно font-swap/CLS; корень точно не изолирован).

**Атрибуция:** **общее, предсуществующее**; не порождено слиянием и не специфично для ENG. Фокус-онли ремонт ENG **намеренно не владеет скроллом** и потому CLS не лечит (и не должен — иначе вернулся бы дефект «тяги назад»). Читатель попадает в верную секцию с верным фокусом (ENG), но заголовок может оказаться чуть выше_fold.

**Статус:** отдельный тикет вёрстки/CLS (резерв места над якорями / `scroll-margin` / metric-override шрифтов), **не** часть P4 и **не** дефект HashTarget. Записан как **N10**.

---

## 6. Атрибуция и последствия для интеграции P4

| Дефект | Кандидат | ENG | Кто лечит |
|---|---|---|---|
| Фокус глубокой ссылки = BODY | нет `hash-target.tsx` | `HashTarget` focus-only | **P4** (ENG) |
| AXE-1 дубль ландмарок | `SpoilerLevelControl` ×2 + крошки ×2 | один контрол + условные крошки | **P4**, если взята композиция ENG |
| AXE-2 селектор вердикта | `.articleVerdictContext.first()` (dl, 0 li) | `.articleQualifications` + li | **P4**, если взят аудит ENG |
| N10 сдвиг 502 px | есть | есть | отдельный CLS-тикет, **не** P4 |

**Гарантированные конфликты слияния P4** (обе стороны правили):
- `film-article-reading.tsx`: ENG добавляет `HashTarget` + `sessionInvite`/`bondsInvite`; кандидат добавляет `FilmEntryPlate` + `listSceneStudies`/`sceneStudyEntry` (study-CTA). Нужен **union**, не выбор стороны.
- `article-view.tsx` (структура ландмарок), `page.tsx` (композиция + единственный `SpoilerLevelControl`), `scripts/accessibility-audit.mjs` (селектор вердикта + список маршрутов).

**Чего в ENG нет:** study-CTA GM-02, `ClaimLedgerNote` REGE, контентные правки статьи MAX2. Поэтому:
- Порядок **P3 → P4**: P3 вносит study-маршрут и данные сцен; P4 вносит сеансы + HashTarget; интегратор объединяет `film-article-reading.tsx`, чтобы были **и** study-CTA, **и** сеансы, **и** HashTarget.
- **Пересечение с N2:** приложение ENG содержит **досье** (таблица сцен/реестр опор), а не ledger REGE. Ledger REGE должен попасть **в поток статьи** (решение `7256944353`), а не в приложение-досье ENG.

**Следствие для плана:** взятие композиции ENG (`page.tsx` + `article-view.tsx`) и его селектора аудита при union P4 **снимает** фокус-дефект, AXE-1 и AXE-2 одним пакетом. Это делает P4 не просто «ещё слой», а носителем ремонтов кандидата.

---

## 7. Что НЕ проверено (честные пробелы)

- **Firefox / WebKit**, калибровка rendered-contrast, нативные iOS/VoiceOver/NVDA, mutation-replay, Lighthouse/INP/LCP, локальный ESLint, продакшн после деплоя.
- **Зелёный axe ENG — на его собственной композиции.** Он **не** доказывает зелёный гейт слитого кандидата; требуется пересборка union P4 и повторный родной гейт на точном SHA.
- **`minSpoilerLevel: MINOR` у сеанса:** гейт держит NONE, утечки финала не наблюдалось; редакционное соответствие порога главе — зона GM-03/владельца спойлеров (каноническая карта порогов не аудировалась).
- **Корень N10** (font-swap против reveal-блока) точно не изолирован — измерен сдвиг, не причина.
- Доменные наборы GM-02/ENG гонялись в их worktree; мутационный replay ENG (MAJOR-at-NONE) из handoff **не** воспроизводился в этом раунде.

---

## 8. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH          # Node 24.22.3
# worktree источников (ветки не трогать):
git worktree add --detach /tmp/wt-dcd origin/arena/dcd061ab-deepmoviereview   # 42232aa
git worktree add --detach /tmp/wt-eng origin/arena/b698036e-deepmoviereview   # d820fae
cd /tmp/wt-eng && npm ci --no-audit --no-fund
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true \
  DMR_SITE_URL=https://deepwaters.example.test npm run build
npx next start -p 3414 -H 0.0.0.0
node scripts/run-regression-tests.mjs                    # 200/200
# родной axe-гейт:
export LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}
CHROME_BIN=/tmp/arena-browser/chrome-wrapper.sh A11Y_BROWSERS=chromium \
  BASE_URL=http://127.0.0.1:3414 node scripts/accessibility-audit.mjs   # 31 скан, 0 FAIL
# целевые пробы (инструменты вне репо): /tmp/arena-browser/*.mjs
```

**Файлы доказательств (`docs/supermax/AUDITS/evidence/`):**
`round3-candidate-battery.json`, `round3-candidate-forced-colors.png`, `round3-candidate-media-error.png`, `round3-gm02-study.json`, `round3-gm02-study-gate.json`, `round3-gm02-keyboard.json`, `round3-gm02-axe-summary.json`, `round3-gm02-study-full.png`, `round3-gm02-study-gate.png`, `round3-eng-session.json`, `round3-eng-reader.json`, `round3-eng-axe-summary.json`, `round3-eng-session-full.png`, `round3-eng-session-gate-none.png`, `round3-eng-article-anchor.png`, `round3-cls-compare.txt`.

---

## 9. Рекомендации (приоритет)

1. **P3 (GM-02 study):** источник здоров → вносить study-маршрут + данные сцен; поправить бренд в `<title>`; устаревший селектор главной уже исправлен в линии #157 — брать аудит оттуда.
2. **P4 (ENG):** источник здоров → вносить сеансы + HashTarget; **union** `film-article-reading.tsx`; взять композицию ландмарок ENG и селектор аудита → одним пакетом снимаются фокус-дефект, AXE-1, AXE-2. Ledger REGE — в поток статьи (N2), не в приложение-досье.
3. **N10:** отдельный тикет вёрстки/CLS (резерв места над якорями / `scroll-margin` / metric-override), вне P4.
4. **Порядок релиза (без изменений к плану):** #156 первым → #157 (починить AXE-1/AXE-2/N8 до P2) → P2 (N2+N3, разбор 8 конфликтов) → P3 → P4 → P5–P9. После каждого пакета — родной гейт на точном интегрированном SHA.
5. **Не принимать локальный зелёный за продакшн-приёмку.** Финальная приёмка — на развёрнутом кандидате, в Firefox/WebKit и с физическим AT.

---

*OCTANT, раунд 3. Только документы. Точные SHA, сырые доказательства, честные пробелы. Никаких PASS для непроверенного; локальное ≠ продакшн; каждый дефект атрибутирован владельцу.*
