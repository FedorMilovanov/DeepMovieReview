# Реальные маршруты с storage и back/forward (указание владельца 7298572909 для SEXTANT: «storage/back-navigation»)

**Инструмент:** `harness/probes/backnav.mjs` (Chromium 153.0.8010.0, 1440×900, Playwright 1.64.1). Статус инструмента: **VERIFIED** в этой сессии (smoke-test на кандидате, затем 5 сборок; первый прогон выявил и исправил собственную ошибку пробы — `LayoutShiftAttribution.node` может быть Text-узлом; ошибка `TypeError…toLowerCase` была ошибкой пробы, не приложения, и в результаты не входит). CLS меряется `PerformanceObserver('layout-shift')` без `hadRecentInput`, инициализируется `addInitScript` до любой навигации. Сырые данные: `backnav/backnav-<label>.json` (шаги, URL, слова, `<details>`, scrollY, `navigation.type`, CLS, содержимое `localStorage`, console/pageerrors).

## Маршрут A — «уровень спойлеров → назад/вперёд»

Реальные действия: открыть `/films/the-truman-show` (NONE) → найти контрол уровня → выбрать «Полный разбор» → (перейти к Reader) → **Back** → **Forward** → шапка → главная → **Back**.

Факты маршрута (одинаковы на всех 5 сборках, если не указано):

- Контрол уровня — `nav[aria-label="Уровень спойлеров в досье"]` (GM-02: «Уровень спойлеров»), **спрятан внутри свернутого `<details id="film-evidence-appendix">`** («Приложение: сцены, источники и аналитическое досье») внизу страницы (y ≈ 8 100 px при NONE). Пользователь должен дойти до конца и открыть «Приложение», чтобы повысить уровень. Ссылки уровня — обычные `<a href>` с `?spoilers=…`; текущий отмечен `aria-current="page"` («Полный разбор» после перехода).
- На film@FULL **нет видимой ссылки на Reader с `spoilers=full`** (перебор видимых `<a href*="/article">`), и отдельной страницы Reader на этих линиях нет: `/films/the-truman-show/article` → **308** → `/films/the-truman-show` (curl, кандидат и GM-02). Поэтому в MATRIX.md строки «Reader» — это досье фильма после редиректа (одинаковые числа film/reader — не совпадение, а одна страница; колонка маршрута теперь показывает «→ … (редирект)»).
- Back → film@FULL: URL ✓, слова ✓, **scrollY восстановлен** (1800 → 1800) ✓, уровень в контроле ✓; Forward ✓; главная по шапке → Back → film@FULL ✓ (URL, слова).
- **CLS на Back = 0.4113** (обычная загрузка той же страницы — 0.0009): источник сдвига — `section.sectionShell` (+ `nav.siteNav`). На reload в глубокой прокрутке (y ≈ 45–47k) — **0.47**. Deep-link `?spoilers=full#truman-article-method`: **CLS 0.43, якорь уходит на −627 px** (цель выше окна) — ровно сценарий VERNIER N10 (7298304487 п. 1). Это одна и та же первопричина: SSR-оглавление `.sectionShell.articleOutline` в потоке схлопывается при гидратации (portal), когда страница уже восстановлена/прокручена.

### Тот же маршрут на 390×844 (`BACKNAV_VW=390 BACKNAV_VH=844`, `backnav/backnav-{iris-r12,gm02-615b6d6}-390.json`)

| Сборка | Back → film@FULL, CLS (scrollY) | reload deep-scroll, CLS | storage «Lite» |
|---|---|---|---|
| iris-r1.2 `3dbef7d` | **0.8435** (1800 ✓) | **0.8435** | ✓ (reload / главная / Back) |
| gm02 `615b6d6` (РЕД.63) | **0** (1800 ✓) | **0** | ✓ |

На мобильном сдвиг вдвое больше, чем на 1440 (0.41): no-JS-оглавление `.sectionShell.articleOutline` здесь 791 px — при гидратации схлопывается ещё больше потока. Forward / главная по шапке / Back → film@FULL — URL и текст восстанавливаются на обеих сборках.

## Маршрут B — «режим качества → storage → reload → навигация → Back»

- Контрол `details` с `summary «Качество / Авто»` (ExperienceControls) находится внизу страницы (в области приложения), не в шапке; опции: «АВТО», «LITE», «СИСТЕМНОЕ».
- Выбор «Lite» → `localStorage['dmr:experience-mode'] = 'lite'` ✓, `summary` → «Качество Lite» ✓; **reload** → сохраняется ✓; переход на главную → «Качество Lite» ✓; **Back** → film@FULL ✓. Утечек в другие ключи нет; проба ключ удаляет за собой.
- Единственный side-effect: после выбора режим не меняет раскладку film@FULL (слова +34 = текст открытой панели `<details>`), CLS 0.0009.

## Сравнение по сборкам

| Сборка | Back → film@FULL, CLS | reload deep-scroll, CLS | deep-link, CLS / якорь | storage «Lite» |
|---|---|---|---|---|
| iris-r1 `a47aaaa` (:4110) | **0.4113** | **0.4719** | — | ✓ |
| **iris-r1.2 `3dbef7d` (:4112)** | **0.4113** | **0.4719** | **0.4252 / −627 px** | ✓ |
| gm02 `2c39750` (:4111) — «до» | 0.4113 | 0.4713 | 0.4382 / −627 px | ✓ |
| gm02 `f81f24a` (:4113) — РЕД.57–61 | 0.4113 | 0.4713 | — | ✓ |
| **gm02 `615b6d6` (:4115) — РЕД.63** | **0.0009** ✅ | **0.0009** ✅ | **0.0281 / +160 px** ✅ | ✓ |

РЕД.63 (`615b6d6`, «stop the article outline collapsing deep-links on hydration (N10)») — 11 строк: `outline.css` прячет no-JS-оглавление `.sectionShell.articleOutline` из первого кадра, `<noscript>` в `layout.tsx` возвращает его при отключённом JS. Независимо подтверждено: закрывает и Back/reload-сдвиг, и deep-link. В кандидате (`a47aaaa`, `3dbef7d`) и в IRIS HEAD `7af99da` — отсутствует (`git merge-base --is-ancestor`); ещё один готовый порт-кандидат вместе с РЕД.57–61.

## Предусловие порта РЕД.63 — режим `scripts-blocked` (проба `harness/probes/outlinenojs.mjs`, VERIFIED)

Независимое воспроизведение находки VERNIER [7298739219](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7298739219) — те же числа. Маршрут `?spoilers=full#truman-article-method`, три режима × 1440/390, `nav.sectionShell.articleOutline` (сырой вывод — `backnav/outline-modes.txt`):

| Сборка | no-JS (`javaScriptEnabled:false`) | scripts-blocked (JS on, `.js` aborted) | JS |
|---|---|---|---|
| iris-r1.2 `3dbef7d`, GM-02 `2c39750`, scratch+patch | grid 787/791 px, якорь +160/+146 | **grid 787/791 px, якорь +160/+146** (fallback на месте) | absent (portal в шапку), триггер виден; **якорь −627/−645** |
| GM-02 `615b6d6` (РЕД.63) | grid 787/791 px (через `<noscript>`), якорь +160/+146 | **`display:none`, 0 px — оглавление исчезает и визуально, и из дерева доступности**; триггер не виден | absent, триггер виден; якорь +160/+146 ✅ |

Вывод: РЕД.63 «как есть» закрывает N10/Back-CLS, но ломает контракт `scripts/reader-regression.mjs` (JS включён, скрипты не загрузились → оглавление должно оставаться). Порту в кандидат должна предшествовать правка GM-02 (варианты — в 7298739219 п. 2). На кандидате этот режим не затронут — там fallback работает во всех трёх режимах.

### РЕД.65 `3e2224b` (GM-02, 03:29Z) — предусловие закрыто (проверено SEXTANT 03:52Z)

Сборка моя (`/tmp/wt/gm02-3e2224b`, BUILD_ID `qhfzXksyU15zXgqfBHEcg`, :4117; `git diff --stat 524cec5 3e2224b` = 5 файлов +87/−40: `reading-outline.tsx`, `outline.css`, `article-view.tsx`, `layout.tsx`, `scripts/study-evidence.mjs`). Проба `harness/probes/outline65.mjs` (порт внутри; старая `outlinenojs.mjs` на этом SHA даёт «absent» во всех режимах — она ищет прежний `nav.sectionShell.articleOutline`, а DOM изменился; это не находка):

| Режим | `3e2224b` | кандидат `aaccf74` (для сравнения) |
|---|---|---|
| no-JS | `details.sectionShell.articleOutlineFallback` «Разделы статьи», 28 px, свёрнут, y 45710 (1440) / 53331 (390) — **виден**; якорь +160 / +146 | `nav.sectionShell.articleOutline` grid 787/791 px; якорь +160 / +146 |
| scripts-blocked (`.js` aborted) | то же — **виден**; якорь +160 / +146 | grid 787/791 px; якорь +160 / +146 |
| JS | `nav.articleOutline.readingOutlinePanel` `display:none` (панель за триггером — дизайн РЕД.63, не оценивал); якорь **+160 / +146** | панель absent; **якорь −627 / −645** (N10) |

Backnav (`backnav.mjs`, `backnav/backnav-gm02-3e2224b-{1440,390}.json`): Back → film@FULL **CLS 0.0009 (1440) / 0 (390)**, Forward 0.0009/0, home→Back 0.0009/0, reload в глубокой прокрутке 0.038 / 0.0193, уровень/scrollY/Lite переживают все шаги — то же, что на `615b6d6` (0.0009 / 0 / 0.028). Вывод: порт N10 = РЕД.63 + РЕД.65 вместе, предусловие `scripts-blocked` выполнено.

### РЕД.66 `57104e4b` (GM-02, 04:00Z) — свернуто с РЕД.65 (проверено SEXTANT 04:12Z)

Сборка моя (BUILD_ID `iV5YzDOqcsvv0uJU1Y5fy`, :4118; `git diff --stat 3e2224b 57104e4b` = 2 файла +52/−5: `outline.css`, `study-evidence.mjs`). `outline65.mjs`: fallback-`details` «Разделы статьи» на месте в no-JS и scripts-blocked, `<summary>` **44 px** (на `3e2224b` было 16), блок 57 px, якорь deep-link +160 / +146 во всех режимах. `headercollide.mjs` (375/390): «Разделы 01» 90,4 px, зазор до «МЕНЮ» **+9,6 px** на обеих ширинах (на `3e2224b` и кандидате `aaccf74` — коллизия −13,7 / −0,3 px). CLS Back на `57104e4b` не гонял (NOT RUN; РЕД.65 — 0,0009 / 0).

## Маршруты C/D — DIVE (`localStorage`) и Session (`sessionStorage`), проба `harness/probes/storageroutes.mjs` (VERIFIED в сессии)

| Шаг | DIVE `/films/the-truman-show/dive?spoilers=full` | Session `/films/the-truman-show/session/truman-session-02?spoilers=full` |
|---|---|---|
| действие | «Зафиксировать исследование» | клик по зоне «1 Инструменты в руках» |
| запись | `localStorage['dmr:investigation:v1:the-truman-show']` = `{schemaVersion:1, filmSlug, acts{…}}` | `sessionStorage['dmr:session:truman-session-02:FULL']` = `{marked:['k-tools'], zones:{}, question:null}`; `aria-pressed false→true` |
| reload | ключ на месте | pressed=true, значение то же |
| главная → Back | ключ на месте, nav `back_forward` | pressed=true, значение то же |
| GM-02 `615b6d6` | так же | маршрута нет (404, 17 слов) — сравнивать не с чем |

Наблюдения (не дефекты): Session при уровне «без спойлеров» закрыт гейтом — 104 слова, кнопок нет; DIVE пишет `recordedSpoilerLevel: "NONE"` в сохранённое состояние, хотя URL был `?spoilers=full` — у DIVE своя настройка уровня («Настройки исследования · Без спойлеров»), не проверял, меняется ли она от параметра. Проба ключи удаляет за собой. Сырые данные: `backnav/storage-{iris-r12,gm02-615b6d6}.json`.

## Как воспроизвести

```
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/probes/backnav.mjs http://127.0.0.1:<port> <label>   # BACKNAV_OUT=<path>.json, BACKNAV_VW/BACKNAV_VH (по умолчанию 1440×900)
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/probes/deeplink.mjs "/films/the-truman-show?spoilers=full#truman-article-method" <port> [<port>…]
node harness/probes/outlinenojs.mjs   # порты заданы в файле: 4112/4111/4115/4114
node harness/probes/storageroutes.mjs http://127.0.0.1:<port> <label>   # STORAGE_OUT=<path>.json; DIVE → Session, чистит ключи
curl -s -o /dev/null -w "%{http_code} → %{redirect_url}\n" http://127.0.0.1:<port>/films/the-truman-show/article
```

## NOT RUN

Firefox/WebKit (bfcache и `history.scrollRestoration` зависят от браузера), скринридеры, устройства, уровень «Финал»/MINOR/MAJOR через контрол, CLS с реальным вводом (`hadRecentInput` исключён намеренно), Core Web Vitals полевые данные (CrUX), tsc/lint/tests.
