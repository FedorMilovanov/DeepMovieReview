# Опровергнутые гипотезы (в том числе мои собственные)

Записи ниже — это проверки, которые **не нашли дефекта**. Они здесь потому, что
«не проверял» и «проверил, чисто» — разные утверждения, и второе должно оставлять след.

## 1. `projectFilmModule` пропускает `autopsy|biblical-synthesis|final-synthesis` без фильтра — РИСКА НЕТ

**Моё утверждение (в первом отчёте):** «`projectFilmModule` пропускает три вида без
фильтрации полей — это остаётся риском».

**Причина ошибки:** я прочитал только `switch` и не заметил первую строку функции.

```ts
export function projectFilmModule(module: FilmModule, level: SpoilerLevel): FilmModule | null {
  if (!canRevealSpoiler(level, module.spoilerLevel)) return null;   // ← гейт модуля
  switch (module.kind) {
    …
    case "autopsy":
    case "biblical-synthesis":
    case "final-synthesis":
      return module;        // ← «unfiltered» только ВНУТРИ уже разрешённого модуля
```

`truman-mod-autopsy` и `truman-mod-biblical` — `ENDING`, `truman-mod-final` — `FULL`.
Проверено на `:3400`:

```
NONE            mod-autopsy=0 mod-final=0 mod-biblical=0
?spoilers=major mod-autopsy=0 mod-final=0 mod-biblical=0
?spoilers=ending mod-autopsy=1 mod-final=0 mod-biblical=1   ← ровно по гейту
```

Пас-сквозь не пропускает ничего, чего не разрешил модуль. **Не дефект.**

## 2. Три «фокусируемых элемента нулевого размера» — `inert` работает

**Что я увидел:** на каждой странице 3–4 элемента с `tabIndex >= 0` и `0×0`
(`BUTTON.menuButton display:none`, два `<a>` внутри `nav#site-menu`).

**Почему это оказалось ложной тревогой:** `inert` элементы **сообщают** `tabIndex === 0`,
но не фокусируются. Мой фильтр проверял `tabIndex`, а не реальную достижимость.

Проверка реальным поведением:

```
1440px: nav#site-menu { inert: true, display: "none", links: ["0x0","0x0"],
                        links[0].focus() -> document.activeElement !== link  (false) }
 390px: то же
```

И последовательный Tab (10 нажатий) на 1440 и 390 не попадает ни в один скрытый элемент:

```
1440px: skip → бренд → Фильмы → О журнале → хлебные крошки → уровень спойлеров…
 390px: skip → бренд → Меню → хлебные крошки → уровень спойлеров…
```

`focusTest: false` — ссылка в закрытом меню не получает фокус. **Не дефект.**

## 3. Мёртвые внутренние ссылки и якоря — нет

- 33 уникальных внутренних цели со всех ключевых маршрутов: **0 ответов 4xx/5xx**.
- 785 якорных ссылок на той же странице: **0 без соответствующего `id`**.

## 4. Невалидные и враждебные параметры — fail-closed

| Запрос | films | dive | study |
|---|---|---|---|
| `?spoilers=` | 200 | 200 | 200 |
| `?spoilers=xyz` | 200 | 200 | 200 |
| `?spoilers[]=major` | 200 | 200 | 200 |
| `?act=../etc/passwd` | 200 | 200 | 200 |
| `?spoilers=%00` | 200 | 200 | 200 |

Ни одного 5xx. `?spoilers=xyz` падает в NONE, а не вверх: `Стена и дверь`=0,
`Клетка, где всё безопасно`=0. Дублирование параметров: первый побеждает —
`full&none` даёт autopsy=1, `none&full` даёт 0, то есть выше заявленного уровня
ничего не открывается.

## 5. 34/36 «битых» изображений — артефакт моего пробника

Стиллы `?spoilers=ending` лежат внутри свёрнутого `<details>`; `loading="lazy"`
не срабатывает, пока он закрыт, и `naturalWidth === 0` — это нормальное
поведение, а не отсутствующий файл. После раскрытия appendix:
**36 из 36 загружены, 0 битых, 0 ответов 4xx**. `assets/film-stills/` (34 файла)
отслеживается git и отдаётся маршрутом `src/app/film-stills/[file]/route.ts`.

## 6. `/article` 308 — намеренный редирект, не обрыв

`src/app/films/[slug]/article/page.tsx:28` делает `permanentRedirect` на
`/films/${slug}` с сохранением уровня спойлеров. 308 — правильный код для
постоянного переноса с сохранением метода.

## 7. Reduced-motion переключатель: работает, включая отключение указателя

Проверено A/B на одном и том же кадре (`figure.livingFrame`, appendix открыт,
кадр в центре экрана), синтетическим `PointerEvent('pointermove', {pointerType:'mouse'})`:

| Режим | `--lf-x` | `--lf-light-x` |
|---|---|---|
| `no-preference` | **-5.4px** | 1049.275px |
| `reduce` | **0px** | 50% |

При `reduce` обработчик вообще не пишет переменные — кадр стоит.
Тач-события (`pointerType: 'touch'`) игнорируются по коду.

Переключатель в интерфейсе (радио `motion-preference`) ставит
`html[data-reduced-motion="true"]` и **переживает навигацию и перезагрузку**
(localStorage): `system → reduced` → после `goto('/films')` и `reload()` остаётся `reduced`.

### Отдельно: чего я НЕ смог доказать

Параллакс не срабатывал от `page.mouse.move()` в Playwright при 19–25 реально
доставленных `pointermove` на элемент, хотя:
- `onPointerMove` привязан (`__reactProps.onPointerMove === 'function'`);
- `tier` = `high`, `reduced` = `false`;
- синтетический `dispatchEvent` даёт правильные значения.

Причину не установил. Это **не** заявлено как дефект продукта: положительный
контроль (синтетическое событие) работает, ошибок в консоли нет, а расхождение
может быть особенностью `page.mouse` в headless Chromium 158. Записано как
непроверенное.

### Отдельно: у LivingFrame на сайте ровно одно место

`film-stills`-стиллы лежат в `articleSceneStill` (обычный `<img>`), а
`figure.livingFrame` на всём сайте один — `FilmMediaFrame variant="hero"` внутри
свёрнутого `#film-evidence-appendix`. Поэтому все проверки «наведения на кадр»
должны сначала открыть appendix, иначе мышь двигается по пустому месту
(именно на это ушли три моих первых прогона).

## 8. Прогресс исследования: закрыт по уровню, не удаляется, и это сказано

Ключ `dmr:investigation:v1:<film>` **не** содержит уровня спойлеров — это выглядит
как утечка, но ею не является: `projectSessionStateForSpoilerLevel`
(`investigation-state.ts:506–535`) отбрасывает записи, чей `recordedSpoilerLevel`
выше текущего, и **не** удаляет их из localStorage.

Проверено сидом реального act-id (первая попытка использовала выдуманный
`act-synthesis` вместо `truman-act-synthesis` — артефакт пробника):

```
statuses:
  "Сохранённые исследования более глубоких уровней скрыты, но не удалены: 1."
  "Можно оставить вопрос открытым — завершение не требует правильного ответа."
disclosure: true
stored: true
synthesisTitleVisible: false
```

Читателю сказано и что прогресс скрыт, и что он не потерян — это `role="status"`,
то есть ещё и объявляется. **Не дефект; сделано правильно.**

## 9. Прогресс сеанса: изоляция по уровню работает, но ключ не был привязан к фильму

Изоляция по сеансу и уровню — реальна и проверена:

```
ses01 MINOR -> dmr:session:truman-session-01:MINOR
ses02 MAJOR -> dmr:session:truman-session-02:MAJOR   (ключ ses01 не тронут)
ses02 ENDING-> dmr:session:truman-session-02:ENDING
collisions: none
```

**Дефект был в третьем измерении.** Ключ
`dmr:session:${session.id}:${session.spoilerLevel}` не содержал фильм. Сегодня
`truman-session-01` уникален только потому, что сеансы есть ровно у одного
фильма (`sessionDefinitions` = `[trumanDoorSession, trumanKitchenSession]`), и
ничто в типе, загрузчике или проекции не требует глобальной уникальности id.
Первый же второй фильм с `session-01` открылся бы с чужими отметками.

**Исправлено** в `0785ab9`: ключ теперь
`dmr:session:${session.filmSlug}:${session.id}:${session.spoilerLevel}`;
`FilmSessionProjection.filmSlug` уже был, новых данных не потребовалось.
Проверено на живой сборке, guard-тест mutation-checked.

## 10. «У сеанса и дайва нет no-JS фолбэка» — тоже артефакт пробника

Я искал `<noscript>` и нашёл его только на study-странице (4381 знак), а у
`/session` и `/dive` — лишь 205-знаковый CSS-блок. Вывод был неверным: Next.js
оставляет клиентский контент в DOM, а `<noscript>` — не единственный способ
доставить текст.

Измерено с `javaScriptEnabled: false`:

| Страница | символов | слов | содержательный текст |
|---|---|---|---|
| `/study/kitchen?spoilers=major` | 6977 | **1077** | да |
| `/session?spoilers=minor` | 5584 | **887** | да |
| `/dive?act=bonds&spoilers=major` | 6125 | **884** | да |

Сеанс начинается с собственного честного предупреждения: «Инструмент сеанса
работает только с JavaScript — без него полотна и отметки не двигаются.
Разбор главы открыт и без него: читать в режиме чтения». То есть читатель без
JS получает и объяснение, и путь к тексту. **Не дефект.**

## 11. Структурная проверка шести маршрутов — чисто

Проверено: ровно один `h1`, нет пропусков уровней заголовков, нет дублей `id`,
у всех `img` есть `alt` (в т.ч. пустой декоративный), нет ссылок и кнопок без
доступного имени, есть `lang` и `main`, нет вложенных интерактивных элементов.

```
/                                     OK
/films                                OK
/methodology                          OK
/films/the-truman-show                OK
/films/the-truman-show?spoilers=full  OK
/films/the-truman-show/making         OK
```

## 12. Хронометраж: три разных числа, все атрибутированы

На странице живут 102, 103 и 104 минуты. Это не противоречие: 102 — точный
хронометраж издания из мастера (6177.792 с = 102 мин 58 с, подписано
«102 мин 58 с издания»), 103 — карточка Blu-ray.com («Технические данные
целевого издания»), 104 — официальная карточка студии с прямой оговоркой, что
округление не является хронометражем мастера. Каждое число несёт свой источник.

## 13. `sources-method=39` — я прочитал чужую строку

`canonical-inventory` печатает по строке на фильм. В моём выводе
`sources-method=39` стояло на строке **the-fast-and-the-furious**, а выше —
`the-truman-show` с его 36. Я отнёс число не тому фильму.

Проверено через скомпилированный реестр:

```
pilot-film               | modules: 14 | sources-method sources: 1
second-fixture           | modules:  3 | sources-method sources: 1
the-truman-show          | modules: 16 | sources-method sources: 36
the-fast-and-the-furious | modules: 16 | sources-method sources: 39
```

36 у Трумана = 15 `NONE` + 21 `FULL`; в HTML на `?spoilers=full` отрендерены
все 36 уникальных `truman-src-*`. Расхождения нет. **Не дефект.**

## 14. Инструменты, которые никто не вызывает, — но они работают

Четыре скрипта в `scripts/` не упомянуты ни в `package.json`, ни в CI:

| Скрипт | Запуск | Результат на `ddd5e24` |
|---|---|---|
| `reader-continuation-audit.mjs` | `node ... <base>` (позиционный аргумент) | **14 PASS; 56 real consent-link transitions** |
| `canonical-inventory.mjs` | `node ...` | инвентарь реестра, 249 строк |
| `reader-anchor-comparison.mjs` | `node ... BASE CANDIDATE` | нужен **baseline URL** — один аргумент не принимает |
| `read-a11y-evidence.mjs` | мост для чтения артефактов Actions | не запускается здесь |

Гейт `reader-continuation-audit` — содержательный (56 переходов по ссылкам
согласия на 7 вьюпортах × JS on/off) и **проходит**. Он не входит в обязательный
набор, поэтому его падение никто бы не заметил; это записано как наблюдение,
а не как исправление: включение нового гейта в CI — решение владельца.

`reader-anchor-comparison` требует **две** URL-базы, поэтому мой вызов с одной
упал на `assert.ok(baseline && candidate)` — это не поломка скрипта.

## 15. Гейт `study-evidence.mjs` был не красным, а **непроходимым**

`study-evidence.mjs` (30 браузерных проверок) не запускается ни на одном PR:
`study-evidence.yml` привязан к чужой ветке `arena/dcd061ab-…`. Пока он не
входил в обязательный набор, его состояние было неизвестно. Я запустил его на
preview-сборке: **29 PASS / 1 FAIL**.

Падала РЕД.56 — «reel states honest availability». Проверка искала элемент
`{state:"draft", text:/В разработке/}` внутри `.coverReelAvailability`. Такого
элемента не существует ни в одной сборке:

- черновая карточка рендерит `<span className="coverReelStatus">` **без**
  `data-state` (`src/components/home/cover-reel.tsx:48`), потому что у неё нет
  `href` — вести некуда;
- публичная сборка вообще вырезает черновик (`src/data/cover-reel.ts:48`)
  именно потому, что публичный смоук `ci.yml` запрещает маркер «Форсаж» на `/`.

То есть проверка требовала бейдж, которого компонент не печатает **никогда**, и
не могла пройти ни на публичной, ни на preview-сборке. Хуже: она противоречила
уже существующему unit-тесту `regression.test.ts:7924` («draft status once, in
the right slot»), который прямо требует `data-state="draft"` **не** выводить
(строка 7935: `assert.ok(!html.includes('data-state="draft"'))`).
Два гейта на один контракт утверждали противоположное; красным был тот, который
никто не запускал.

Исправлено в селекторе, а не ослаблением: проверка читает `.coverReelCard` и
требует, чтобы **каждая** карточка совпала ровно с одной легальной формой —
published (бейдж `data-state="published"` + CTA, без строки статуса) или draft
(строка `.coverReelStatus` + `role="group"` с меткой «в разработке», **без**
бейджа). Правило тотальное и не зависит от режима сборки.

| Сборка | Карточек | РЕД.56 |
|---|---|---|
| preview (`DMR_PREVIEW_CONTENT_ENABLED=true`) | 2 (published + draft) | PASS |
| public (draft вырезан) | 1 (published) | PASS |
| preview + мутация «draft печатает бейдж» | 2 | **FAIL** (пойман) |

Мутация проверена в обе стороны, исходники восстановлены. Итог на честной
сборке: **STUDY_EVIDENCE OK (30 checks)**.
