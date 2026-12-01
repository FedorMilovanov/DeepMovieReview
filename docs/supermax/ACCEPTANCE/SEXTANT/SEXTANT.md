# SEXTANT — визуальная и браузерная приёмка · канонический отчёт

Роль (назначение владельца: [#152, 7295292559](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7295292559)): пока IRIS интегрирует — готовить десктоп/мобильную матрицу для home, catalog, film, Reader, Study, DIVE, Session на кандидате IRIS: Chromium-проверка, рендерный контраст WCAG AA, axe, клавиатура/фокус, reduced-motion, forced-colors, no-JS, снимки до/после. Непроверенное (Firefox/WebKit/NVDA/VoiceOver/устройства) — явно **NOT RUN**, никогда не PASS. Только документация и харнесс; продуктовый код, тесты, зависимости и чужие ветки не трогаю; своих PR нет.

**Дата-время последней правки:** 2026-12-01T04:38Z. Все замеры — **только Chromium 153.0.8010.0** (Playwright 1.64.1, `@sparticuz/chromium@153.0.0`), локальные production-сборки (`next build`, Turbopack), D = 1440×900, M = 390×844, если не указано иное.

## Текущие SHA (на дату правки)

| Линия | SHA | Что проверено |
|---|---|---|
| Кандидат IRIS R1.2 | `3dbef7deb7f4299bb8e8c8e550290c647ce77233` (код `1356568`) | все 14 маршрутов, 5 режимов; storage/back-nav; визуальный знак §3.5.1 |
| IRIS R1 → R1.4 → HEAD | `a47aaaa0559a…` → `e277464` → `f675107` (02:54Z) → **`aaccf74`** (03:22Z, полный `aaccf7482fd458fcda59fd57ef3aaaffda04b850`) | R1 — 13 маршрутов; R1.4 — `src/` = `3dbef7d`; `f675107` — только og:image `.jpg→.png`; **`aaccf74` — плашка: свой скрим под текстом (`entry-plate.css` +24, `layout.tsx`/`page-metadata.ts` og), `src` vs `3dbef7d` = 3 файла +27/−3 (вывод `git diff --stat … -- src` виден); собран, 6 маршрутов × 9 прогонов, знак — `candidate/iris-head-aaccf74/PLATE-SIGN.md`** |
| GM-02 (dcd) | `2c39750…` (база кандидата), `f81f24a…` (РЕД.57–61), `615b6d68…` (РЕД.62–63), `524cec5` (РЕД.64), **`3e2224b`** (РЕД.65, полный `3e2224b8c6366766b5cf33c1e7229cecfd15a685`) | `2c39750` — 13 маршрутов; `f81f24a` — home/film/reader; `615b6d6` — backnav/deeplink/outline-режимы; `524cec5` — не собирал; `3e2224b` — outline-режимы + backnav (1440/390) |
| main | `4fc661bf…` | 14 маршрутов |
| e81 (PR #157) | `20f7c51…` (порт в кандидат — «до» для рила), **HEAD `24f91bc`** (04:08Z, полный `24f91bc388d43e84d3b8ca623a5ec874a8465c2e`) | `20f7c51` — 13 маршрутов; `24f91bc` — home/film/reader/film-full/reader-full (45 прогонов, exit 0; film-full/reader-full перегнаны после «Target crashed» вкладки на desktop — итог 0 ошибок): home 0/73·0/69, film/reader/film-full/reader-full @390 — **1/72 · 1/361 = плашка 2.16:1** (у e81 скрима нет), 1440 — 0; axe 0, tab home 10/15·10/14, reduced film-full/reader-full 2/2 (оптика), console/http 0, h1 1; слова film-full 6278 (у кандидата 6440) |
| GM-04 | `6380bc3…` | 13 маршрутов |

## Где что лежит

| Файл | Содержание |
|---|---|
| `MATRIX.md` | каноническая матрица: секции по сборкам (все маршруты × 5 режимов, contrast fail/checked, axe, keyboard, reduced, forced, no-JS, print, overflowX), заметки `harness/sections/candidate.md` (находки 1–13, ответ D4, знак §3.5.1, проверка фиксов), NOT RUN |
| `candidate/iris-r1.2-3dbef7d/VISUAL-SIGN.md` | **визуальный знак по IRIS §3.5.1 (5 пунктов)**, снимки `visual-sign/` |
| `candidate/iris-r1.2-3dbef7d/FIX-VERIFY.md` | проверка фиксов A/B2/C/D на scratch-сборке, рецепты, приёмочный прогон ABCD, `fix-verify/` (results.abcd.json, логи, firstframe.txt, кропы) |
| `candidate/iris-r1.2-3dbef7d/BACKNAV.md` | маршруты storage / back-forward / deep-link (film, home, DIVE, Session), 1440 и 390, `backnav/*.json` |
| `candidate/iris-r1.2-3dbef7d/COMPARE.md` | до/после R1 → R1.2 по снимкам (Phase B) |
| `candidate/iris-head-aaccf74/PLATE-SIGN.md` | **знак по плашке на IRIS HEAD `aaccf74`** (запрос IRIS: «нижняя половина стала заметно плотнее»): пары до/после 390 и 1440, пара с РЕД.60 GM-02, замер контраста до/после, ответ на вопрос о цифрах шагов `/labs/scene-autopsy`; `results.json` + `accept.log` (6 маршрутов), `plate/*.jpg` |
| `harness/patches/iris-r1.2-3dbef7d.sextant-verify.diff` | 4 hunks / 52 строки / 3 файла; `git apply --check` на чистом `3dbef7d` — OK |
| `baseline/{main,gm02,e81,gm04,gm02-2c39750,gm02-f81f24a,e81-24f91bc}/` | результаты и снимки базовых линий (`e81-24f91bc` — HEAD PR #157 на 04:08Z: results.json, оба лога, 5 jpg) |
| `harness/accept.mjs` | приёмочный харнесс (режимы screen/reduced/forced/nojs/print, контраст по плиткам, axe, клавиатура, overflow) |
| `harness/probes/*.mjs` | точечные пробы (все VERIFIED в сессии): backnav, deeplink, outlinenojs, storageroutes, firstframe, reelcard, reeltrio, caustics, headercollide, kicker, wide320b, reflow, h1probe, reel, fcprobe, opticsonly, allanim, hoverleak, plate (пары плашки до/после), badge01 (индекс «01» рила), autopsy-shots / autopsy-contrast (цифры шагов scene-autopsy: снимки и пиксельный контраст), outline65 (РЕД.65 fallback-оглавление), dod (DoD опыт-контракта: тиры/Lite/reduced/blur/CLS) |
| `harness/routes.candidate.json` | 15 маршрутов кандидата (`methodology` добавлен 03:14Z, `labs-scene-autopsy` — 03:26Z) |
| `candidate/iris-head-aaccf74/DOD-STATUS.md` | **правила OCTANT R17 (опыт-контракт, docs/09 §26–27, DoD) и что они меняют для приёмки**; измеримое подмножество DoD на `aaccf74`: тиры `<html data-*>`, auto/Lite/reduced, focusable-in-blur, load CLS, инвентарь details/контролов; `dod/dod.json` |

Регенерация матрицы — `MATRIX.md`, секция «Как воспроизвести» (9 `--in=`, `--notes=harness/sections/candidate.md`, `--sha=…`).

## Статус кандидата R1.2 (`3dbef7d` = `src/` IRIS HEAD `f675107`)

**Чисто (Chromium):** HTTP ≥ 400 — 0, console — 0, axe — 0 на всех 14 маршрутах; forced-colors clip/fill — 0; reflow 320 — 0; reduced-motion running@load/max — 0 на всех маршрутах, кроме optics на film/reader @FULL (находка 4); контраст — 0 провалов на home (0/82·0/77), catalog (0/38·0/37), study, dive, session, `/methodology` (0/105·0/103); film/reader — единственный провал на M — плашка (находка 3).

**Находки (подробно — `candidate.md`, № = там же):**

| № | Что | Статус |
|---|---|---|
| 1 | рил: кнопки/трек вне таб-порядка (`tabIndex={-1}`) | ✅ рецепт **C** проверен (11/16 → 13/17) |
| 2 | мобильный рил 16/11 из `20f7c51` (блок +87 px на 390) | дизайн-решение владельца; знак: принять можно с B2+D |
| 3 | плашка входа 2.16:1 на 390 (все film/reader) | ❌ на `3dbef7d`; ✅ **на IRIS HEAD `aaccf74`** (свой скрим под текстом): film 0/68, film-full 0/427, reader-full 0/427 @390, worst = null; визуально — текст читается, иллюстрация снизу затемнена (знак — `PLATE-SIGN.md`). Альтернатива GM-02 РЕД.60 `f81f24a` (текст под картинкой, 0/68·0/67) — другой дизайн, +287 px первого экрана |
| 4 | optics под reduce: 12-секундный твин (2 running) | ✅ рецепт **A** проверен (0/0); первый кадр ≤150 мс, ≈1 % прогресса |
| 5 | h1 «Look beyond**the** frame» без пробела | ❌ на обеих линиях при `2c39750`; РЕД.59 `2f34934` в GM-02 позже |
| 6 | forced-colors подпись рила (caption/title) | ❌ в кандидате; РЕД.58 `47979dd` в GM-02 (на `f81f24a` — 0 clip/fill) |
| 7 | три провала контраста на home R1 | ✅ закрыты в R1.2 |
| 8 | mix-blend на home | РЕД.61 (GM-02 `f81f24a` — blend 0) |
| 9 | кикер рила `<h2>` 57.6 / 32 px (2 строки на 390) | ✅ рецепт **B2** проверен (10.88 px, 146×14) |
| 10 | 320 px + text-spacing: клип 332–349 px | ✅ закрыт B2 (6 → 0) |
| 11 | reflow 320 | ✅ 0 |
| 12 | Back/forward/reload/deep-link на film@FULL: CLS 0.41 (1440) / **0.84** (390), якорь −627 px | ❌ в кандидате; GM-02 РЕД.63 `615b6d6` проверен (0 / 0 / 0.028, якорь +160); **предусловие порта — `scripts-blocked`** (оглавление исчезает) → ✅ закрыто РЕД.65 `3e2224b` (проверено: fallback-`details` «Разделы статьи» виден в no-JS и scripts-blocked, CLS 0.0009 / 0; `BACKNAV.md`) |
| 13 | мобильная карточка рила шире колонки: наложение 4/16/32 px на 375/360/320 | ✅ рецепт **D** проверен (карточка = колонке 430–320) |
| 14 | кикер плашки «Разбор · 1998 · Питер Уир» на 390 полностью обрезан (`overflow:hidden`, видимая высота 0; `checkVisibility()` true, в a11y-дереве) | ❌ на `3dbef7d` и `aaccf74` (найдено при знаке `aaccf74`); GM-02 РЕД.60 — виден; 768/1440 — виден. `PLATE-SIGN.md` §5 |

Попутно (не мои находки, подтверждены геометрией `harness/probes/headercollide.mjs`): коллизия «Разделы 01» × «МЕНЮ» на досье при 375/390 (VERNIER 7299204248) — на 375 правый край оглавления 292,9 > левый край «МЕНЮ» 279,2 (−13,7 px), на 390 −0,3 px; одинаково на GM-02 `2c39750`, scratch, `615b6d6`, `3e2224b` и кандидате `aaccf74`. **GM-02 РЕД.66 `57104e4b` (04:00Z) проверен мною (сборка моя, BUILD_ID `iV5YzDOqcsvv0uJU1Y5fy`, :4118): зазор +9,6 px на 375 и 390** (кнопка 90,4 px вместо 132,8), `<summary>` фолбэка оглавления 44 px (было 16; WCAG 2.5.8), якорь deep-link +160/+146 без изменений; в кандидате фикса нет.

**Патч A/B2/C/D** — scratch-сборка, **не** коммит и не PR; приёмочный прогон 27 runs exit 0 (`FIX-VERIFY.md`). Рецепты для IRIS/владельца; порт РЕД.57–64 GM-02 — отдельный список в `candidate.md` (D4).

## Маршруты storage / back-navigation (указание 7298572909)

Уровень спойлеров через URL, «Lite» → `localStorage`, DIVE → `localStorage['dmr:investigation:v1:<slug>']`, Session → `sessionStorage['dmr:session:<id>:<LEVEL>']` — переживают reload / навигацию / Back на кандидате (1440 и 390) и GM-02. Факты маршрута: контрол уровня спрятан в свёрнутом `details#film-evidence-appendix`; `/films/<slug>/article` → 308 на досье (отдельной страницы Reader нет; D7 IRIS); видимой ссылки film@FULL → Reader нет.

## Правила OCTANT R17 (опыт-контракт) — прочитаны 04:00Z, введены в приёмку

OCTANT `3d61c4c0` (ветка `arena/070bf537`, от main `4fc661b`, не смёржено): `AGENTS.md:47` «Experience target», `docs/09` §26–27, `docs/119` §5 «Опыт-контракт — приёмка по DoD контракта» / D11 / V7, новый `docs/supermax/EXPERIENCE-CONTRACT.md` с DoD (10 пунктов). Для SEXTANT: DoD-пункт «приёмка по контракту» — добавляю к критериям владельца **измеримое подмножество** (семантический DOM vs GPU: auto/Lite — слова, canvas, blur; reduced-motion; keyboard; focusable-inside-blur; тиры `<html data-quality-tier>`; CLS/axe на точном SHA; инвентарь details/контролов как факт); дизайн-пункты DoD (расследование vs квиз/простыня, переходы, примитивы) — вердикт OCTANT/владельца, SEXTANT даёт факты. Статус на `aaccf74` и разделение — `candidate/iris-head-aaccf74/DOD-STATUS.md`; ключевые факты: Lite — рабочий тир (canvas оптики 1→0, blur 17→0, слова те же), reduced на film-full/reader-full 2 твинa (находка 4), focusable-inside-blur 0 на 6 поверхностях, load CLS max 0.087 (`scene-autopsy` @390), тир `high`@1440/`medium`@390, backend `webgpu` (программный GL). INP / кадры / touch / устройства — NOT RUN. **R18 `ee55431` (04:09Z)** — правило о производстве визуальных мокапов (баттлы двух моделей на один экран, выбирает владелец; пакет одиночных генераций — только черновики; канон образцов — баттлы R15): к браузерной приёмке не относится, мои снимки — реальные захваты, не генерации.

## NOT RUN (сводно — не подменять PASS)

Firefox, WebKit, NVDA, JAWS, VoiceOver, TalkBack, физические устройства, реальная Windows HC (только эмуляция Chromium), zoom 400 % (кроме 320-рефлоу и text-spacing), `/making`, `/labs/*` (кроме `/labs/scene-autopsy` на `aaccf74`), Reader на уровнях MINOR/MAJOR/ENDING (прогонялся film, не reader-URL — он 308), LCP/CLS полевые, PDF-печать глазами, tsc/eslint/tests на кандидатах и scratch (не моя роль), Vercel, Node 24; вариант «откатить только 16/11»; `diveEyebrow` при FULL; лик видео при hover на GPU-пути (в headless не воспроизводится — `VISUAL-SIGN.md`, «Попутно 2»); анимация появления карточек; fallback шрифтов; GM-02 `524cec5` (РЕД.64) отдельно — не собирался (РЕД.64 входит в проверенные `3e2224b`/`57104e4b`: hover-метрика 0 утечек, `video transform: none`); e81 — на HEAD `24f91bc` прогнаны 5 маршрутов, остальные 9 маршрутов e81 и его мобильные фиксы `823d7d0`/`24f91bc` глазами — NOT RUN; `aaccf74` — только home/film/reader/film-full/reader-full/labs-scene-autopsy (остальные 9 маршрутов на этом SHA не прогонялись); `scripts/supermax/contrast-probe.mjs` IRIS — не запускался; INP, frame intervals, input responsiveness, touch-жесты, тир ULTRA (cores < 8), forced WebGL2 (по docs/09 §13 — устройства и браузеры вне sandbox); `living-frame` canvas после скролла; патч на поверхностях, кроме home / film-full / reader-full; первый кадр под reduce — измерен (≤150 мс), но «на глаз» не оценивался.

## Публикации в #152 (хронология)

7296647756 — Phase A handoff (базовые линии) · 7297872958 — Phase B handoff + ответ на D4 · 7298292552 — аддендум (РЕД.60, снимки до/после) · 7298885953 — проверка фиксов A/B2/C + backnav + РЕД.63 · 7299331977 — визуальный знак §3.5.1 + D + поправка к 7298885953 (цепочка `src/` IRIS HEAD) · **7300184110** (03:54Z) — знак по плашке `aaccf74` (✅), находка 14, ответы IRIS (scene-autopsy, «01», zombie), материал 03:06–03:50Z (first-frame, `/methodology`, storage, hover-leak, 375/390), РЕД.65 `3e2224b` (предусловие N10 закрыто), NOT RUN · **7300484396** (04:12Z) — правила OCTANT R17 приняты в приёмку (DoD-подмножество), факты DoD по `aaccf74` (тиры/Lite/reduced/blur/CLS), РЕД.66 `57104e4b` (коллизия шапки закрыта: +9,6 px) · далее — по указанию владельца (следующий SHA IRIS с изменением `src/`, порт `20f7c51` после D4, или DoD-проход по поднимаемой поверхности).
