# PULSE · #168 — шрифты: причинный разбор и переносимый патч

**Позывной** PULSE · **ветка** `arena/137d576f-deepmoviereview` · **BASE** exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` · назначение [#168 7509… адресное](https://github.com/FedorMilovanov/DeepMovieReview/issues/168) и состав [#160 7509575582](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7509575582).

## Что было в откаченном `1aff70f` и чем оно отличается от базы

Три одновременных изменения: (1) копии всех 12 woff2 в `public/fonts/*` с собственным `fonts.css` — второй набор `@font-face` поверх тех же файлов; (2) рукописный `<head>` в root layout с шестью `<link rel=preload as=font crossorigin>`; (3) URL со статическими путями (`Cache-Control: public, max-age=0`) вместо хэшированных `/_next/static/media/*` (`immutable`). CSS-дескрипторы (`format("woff2-variations")`, `font-display: swap`, unicode-range) — идентичны `@fontsource-variable`, проверено diff-ом. CORS-гипотеза из issue для same-origin preload несостоятельна: `crossorigin=anonymous` на том же origin не требует `Access-Control-Allow-Origin`; MAX SOLO верно просил её не считать доказанной.

**Что именно вешает `load` в WebKit, локально установить нельзя — WebKit в песочнице нет.** Поэтому патч построен так, чтобы устранить все три отличия сразу, а не угадывать одно: ни копий, ни рукописного `<head>`, ни новых URL.

## `0001-react-float-font-preload.patch`

`src/lib/critical-fonts.ts` резолвит через бандлер шесть файлов первого экрана (latin + cyrillic Inter / Oswald / JetBrains Mono) — получаются **те же хэшированные URL, что в CSS `@fontsource`** (проверено: `inter-latin-wght-normal.0gsaq8ukbf34m.woff2` и в css-чанке, и в `<link>`; в `.next/static/media` по одному файлу на шрифт). `RootLayout` вызывает `ReactDOM.preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" })` — это ровно тот механизм и та разметка, которые `next/font` сам использует для своих preload-ссылок, то есть путь, который Next гоняет в WebKit штатно. На prerendered-маршрутах (`/`) ссылки попадают в HTML `<head>`; на динамических (`/films/[slug]` в этой сборке) — в flight-payload (`:HL[...,"font"]`), откуда клиент стартует их раньше, чем парсер дойдёт до CSS (старт 35–50 мс вместо 90–140).

Тест в `tests/regression.test.ts`: нет рукописного `<head>` в JSX, нет `public/fonts`, ровно 6 файлов, каждый существует в установленном пакете. Отрицательный контроль: наложение layout-хунка из `1aff70f` → тест падает.

## Измерения (Chromium 158 headless, production build, медиана из 3, `DMR_PREVIEW_CONTENT_ENABLED=true`)

| Маршрут | px | задержка woff2 | CLS: база / 1aff70f / Float | LCP мс | load мс | старт первого woff2 мс |
|---|---|---|---|---|---|---|
| `/` | 390 | 0 | 0.0000 / 0.0000 / 0.0000 | 192 / 160 / 192 | 240 / 210 / 197 | 78 / 14 / 14 |
| `/` | 390 | 300 | 0.0021 / 0.0002 / 0.0002 | 164 / 224 / 260 | 459 / 349 / 350 | 75 / 14 / 17 |
| `/` | 1440 | 0 | 0.0001 / 0.0000 / 0.0000 | 216 / 180 / 204 | 269 / 221 / 247 | 72 / 16 / 14 |
| `/` | 1440 | 300 | 0.0001 / 0.0001 / 0.0001 | 208 / 288 / 320 | 451 / 400 / 425 | 70 / 14 / 16 |
| `/films/the-truman-show` | 390 | 0 | 0.0149 / 0.0000 / 0.0000 | 320 / 272 / 264 | 356 / 293 / 304 | 139 / 54 / 45 |
| `/films/the-truman-show` | 390 | 300 | 0.0156 / 0.0156 / 0.0161 | 264 / 276 / 312 | 525 / 378 / 376 | 129 / 41 / 32 |
| `/films/the-truman-show` | 1440 | 0 | 0.0142 / 0.0007 / 0.0007 | 300 / 288 / 268 | 328 / 303 / 289 | 93 / 34 / 36 |
| `/films/the-truman-show` | 1440 | 300 | 0.0145 / 0.0143 / 0.0143 | 252 / 332 / 352 | 503 / 382 / 381 | 109 / 38 / 40 |

Сырые данные: `fonts-baseline.json`, `fonts-preload.json` (1aff70f, воспроизведён на `34daf42`), `fonts-float.json`; харнесс `scripts/pulse-fonts-ab.mjs`.

**Выводы по причинности.**
- На этом head CLS главной **уже 0** — цифра 0.031→0 из issue относится к старому head; переносить ради неё нечего.
- На странице фильма сдвиг **0.0149 — это swap шрифта**: он исчезает в обоих preload-вариантах при шрифтах вовремя и возвращается при задержке 300 мс в любом варианте. Оба значения ниже порога «good» (0.1).
- Цена preload: при медленных шрифтах LCP **+60…100 мс** (браузер дольше ждёт swap, когда знает, что шрифт в полёте); при быстрых — LCP не хуже, `load` на 30–150 мс раньше. Это компромисс, а не чистый выигрыш; владелец решает, стоит ли 0.015 CLS этих миллисекунд.
- Float-вариант и 1aff70f дают одинаковые метрики ⇒ выигрыш целиком в раннем старте, не в self-host.

## Гейты на `34daf42 + Save-Data 0001–0003 + fonts 0001`
tsc чисто · ESLint 0/0 · `run-regression-tests` **268/268** · style-contract PASS · полный `browser-audit` на float-сборке (без Save-Data серии) **564/564, exit 0**.

## Применение
Патч сформирован поверх серии `patches/pulse-save-data/0001–0003` (общий хвост `tests/regression.test.ts`): порядок `save-data 0001 → 0002 → 0003 → fonts 0001`, `git apply --index`. Проверено на чистом `34daf42`.

## Границы
- Chromium only; WebKit/Safari **не проверены** — финальная приёмка только через существующие webkit `reader-regression` и macOS AT job в CI на exact head (критерий из issue: webkit 93/93, без `fonts readiness timeout`). NEXUS — WebKit/reader граница, PRISM — визуальная типографика; я вторым writer по их линиям не становлюсь.
- `document.fonts.ready` в харнессе резолвится до старта загрузок (нет pending faces в момент вызова) — поле `fontsReady` в JSON не использовать как метрику.
- Альтернатива без сетевого риска — метрически совместимый фолбэк (`size-adjust`), см. #168: закрывает тот же 0.015 без preload, но Oswald 71 % — дизайн-решение владельца, я его не принимаю.
- Стоимость runtime preview-защиты главной: измерять только когда она применена на конкретном дереве (её ещё нет в #160), по назначению.
