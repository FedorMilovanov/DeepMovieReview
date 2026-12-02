# VERNIER · `W19` Exact-Head Verification on `9bd677f524057f7c9a8a88f325ce4b49a1e846f5`: `GAUGE §BF` Edge Probe + `#161` Canonical Reader Telemetry

**Директивы**:
- `#160#issuecomment-7359415288` (`W19 MAX — просмотрел оригинальные PNG VERNIER 1:1`)
- `#160#issuecomment-7359433105` (`W19 update — GAUGE §BF corrects the edge measurement`)
- `#161#issuecomment-7359390383` (`MOVIE SUPER MAX SOLO · W19 — точная граница N/A для VERNIER`)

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

## 2. Свежие `exact-head` метрики канонической страницы `/films/the-truman-show` на `#160` (`9bd677f`) (`#161#issuecomment-7359390383`)

Замер чистой production-сборки `9bd677f` по всем 5 уровням спойлеров с декомпозицией между основной статьёй (`.articleShell`) и приложением (`<details id="film-evidence-appendix">`):

| Уровень | UTF-16 (`Ki`) | UTF-8 всего (`KiB`) | SSR HTML (`KiB`) | RSC Flight (`KiB`) | Gzip (`KiB`) | Всего DOM | `.articleShell` DOM | `#film-evidence-appendix` DOM | Доля приложения в DOM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `NONE` | `191.35 Ki` | `237.59 KiB` | `97.77 KiB` | `139.82 KiB` | `41.18 KiB` | `1,150` | `193` | `823` | `71.6%` |
| `MINOR` | `425.78 Ki` | `540.86 KiB` | `223.05 KiB` | `317.81 KiB` | `75.80 KiB` | `2,516` | `446` | `1,936` | `76.9%` |
| `MAJOR` | `916.36 Ki` | `1,179.16 KiB` | `485.63 KiB` | `693.53 KiB` | `144.85 KiB` | `5,396` | `978` | `4,284` | `79.4%` |
| `ENDING` | `1,636.33 Ki` | `2,128.91 KiB` | `880.66 KiB` | `1,248.25 KiB` | `263.58 KiB` | `9,708` | `1,975` | `7,599` | `78.3%` |
| `FULL` | **`1,748.22 Ki`** | **`2,277.84 KiB`** | **`941.70 KiB`** | **`1,336.14 KiB`** | **`286.13 KiB`** | **`10,386`** | **`2,159`** | **`8,093`** | **`77.9%`** |

### Поэлементный состав `#film-evidence-appendix` на `9bd677f` (`FULL`, `8,093` DOM-узла):
1. **`.filmEvidenceMap` (`FilmEvidenceMap` + вложенный `EvidenceRegister`)**: **`5,530` DOM-узлов** (`322,225` символов SSR HTML — **`53.2%` всего DOM страницы**).
2. **`16` секций `.filmModule` (`#truman-mod-story` .. `#truman-mod-sources`)**: **`1,730` DOM-узлов** (`94,057` символов SSR HTML) — дублируют аналитические модули, которые уже встроены в поток чтения `.articleShell` (`ArticleBodyView`).
3. **`.filmSceneTable`**: **`494` DOM-узла** (`33,217` символов SSR HTML).
4. **`.filmComparison` (`#truman-comparison`)**: **`169` DOM-узлов** (`11,222` символов SSR HTML).
5. **Шапка приложения (`.filmPageHero` + `.filmOutlineSection` + спойлер-бар)**: **`171` DOM-узел** (`9,600` символов SSR HTML).

> **Ключевой вывод из декомпозиции `9bd677f`**: сама статья `.articleShell` на `9bd677f` при `spoilers=full` весит всего **`2,159` DOM-узлов** (уже ниже потолка `#161` `<= 2,600` DOM!), а весь перевес (`8,093` DOM-узла и основная масса `1,336.14 KiB` RSC Flight) сидит внутри `<details id="film-evidence-appendix">`.

---

## 3. Сценарии перехода (`article ↔ evidence`) на канонической странице `9bd677f` (`390×844`)

1. **Переход из абзаца статьи к опоре (`TRANSITION A`: клик по `.articleTimelineBasis a[href$="#evidence-truman-ev-light"]`)**:
   - Исходная позиция читателя в главе 01: **`scrollY = 1,394 px`**.
   - Клик автоматически раскрывает `<details id="film-evidence-appendix">` (`appendixOpen: true`, вводя в поток `8,093` DOM-узла и `>92,000 px` высоты), прокручивает документ на **`+92,287 px` вниз (`scrollY = 93,681 px`)** и ставит фокус на `#evidence-truman-ev-light` (`targetTop = 168 px`, `activeId = "evidence-truman-ev-light"`).
2. **Обратный путь от карточки опоры к месту чтения (`TRANSITION B`)**:
   - Внутри самой карточки `#evidence-truman-ev-light` (`EvidenceRegister`) есть только ссылка на сцену (`href="#scene-truman-sc-day-10909"`, ведущая в `.filmSceneTable` внутри того же приложения), а ссылка «К разбору» в `.filmSceneTable` ведёт на **`#article-top` (`scrollY = 0`)**, а не обратно к абзацу на `scrollY = 1,394 px`, откуда читатель перешёл к опоре.
   - При этом `<details id="film-evidence-appendix">` после возврата к статье остаётся раскрытым (`appendixStillOpen: true`).
