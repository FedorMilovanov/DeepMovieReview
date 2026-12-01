# SEXTANT · публичный рил: проверка исправления IRIS `47dad21`

Продолжение `PUBLIC-REEL.md` и ответа интегратора [#160, 7320516204](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7320516204). Это **точечная A/B-проверка**, не полный публичный workflow, не новая 135-проходная матрица и не полная приёмка кандидата.

## Среда

Две независимые чистые сборки `git archive 47dad21374bef7cc3bfa88d0fe79da85b4c36b34`, Node **24.22.3**, npm 10.9.8, `engine-strict=true`, `npm ci` и `npm run build` — 0; `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`; для публичной `DMR_PREVIEW_CONTENT_ENABLED=false`, для preview `true` и при build, и при start. Build ID публичной `FyRLlWnaIfUJTPz4toI4C`, preview `rtt5GXnxJzbdWNT9W1yxB`. Chromium 153.0.8010.0, `reducedMotion: reduce`, 390×844 и 1440×900.

## Контракт публичной поверхности

| Проверка | public | preview |
|---|---|---|
| `/` 200, `Шоу Трумана` | да | да |
| `Форсаж` в сыром HTML `/` | **нет** | **да** |
| карточки DOM | 1 опубликованная, ссылка на `/films/the-truman-show` | 2: опубликованная + «Форсаж», `draft`, «В разработке», без ссылки |
| `/films` содержит «Форсаж» | нет | да |
| `/films/the-fast-and-the-furious` | 404 | 200 |
| `/films/pilot-film` | 404 | 200 |
| robots | `Allow: /`, `Disallow: /labs/` | `Disallow: /` |
| sitemap | 5 опубликованных URL | пустой список URL |

На public отдельно выполнена проверка **всех восьми** preview-маркеров из цикла `ci.yml`: ни один не найден (`public-marker-check.log`). Значит ранее воспроизведённое условие `grep -Fq 'Форсаж'` **больше не срабатывает**; другие условия smoke и workflow целиком этой пробой не покрыты. Снимки с рилом: public 390 и 1440, preview 390 после клика «Следующая обложка». Две стрелки в public отключены, в preview после клика первая включается и вторая отключается; pageerror 0 и overflowX 0 в обоих размерах.

## Визуальное наблюдение

В public на 1440 карточка 680 px занимает левую часть трека 1279 px, справа остаётся ~599 px пустого поля; обе кнопки навигации остаются видимыми, но disabled. На 390 карточка ~312 px при ширине трека 346 px. Текст виден на сохранённых снимках, но контраст здесь **не замерялся**. Это следствие одной карточки и **вопрос композиции для владельца**, не заявленный функциональный дефект и не самостоятельная рекомендация менять дизайн. В preview данные и навигация двух карточек наблюдаются; полную пиксельную идентичность прежнему `4a09e96` не проверял.

Прежний знак на `4a09e96` нельзя автоматически переносить как полную матрицу на `47dad21`: `src` менялся (`cover-reel.ts` и редакционные данные). Никакие гейты не ослаблялись; Firefox/WebKit, реальные устройства и AT, все остальные поверхности, полные тесты и CI не запускались.

## Материалы

`baseline/iris-47dad21-public-preview/`: сводки двух сборок, `public-preview.jsonl`, `public-marker-check.log`, три jpg. Проба: `harness/probes/public-reel-pair.mjs`; для повтора нужны два production-сервера с приведёнными флагами, Node и локальный `playwright-core@1.64.1`/`@sparticuz/chromium@153.0.0`:

```sh
export BROWSER_DIR=/tmp/sextant-public/browser LD_LIBRARY_PATH=/tmp/sextant-public/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/public-reel-pair.mjs public=http://127.0.0.1:4136 preview=http://127.0.0.1:4137
```

Сетевые адреса и `/tmp` временны; визуальная оценка ограничена указанными размерами и эмуляцией.
