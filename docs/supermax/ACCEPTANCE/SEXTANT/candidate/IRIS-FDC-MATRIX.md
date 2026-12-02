# SEXTANT · матрица IRIS `fdc7497`, Node 24 / Chromium 153

Роль SEXTANT по #152: обновить матрицу после изменений кандидата, а не переносить прежний знак только по внешнему сходству. Проверенная голова `fdc749757369f331e3677e4d7cad81e22a01e147`; это именно свежая чистая сборка, а не использование старой сборки по идентичности. Предыдущая полная Node-24 матрица `4a09e96` лежит в `baseline/iris-4a09e96-node24/`; для `fdc7497` см. `baseline/iris-fdc7497-node24/`.

## Среда и охват

`git archive`, Node v24.22.3/npm 10.9.8, `.npmrc` engine-strict=true, `npm ci` 0, Next 16.4.5 production build 0, BUILD_ID `svD-cNOWVN59RXFuEX4Lk`, `DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`. Chromium 153.0.8010.0 / Playwright 1.64.1 / axe-core 4.11.0; @1440×900 (D) и @390×844 (M). `accept.mjs` выполнен 04:17:38–04:44:36 UTC 2026-12-02, exit 0, 15 поверхностей × 9 комбинаций = **135 прогонов**: screen, reduced motion, forced colors, no-JS на обоих viewport и print-media только D. `/article` и `/article?spoilers=full` на этой голове перенаправляются на досье; строки reader не являются независимыми URL-реализациями.

135/135 статус 200, h1=1, горизонтального overflow по `scrollWidth` нет; ошибок выполнения, console/pageerror и HTTP ≥400 в зафиксированных запросах нет. 30 screen + 30 forced: инструмент отрисованного контраста проверил **0/4513 и 0/4513** узлов соответственно, partial 0; axe на 30 screen — 0 обнаруженных нарушений; Tab-обход на 30 screen — 0 невидимых индикаторов, 0 положительных tabindex, skip-link первым. Это автоматическое покрытие видимых узлов/заданного обхода, а **не доказательство всей WCAG AA**: скрытые или обрезанные горизонтальным треком карточки могут не проверяться, цвета на вариативных изображениях и динамические состояния требуют отдельной проверки, axe не заменяет AT.

| Поверхность | Контраст D / M, fail/checked | Tab: уникальные цели D / M |
|---|---:|---:|
| home | 0/82 · 0/77 | 11 · 11 |
| catalog | 0/38 · 0/37 | 11 · 11 |
| film | 0/72 · 0/68 | 19 · 19 |
| reader → film | 0/72 · 0/68 | 19 · 19 |
| study | 0/22 · 0/21 | 9 · 9 |
| DIVE | 0/106 · 0/104 | 43 · 43 |
| session / session-entry | 0/27 · 0/26 на каждом | 8 · 8 на каждом |
| film FULL | 0/444 · 0/434 | 24 · 23 |
| film MINOR | 0/125 · 0/119 | 20 · 20 |
| film MAJOR | 0/229 · 0/221 | 24 · 23 |
| film ENDING | 0/421 · 0/410 | 24 · 23 |
| reader FULL → film FULL | 0/444 · 0/434 | 24 · 23 |
| methodology | 0/105 · 0/103 | 6 · 6 |
| labs/scene-autopsy | 0/75 · 0/76 | 11 · 11 |

Два Session URL дали одинаковые агрегаты; это не доказательство разных содержаний или завершения сценария. No-JS все HTTP 200, но на film/reader слова отличаются от JS (например FULL 6440/6376 D, 6438/6374 M), а на DIVE 759/741 D и 757/739 M; численное расхождение само по себе не доказывает ни потерю смысла, ни её отсутствие. Полный просмотр каждого состояния no-JS, перехода и семантики не выполнен.

## Reduced motion: сохраняется прежняя находка

Из 30 reduced-прогонов на film-full и reader-full (досье после redirect), и D и M, `runningAtLoad=2`, `maxRunning=2`; на остальных 26 — 0. Независимый `loadanim.mjs` (`load → fonts.ready → 300ms`, +1500ms, 4 прогона на размер) идентифицировал два WAAPI `Animation` на `div.QOROZW_optics`, объявленная длительность **12000 ms**, оба `running` и на +1500ms во всех 8 случаях. В 4 из 8 срезов дополнительно встречалась краткая CSS-анимация `dmrGrainJitter` длительностью 0,01 мс; не смешивать её с двумя долговременными. Это повтор ранее открытой находки reduce, **не новая причина**, и не измерение фактической амплитуды движения. `stuckInvisible` отсутствует в этих матричных прогонах.

Forced-colors эмулирован Chromium: 30 случаев без обнаруженных `background-clip:text` / прозрачной заливки текста по счётчикам инструмента; это не реальный Windows HC. Print только эмуляция, не физическая печать/PDF. Уравнивать результат с полной доступностью нельзя.

## Изображения и сопоставление

30 компактных JPEG на текущей сборке: для home/film/study/DIVE — D/M screen, forced и no-JS; для catalog/session/session-entry — D/M screen. Для первых четырёх поверхностей доступны сопоставимые файлы до/после с теми же именами в `baseline/iris-4a09e96-node24/` и `baseline/iris-fdc7497-node24/`. Сшитые full-page снимки повторяют sticky-шапку на плитках, **не** представляют собой единый живой кадр. Визуально просмотрен home mobile: снимки до/после близки; DIVE desktop текущей головы просмотрен. Остальные 28 текущих JPEG сохранены для ревью, но не утверждаю ручную проверку каждой детали. Из-за изменения дерева и содержания это не пиксельно контролируемый A/B одного патча.

## Воспроизведение и ограничения

Сырой `results.json`, полный лог `accept.log`, `build.log`, `loadanim.log`, снимки — `baseline/iris-fdc7497-node24/`; временные 506 MB PNG не внесены в репозиторий. Результаты записывались только после завершения каждой поверхности. `loadanim.mjs` принимает `PW_DIR` (иначе старый default), не меняет продукт.

```sh
export PATH=/tmp/sextant-iris31/node/node_modules/node-linux-x64/bin:$PATH LD_LIBRARY_PATH=/tmp/sextant-iris31/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/accept.mjs --base=http://127.0.0.1:4144 --label=iris-fdc7497-node24 --out=/tmp/sextant-matrix/results --pw=/tmp/sextant-matrix/browser/node_modules --routes=docs/supermax/ACCEPTANCE/SEXTANT/harness/routes.candidate.json
PW_DIR=/tmp/sextant-matrix/browser/node_modules node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/loadanim.mjs iris-fdc7497:4144
```

Полный CI, public-сборка на `fdc7497`, канонический аудит на этой голове, forced-colors вне Chromium, Firefox/WebKit, NVDA/JAWS/VoiceOver/TalkBack, физические устройства, реальный zoom и полевые метрики **NOT RUN**. Отдельный canonical на `54d9148` в public (91/91 в одном прогоне) нельзя незаметно выдать за тест этой сборки; изменения между головами — тест и docs, но сборка эта была только preview.
