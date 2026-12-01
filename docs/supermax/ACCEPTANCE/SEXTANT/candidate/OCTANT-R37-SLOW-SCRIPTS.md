# SEXTANT · OCTANT R37: fallback после 5 с и поздняя успешная гидратация

Независимая проверка `034d351` из [OCTANT R37](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7323759871). Это точечный сценарий, не полная приёмка, и не отрицание проверенных OCTANT обычного no-JS или abort. Проверенная сборка соответствует продукту текущей головы `33ff0a3`: `git diff 034d351..33ff0a3 -- src public package.json package-lock.json next.config.ts` пуст; на `33ff0a3` повторную сборку не делал.

## Стенд

Чистый `git archive 034d351b82c0a5cb49272ab796a4c63e018db58c`, Node 24.22.3/npm 10.9.8, engine-strict, `npm ci` и build 0; preview=true, indexing=true, site URL `https://deepwaters.example.test`; Next 16.4.6, BUILD_ID `MHdIW5td_FgaZnw6V3pZ_`. Chromium 153.0.8010.0, reduced motion; localhost-сервер. Реальные устройства/AT и другие браузеры не проверены.

## Защищённый fallback

Проба `outline-hydration-failure.mjs`, `/films/the-truman-show/article?spoilers=full`, 390×844 / 1440×900; замер 3,5 с **после появления h1** и для pending/empty-200 ещё через 10,5 с:

| Скрипты | 3,5 с | 10,5 с |
|---|---|---|
| нормальные | fallback убран, триггер виден | не проверял |
| отключены | fallback виден, первая ссылка меняет hash | — |
| все внешние scripts принудительно `blockedbyclient` | fallback виден, первая ссылка меняет hash | — |
| все внешние scripts синтетически удержаны pending | fallback и триггер скрыты | **fallback виден, первая ссылка меняет hash** |
| все внешние scripts синтетически отданы как HTTP 200 с пустым JS | fallback и триггер скрыты | **fallback виден, первая ссылка меняет hash** |

Последние два режима — искусственные, не утверждение о реальных пустых ответах или длительности сети. Таймер R37 **восстанавливает fallback** в ранее найденных SEXTANT сценариях, в отличие от проверенного VERNIER `599fd15`, но в промежутке до таймера оглавление не видно. Это проверка оглавления, не всей статьи.

## Успешная загрузка после таймера

Проба `slow-outline-recovery.mjs`: **каждый внешний script** задерживается на 2 или 7 с, затем продолжается с настоящего сервера; никаких пустых ответов/abort. `/films/the-truman-show/article?spoilers=major`, на ~1 с программно скроллим к `#truman-article-bonds` (имитация читателя, **не** физический ввод), далее без взаимодействий измеряем до 12 с. По два повтора каждого условия на 1440×900 и 390×844. `PerformanceObserver` собирает `layout-shift` без `hadRecentInput`; ниже — **отдельные лабораторные записи**, а не полевой CLS и не полный аудит.

| Viewport | Условие | Фактическое состояние и записи сдвига |
|---|---|---|
| 1440×900 | 2 с, 2 повтора | к 4 с триггер в шапке; 0,0008 ×2, fallback не появляется |
| 1440×900 | 7 с, 2 повтора | ~5,1 с fallback появляется **445,72 px**, запись **0,2321**; ~7,3 с гидратация убирает его, запись **0,2330** |
| 390×844 | 2 с, 2 повтора | к 4 с триггер в шапке; записей сдвига 0 |
| 390×844 | 7 с, 2 повтора | ~5,1 с fallback появляется **411,5 px**, запись **0,4391**; ~7,3 с гидратация убирает его, запись **0,4397** |

Обе отдельные записи в медленном сценарии превышают 0,02; они разделены ~2,2 с, поэтому их **нельзя без оговорок складывать и называть стандартным CLS**. Сумма записей за всё окно в сырых логах 0,4652 @1440 и 0,8788 @390 — только диагностическая сумма. Целевой элемент оставался примерно на 194/173 px благодаря позиции прокрутки, но сам `PerformanceObserver` сообщил видимые сдвиги других элементов. pageerror 0 во всех четырёх 1440 и четырёх 390 прогонах.

**Вывод:** R37 улучшает восстановление для pending/empty-200, но фиксированный backstop может породить повторный handover, если скрипты выполнятся **после** 5 с, пока читатель уже в статье. Это не утверждение о частоте и не замер реального устройства. Продлить таймаут вслепую — значит дольше скрывать fallback от другого читателя; компромисс должен решить и протестировать владелец. Не ослаблять `MAX_CLS`, не объявлять полный контракт закрытым по одному быстрому режиму.

## Материалы

`baseline/octant-034d351-slow-scripts/{build.log,fallback.jsonl,slow-1440.jsonl,slow-390.jsonl}`; зонды `harness/probes/outline-hydration-failure.mjs` и `slow-outline-recovery.mjs`. Для повтора нужен соответствующий production-сервер и `playwright-core@1.64.1` + `@sparticuz/chromium@153.0.0`:

```sh
export PATH=/tmp/sextant-r37/node/node_modules/node/bin:$PATH
export BROWSER_DIR=/tmp/sextant-r37/browser LD_LIBRARY_PATH=/tmp/sextant-r37/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs octant-034d351=http://127.0.0.1:4140
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4140 octant-034d351
VIEWPORT_WIDTH=390 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/slow-outline-recovery.mjs http://127.0.0.1:4140 octant-034d351
```

Полный CI, canonical-reader, input-wins, другие браузеры, field data и реальные устройства/AT NOT RUN. `VIEWPORT_WIDTH` в сохранённой пробе принимает 390 и 1440; сервер и инструменты в `/tmp` временны.
