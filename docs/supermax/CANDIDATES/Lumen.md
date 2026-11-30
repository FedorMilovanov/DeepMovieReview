# SUPER MAX · Final Intake — Lumen

> **МОЁ ВЫБРАННОЕ ИМЯ: Lumen.** Оно короткое и профессиональное; выбрано за связь с ясностью и доказательностью. В этом проекте моя задача — сделать находки, риски и пробелы видимыми, а не присваивать себе право на итоговое продуктовое решение.
>
> **Дата:** 30 ноября 2026, UTC.
> **Рабочая ветка:** `arena/8fdf4615-deepmoviereview` (active), начальный `HEAD` и база — `4fc661bfb564318bee37c0df771a5e32c9069dd6` (`main`).
> **Задача:** передать результаты первого раунда и обновлённую карту для централизованного отбора. Это документация и рекомендация; реализация не продолжалась.
> **Временной срез внешних refs/CI:** актуальные GitHub-heads и latest workflow runs проверены около 22:42 UTC; конкретные запуски ниже имеют собственные timestamps. Статусы не считаются постоянными.

## A. Идентификация

### A.1. Имя и границы авторства

`Lumen` — выбранное имя этого отчёта и дальнейшей роли независимого советника/аудитора. На момент начала этого intake `docs/supermax/CANDIDATES/` отсутствовал; в tracked docs совпадений `Lumen` не найдено. Это подтверждает отсутствие локального дубликата, но не позволяет проверить параллельные разговоры вне репозитория. Имя не является утверждением об авторстве чужих решений или о финальном статусе кандидата.

Приписываю выводы конкретному ref, PR, файлу или комментарию. Git-автор многих коммитов — владелец Fedor Milovanov; сам по себе `git author` не доказывает, кто из работающих потоков придумал идею. Там, где есть только комментарий владельца, я называю результат **сообщённым владельцем**, а не независимо воспроизведённым.

### A.2. Точные исследованные refs

| Поток | GitHub ref / назначение | Точный SHA | Примечание о точности |
|---|---|---|---|
| База | `main` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | Начальный `HEAD` текущей рабочей ветки; основание этого intake. |
| MAX 1 / PR #153 | `max/152-truman-reading` | `06c699adcee45154031607ea92bf3fc832252693` | Draft, единая читательская статья. |
| REGE / PR #156 | `arena/f834eeb3-deepmoviereview` | `f76b95b45bd32f889a11756801fa7c866aaa6d7b` | Основа проверки, вывод confidence и claim ledger. |
| MAX 2 / PR #157 — первый срез | `arena/e81caa50-deepmoviereview` | `fcc671a22224717318cd3e6da2c700f5a18f7ca5` | SHA отчёта `docs/119` и большей части первоначального анализа. |
| MAX 2 / PR #157 — обновлённый head | тот же PR/ref | `f88fc8a48abca2a8dc0ace6929018c039d94a679` | Свежий head, проверен через GitHub и fetch PR head в `FETCH_HEAD`; локальную рабочую ветку не переключал и не создавал. В отчёте ниже различаю этот SHA от старого `fcc671a`. |
| BRAND | `arena/652db278-deepmoviereview` | `ba9c8af415c3eda402f66c62884d3ef49cd68323` | Позиция без защитных оговорок; интерфейс бренда. |
| ENG | `arena/b698036e-deepmoviereview` | `d820fae6c8dd5c0aff6bfc4a47a1ff2321724bd7` | Reader sessions, spoiler controls, hash/focus handoff. |
| GM-02 | `arena/dcd061ab-deepmoviereview` | `4239d8ca058c506d91009b9ac1805a89e82fe28a` | РЕД.54, главная/метод/позиция и study-наработки. |
| GM-03 | `arena/9c1101dc-deepmoviereview` | `46ec183e029f6888b9f6303e5ceeb8249ece97a1` | Проверка, что `NONE` не рендерит фрагмент `MAJOR`. |
| GM-04 | `arena/71aa156e-deepmoviereview` | `6380bc3c09891f4c9537d9516738751964804a18` | Исправление поведения записи/якоря у края кадра при любом размере текста. |
| GM-05 WIP | `arena/a74e6946-deepmoviereview` | `e241db9505fc73ccf1c396baadc69797d600c2e5` | Явно обозначена владельцем как WIP / not for merge. |
| ARCH-W3 | `arena/065423c6-deepmoviereview` | `47a638b1db0f5ade9b0a367497c90a64e34a057a` | Zero-hardcode registry, двунаправленные anchors, 4-act / 6-lens, черновик Film 002. |
| Owner patch-4 assets | `FedorMilovanov-patch-4` | `dd9bc5ac46fd1f3ddd2c0a7bf128f2b08ef17848` | Источник предоставленного motion/poster-набора; не эквивалент файлов в GM-02/MAX2. |
| Исходный первый отчёт | локальный документ `docs/119-RECONNAISSANCE-A-E-2026-11-30.md` | не коммитился на момент intake | Срез около 22:32 UTC. Включён целиком в раздел B; оригинальный файл здесь не редактировался. |

Счётчики «ahead of main» в первом отчёте — расстояние `git rev-list origin/main..<ref>`, не объём уникального авторского вклада и не мера готовности. На том срезе они были: PR153 64, PR157 33, BRAND 74, PR156 48, GM02 152, GM03 90, GM04 139, GM05 1; PR157 тогда затрагивал 205 путей. PR157 добавил как минимум один новый commit после этого среза, поэтому старый count не следует переносить на `f88fc8a`.

### A.3. Источники

**Репозиторий и продуктовые документы:** [DeepMovieReview](https://github.com/FedorMilovanov/DeepMovieReview); `docs/00-PROJECT-CHARTER.md`, `01-VISUAL-CONSTITUTION.md`, `02-INFORMATION-ARCHITECTURE.md`, `05-TECHNICAL-ARCHITECTURE.md`, `06-EXPERIENCE-BLUEPRINT.md`, `07-ROADMAP.md`, `10-OPEN-QUESTIONS.md`, `20-SPOILER-STATE-V1.md`, `21-FILM-PACKAGE-RENDERER-V0.md`, `25-CINEMATIC-UI-PLATFORM-2026.md`, `26-FILM-DOMAIN-MODULES-V0.md`. Исторические UX/idea audits: [docs/58](../../58-PRODUCT-EXPERIENCE-AUDIT.md), [docs/59](../../59-BRANCHES-AND-IDEAS-AUDIT.md), [docs/60](../../60-AGENT-REVIEW-PROMPT.md). Первый раунд: [docs/119](../../119-RECONNAISSANCE-A-E-2026-11-30.md). MAX2 material: [docs/98](https://github.com/FedorMilovanov/DeepMovieReview/blob/f88fc8a48abca2a8dc0ace6929018c039d94a679/docs/98-GOLD-FROM-EDITORIAL-BRIEF.md), [docs/99](https://github.com/FedorMilovanov/DeepMovieReview/blob/f88fc8a48abca2a8dc0ace6929018c039d94a679/docs/99-COMPASS-NOT-CAGE-RULES.md), [docs/100](https://github.com/FedorMilovanov/DeepMovieReview/blob/f88fc8a48abca2a8dc0ace6929018c039d94a679/docs/100-THE-GOLD-VAULT-AND-AGENT-AUDIT.md). Owner’s later method/position artifact: [GM-02 docs/118 at `4239d8c`](https://github.com/FedorMilovanov/DeepMovieReview/tree/4239d8ca058c506d91009b9ac1805a89e82fe28a/docs).

**GitHub PRs:** [#153](https://github.com/FedorMilovanov/DeepMovieReview/pull/153), [#156](https://github.com/FedorMilovanov/DeepMovieReview/pull/156), [#157](https://github.com/FedorMilovanov/DeepMovieReview/pull/157), [historical #128](https://github.com/FedorMilovanov/DeepMovieReview/pull/128). Product brief and owner decisions: [Issue #152](https://github.com/FedorMilovanov/DeepMovieReview/issues/152).

**Key owner comments / reports (not automatically independent evidence):** [7292688593](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7292688593) corrects homepage conflict ownership and reports combined-tree metrics; [7293722370](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7293722370) sets hero → two-film reel → six-lens board / method-position direction; [7292749905](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7292749905) reports ENG manual-scroll reproduction and fix; [7293781719](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7293781719) narrows the appendix gate and reports the issue with rename script; [7293770956](https://github.com/FedorMilovanov/DeepMovieReview/pull/157#issuecomment-7293770956) is the review packet with integration metrics, patch and script findings; [7293759594](https://github.com/FedorMilovanov/DeepMovieReview/pull/156#issuecomment-7293759594) reports Vercel rate-limiting; [7292605255](https://github.com/FedorMilovanov/DeepMovieReview/pull/157#issuecomment-7292605255) is cited by the owner as homepage ownership direction.

**CI / deployment:** [PR157 run for old head `fcc671a`, 46525686341](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/46525686341); [latest PR157 run for `f88fc8a`, 46528439137](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/46528439137); [PR156 run 46526775545](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/46526775545); [PR153 run 46216501707](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/46216501707). Vercel candidate previews redirected to Protected Deployment login during the earlier direct review; a green Vercel status is therefore not visual acceptance. The two linked [Drive folders](https://drive.google.com/drive/folders/1DSHtdvcR967NLOP6ckPDdRn0pnVuCk90) and [W01 folder](https://drive.google.com/drive/folders/1lYFTjtJnrXU9WGUatFmR4qb3iOYjivqk) returned zero items on listing; no asset was opened, so this does not prove emptiness.

### A.4. Evidence labels used throughout

- **Independently verified:** source/ref/file/API was inspected directly in this review, or a local command was run and its result recorded.
- **Owner-reported:** a named owner comment or PR description says it happened; it was not reproduced here.
- **Not established:** missing artifact, protected preview, pending job, uninspected master/source, or no direct measurement.
- **Historical:** true only for the named older SHA/date. It is not silently promoted to a current-head claim.

## B. Полный отчёт первого раунда (архив без сокращений)

Следующий блок — полная копия первого A–E отчёта с его исходной временной меткой около 22:32 UTC. Он сохранён без редактирования; обновление, сделанное позднее в этом intake, вынесено в B.2. Это позволяет читать исходные доказательства и их ограничения, не восстанавливая историю диалога.

---
# A–E reconnaissance report — 30 November 2026

> - **Срез:** 2026-11-30, около 22:32 UTC.
> - **База:** `main` / локальный `HEAD` `4fc661b` (`release(v1)`).
> - **Рабочая ветка:** `arena/8fdf4615-deepmoviereview`.
> - **Режим:** read-only-разведка внешних refs, кода и CI. Этот файл — отчёт, не реализация и не решение о слиянии.

## Короткий вывод

1. Документы `98–100` в основном описывают **снимок ветки MAX 2**, не каноническое состояние `main`. Часть выводов противоречит уже текущему коду этой же ветки: заметка `ClaimLedgerNote` выводит словесные грейды, а тезис «Обязательный просмотр…» остался в каноническом пакете.
2. У PR #157 есть более непосредственная интеграционная проблема: он хранит kitchen Scene Study и строит ссылку на `/films/the-truman-show/study/kitchen`, но в его route tree нет `/study`-страницы. Ветка GM-02 такую страницу содержит. Саму возможность исследования нельзя считать подключённой к PR #157.
3. Свежие попарные `merge-tree` проверки показывают существенные конфликты, в том числе 8 файлов для PR #156 + #157, 32 для PR #153 + #157 и 34 для PR #157 + GM-02. Это не результат интеграции и не проверка собранного продукта.
4. На актуальных головах PR #153, #156 и #157 нет полностью завершённой зелёной проверки. У PR #157 красны `app-shell` и rendered-contrast Chromium/Firefox; точная причина `app-shell` assertion пока не установлена.
5. Ничего не слито, не запушено и не изменено в исходниках; создан только этот reconnaissance-файл. Рекомендации ниже — точки принятия решения, а не разрешение выполнять работу.

**Как читать метки:** «проверено» — подтверждено текущим ref/кодом/API; «сообщено владельцем» — взято из его комментария и отдельно так помечено; «не установлено» — необходимое свидетельство недоступно.

## A — Источники истины и текущая карта работ

Локальная рабочая копия начинается ровно с `4fc661b`; до создания этого отчёта дерево было чистым. Удалённые refs обновлены перед сверкой. Текущее число коммитов — `git rev-list origin/main..<ref>`, поэтому это расстояние от базы, а не оценка уникального вклада или готовности.

| Поток / PR | Текущая голова | Коммитов от `main` | Состояние на срезе |
|---|---:|---:|---|
| MAX 1 / [PR #153](https://github.com/FedorMilovanov/DeepMovieReview/pull/153) | `06c699a` | 64 | открыт, draft; красные `app-shell`, Actual AT macOS, Native iOS Safari |
| REGE / [PR #156](https://github.com/FedorMilovanov/DeepMovieReview/pull/156) | `f76b95b` | 48 | открыт; `app-shell` красный, workflow ещё выполняется, Vercel остановлен лимитом |
| MAX 2 / [PR #157](https://github.com/FedorMilovanov/DeepMovieReview/pull/157) | `fcc671a` | 33 | открыт; `app-shell` и Chromium/Firefox contrast красные, workflow ещё выполняется |
| BRAND | `ba9c8af` | 74 | отдельный ref |
| ENG | `d820fae` | 104 | отдельный ref |
| GM-02 | `4239d8c` | 152 | отдельный ref; содержит маршрут Scene Study |
| GM-03 | `46ec183` | 90 | отдельный ref |
| GM-04 | `6380bc3` | 139 | отдельный ref; reader/session-наработки |
| GM-05 | `e241db9` | 1 | отдельный WIP-ref |

`docs/100-THE-GOLD-VAULT-AND-AGENT-AUDIT.md` помечен датой 29 ноября и описывает более ранние головы. В §1 он говорит о восьми независимых ветках, хотя в таблице перечисляет девять потоков; сейчас счётчик коммитов PR #153/#157/REGE также уже не совпадает с указанным там. Считать этот документ актуальной картой refs нельзя.

Поздние сообщения владельца уточняют направление, но не меняют статус интеграции: комментарий [7293722370](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7293722370) описывает главную как герой → две карточки cover reel → доска шести линз и позиция; следующим наиболее ценным примером назван короткий ход «наблюдение → принцип → вывод», каталог отложен до трёх опубликованных фильмов. Это **сообщённое владельцем продуктовое направление**, не проверка готовой страницы и не разрешение менять её.

## B — Семантическая сверка документов 98–100 с кодом PR #157

### Подтверждённые рассогласования

| Утверждение в документе | Что находится в `origin/arena/e81caa50` на `fcc671a` | Вывод |
|---|---|---|
| `docs/98` §§1, 6: читательский слой не показывает грейд; `ClaimLedgerNote` якобы пишет «опоры прочитаны: N записей» | `src/components/claim-ledger-note.tsx:62–72` вызывает `claimReliability` и при читаемой опоре рендерит «проверки дают: высокая/средняя/низкая» (`confidenceLabels`). При совпадении пишет «проверки это подтверждают»; доля `N из M` появляется только для частично непрочитанных опор. | Документ не описывает фактический контракт UI. Это не просто числовой бейдж, но словесная шкала HIGH/MEDIUM/LOW всё равно присутствует — прямо вопреки правилу «никаких уровней достоверности» в §1. |
| `docs/98` §§2.3, 6 и `docs/100` §3: «Обязательный просмотр…» заменён выводом «Решает читатель» | Строка осталась в `src/data/films/the-truman-show-canonical.ts:1432` и legacy-файле `the-truman-show.ts:1687`. Канонический пакет включён в `src/data/film-registry.ts`. Итоговый модуль имеет `spoilerLevel: "FULL"`; на полном чтении `ArticleView` выводит `synthesis.verdict` обычным абзацем. | Исправление не сделано в этом пакете. Важно: при `NONE` этот FULL-тезис скрыт; это не утверждение о спойлерной утечке на NONE. |
| `docs/100` представляет шрифтовую политику `font-display: optional` как «золото» и говорит о полном устранении сдвига | В `origin/arena/e81caa50` `font-display: optional` находится в `patches/` (README, CSS и patch-файлы); соответствующих `@font-face` в продуктовых `src/` нет. Сам документ ниже, в шаге 2, ещё говорит «применить патч». | Патч/эксперимент нельзя описывать как действующую политику production-кода. Подтверждение цифр «0/21 на всех головах» здесь не воспроизводилось. |
| `docs/100` называет содержимое «реестром находок всех 8 потоков» | В самом документе девять заголовков «Золото Потока 1–9»; ветки с тех пор заметно продвинулись. | Нужна новая датированная инвентаризация, а не механическая правка старых чисел. |

### Что подтвердилось

- Продолжение чтения на границе спойлера действительно реализовано в `src/components/film-article/article-view.tsx`: `articleReveal` показывает ссылку на следующую ступень. Этот пункт `docs/98` соответствует коду PR #157.
- Уровень спойлера в `SpoilerLevelControl` меняется обычной навигацией. Ранний `readerInitialAnchorScript` восстанавливает только ссылку-фрагмент до/после загрузки шрифта и отменяет автопрокрутку при пользовательском вводе; это не общий механизм запоминания позиции чтения.
- `ClaimLedgerNote` вызывается рендерерами модулей (`module-components.tsx`, `final-synthesis-view.tsx`), но не вызывается из `film-article/article-view.tsx`. На странице фильма `FilmArticleReading` стоит перед закрытым `<details>`-приложением, а весь `dossier` с `FilmModuleList` помещён внутрь приложения (`src/app/films/[slug]/page.tsx:223–229`). Следовательно, не следует приравнивать эти заметки к опоре, показанной рядом с каждым тезисом основного текста.

Владелец сообщил в [7293781719](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7293781719), что на собранном им дереве до приложения были 0 строк разбора и 0 оценок, внутри — 46 строк и 47 оценок, и поэтому он сузил свой тест с «не класть досье в details» до проверки асимметрии тезиса/оговорки. Это его отчёт, не независимый браузерный замер в этой разведке. Остаётся **продуктовый вопрос**, не решаемый этим тестом: достаточно ли прятать весь реестр за отдельным кликом, если редакционная формула обещает читателю опору у текста.

## C — Маршруты, слияния и происхождение артефактов

### Scene Study: данные есть, маршрут не включён

В PR #157 `src/data/scene-studies.ts` регистрирует `trumanSceneStudies`; `the-truman-show-scene-studies.ts` экспортирует кухонную конфигурацию `id: "kitchen"` с `minimumSpoilerLevel: "MAJOR"`. `FilmArticleReading` берёт первый элемент и строит `/films/the-truman-show/study/kitchen`; `ArticleView` выводит эту ссылку в заголовке и у привязанного абзаца. Однако в `src/app/films/[slug]` на PR #157 **нет ни одного `/study` route-файла**. Этот ref уже содержит компонент `src/components/film-study/scene-study.tsx`, но компонент сам не создаёт маршрут. Ветка GM-02 содержит `src/app/films/[slug]/study/[studyId]/page.tsx`.

Сейчас вызов `listSceneStudies()` возвращает непустой список, а выдача приглашения в `film-article-reading.tsx` не отфильтровывает конфигурацию по `minimumSpoilerLevel`; ссылка передаёт текущий уровень, включая `NONE`. Поэтому на PR #157 это не «интегрированный опциональный этюд», а ссылка на отсутствующую страницу; вопрос видимости/гейтинга тоже надо закрыть до публикации.

### Попарные слияния только как диагностика

`git merge-tree --write-tree` выполнен на актуальных refs; рабочие деревья и ветки не менялись.

| Пара | Конфликты | Примеры / замечание |
|---|---:|---|
| REGE `f76b95b` + PR #157 `fcc671a` | 8 | `scripts/run-regression-tests.mjs`, `src/app/page.tsx`, `article-view.tsx`, два module renderer, `evidence-reliability.ts` (add/add), `presentation-labels.ts` |
| REGE + GM-02 | 3 | regression runner, homepage, article view |
| REGE + ENG | 3 | regression runner, homepage, article view |
| PR #153 + PR #157 | 32 | затрагиваются homepage, film/article routes, стили и браузерные гейты |
| PR #157 + GM-02 | 34 | homepage/article, study wiring, тесты и три add/add cover-файла, включая бинарный motion |
| GM-02 + ENG | 2 | `article-view.tsx`, `film-article-reading.tsx` |

Это число текстовых/бинарных конфликтов Git, а не число семантических решений; здесь не делался тестовый build объединённого дерева.

При разрешении конфликта `src/app/page.tsx` нельзя выбирать сторону по размеру diff. Владелец исправил прежнюю диспозицию в [7292688593](https://github.com/FedorMilovanov/DeepMovieReview/issues/152#issuecomment-7292688593): этот файл отвечает за его homepage и должен сохранять герой, шесть линз, плашку Писания и cover reel. В том же комментарии он сообщает, что противоположный вариант удалил эти элементы при зелёных тестах. Это авторское решение о владении поверхностью; визуальные метрики в комментарии здесь не перемерялись.

Отдельный контракт, который нельзя решать выбором одной стороны: в PR #157 `EvidenceReviewBasis.material`/`SOURCE_BY_MATERIAL` покрывает три значения (`frames`, `clip-frames`, `subtitle-track`); в REGE `f76b95b` добавлены ещё `interview`, `secondary`, `production-doc`. В merge-tree `evidence-reliability.ts` — add/add. Нужна объединённая типизация/таблица и повторные тесты, а не wholesale-выбор версии.

### Один путь, два несовместимых media-объекта

Один и тот же путь `public/covers/kling-hypnotic-motion.mp4` содержит разные байты:

| источник | размер | SHA-256 |
|---|---:|---|
| GM-02 `4239d8c` | 1,757,847 | `b5c331659e22a6e277320b20888eee0c8511597c4509bd9e8cebabc4dd5f6e73` |
| PR #157 `fcc671a` | 2,333,756 | `b8b51009cdf9b9f6141f1101aa2343caaf01f63f3c71e5f3a0560323896b4c28` |
| owner patch-4 file `kling-v3_a_Hypnotic_cinematic_c.mp4` | 1,631,830 | `23dfd185d788de34053dd69aad0f98b3e5450cb43b97ee74c8110933c9dc0bb9` |

PR #157 comment calls its file the owner-provided film “byte-for-byte as uploaded”, но байты доступного owner patch-файла с указанным именем не совпадают. Это не доказывает, что никакого другого исходника не было; доказывает, что нынешнюю формулировку нельзя проверить по представленному артефакту без карты происхождения. У GM-02 и PR #157 разные loop/poster/mobile-plate наборы; прямое слияние показывает add/add. Нельзя молча перезаписать общий путь одним из наборов и сохранить оба заявления о происхождении.

## D — Проверки, блокеры и пределы доказательств

### GitHub Checks на текущих головах

- **PR #153 / `06c699a`:** run `46216501707` завершился с ошибкой; красные `app-shell`, `Actual AT (macos-15)`, `Native iOS Safari`. Для этого отчёта подтверждены названия job, не первопричины assertions.
- **PR #156 / `f76b95b`:** run `46526775545` ещё выполнялся. `app-shell` завершился ошибкой на шаге **Audit all locked dependencies**, остальные зависимые шаги были пропущены; Windows Actual AT и Python CodeQL прошли, остальные native/contrast jobs ещё шли или стояли в очереди. Vercel отказал с `api-deployments-free-per-day` (сообщение бота: лимит более 100 деплоев, повторить через 24 часа), поэтому это не визуальное свидетельство о коде.
- **PR #157 / `fcc671a`:** run `46525686341` ещё выполнялся на последнем срезе (22:32 UTC). `app-shell` завершился ошибкой на шаге **Investigation and canonical-reader production evidence**; typecheck, domain regression, lint, build и production route smoke до него прошли. `max2-evidence` (`46525678977`) прошёл. Windows/macOS Actual AT, axe и три CodeQL-проверки прошли. Rendered contrast Chromium и Firefox завершились ошибкой: аннотации помечают несколько диапазонов на разных страницах/навигационных состояниях как требующие проверки; Chromium также сообщил 30-секундный timeout ожидания состояния FULL-статьи по пути `/films/the-truman-show/article?spoilers=full`. WebKit contrast, Native iOS Safari и Swift CodeQL ещё выполнялись. Точная причина красного `app-shell` investigation assertion не установлена.

Попытка получить artifact `investigation-fcc671a…` завершилась `EOF` при загрузке из Actions blob storage. API annotation для красного `app-shell` шага содержит только общий `Process completed with exit code 1`; это не заменяет лог assertion. В целом CI run PR #157 оставался `in_progress` на момент последнего запроса: известные failures не считаются зелёными, а у перечисленных pending jobs финального статуса ещё нет.

### Что проверено локально и что нет

На локальном `main` (`4fc661b`, Node 24) прошли typecheck, lint, build, отдельный regression runner `169/169`, а также Film 001/homepage/premium-аудиты. Полный `npm test` завершился `142/143`: единственный отказ — тест bundle tools, которому нужен отсутствующий `ffmpeg`. Это baseline-проверка, не проверка трёх текущих PR-heads.

Preview-статус Vercel сам по себе не был принят за браузерную приёмку: предыдущие прямые обращения к preview PR #157 перенаправлялись на Protected Deployment login. Google Drive-запросы содержимого архивной и W01-папок вернули `0` файлов; сами Drive assets не открывались, поэтому это не доказательство пустоты папок.

## E — Следующие решения, в рекомендуемом порядке

1. **Не считать ни один из PR готовым к слиянию по этому срезу.** PR #153 draft; #156/#157 имеют незакрытые checks. Слияние, push и изменение веток не входят в эту задачу.
2. **Определить редакционное правило для читательского грейда.** Либо привести `ClaimLedgerNote` к обещанному в docs 98 словесному контракту без HIGH/MEDIUM/LOW, либо честно пересмотреть документ и продуктовую позицию. До решения не называть текущий output «только количеством записей».
3. **Закрыть route-контракт Scene Study:** добавить/принять маршрут вместе с `minimumSpoilerLevel`-проверкой и тестом NONE→не выдаёт содержимое/приглашение, либо убрать ссылку до такой интеграции. Данные и компонент без маршрута недостаточны.
4. **Собрать новое объединённое дерево на точных головах** и тестировать его целиком. Для `src/app/page.tsx` сохранить владельческую homepage-версию; `run-regression-tests.mjs` объединять; доказательственную таблицу материалов расширять до контракта REGE; после этого применять оставшийся `accessibleImageAlt`-патч и запускать полный CI.
5. **Выбрать канонический cover-набор по исходнику и хешам.** Согласовать имя/путь/manifest/sourceReference/cache version прежде, чем разрешать add/add binaries.
6. **Получить финальные результаты CI и восстановить assertions из job/artifact logs.** Для PR #157 отдельно выяснить шаг `Investigation and canonical-reader production evidence` и диапазоны Chromium/Firefox contrast; для PR #156 — причину dependency-audit failure и завершение native/contrast jobs. Не выводить причину из названия job.
7. **Получить продуктовое решение о закрытом приложении.** Автотест уже можно сузить до настоящего нарушения пары «тезис ↔ оговорка»; это отдельно от вопроса, хочет ли владелец, чтобы реестр был доступен без клика.

---

## Граница этой работы

На текущей ветке создан только этот reconnaissance-файл. PR-головы, refs и `main` не менялись; checkout не переключался; команды `merge-tree` использовались лишь как диагностика. Ни тестовое merge-дерево не объявлено интегрированным, ни неподтверждённый вывод не подменяет решение владельца.

---

### B.2. Свежая сверка после среза первого отчёта (около 22:42 UTC)

**Изменение PR #157 head.** Первоначальный отчёт проверял `fcc671a22224717318cd3e6da2c700f5a18f7ca5`. GitHub теперь указывает `f88fc8a48abca2a8dc0ace6929018c039d94a679`, commit `fix(a11y): bound film page rendered contrast and harden deep link hash disclosure reveal`. Между этими head один commit, три изменённых пути: `scripts/accessibility-audit.mjs`, `src/app/films/[slug]/page.tsx`, `src/components/spoiler-deep-link-guard.tsx`. Изменение на `f88fc8a` было просмотрено как diff; полный тестовый пакет на этом head в данной работе не запускался.

**CI — последний опрос около 22:42 UTC; PR #156/#157 runs не завершились:**

| Поток / run | Подтверждённый статус на этом срезе | Что нельзя заключать |
|---|---|---|
| PR #153 / `06c699a` / run `46216501707` | Завершён `failure`: `app-shell`, `Actual AT (macos-15)`, `Native iOS Safari` — fail; Chromium/Firefox/WebKit rendered contrast, Windows AT и остальные перечисленные CodeQL / security checks прошли. | Названия красных jobs не раскрывают root cause; PR остаётся draft. |
| PR #156 / `f76b95b` / run `46526775545` | Всё ещё `in_progress`; `app-shell` fail на **Audit all locked dependencies**, macOS Actual AT fail на **Actual AT and native zoom scenarios**, Vercel fail с `api-deployments-free-per-day`. Windows AT, Chromium/Firefox/WebKit rendered contrast, JS/Python/Actions CodeQL pass; iOS Safari и Swift CodeQL выполнялись. | Точная dependency audit diagnostic и macOS assertion не извлечены; aggregate workflow не завершён. |
| PR #157 / текущий `f88fc8a` / run `46528439137` | Всё ещё `in_progress`; `app-shell` завершился failure на шаге **Browser visual and reader audit**. Предшествующие в этом job locked/production dependency audits, typecheck, FFmpeg install, domain regressions, lint, build, production route smoke и **Investigation and canonical-reader production evidence** прошли. В отдельных jobs Gitleaks, JS/TS/Python Analyze, Windows AT, Full CodeQL JS/Python/Actions и `max2-evidence` (`46528431701`) прошли; Vercel/Preview Comments checks зелёные. macOS/iOS Actual AT, axe, rendered contrast Chromium/Firefox/WebKit и Swift CodeQL ещё выполнялись. | Новый head пока не имеет зелёного полного CI; лог точного browser-audit assertion не был доступен, пока run оставался in progress. Vercel status не является визуальной приёмкой. Старый `fcc671a` run `46525686341` отменён после обновления ветки. |

Старый PR157 run на `fcc671a` до отмены дал failures `app-shell` (тогда на production-evidence assertion), Chromium и Firefox rendered contrast. Chromium также сообщил timeout при ожидании `/films/the-truman-show/article?spoilers=full`. На `f88fc8a` production-evidence step уже прошёл; новый красный шаг — **Browser visual and reader audit**. Поскольку весь CI run ещё `in_progress`, полный log этого failure недоступен в GitHub API на момент среза. Старые contrast failures важны как история, но **не являются статусом текущего `f88fc8a`**; новые Chromium/Firefox/WebKit проверки ещё выполнялись.

В новом diff `scripts/accessibility-audit.mjs` добавлен ранний выход из одного film-page state в rendered-contrast режиме и меняется область, обозначаемая `comparisonOnly`. Это может быть оправданным ограничением тяжёлого теста; вместе с тем нужно проверить, что заявленный контракт CI не стал уже, чем нужная визуальная приёмка. Здесь это замечание о границе теста, не утверждение о намеренном обходе.

Текущий deep-link diff добавляет inline-script и расширяет `SpoilerDeepLinkGuard`: оба пути раскрывают `<details>` для hash-target; React guard также вводит `requestAnimationFrame` / timeout-повтор. Код не тестировался в этой работе. При интеграции проверьте одинство владельца scroll/focus, back/forward, hash на ещё не смонтированном target и очистку отложенной работы при навигации. Статически видно, что cleanup-функция, возвращаемая из callback `requestAnimationFrame`, не сохраняется вызывающим effect; считать это воспроизведённым пользовательским багом без проверки нельзя.

`git merge-tree --write-tree` повторён без переключения ветки и без рабочей интеграции для current PR157 head `f88fc8a`:

| Пара | Текущие конфликтные пути | Смысл |
|---|---:|---|
| PR #156 `f76b95b` + PR #157 `f88fc8a` | 8 | Тот же набор: regression runner, homepage, article renderer, module renderers, evidence reliability, presentation labels. |
| PR #153 `06c699a` + PR #157 `f88fc8a` | 32 | Reader/app/layout/homepage, dive/article routes/components, guards, styles, tests. |
| PR #157 `f88fc8a` + GM-02 `4239d8c` | 34 | Homepage, method/study integration, visual assets, audit/tests; три бинарных cover-файла — add/add. |

Имена файлов для трёх сочетаний сохранены полностью в разделе E. Это диагностические результаты Git, не компиляция и не семантическое разрешение конфликтов.

**Локальные тесты:** единственная полная независимая локальная проверка кандидатных материалов в первом раунде была на `main@4fc661b` под Node 24: typecheck, lint, build, regression runner 169/169, Film 001, homepage и premium audits прошли. `npm test` — 142/143 из-за отсутствующего `ffmpeg` (`spawnSync ffmpeg ENOENT`); это не зелёный полный прогон и не тест PR head. Node 22 ранее не прошёл `npm ci` из-за `EBADENGINE`; Node 24 через `npx --yes node@24` работал. На текущем `f88fc8a` в рамках intake локально не выполнялись build/test/a11y.

## C. Карта продукта и текущих поверхностей

### C.1. Продуктовая рамка

`docs/00`, `docs/02`, `docs/06`, `docs/25`, `docs/26` задают DeepMovieReview как **атлас внимательного чтения кино**, а не рейтинг фильмов или счётчик моральных баллов. Порядок ценности: фильм и люди → конкретные выборы/отношения/сцены → основания и ограничения → интерпретация/вывод. Персонажи и отношения — доменные сущности; сцена — единица наблюдения/доказательства; spoiler state — часть контракта публикации. Библейское/редакционное суждение должно следовать за тем, что видно, и не подменять анализ.

### C.2. Маршруты в `main@4fc661b`

Проверенный локально route tree включает:

| Surface | Route / файл | Что представляет |
|---|---|---|
| Home | `/`, `src/app/page.tsx` | Главная и владелец композиции первого экрана. |
| Film index | `/films`, `src/app/films/page.tsx` | Каталог/список опубликованных пакетов. |
| Film package | `/films/[slug]`, `src/app/films/[slug]/page.tsx` | Пакет фильма, спойлерное состояние, модули/досье. |
| Article | `/films/[slug]/article`, `src/app/films/[slug]/article/page.tsx` | Читательская статья. |
| Production | `/films/[slug]/making`, `src/app/films/[slug]/making/page.tsx` | Производственное досье/история создания. |
| Method | `/methodology`, `src/app/methodology/page.tsx` | Методологическая рамка. |
| Labs | `/labs/living-frame`, `/labs/moral-lens`, `/labs/narrative-permission`, `/labs/relationship-observatory`, `/labs/scene-autopsy`, `/labs/six-lenses` | Исследовательские и интерактивные прототипы; часть демонстраций работает на фикстурах. |
| Still delivery | `/film-stills/[file]` | Продуктовый endpoint для проверенных still assets. |
| Runtime | `robots.ts`, `sitemap.ts`, `error.tsx`, `not-found.tsx`, `global-error.tsx` | Публикационная/индексационная и error surfaces. |

В PR #157 route tree включает ещё `/films/[slug]/dive`, article/making и film route, но **не включает** `/films/[slug]/study/[studyId]`. GM-02 имеет study route. Наличие списка/данных Scene Study и компонента не заменяет route. Детали — E.1.

### C.3. Карта функций и компонентов

| Направление | Данные/компоненты, наблюдавшиеся в источниках | Что реально есть / где риск |
|---|---|---|
| Film registry / package | `src/data/film-registry.ts`, `film-package.ts`, canonical film package | Центральный typed registry и модульный рендеринг — правильная основа; нужно сохранять одну каноническую запись на фильм и не синхронизировать дубли вручную. |
| Reader/article | `FilmArticleReading`, `ArticleView`, `articleReveal`, article route | PR #153 пытается собрать один читательский маршрут; PR #157 содержит статью и disclosure/appendix. Требуются стабильные старые anchors, единый scroll/focus owner и доказательство вокруг конкретного текста. |
| Dossier/evidence | `FilmModuleList`, `ClaimLedgerNote`, `EvidenceReviewBasis`, `EvidenceReviewNote`, `FilmEvidenceMap`, `EvidenceRegister` | Есть типизированная цепочка опор и источников, но граница между внутренней reliability-метрикой и читательской шкалой не решена; dossier в PR157 закрыт в `<details>`. |
| Spoiler control | `SpoilerLevelControl`, `visibleModules`, `minimumSpoilerLevel`, query `?spoilers=` | Уровни `NONE`, `MINOR`, `MAJOR`, `ENDING`, `FULL`; gate должен применяться к содержимому, links, labels, source locators, anchors, html/serialized state, а не только к видимости модуля. |
| Characters/relationships | canonical character profiles, `RelationshipModuleView`, `dimensions`; `/labs/relationship-observatory` | В данных есть rich profile и before/after dimensions; исторический аудит обнаружил, что часть важных полей не доходила до production UI. Использовать реальные данные, не fixture names и не псевдобаллы. |
| Scene autopsy/study | anchors, evidence IDs, `/labs/scene-autopsy`, `SceneStudy`, `minimumSpoilerLevel`, `SceneStudy` route из GM-02 | Есть прототипные паттерны и kitchen study, но branch-level links без маршрута/гейта небезопасны к публикации. Координаты нельзя выдавать за точность, если это разные моменты/неподтверждённые кадры. |
| Six Lenses / method | `/labs/six-lenses`, six-lens board, judgement chain | В текущем owner direction доска показывает шесть вопросов, а цепочка показывает путь к суждению. Нужен хотя бы один настоящий пример, иначе метод останется лозунгом. |
| Living Frame / premium | `/labs/living-frame`, 2D relight / WebGPU/WebGL2 prototypes, motion covers | Эффект должен прояснять сцену, не скрывать её. Проверять reduced motion, device loss, keyboard/contrast и Lite fallback; фикстурные depth/masks нельзя называть реальными картами глубины. |
| Discovery/search | `/films`, `film-index-filter.tsx` | В исследованных main и PR157 нет глобального поиска по материалам; найден клиентский фильтр film index, показанный только при нескольких фильмах. Не приписывать «глобальный поиск» текущему приложению. |
| Publishing/indexing | film status, feature flags, `robots`, `sitemap` | Published/draft, preview, indexing и доступ к бинарным stills — разные контракты. `noindex` и preview flag не являются авторизацией и не удаляют контент из публичной Git-истории. |
| Community / atlases | `docs/00`, `02`, `04`, `07` | Meaning/Relationship/Formation/Narrative Permission/Moral/Dilemma atlas и audience/community — дорожные идеи; при двух фильмах не создавать пустой каталог/фиктивные агрегаты. |
| Authoring | typed data, test harness, versioned package | CMS/редактор, права и журнал ревизий не готовые пользовательские интерфейсы. Сначала подтвердить авторскую модель на пилоте, затем выбирать storage/CMS. |

### C.4. Полезные, но исторические продуктовые факты

`docs/58` и `docs/59` анализировали более раннюю базу `main@0187a67` и PR #128 (`2724195`), поэтому метрики ниже — **исторические измерения**, не текущая статистика на `4fc661b` и не независимая проверка фильма.

- На старом preview-аудите описаны статья на 6,175 слов, 13 оригинальных иллюстраций, 21 сцена, 46 evidence, 16 модулей/14 типов, 6 персонажей, 3 линии отношений, dossier на 8,024 слова, 98 источников и 117 claims. Главная жалоба была не на недостаток текста, а на то, что содержание пряталось за длинным методологическим/служебным аппаратом.
- На срезе PR #128 (`2724195`) отчёт фиксировал 10 разделов, 121 блок, 21 сцену, 47 evidence, три статические `duel`-панели и изменённую обработку публикации. Это не был интерактивный BATTLE и не подтверждение юридических прав на stills.
- В старой модели relationship `dimensions` хранили до/после состояния, но renderer показывал только `event.change`; Scene Autopsy имела четыре anchors на разные моменты, не проверенные как точки одного кадра; profile модель была богаче карточки; Craft pressure `level` выводился словарём confidence; даты источников и короткие ID маркеры были недостаточно информативны. Для каждого такого замечания проверь текущий код, прежде чем объявлять дефект закрытым или открытым.
- PR #128 отозвал слишком сильное утверждение об отсутствии локального дождя по окну `12:41–13:06`; источник/мастер в этом intake не пересмотрен. Две записи были `pending` в том историческом журнале; это нехватка записанной проверки, не доказательство ошибки сцены. Не присваивать `seen` без просмотра.

## D. Карта идей и авторства решений

### D.1. Потоки, идеи, реализация и что сохранить

| Владелец решения / поток | Идея и фактическая работа | Состояние по доказательствам | Что вернуть/сохранить; граница атрибуции |
|---|---|---|---|
| **Owner / Fedor Milovanov** | Направление homepage: наблюдательный герой → две карточки cover reel → доска шести линз с позицией; дальше — цепочка суждения; нужен короткий живой пример «наблюдение → принцип → вывод». Каталог отложить, пока не опубликованы три фильма. РЕД.54 фиксирует позицию «Библейский взгляд» и method chain из 7 шагов. | Требование владельца записано в comments `7293722370`, `7292688593` и связанной истории; это решение/отчёт владельца, не browser acceptance в этом раунде. | Сохранять hero/reel/board и владельческое редакционное владение `src/app/page.tsx`; спор о файле решать по функции перед читателем, не по размеру diff. Не превращать позицию в чужую оговорку/баннер. |
| **MAX 1 / PR #153** | Одна читательская статья `/films/the-truman-show`; перенос старого `/article`, сохранение старых anchors и раскрываемого dossier; переписанные абзацы и evidence-adjacent claims, кадры/иллюстрации с раздельными подписями, раскрытие глав и test calibration. PR description прямо говорит, что обязательные browser route/link regressions на точном HEAD ещё не выполнены. | Draft; 89 файлов; head `06c699a`. В CI run 46216501707 три красных job: app-shell, macOS Actual AT, iOS Safari. | Сохранить reader-first narrative, совместимость anchors и контентный труд. Не принимать draft и не переезжать на его homepage/layout без решения: попарно 32 merge conflicts с PR157; интегрировать компонентно. |
| **REGE / PR #156** | `EvidenceReviewBasis`: шесть material types, два независимых измерения source vs information, approximate-window ceiling, `pending` отдельно от `refused`; `SOURCE_BY_MATERIAL` обязан учитывать каждый material. ClaimLedgerNote должен ставить qualification у тезиса; `accessibleImageAlt` в манифестах не полагается на видимую плашку. PR описывает 208 гейтов/ратчетов и mutation checks. | Head `f76b95b`; 37 файлов. Текущий PR157 ещё содержит только три material entries (`frames`, `clip-frames`, `subtitle-track`), а REGE добавляет `interview`, `secondary`, `production-doc`; это реальный type/schema conflict. CI `app-shell` падает в locked-dependency audit, run неполон. | Сохранить раздельность provenance и информационной полноты; не выбирать wholesale одну сторону. Решить редакционно, будет ли внутренний derived confidence отображаться читателю как HIGH/MEDIUM/LOW; пока это спорит с MAX2 docs 98. Owner reports 211/211 и т.п. — отдельно помечены как owner-reported. |
| **MAX 2 / PR #157** | Каталог/обложка/метод интеграции с GM-02, статья + dossier appendix, canonical reader evidence, claim/article UI, cover reel, study data/component, редизайн методологии/главной на РЕД.49; свежий `f88fc8a` нацелен на rendered contrast и deep-link раскрытие. | Текущий head `f88fc8a`; 205 путей на прежнем срезе, плюс один новый commit. `max2-evidence` pass, полный CI на последнем просмотре ещё in progress/queued. Study route отсутствует в текущем tree. | Сохранить читательское содержание, статью, данные и owner-approved части home. Не объявлять интеграцию закрытой до study route, spoiler/contrast tests и product contract по grades/appendix. |
| **GM-02** | Scene Study route/contract и study-evidence; главная в стиле героя/вихря, cover reel, шесть линз, боковая библейская позиция, observation→claim→evidence→counterevidence→confidence→norm→synthesis; визуальные эффекты под reduced-motion/forced-colors; исследовательские/cover assets. | Branch `4239d8c`; в owner comment `7293722370` заявлены typecheck/lint/build, domain 196/196, study evidence 28/28, homepage audits и axe; это владелец сообщил, а не локально воспроизведённый здесь результат. | Сохранить route, позицию/метод и семантическую иерархию; отбирать отдельные компоненты/commit, а не весь branch. Сверить motion/media bytes, visual quality и route semantics. |
| **ENG** | Reader sessions/spoiler controls, manual-scroll fix: hash target передаёт focus с `preventScroll`, не распоряжается wheel/scroll timers; reported browser regression 7 ширин. GM-02 независимо запросил и принял focus-only boundary в owner comments. | `d820fae`. Owner reports 200/200 domain, 7/7 widths 320–1920; повторная оболочка tool timeout, поэтому один повтор не получил зелёного итога. Независимый исходный wheel reproduction report: y=3780 → user wheel=4980 → старые timers возвращали y=3780. | Сохранить принцип «один scroll owner — читатель» и focus-only hash handoff. На текущей комбинации PR153/157 перепроверить прямые links, disclosure, back/forward и scroll — не считать reported 7/7 достаточным для всего reader. |
| **BRAND** | «No disclaimers: state the position, then show it», editorial position, brand vocabulary and presentation labels; указывает зависимости к next/visual changes. | `ba9c8af`; отдельный реф. В интеграционных комментариях есть отчёты о скриншотах/диспозициях, не все факты перепроверены в этом intake. | Сохранить ясную позицию без навязчивых защитных оговорок, но не удалять точные ограничения доказательств/спойлеров. Editorial confidence labels требуют общего правила. |
| **GM-03** | Машинный spoiler regression «NONE никогда не рендерит MAJOR fragment». | `46ec183`; branch/test work. | Сохранить как инвариант, расширив на DOM, source locators, labels, anchors и route-level state. Сам факт теста не доказывает полного отсутствия утечек. |
| **GM-04** | Запись у края still должна оставаться внутри кадра независимо от размера текста; session/reading UX. | `6380bc3`; commit author `GM-04`, но attribution всё равно обозначает contribution, не независимую оценку UX. | Сохранить конкретный reflow/invariant и проверить на настоящих узких viewport/увеличенном тексте; не терять доступность в общем redesign. |
| **GM-05 (WIP)** | Observatory journal home и Day 10909 investigation. | `e241db9`, commit subject прямо помечает `wip(...not for merge)`. | Архивировать как идею/исследование, не включать в релизную базу без явного решения и полноценного аудита. |
| **ARCH-W3** | Zero-hardcode registry, двунаправленные anchors, глубина 4-act/6-lens и Film 002 draft investigation. | `47a638b`, 17 файлов по прежнему инвентарю. | Полезная исследовательская архитектура для будущего корпуса, но не приоритет перед доказательной вертикалью Film 001 и публикационными контрактами. |
| **Historical #128 / docs 58–60** | Статические дуэли, редакторская поправка по дождю, таблицы/evidence, оригинальные иллюстрации и предложение BATTLE с реальной фигурой (например, Гавел). | PR #128 merged в более поздний `main`; docs 58/59 зафиксировали исторические риски на SHA 0187a/2724195. | Вернуть ценную структуру сравнения (что знал → давление → варианты → выбор → цена/последствия → контрдовод); не называть статические panels готовым interactive BATTLE и не приравнивать fiction к историческому человеку. |

### D.2. Идеи, которые нельзя потерять при сведении

1. **Конкретный микро-пример метода** на главной: одно наблюдение в кадре → принцип → вывод, с доступными опорами и ограничением; не вторая общая методологическая декларация.
2. **Читательский вход к содержанию** до длинного доказательного аппарата; сохранить при этом путь к источникам и квалификации.
3. **Отношение как изменение**: настоящие `dimensions` «до/после» и causal event links, а не список без динамики или псевдоточность.
4. **Scene Autopsy текст-first**: наблюдение → source/time → interpretation → limit/counterargument. Указывать отдельные моменты; пространственные anchors только при подтверждённом кадре, crop, координате, таймкоде и праве.
5. **Evidence provenance в двух осях** (близость материала к фильму / полнота зафиксированной проверки), но читательский вывод должен быть понятен без нерешённой шкалы.
6. **Single scroll owner** у reader, focus-only hash transfer и spoiler-safe direct links.
7. **Scene Study как реальный route-контракт**, с тестом `NONE` и всех уровней, а не только данные и компонент.
8. **Оригинальный artwork и живой motion** с provenance / fallback; никогда не выдавать одинаковую фотографию за depth mask.
9. **Исторический BATTLE**: возможно, Truman—Havel, но сначала проверить фрагмент первичного текста и контекст; без рейтинга людей, диагноза и «победителя».
10. **Маленький корпус раньше каталогов/аудитории**: каталог только когда есть три опубликованных фильма, community и atlas не имитируются пустыми фильтрами/голосами.

## E. Архитектурный аудит и скрытые контракты

### E.1. Проверенные продуктовые несоответствия / дефекты

1. **Scene Study route отсутствует в MAX2 head.** В PR #157 данные `src/data/scene-studies.ts` регистрируют Truman kitchen study и `minimumSpoilerLevel: "MAJOR"`; `FilmArticleReading` строит ссылку `/films/the-truman-show/study/kitchen`, компонент study существует, а `src/app/films/[slug]` не содержит `/study` route. GM-02 имеет `[studyId]/page.tsx`. В ссылке к PR157 не увидел фильтрации приглашения по minimum level. Следовательно, до интеграции route + gate + тест ссылка не считается рабочей.
2. **Reader-facing grade не совпадает с MAX2 docs.** Docs 98 §§1/6 описывают note как количество прочитанных опор и запрещают печатать уровень. В PR157 `ClaimLedgerNote` вызывает `claimReliability` и выводит «высокая/средняя/низкая» / `confidenceLabels`; это словесные HIGH/MEDIUM/LOW labels. Документ не соответствует коду. Это не говорит, что надо автоматически удалить вычисление: сначала владелец решает, должен ли читатель видеть такую шкалу вообще.
3. **Канонический verdict остался.** В PR157 `the-truman-show-canonical.ts` сохраняет формулировку «Обязательный просмотр для взрослого зрителя»; FULL synthesis отображает `synthesis.verdict` как обычный абзац. На `NONE` FULL-блок скрыт — это не установленная утечка на NONE, а редакционное противоречие docs 98/100 и wording.
4. **`ClaimLedgerNote` не находится рядом с основной статьёй.** PR157 `article-view.tsx` не вызывает компонент; на film page `FilmArticleReading` стоит перед закрытым `<details class="filmReadingAppendix">`, где находится dossier/модули. Это продуктовый вопрос: qualification около тезиса или только после клика. Owner comment 7293781719 сообщает, что на его integrated tree обе части пары были внутри (0 строк/оценок снаружи, 46 строк/47 оценок внутри), поэтому его новый gate проверяет лишь асимметрию «thesis visible, qualifier hidden»; отчёт владельца не является independent browser measurement в этом intake.
5. **Документ про шрифты расходится с production.** В PR157 `font-display: optional` описан в patch docs/100, не как активный `@font-face` в `src`; сама docs/100 далее предлагает применить patch. Цифра «0/21» не воспроизводилась. Эксперимент — не действующая продуктовая политика.
6. **Счётчик/охват docs/100 устарел.** Заголовок говорит о восьми потоках, body перечисляет девять секций «поток 1–9»; refs/counts позже выросли. Нужна dated inventory, не механическая правка чисел.
7. **Global search не найден** на проверенных main и PR157 routes: `film-index-filter.tsx` — клиентский фильтр списка фильмов, не поисковик по статьям/evidence/сценам.
8. **Слабые тестовые oracle возможны.** Наличие компонента, класс, стабильный count или `scrollWidth <= clientWidth` не доказывают читабельность/семантику. Тест должен защищать состояние, которое видит читатель (qualification asymmetry, реальный text wrap, источник у тезиса, spoiler leak), а не только внутреннюю форму JSX.

### E.2. Комментарии/интеграционные findings, которые нельзя перепутать с независимыми измерениями

- Owner comment 7292688593 отозвал прежнюю диспозицию `src/app/page.tsx`: владелец говорит, что сторона конкурирующей версии теряла hero, шесть линз, Scripture plaque и cover reel при зелёных тестах; он требует выбирать по назначению файла перед читателем. Это обязательное решение о владении поверхностью, но количества элементов/скриншотные сравнения в комментарии здесь не перемерялись.
- Owner packet 7293770956 сообщает: на интеграционном дереве `a273cd02eab0903765eab53c4f18e45e510744af` (`a273cd0`) был один красный тест; после предложенного `accessibleImageAlt` patch — typecheck/lint/build и regressions 238/238. Reports on this tree and patch are not rerun here; at the time packet says four of seven fixes accepted. Use as a lead, not as fresh current-head CI.
- Тот же owner packet сообщает две тихие поломки `rename-legacy-name.mjs`: regex, снимающий кавычки из TS literal (`applicationName: "Глубокие воды"` → `Caustics`, скрипт exit 0, три TS2304), и двойную замену bilingual alt (`Caustics / Caustics`). Owner recommendation: whole-literal/paired rules before prose rules; the packet reports `tsc 0` after ordering change. В текущем intake script was not rerun.
- Owner comment 7292749905 reports a manual wheel regression (`y=3780 → wheel=4980 → timer returned to 3780`) and says it was corrected in ENG `d820fae`; reports 200/200 domain and 7/7 viewport widths, but not every repeat was considered complete. We did not locally run the PR head.

### E.3. Branch merge conflicts — current diagnostic counts

All following outputs are `git merge-tree --write-tree`, not integration, test build, or semantic approval. Current PR157 endpoint is `f88fc8a`, unlike `docs/119`'s `fcc671a`.

**REGE #156 + MAX2 #157: 8 conflicts**

- `scripts/run-regression-tests.mjs`
- `src/app/page.tsx`
- `src/components/film-article/article-view.tsx`
- `src/components/film-modules/film-module-renderer.tsx`
- `src/components/film-modules/final-synthesis-view.tsx`
- `src/components/film-modules/module-components.tsx`
- `src/lib/evidence-reliability.ts` (add/add)
- `src/lib/presentation-labels.ts`

**MAX1 #153 + MAX2 #157: 32 conflicts**

`scripts/accessibility-audit.mjs`, `scripts/assistive-audit.mjs`, `scripts/homepage-audit.mjs`, `scripts/lib/ios-gesture-probe.mjs`, `scripts/lib/safari-desktop.mjs`, `scripts/reading-quality-audit.mjs`, `src/app/films/[slug]/dive/page.tsx` (add/add), `src/app/films/[slug]/page.tsx`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/film-article/article-view.tsx`, `src/components/film-article/dive-entry.tsx` (add/add), `src/components/film-article/film-article-reading.tsx` (add/add), `src/components/film-index-filter.tsx`, `src/components/home/observatory-hero.tsx` (add/add), `src/components/site-header.tsx`, `src/components/spoiler-deep-link-guard.tsx`, `src/data/observatory-artwork.ts` (add/add), `src/data/observatory-manifests.ts` (add/add), `src/data/visual-assets.ts`, `src/styles/article/dive.css` (add/add), `src/styles/article/reading-apparatus.css` (add/add), `src/styles/film-article.css`, `src/styles/home/observatory.css` (add/add), `src/styles/homepage.css`, `src/styles/modules/analysis.css`, `src/styles/shell/catalog.css`, `src/styles/shell/footer.css`, `src/styles/shell/header.css`, `src/styles/verdict/composition.css`, `tests/regression.test.ts`, `tests/style-contract.test.mjs`.

**MAX2 #157 + GM-02: 34 conflicts**

`AGENTS.md`, `public/covers/kling-hypnotic-mobile.webp` (add/add), `public/covers/kling-hypnotic-motion.mp4` (add/add), `public/covers/kling-hypnotic.webp` (add/add), `scripts/accessibility-audit.mjs`, `scripts/canonical-reader-audit.mjs` (add/add), `scripts/homepage-audit.mjs`, `scripts/lib/ios-gesture-probe.mjs`, `scripts/loop-src-regression.mjs` (add/add), `scripts/study-evidence.mjs` (add/add), `src/app/films/[slug]/page.tsx`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/film-article/article-view.tsx`, `src/components/film-article/dive-entry.tsx` (add/add), `src/components/home/cover-reel.tsx` (add/add), `src/components/home/observatory-hero.tsx` (add/add), `src/components/home/proverbs-plaque.tsx` (add/add), `src/components/home/six-lenses.tsx` (add/add), `src/components/investigation/film-quest-engine.tsx` (add/add), `src/components/spoiler-deep-link-guard.tsx`, `src/data/cover-reel.ts` (add/add), `src/data/observatory-artwork.ts` (add/add), `src/data/observatory-manifests.ts` (add/add), `src/styles/home/cover-reel.css` (add/add), `src/styles/home/lenses.css` (add/add), `src/styles/home/plaque.css` (add/add), `src/styles/methodology.css`, `src/styles/modules/analysis.css`, `src/styles/study/bench.css` (add/add), `src/styles/study/timeline.css` (add/add), `src/styles/verdict/composition.css`, `tests/regression.test.ts`.

Earlier exact-head pairs from the first report remain useful but are a different comparison set: REGE+GM-02 and REGE+ENG each 3 conflicts (runner/home/article); GM-02+ENG 2 article components. None is a product merge recommendation.

### E.4. Asset provenance / binary conflicts

File hashes were computed from Git blobs; equal paths do not imply equal assets. `SHA-256`:

| Source / path | Bytes (if measured) | SHA-256 |
|---|---:|---|
| Owner patch-4 `kling-v3_a_Hypnotic_cinematic_c.mp4` | 1,631,830 | `23dfd185d788de34053dd69aad0f98b3e5450cb43b97ee74c8110933c9dc0bb9` |
| GM-02 `public/covers/kling-hypnotic-motion.mp4` | 1,757,847 | `b5c331659e22a6e277320b20888eee0c8511597c4509bd9e8cebabc4dd5f6e73` |
| MAX2 `public/covers/kling-hypnotic-motion.mp4` | 2,333,756 | `b8b51009cdf9b9f6141f1101aa2343caaf01f63f3c71e5f3a0560323896b4c28` |
| Owner patch-4 `DMR-kling-hypnotic-poster.webp` | 56,300 | `9cbb1e0680f57f5256c7ab6cfca4d505e591a711a31be1598a8a31fe05c9456f` |
| GM-02 `public/covers/kling-hypnotic.webp` | not recorded | `eab2f520baaac696e2e8b1d2596c1e2fa503b662e3e153aa510f38194aa34559` |
| MAX2 `public/covers/kling-hypnotic.webp` | 114,470 | `bdb7f1a3e52573d1000c4d689b4cfb304c6cc2bdf81eb8e8e04a7b8013247a40` |
| GM-02 `public/covers/kling-hypnotic-mobile.webp` | not recorded | `4d91d8f856ccb391d8214963a90fa2a31f9fd576b6ae129b83fe6fbfdb05d3d2` |
| MAX2 `public/covers/kling-hypnotic-mobile.webp` | not recorded | `9ed807f05a9072cdf1db87e4527a445e92f63b784f7b6d550c6b78bec68af56a` |

The MAX2 PR comment calls the motion file owner-provided and “byte-for-byte as uploaded”; the only named owner patch-4 motion file inspected here has a different SHA and size. That does not prove no other uploaded original exists; it shows that this provenance assertion cannot be verified against the available patch-4 file without a source manifest. Need one owner-approved source map/version/cache ID and a decision about the right cover set before resolving add/add binaries.


## F. Предложение по интеграции

### F.1. Фундамент — продуктовый baseline, а не самый большой branch

**Рекомендация:** использовать `main@4fc661bfb564318bee37c0df771a5e32c9069dd6` как проверяемый общий baseline и собирать следующий продуктовый вертикальный срез из выбранных контрактов/компонентов. Не назначать целую ветку фундаментом только потому, что у неё больше коммитов, файлов, зелёных unit tests или авторских отчётов. Это предложение для будущего руководителя; никакое дерево здесь не создавалось.

Причины:

1. PR #153/#156/#157 и отдельные GM/ENG/BRAND/W3 refs содержат разные владельческие требования и пересекающиеся data/render/test surfaces. Попарные `merge-tree` фиксируют реальные конфликты, а не безопасный порядок массового merge.
2. `src/app/page.tsx` — продуктовый первый экран, а не ещё один семантический рендерер. Владелец исправил свою прежнюю позицию и велел сохранять сторону с его hero/reel/lens board/position (`7292688593`). Решение не должно снова потеряться из-за размера diff.
3. `main` даёт один воспроизводимый исходный package/registry; локальные baseline checks известны. Но он сам по себе не доказывает редакционную/визуальную приёмку.
4. Ветка GM-02 даёт сильный home/method/study направление, PR157 — значительную часть content/reader, PR156 — более богатую evidence model, ENG — важный scroll/focus контракт. Каждый ресурс полезнее отдельно, чем целиком без согласования.

### F.2. Порядок сведения и зависимости

**0. Зафиксировать решения, которые тест не может принять.** Владелец/редактор письменно выбирает: (a) должен ли UI показывать derived confidence words; (b) достаточно ли qualification в закрытом appendix; (c) что является публичным/preview, кто подписывает редакционную проверку; (d) каков статус still/cover asset rights/source; (e) какой текст является утверждённым тезисом и какой — оговоркой. Пока этого нет, не подменять политику CSS или ratio.

**1. Сохранить общую оболочку и единого владельца главной.** Инвентаризировать hero, reel, board, position and methodology chain по owner-approved surface. Сохранить рабочие preview/published routes, заголовки, focus order и reduced-motion. Не делать параллельную главную в MAX1/REGE/GM02 и затем выбирать по «зелёности» узкого regression harness.

**2. Свести source/evidence data contract до UI.** Типизировать union material как минимум по реальному объёму интеграции: `frames`, `clip-frames`, `subtitle-track`, `interview`, `secondary`, `production-doc`; `SOURCE_BY_MATERIAL` exhaustively закрывает union. Отдельно хранить source proximity, information outcome, approximate window, reviewer/date presence, spoiler level, source URL/locator and claim linkage. `pending` ≠ `refused`; direct film material ≠ subtitle, secondary retelling ≠ primary doc. Не усреднять разные оси в одну уверенность и не пересчитывать stored editorial values скрыто.

**3. Утвердить единый reader route и hash/focus owner.** Выбрать один canonical route/redirect matrix для `/films/[slug]`, `/article`, `/dive` и старых anchors. Одна функция владеет раскрытием details/hash, одна — scrolling; reader input имеет приоритет. На direct link тестировать `hashchange`, `popstate`, hydration, late-rendered target, focus without forced scroll, keyboard, back/forward, unsupported/invalid hash. Не сохранять оба параллельных механизма из f88fc8a без доказательства, что они комплементарны.

**4. Доделать Scene Study как вертикальный маршрут, не как изолированный компонент.** Переиспользовать GM-02 route only after verifying `minimumSpoilerLevel` on page and invitation. Рекомендованный контракт: при `NONE` не отображать ни содержимое / excerpt / title/thumbnail, ни invitation, если она раскрывает сюжет; уровни выше — по явной study config. Проверить серверный HTML, hydrated DOM, copied URL, direct link, malformed `studyId`, unknown slug, anchor/back-forward and `404`. Отдельный route не должен копировать film registry или обходить canonical data.

**5. Подать один доказательный пример в первом читательском пути.** Путь: observation (what is visible) → explicit claim → linked evidence/source → qualification/counterevidence → interpretation/verdict. Различать *film scene*, *external document* and *editorial reading*. Первая страница должна быстро показать конкретный Truman moment, а не только рекламировать lenses. Qualification остается достижимой клавиатурой и при прямой ссылке; тест проверяет pair symmetry.

**6. Вернуть богатые domain fields в видимую форму.** Relationship dimensions «до → после» на реальном событии; character choice→price→consequence; text-first Scene Autopsy; source-specific checked date / supports / readable link. Использовать lab controls как механизмы, не переносить фикстурные выводы. Сначала один ручной case, потом обобщение.

**7. Согласовать изображения до merge.** Выбрать exact media hashes, route/publication permission, sourceReference, poster/mobile variants, caching/versioning; не разрешать binary add/add пока owner confirms source chain. Альтернатива — временно оставить owner-approved static/artwork placeholder с явной маркировкой, а не подменять одним MP4 другой под тем же путём.

**8. Завершить combined-tree проверку.** На одном точном integration SHA провести `typecheck`, lint, full test suite, production build, all route/HTTP checks, 5-level spoiler assertions, evidence-claim linkage, integration render, browser width/zoom, rendered contrast in Chromium/Firefox/WebKit, axe, keyboard, reduced-motion, real Safari/VoiceOver if available, and `npm audit`/CodeQL. Protected Vercel preview нельзя использовать как визуальное acceptance. Собрать финальную run/artifact, не только summary/comment.

**9. Только после редакторского и technical sign-off — решить публикацию.** Явно отдельно проверить `published/draft`, `DMR_PREVIEW_CONTENT_ENABLED`, `DMR_SITE_INDEXING_ENABLED`, production host, robots/sitemap, actual HTTP status, `noindex` and still delivery. Не считать индексацию, privacy или licensing синонимами.

### F.3. Возможные стратегии и альтернативы

- **Рекомендуемый путь — выбранные patches/commits на baseline:** медленнее, зато каждая продуктовая идея получает тест/владельца. До patch review нужно составить список conflict path → semantic decision → acceptance criterion.
- **Вариант — взять PR157 как контентную основу:** возможен только после свежего CI, работы study route, схемного union, проверки `ClaimLedgerNote`/appendix и asset provenance; домашнюю surface оставить на owner-approved версии. Не считать текущий `f88fc8a` готовым фундаментом только потому, что `max2-evidence` прошёл.
- **Вариант — взять PR153 как reader shell:** оправдан, если content/anchor compatibility и tested routes получают приоритет. Но он Draft; в попарном merge 32 conflict paths, и current CI имеет три красных jobs. Требуется отдельное ревью HTML/reader experience, не присоединение сотни файлов вслепую.
- **Вариант — базироваться на GM02:** оправдан, если владелец ставит hero/reel/method/study direction первым. Попарно с MAX2 34 конфликтных пути, включая бинарные covers и study/page components. Точный дизайн/route стоит выделять отдельными атомарными change sets.
- **Не рекомендуется:** merge всех веток в порядке чисел/коммитов; копирование HEAD целиком; считать assertion count мерой продуктового качества; отключить failing contrast jobs; разрешать add/add с перезаписью media; создавать новый каталог BATTLE/Atlas до наполнения корпуса.

## G. Доказательная критика решений потоков

Это критика решений и доказательной силы, не оценка людей. Статус (owner report / source audit / CI) указан рядом, чтобы не смешивать уверенность.

| Решение/поток | Что полезно | Что требует пересмотра по фактам |
|---|---|---|
| PR #153 / MAX1 | Содержательная reader-first статья, старые anchor compatibility, touch/evidence calibration; идея единой статьи снижает разрыв между preview-dossier и reading. | Draft; его описание само говорит, что route/browser regressions на точном HEAD ещё не проведены. CI `app-shell`, macOS Actual AT, Native iOS Safari красные. Слияние с MAX2 имеет 32 конфликтных path. Не принимать за продуктовый фундамент, пока не проверены ссылки, excerpt/qualification, metrics and current status. |
| PR #156 / REGE | Сильное разделение источника и полноты проверки, `pending` ≠ `refused`, exhaustive material map, source-based image alt; полезная модель для редакционного provenance. | `app-shell` audit failure и dependency versions остаются непрояснёнными; run неполон. Таблица материалов конфликтует с MAX2, UI выводит словесные грейды, которые docs98/100 запрещают. Internal confidence may be appropriate; user-facing grades are an unresolved product choice, not automatic “gold.” |
| PR #157 / MAX2 | Большая статья/reader, stronger method surface, owner-aligned visual structure, study-related materials and tests; current diff added more contrast/hash handling. | Study URL has no route; high-priority grade/verdict and closed appendix discrepancies remain; latest full CI was in progress at ~22:42, with `app-shell` failing at Browser visual and reader audit. f88 contrast harness scope itself needs a coverage review. New guard uses two disclosure-opening paths and requires scroll/focus/cleanup tests. A green Vercel status cannot compensate for protected visual preview. |
| GM-02 | Highest traceability to current owner visual/method/study direction; explicit study-evidence contracts and design work, substantial candidate material. | 152 commits from baseline in earlier inventory, 34 MAX2 conflicts and add/add assets. Large branch/owner-reported gates are not evidence that whole branch is conflict-free or visually accepted. Take specific route and hierarchy; audit media byte provenance and exact integrated CI. |
| ENG | A concrete user defect: delayed scripted scroll overrides a manual wheel; reported correction to focus-only hash behavior. This is a high-value architectural invariant. | Reported 7/7 widths, 200/200 and session-evidence timeout are not all independently reproduced here. Keep one scroll owner; verify interactions against new f88 inline/React handling rather than double-installing guards. |
| BRAND | Useful editorial principle: state a position, then show why; avoids defensive copy dominating first screen. | It does not justify suppressing material caveats, source tier, uncertainty or spoiler warning. A claim can be direct without being overconfident; preserve epistemic labels where they aid honest interpretation. |
| GM-03 | Machine-checkable invariant for NONE vs MAJOR is a good baseline. | A single fragment test is not a full spoiler proof: check labels, locators, external sources, metadata, links, DOM/hydration and state transitions at five levels. |
| GM-04 | Text size / frame-edge behavior is a concrete usability issue, not cosmetic. | Isolated test or CSS fix does not establish full responsive performance; re-test production route at high zoom and screen reader, as well as phone width. |
| GM-05 | Observatory journal / Day 10909 may be useful as research artifact. | HEAD is explicitly WIP / not for merge; do not introduce its homepage or investigation code into release without a named requirement and review. |
| ARCH-W3 | Zero-hardcode registry, bidirectional anchors and Film002 investigation are plausible long-term architecture work. | Future-film breadth is not the current product bottleneck. Do not let Film002 machinery outrank evidence/reader defects in Film001 or create generic UI without a proof case. |
| Historical #128 and docs58–60 | Correctly surfaced the gap between written data and visible product, static duels, real character evidence and a rain wording correction. | Old counts/statuses are bound to 0187a/2724195; later changes merged. Do not repeat old privacy, spoiler, performance or publication findings as current without exact-head reproduction. The rain correction is not independent master review. |

### G.1. Specific owners' report vs independent evidence

- **Owner-reported and useful for direction:** homepage ownership correction, integrated tree metrics, 238/238 after accessible-alt patch, rename-script repro and correction, GM-02/ENG reported gates. Keep the linked comments with these claims.
- **Independently verified here:** exact refs/heads from GitHub, source tree / selected files, current-hash code delta, GitHub Checks status at the timestamp, source/blob SHA-256 values, local main tests described in first-round report, `merge-tree` diagnostics.
- **Not independently verified:** visual screenshots/live protected preview; Film master and source rights; Drive asset contents; owner-run integrated `a273cd02eab0903765eab53c4f18e45e510744af`; candidate local tests at their head (except statements made by owner); application behavior of new f88 deep links; exact Browser visual and reader audit assertion for the current run and the earlier fcc app-shell assertion.

## H. Собственное продуктовое видение Lumen

Я бы позиционировал следующий release не как «ещё больше функций», а как **один безупречно доказанный переход от кадра к суждению**. Это самостоятельное предложение Lumen, не утверждение, что оно уже реализовано или принято владельцем.

1. **Первый экран продаёт реальный фильм и маршрут к чтению.** Сохранить owner hero/reel/board. В пределах первых нескольких экранов дать короткий реальный случай (а не fixture Character A/B): один визуально/текстово точный факт о Truman и вход в разбор. Метод board показывает рамку; micro-example доказывает, что рамка работает.
2. **У каждого основного тезиса — понятный путь к основанию и пределу.** Не обязательно печатать grade. Показать тип основания (`кадр`, `subtitle`, `interview`, `secondary`, `production doc`), проверенный time/locator, что именно он подтверждает, какая часть остаётся интерпретацией, и доступный counterevidence/limit. Если дата или reviewer неизвестны — прямо писать `не записано`, не сочинять подпись.
3. **Развести evidence reliability и virtue/rating.** Не выводить фальшивую точность «высокая/средняя/низкая» рядом с моральным выводом, пока владелец не согласует шкалу и semantics. Внутреннюю классификацию материала можно сохранять и тестировать, не превращая её в оценку фильма или тезиса.
4. **Reader-first, dossier-second, без потери связи.** Длинное dossier может быть в закрытом appendix; при этом статья не должна показывать тезис, скрывая его qualification. Каждая ссылка/anchor ведёт к правильному пояснению, раскрывает только необходимый container и не забирает у читателя ручной scroll.
5. **Scene Study как ценная, но вторичная вертикаль.** Сначала route contract, spoiler projection, доступные observation/limitation, один проверенный эпизод. Сложная картинка — только когда кадр, provenance и координаты надёжны. Не превращать пустой crosshair в «анализ».
6. **Адаптивность проверять по понятности, не по нулю overflow.** 320/390 px, zoom/large text, keyboard/screen-reader, long Russian compound words, tables, focus and link anchors. Если надо, mobile cards or labelled horizontal table; не ужимать всё до нечитаемых 1–3 букв на строку ради `scrollWidth <= clientWidth`.
7. **Публикация — отдельный редакционный интерфейс.** `draft`/`published`, `preview`/`production`, `indexable`/`noindex`, still-delivery/license должны быть отдельными состояниями с audit trail. Никакой тест не может подписать master review или разрешить использование кадра.
8. **Отложить каталог и community до содержательной плотности.** Две film cards и понятная method story пока сильнее ложного глобального поиска, пустого atlas и синтетических audience distributions.
9. **Микро-вывод должен работать без GPU и без autoplay.** Видео/параллакс могут усилить тему «глубины», но смысл остаётся в тексте/доступном списке; reduced motion и device-loss fallback по умолчанию уважительны.
10. **Редакторская аккуратность важнее production throughput.** Не выдавать цитату из источника за observation из master; не говорить «просмотрено» без reviewer/time; каждое спорное реальное сравнение маркировать как interpretation.

## I. Незакрытые вопросы для будущего руководителя SUPER MAX

### Решения владельца / редактора

1. Разрешена ли публикация Truman и какого именно текста/досье? Кто лично отвечает за редакционный sign-off и что означает `DELEGATED` vs личное чтение?
2. Должен ли читатель видеть derived `HIGH/MEDIUM/LOW`, или UI по docs98 показывает только факт/вид записи? Если шкала остаётся, как не спутать reliability, source distance, moral judgement и pressure level?
3. Достаточно ли того, что thesis **и** qualification находятся вместе в закрытом appendix, или одна часть нужна near claim/main article? Это не вопрос, который должен решать unit test.
4. При каком spoiler level приглашение на Scene Study допустимо? Можно ли показывать само слово “kitchen”/название сцены до `MAJOR`?
5. Какая точная owner-approved composition главной является эталоном: hero → two-film reel → six-lens board + position + chain; какая короткая формулировка и micro-example утверждены?
6. Какие still/media/art assets разрешено отдавать публично, на каком основании и с какой provenance? Кто подтвердит patch-4/GM02/MAX2 источник?
7. Остаётся ли `Fast and Furious` исследовательским WIP до проверки первичных источников, или входит как карточка со статусом? Не превращать статистическую корреляцию/secondary claim в причинный вывод.
8. Какие формы библейской/моральной позиции обязательны в публичном UI, и как сохранять точность без defensive disclaimer?

### Проверки и факты

9. Финальный CI для PR157 `f88fc8a` (run 46528439137): app-shell, contrast browsers, axe, macOS/iOS, Swift CodeQL; открыть failing artifact/annotations, если появятся.
10. Завершение PR156 `f76b95b` (46526775545), точная dependency audit diagnostic и причина macOS Actual AT failure; на срезе Chromium/Firefox/WebKit и code-scanning jobs прошли, iOS Safari и Swift CodeQL выполнялись.
11. Точные причины трёх красных PR153 jobs. Проверить PR153 на актуальном SHA, если он изменится; его branch-specific contrast pass не равен визуальному review.
12. Публичный preview: deployment status был pass, но URL раньше редиректил на Protected Deployment login. Получить разрешённый доступ/локальную production browser review прежде чем утверждать, что визуально «готово».
13. Scene Study route/gate: server response, hidden/serialized content, malformed slug/study id, `NONE`/`MAJOR`/`FULL`, anchor and navigation; сохранить точный test artifact.
14. Source references/locators: дата проверки для каждой ссылки, связь source→claim, ASCII/cyrillic labels, `SourceRefs` collision behavior; неизвестные reviewer/time не заполнять.
15. Master/source: rain wording `12:41–13:06`, pending scenes, original source windows, subtitle vs viewed frames; никаких master claims без доступа/явного reviewer.
16. W01 Drive folders вернули `0` items; повторно запросить/получить owner-approved Drive IDs/content access и отличить пустую listing от permission/page issue.
17. Актуальные asset sizes/SHA, source reference, rights and intended use; source mismatch above remains.
18. Полная `npm test` environment on CI: локальный `ffmpeg` missing produced 142/143; нужен repeat in CI/runtime with ffmpeg or explicit test skip policy, not silently call full suite green.
19. Test boundaries of `f88fc8a`: does early return remove only duplicate expensive page scan or also hide required contrast states? Check actual saved JSON/artifact and real rendered contrast after job completes.
20. Deep-link reveal double path and race: one scroll/focus owner, deferred timer cleanup, browser back/forward; source review noted a potential untracked cleanup, not reproduced.

## J. Итоговая рекомендация

**Рекомендация Lumen:** не выбирать «победителя» по числу коммитов и не объявлять ни один workstream целиком готовым на этих доказательствах. Держать `main@4fc661b` как прозрачный baseline; из PR157 взять его читательское содержание только после current-head CI/route/evidence gates; сохранить owner-approved home hierarchy; из REGE взять typed provenance contract после согласования user-facing scale; из ENG — single scroll owner; из GM02 — study route и метод/позицию после проверки spoiler/assets; использовать MAX1 как альтернативный reader narrative, не merge wholesale.

Почему эта рекомендация полезна для продукта:

- она сохраняет конкретное содержимое и владельческую композицию, а не выбирает один редактируемый файл по величине diff;
- она разделяет исторические измерения, owner reports и source/CI verification;
- она ставит редакторские и spoiler/data contracts перед визуальными эффектами и release;
- она прямо называет отсутствующие route, типовые и asset boundaries, которые иначе легко теряются в «зелёной» интеграции;
- она минимизирует повторный аудит: следующий руководитель получает exact refs, links, hashes, check timestamps, merge paths, known blockers and next acceptance list.

**Что Lumen готов взять на себя при отдельном назначении:** независимый аудит интеграционного diff на точном SHA; проверка route/spoiler/accessibility regressions и claim/source traceability; сверка исходников и branch ownership; review будущей сборки без вмешательства в чужие ветки. В рамках этого intake самостоятельная продуктовая разработка прекращена. Коммит/публикация документа не означают, что Lumen назначен финальным SUPER MAX или получил право принимать продуктовые решения.

---

## Граница этой работы

В этом intake создан только этот документ; копия первого отчёта внутри него сохранена без изменения исходного `docs/119`, который остаётся отдельным untracked-файлом и не включается в данный commit. `main`, PR-heads, source files, tests, dependencies and branches не изменялись; никакие merge trees не применялись; screenshot/browser acceptance не производились. Внешние refs читались напрямую, `f88fc8a` был получен через `FETCH_HEAD`; текущая рабочая ветка осталась `arena/8fdf4615-deepmoviereview`. После публикации роль — независимый советник/аудитор по назначению владельца, не самостоятельная разработка.
