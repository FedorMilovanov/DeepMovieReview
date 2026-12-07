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
