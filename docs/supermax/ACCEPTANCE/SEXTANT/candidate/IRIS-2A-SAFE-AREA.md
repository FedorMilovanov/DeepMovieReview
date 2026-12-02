# SEXTANT · IRIS `2a54964`: safe area панели оглавления

Независимая проверка исправления находки 22 (`SAFE-AREA-OUTLINE.md`), на **точной голове IRIS** `2a5496467747bf860d384c73f71c969b73caa00c` на момент начала прогона. Это узкая геометрическая/клавиатурная проверка панели, не весь мобильный путь и не знак всего кандидата. Сравнение с моей прежней Node-24 сборкой `4a09e96` — разные головы и много других изменений, а не изоляция одного патча.

## Стенд и методы

Чистый git archive, Node 24.22.3/npm 10.9.8, `engine-strict=true`, `npm ci` и production build 0, Next 16.4.5, BUILD_ID `o3P38BhHPeW3W5aYSQMQY`, preview=true, indexing=true, origin `https://deepwaters.example.test`; локальный `next start`. Chromium 153.0.8010.0 / Playwright 1.64.1, reduced motion. CDP `Emulation.setSafeAreaInsetsOverride` задаёт **физические** края, без подмены CSS. Досье `/films/the-truman-show/article?spoilers=full` перенаправляется на `/films/the-truman-show?spoilers=full`. Панель открыта с фокуса на trigger клавишей Enter. С `dir=rtl` документ менялся программно после загрузки: это только проверка направленности физической геометрии, **не** локализованная версия и не утверждение полной RTL-поддержки.

## 1. Геометрия и регрессия находки 22

| CDP viewport/insets top,left,right,bottom | Было `4a09e96` LTR, граница | Стало `2a54964`, LTR и инъецированный RTL |
|---|---:|---:|
| 844×390 / 24,44,20,21 | 464…844, на 20 px в правой зоне | **444…824**, внутри 44…824 |
| 390×844 / 44,20,0,34 | 0…390, на 20 px в левой зоне | **20…390**, внутри 20…390 |
| 844×390 / 0,0,0,0 | 464…844 | **464…844**, без изменения |

Дополнительно 320×568 (24,36,28,24): **36…292**; 720×720 (20,30,45,20): **30…675**; 721×720 (те же insets): **296…676**; 1440×900 (20,80,60,20): **1000…1380**. В обоих направлениях все 14 панелей находились внутри заданных физических левой/правой и нижней безопасных границ; ни один `scrollWidth` не превысил viewport. На 721 px меняется схема full-width → фиксированная панель, но в этих двух точках геометрия остаётся внутри.

**Закрываю находку 22 в её исходных двух CDP-геометриях** на этом SHA, с сохранением оговорки о реальных вырезах: эмуляция не доказывает отображение на физическом устройстве, Safari/WebKit или работу других комбинаций. Все measured срезы сделаны после открытия; это не оценка динамики и не обещание для всех insets/локалей.

## 2. Клавиатура, RTL-симуляция и fallback

`safearea-matrix.mjs`: во всех 14 комбинациях Enter открыл панель (`aria-expanded=true`), следующий Tab дал фокус первой ссылке с `:focus-visible`, Escape закрыл и вернул фокус на trigger; после повторного открытия Enter на первой ссылке обновил hash `#truman-article-method` и сфокусировал `#truman-article-method-title`. Это проверка по DOM и CSS-псевдоклассу, не оценка видимости каждого пикселя фокусной рамки.

`safearea-outline-keyboard.mjs`: на portrait, landscape и narrow-both, LTR + инъецированный RTL, **6 × 11** последовательных Tab по всем ссылкам: активный элемент оставался в панели, имел `:focus-visible`, его rect целиком попадал в rect панели и не попадал под sticky-heading; панель прокручивалась (до 294/615/592 px). Enter на последнем пункте дал `#article-verdict`, focus `article-verdict-title` и закрыл панель. Не полная клавиатурная/AT-приёмка сайта.

`outline-hydration-failure.mjs` @390/1440 без инъекции направления: no-JS и синтетический abort дают видимый fallback и работающий первый hash; empty-200 на 3,5 с ещё скрыт, на 10,5 с виден/работает; synthetic pending скрыт на 3,5 и 10,5 с. 30-секундное восстановление и поздний-success при этом прогоне **не** измерялись. Эти искусственные условия не означают, что сервер реально возвращает пустой JS или зависает.

## 3. Данные и пределы

`baseline/iris-2a54964/{build.log,safearea.jsonl,keyboard.jsonl,screens.jsonl,fallback.jsonl}` и 4 снимка `landscape/portrait-{ltr,rtl}.png`. На снимках LTR панель расположена внутри эмулированных физических краёв; на RTL-симуляции в landscape физически правое выравнивание сохраняется, а кнопка оказывается слева — это **не** знак дизайна или приемлемости реального RTL. На 34 контекста HTTP 200, без pageerror/ошибок harness.

```sh
export PATH=/tmp/sextant-optics/node/node_modules/node-linux-x64/bin:$PATH BROWSER_DIR=/tmp/sextant-optics/browser LD_LIBRARY_PATH=/tmp/sextant-optics/libs/lib:$LD_LIBRARY_PATH
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/safearea-matrix.mjs http://127.0.0.1:4147 iris-2a54964
CASES=landscape,portrait SHOT_DIR=docs/supermax/ACCEPTANCE/SEXTANT/baseline/iris-2a54964 node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/safearea-matrix.mjs http://127.0.0.1:4147 iris-2a54964
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/safearea-outline-keyboard.mjs http://127.0.0.1:4147 iris-2a54964
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/outline-hydration-failure.mjs iris-2a54964=http://127.0.0.1:4147
```

Firefox/WebKit, физические устройства и вырезы, настоящая RTL-локаль, AT, весь mobile-path и CI, другие страницы и экстремальные сочетания insets **NOT RUN**. Визуально посмотрены три снимка: landscape/portrait LTR и landscape RTL; четвёртый сохранён без заявления о полном ручном ревью.
