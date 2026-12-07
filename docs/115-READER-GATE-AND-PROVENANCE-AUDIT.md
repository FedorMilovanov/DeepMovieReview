# 115. Гейты читателя и provenance: что сломано в кандидате #160 и что исправлено

> Статус: аудит и исправления в ветке `arena/9b33a47f-deepmoviereview` (BASE `4fc661bf`, кандидат `34daf42a`; коммиты `32934484` (исправления), `e0a049a6` (доказательства), `26cc5fbf` (кадр #165), `d8612ad0` (коррекция измерения печати)). Всё ниже — локальные измерения в песочнице. Это не результат CI и не утверждение о production.

## 0. Окружение и границы

Node 24.23.0, npm 11.21.3, ffmpeg 7.0.2-static (колесо PyPI `imageio-ffmpeg==0.6.0`), Chromium 158.0.8127.0 (headless shell), playwright-core 1.64.1; 2 CPU, 3.8 GiB. Шрифты в песочнице — только те, что отдаёт приложение.

Локально **не** запускались: Firefox, WebKit, реальные экранные дикторы, native iOS, gitleaks.

## 1. Холодный deep-link: гейт измерял состояние до того, как продукт его исправил

**Симптом.** `scripts/canonical-reader-audit.mjs` упал на неизменённом продукте: `cold paragraph landing 1920px: {"top":-632.046875,"expected":206}`.

**Механизм.** Продукт держит линию приземления, пока раскладка не устоится (`src/components/reader-initial-anchor.tsx`: ждёт `document.fonts.ready`, затем 120 мс структурной тишины, затем перенаводит до 2.5 с). Аудит же решал, что «устоялось», по эвристике «top и scrollY не менялись 4×80 мс». Неправильное приземление тоже удовлетворяет этой эвристике, пока идёт гидратация.

**Измерение** (`docs/115-AUDIT-EVIDENCE/cold-anchor-audit-timing.mjs`, 1920×1080, задержка `.woff2` 300 мс, 6 прогонов):

| условие | вердикт старого сэмплера | конец через 9 с |
|---|---|---|
| тихая машина | 6/6, дрейф 0.0 | 6/6, дрейф 0.0 |
| 3 busy-loop на 2 ядрах, первый прогон | 2/6: −234 px на ~1.56 с | 6/6, дрейф 0.0 |
| 3 busy-loop на 2 ядрах, повторный прогон на 32934484 | 1/6: −234 px на 1.67 с | 6/6, дрейф 0.0 |

Продукт исправлял приземление через ~390 мс после гидратации (`scrollIntoView` в 1.95 с и 2.03 с). Ошибался гейт, не читатель.

**Решение.** Компонент публикует состояние на корневом элементе: `data-reader-anchor="holding"` до первого прицеливания и `"settled"`, когда удержание закончилось по любой причине. Аудит ждёт `settled` (15 с, затем явная ошибка). Контракт закреплён в `tests/regression.test.ts`.

**Проверка.**

- тихая машина: 91/91 за 1 мин 44 с; под нагрузкой: 91/91 за 2 мин 26 с;
- мутация «удержание не перенаводит»: `cold paragraph landing 1280px: {"top":1.28125,"expected":182}`;
- мутация «сигнал убран»: таймаут, exit 1.

**Побочный эффект.** Аудит стал длиннее (65 с → 106 с): 14 холодных комбинаций теперь ждут окончания удержания.

**Что остаётся.** Коррекция начинается только после гидратации; под нагрузкой читатель сидел на неправильном приземлении от свопа шрифтов (~1.06 с) до гидратации (~1.56 с). Это свойство перенесённого из OCTANT решения, а не найденный дефект; исправление потребовало бы менять контракт reader-вертикали.

Критерий закрытия #167 на этой голове выполнен: 10/10 на 768×1024 (дрейф −0.41) и 1280×800 (+0.28) при задержке 700 мс (`docs/115-AUDIT-EVIDENCE/cold-anchor-10x-700ms.txt`). Карантин `DMR_COLD_ANCHOR_DEFECT` в `.github/workflows/ci.yml` отсутствует.

## 2. РЕД.110, экран: контрольная сумма обрезана при 721–901 px

**Симптом.** Последние шесть символов SHA-256 (`B3B575`) не помещаются: при 721/768/820 px они заканчиваются на x = 817.8/829.9/843.3 при ширине окна 721/768/820, то есть за экраном; `.appShell{overflow-x:clip}` убирает их без полосы прокрутки. При 900/901 px хвост выступает за правую границу ячейки на 9.9/9.2 px.

**Причина.** Оба разрешения переноса лежат внутри `@media (max-width:720px)` в `src/styles/modules/responsive.css`, а правило `@media screen` в `src/styles/modules/analysis.css` называет `.filmMethodMeta > div`, но не `.filmSourceList li > div`. Выше 720 px ячейка источника считает `overflow-wrap: normal`.

**Решение.** Новый `src/styles/modules/provenance.css` (подключён из `src/styles/film-modules.css`) даёт `overflow-wrap: anywhere` безусловно.

**Проверка** (`docs/115-AUDIT-EVIDENCE/provenance-tail-ab.txt`, A/B в одной сборке):

| ширина | хвост до | хвост после |
|---|---|---|
| 721 | 760.8–817.8 (вне окна) | 284.8–341.8 |
| 768 | 772.9–829.9 (вне окна) | 262.9–319.9 |
| 820 | 786.3–843.3 (вне окна) | 240.3–297.3 |
| 900 | 806.9–863.9 (за границей ячейки 854) | 250.9–268.9 |
| 901 | 807.2–864.2 (за границей ячейки 855) | 251.2–269.2 |
| 1024 | 838.6–895.6 | без изменений |

Ни один элемент не изменил геометрию на 11 ширинах от 390 до 1440 px: хвост просто делит строку с текстом, который уже начинался после него.

## 3. Page errors: подстрока хоста прощала чужой origin

`scripts/reading-quality-audit.mjs` прощал ошибку страницы, если сообщение содержало хост аудируемого стенда. Этому условию удовлетворяли `https://evil.example/127.0.0.1:3212/?_rsc=…`, `http://127.0.0.1:3212@evil.example/?_rsc=…`, `http://127.0.0.1:3212.evil.example/?_rsc=…`. Теперь origin каждого RSC-адреса разбирается и сравнивается (`scripts/lib/expected-page-errors.mjs`); старый предикат проваливает 2 из 3 тестов в `tests/expected-page-errors.test.mjs`.

## 4. Settled requests: адрес вместо запроса и молчащий waiter

`scripts/lib/settled-requests.mjs` определял доставку по URL, поэтому второй запрос к тому же адресу, не получивший ответа, прощался первым. Теперь доставка привязана к объекту Request (`response.request()` — тот же объект: 34/34 на статье). Кроме того, ожидание тишины не подписывалось на `response`: доставленный чанк с потерянным `requestfinished` сидел до дедлайна 10 с. Подписка добавлена. Адресный вариант проваливает обновлённый тест в `tests/style-contract.test.mjs`.

## 5. Тест-сирота и инвентарь тестов

`tests/workflow-security-contract.test.mjs` (6 тестов, workflow secret-scan) не исполнялся ни `npm test`, ни workflow. Он добавлен в `npm test`; новый `tests/test-inventory.test.mjs` падает, если любой Node-, TypeScript- или Python-тест из `tests/` не исполняется `npm test`, раннером регрессий или workflow. Удаление строки из `package.json` даёт 2 падения.

## 6. #165: кадр, на котором упал гейт, не сохранялся

**Симптом.** Job «contrast webkit» в CI упал с `Background PNG must be opaque 254 !== 255` (#165). В отчёте остались только числа.

**Причина.** `scripts/lib/rendered-contrast.mjs` записывал PNG только после того, как прошли проверка «маска не пропустила глифы», проверка непрозрачности и проверка масштаба. Любое исключение на этом пути — включая ту самую непрозрачность — теряло и оригинал, и фон. Единственный кадр, который объяснял падение, был единственным несохранённым.

**Решение.** Оригинал, фон и проверочные кадры пишутся в момент съёмки. При эскалации фона файл перезаписывается более новым кадром; хэши в отчёте по-прежнему описывают измеренный кадр. Имена файлов не изменились.

**Проверка.**

- `tests/style-contract.test.mjs`: фейковая страница, у которой второй снимок содержит один пиксель с alpha 254 внутри измеряемой строки. Гейт по-прежнему падает с той же проверкой, и оба кадра плитки остаются на диске; чистый проход разрешается. Тот же тест на модуле до правки падает: каталог пуст.
- `docs/115-AUDIT-EVIDENCE/rendered-contrast-evidence.mjs` — то же на реальном Chromium.
- Реальный прогон после правки: 31 скан, 23 оценки, 0 падений, 1369 PNG с теми же именами.

**Границы.** Само поведение WebKit в этой песочнице не воспроизводится: в 1369 PNG Chromium-прохода нет ни одного непрозрачного пикселя. #165 остаётся открытым; закрыта только потеря доказательства.

## 7. Гейты на дереве `32934484`

| гейт | результат |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | 0 warnings, 0 errors (277 файлов) |
| `npm test` | 185 Node + 265 регрессионных, 0 падений |
| `npm audit` / `--omit=dev` | 0 уязвимостей |
| preview-сборка | 27/27 страниц |
| публичная сборка + CI-шаг «Public surface access smoke test» | 23/23 страницы; exit 0, состояние `published` |
| Chromium-аудиты | investigation 28 с; acts 71 с; canonical-reader 91/91 (106 с); gate-mutations 6/6; reader-regression 93/93; mobile-path 16/16; reading-quality 33/33, 0 page errors; axe 31 скан, 0 падений; rendered contrast 31 скан / 23 оценки, 0 падений |

Полные выводы: `docs/115-AUDIT-EVIDENCE/gates-32934484.txt`, `docs/115-AUDIT-EVIDENCE/audit-suites.txt`. Файл `gates-32934484.txt` записан на дереве `32934484` (276 файлов, 184 теста); после `26cc5fbf` — 277 файлов и 185 тестов.

## 8. Прежние выводы

- **Подтверждено:** обрезание контрольной суммы на экране (829.9 px при 768 — то же число, что в `e71e126`); тест-сирота; прощение по подстроке хоста; адресный `responded` и отсутствующий `update()`.
- **Ошибка в моём измерении, исправлена (`d8612ad0`):** «print provenance guard не поглощён; печатная половина `e71e126` защищать нечего; все именованные ссылки разрешаются (44/44)». Первый прогон снимал PDF после `emulateMedia({media:"screen"})` — `page.pdf()` печатает тот лист, который эмулируется в этот момент, — и считал цитаты по `a[href^="#"]`, пропуская ссылки вида `/films/<slug>?spoilers=<level>#evidence-<id>`. На настоящем печатном листе этого дерева 24 ссылки при MINOR и 162 при FULL ведут в скрытое приложение, и ни одна не разрешается. Вывод `e71e126` верен; неверна была моя проверка.
- **Найдена причина:** «Canonical-reader: pass, но недетерминирован в песочнице… 1 падение / 1 проход на неизменном коде» (`docs/supermax/ACCEPTANCE-MATRIX.md`, строка 80) — причина в сэмплировании гейта, а не в продукте.
- **Опровергнуто:** «`bundle-tools` локально не выполним (нет ffmpeg ≥ 5.1)» (там же, строки 60 и 85) — ffmpeg 7.0.2 берётся из колеса PyPI, набор проходит 8/8.

## 9. Открытые вопросы владельцу (не менялось)

- **Досье на бумаге (РЕД.99).** На этой голове печатный лист теряет все ссылки-цитаты: 24 при MINOR и 162 при FULL, ни одна не разрешается, потому что `src/styles/article/reading-apparatus.css:226` скрывает приложение. Вариант с бумажным аппаратом измерен на `origin/arena/dcd061ab-deepmoviereview` @ `c842caaf`: 19/41/156 страниц, 26/109/414 ссылок, все разрешаются; приложение и реестр источников доходят до бумаги. Это не один файл: 1 323 строки новых CSS (paper shell, аппарат, плашка, `fonts.css`) и 9 импортов в `layout.tsx`; ветка отличается от кандидата на 1 211 файл и удаляет 7 тестов. Решение владельца: печатать приложение (большой перенос) или убрать мёртвые ссылки с бумаги (маленькая правка). Второй вариант измерен как шип (`docs/115-AUDIT-EVIDENCE/print-option-b-spike.txt`): правило `@media print { .articleShell a[href*="#evidence-"] { display: contents; } }` оставляет 0 ссылок при всех уровнях, число страниц и текст каждой страницы не меняются; при NONE оно снимает и 6 ссылок-URI; в Firefox и WebKit не проверено. Ни то, ни другое на этой ветке не сделано.
- **#161.** При FULL: 10 386 узлов, приложение 8 093, карта доказательств 5 529 — столько же, сколько VERNIER измерил на `9bd677f`.
- **`src/lib/dive-opening.ts`.** Оставлено как есть (пункт 2 в §19 владельца). У `getDiveFear`/`getDiveMemory` нет прямых тестов и один вызов — `src/app/films/[slug]/dive/page.tsx`; `docs/77-INVESTIGATION-ARCHITECTURE-CONTRACT.md` уже предлагает заменить модуль.
- **`docs/supermax/ACCEPTANCE-MATRIX.md`.** Два раздела `## 2a` и два `## 2b`; холодный deep-link записан и как снятый, и как «известный дефект под карантином», с устаревшим путём src/lib/reader-initial-anchor.ts. Документ общий, не редактировался.
- **CSP.** `script-src`/`style-src` содержат `'unsafe-inline'`; удаление требует nonce или hash и влияет на статический рендеринг.

## 10. Воспроизведение

```bash
source /home/user/tools/env.sh
npm run typecheck && npm run lint && npm test
DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true \
  DMR_SITE_URL=https://deepwaters.example.test npm run build
npm run start -- -p 3212 &
export CHROME_BIN=/home/user/tools/bin/chromium BASE_URL=http://127.0.0.1:3212
node docs/115-AUDIT-EVIDENCE/provenance-tail.mjs
node docs/115-AUDIT-EVIDENCE/cold-anchor-audit-timing.mjs 1920 1080 300 6
for i in 1 2 3; do node -e "while(true){}" & done   # нагрузка
node scripts/canonical-reader-audit.mjs http://127.0.0.1:3212
PDF_DIR=/tmp/print node docs/115-AUDIT-EVIDENCE/print-citations.mjs   # print media stays on for the PDF
python3 docs/115-AUDIT-EVIDENCE/print-citations-pdf.py /tmp/print
python3 docs/115-AUDIT-EVIDENCE/print-pages.py /tmp/print/full.pdf
```

## 11. Файлы доказательств

В каталоге `docs/115-AUDIT-EVIDENCE/`:

- `provenance-wrap.mjs`, `provenance-tail.mjs` — измерение РЕД.110; выводы `provenance-wrap-34daf42a.txt`, `provenance-wrap-32934484.txt`, `provenance-tail-ab.txt`, снимки `provenance-768-before.png` и `provenance-768-after.png`;
- `cold-anchor-audit-timing.mjs`, `cold-anchor-10x.mjs` — холодный deep-link; выводы `cold-anchor-timing-quiet.txt`, `cold-anchor-timing-load.txt`, `cold-anchor-timing-quiet-first-run.txt`, `cold-anchor-timing-load-first-run.txt`, `cold-anchor-10x-700ms.txt`;
- `print-citations.mjs`, `print-citations-pdf.py`, `print-pages.py` — бумага и DOM; выводы `print-citations.txt` (это дерево) и `print-citations-paper-dcd061ab.txt` (вариант с бумажным аппаратом);
- `print-option-b-spike.txt` — шип «убрать мёртвые ссылки с бумаги» (не применён);
- `rendered-contrast-evidence.mjs` — #165; вывод `rendered-contrast-evidence.txt`;
- `gates-32934484.txt`, `audit-suites.txt` — гейты и три прогона аудитов.
