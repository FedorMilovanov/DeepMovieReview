# 80 · Обложка: метод, плиты, числа

Обложка открывает главную: во всю ширину, во всю высоту первого экрана (`src/components/cover-hero.tsx`). Документ устроен так, чтобы **новая плита была строкой в таблице, а не переписыванием документа**. Метод не меняется от картинки к картинке; меняются мастер, пресет и числа.

## 1. Метод: кадр стоит, свет движется

Один снимок. Видео получается потому, что из кадра считается поле света, и это поле смещается — восемь секунд, после которых всё возвращается в начало. Ничего не генерируется покадрово: каждый кадр — **та же самая картинка**, сдвинутая только там, где светло.

1. Из кадра считается яркость → маска света (размытие 6 px).
2. Маска умножается на обратную величину локального градиента: у контура камня и у кромки воды градиент большой, они не двигаются. Кромка, которая ползёт, выдаёт трюк мгновенно. Насколько жёстко держать — параметр пресета `edge_guard`: у двери 1,6 (не двигается вовсе), у открытой воды 1,1 (рябь — это тоже края, и замораживать её нельзя).
3. Два бегущих поля смещения (гармоники с целыми периодами по кадру и по времени) двигают картинку только там, где светло.
   У стоящей воды есть отдельное движение, которого смещением света не получить: рябь. Пресет может задать `ripple: (пиксели, линия воды, волн по ширине)` — ниже линии воды отражение медленно уезжает вбок, маскированное светом, поэтому тёмный камень стоит.
4. Пиксели у 255 не пульсируют: им некуда светлеть, и пульс там читался бы как мигание. Дыхание яркости — 3,5 %, только по освещённой части.
5. Петля: все периоды кратны 1/8 Гц, поэтому последний кадр сходится с первым.

Рендерер один на все плиты, пресеты — в `scripts/brand/render-threshold-loop.py`: `arch`, `cover`, `threshold`.

## 2. Какая плита сейчас на первом экране

| Плита | Пресет | Мастер | Где | Статус |
|---|---|---|---|---|
| **Арка** — кольцо чёрного камня над водой, золото ползёт по внутренней поверхности | `arch` | `images/art/cover-arch.png`, 1672×941 | первый экран главной | **на экране** |
| Вода — шахта света, каустики на стене, отблеск | `cover` | `images/art/cover-water.png`, 1344×768 | первый экран | кандидат, снят по выбору владельца |
| Порог — дверь света в тёмной стене | `threshold` | `images/art/threshold-master.jpg`, 1600×900 | `/films` | на экране, отдельный документ [`THRESHOLD-LOOP`](THRESHOLD-LOOP.md) |
| Dreamina / Seedance (внешняя модель) | — | — | кандидаты | [`§9`](#9-внешнее-оживление-как-это-делается-сейчас) |

Арка сильнее воды по смыслу: это **вход**, а не поверхность. Каустика — свет, который вода рисует на камне; здесь они на самом камне, и композиция сама говорит «порог, за которым свет» — то же, что дверь на `/films`, только в камне и в воде. Плюс она приходит уже амбровой: тени r9 g8 b6, грейд не нужен вовсе. У воды тени были бирюзовые, и их пришлось вытягивать в бренд.

## 3. Файлы

| Файл | Что это |
|---|---|
| `scripts/brand/render-threshold-loop.py` | Рендерер всех плит: пресеты `arch`, `cover`, `threshold`. |
| `images/art/cover-arch.png` | Мастер арки, 1672×941. В `public` не попадает. |
| `public/brand/motion/cover-arch-full.mp4` | Герой, 1200×630, 30 fps, CRF 22. |
| `public/brand/motion/cover-arch-lite.mp4` | Герой для телефона, 1200×630, 24 fps, CRF 28. |
| `public/brand/motion/cover-arch-full.jpg` | Постер — один на оба веса (пиксели одни и те же). |
| `images/art/cover-water.png`, `public/brand/motion/cover-water-*` | Прежняя плита: мастер и производные, сняты с экрана, но живы. |
| `images/art/threshold-master.jpg`, `threshold-*` | Порог на `/films`. |
| `public/brand/motion/cover-water-seedance-*` | Внешнее оживление, кандидаты (§9). |
| `public/brand/motion/preview-water.html` | Сравнение оживлений глазами: арка, вода, два Seedance. |
| `scripts/brand/render-cover.py`, `images/og/overlay.png`, `cover-v6.*`, `public/og-home.jpg` | Соц-карточка: свой рисунок, посчитанные каустики, нарисованная типографика. |

Прежний комплект героя (`cover-light*`, `cover-v3*`) больше ни на что не ссылается и лежит в `public/brand/motion` как мёртвый вес (~25 МБ); удаляется одним коммитом, история сохраняет сами файлы.

## 4. Сборка

```bash
python3 scripts/brand/render-threshold-loop.py --preset=arch --preview   # 3 кадра + шов
python3 scripts/brand/render-threshold-loop.py --preset=arch             # ~1 м 20 с, оба веса
```

Превью печатает покрытие маски и разницу «последний кадр против первого» рядом с обычным шагом — этого достаточно, чтобы не кодировать видео впустую. Полный прогон пишет mp4 на оба веса и один постер.

Новая плита — это новый пресет: мастер, размеры, fps, CRF, `far_hi`/`pulse_hi`, амплитуда, `edge_guard`, при необходимости `grade`. Код при этом не трогается.

Соц-карточка собирается отдельно, порядок важен — типографика накладывается последней:

```bash
python3 scripts/brand/render-cover.py ultra    # 480 кадров, ~640 с
ffmpeg -framerate 60 -i /tmp/caust/ultra/f%04d.png -i images/og/overlay.png \
  -filter_complex "[0:v][1:v]overlay=0:0:format=auto" \
  -c:v libx264 -pix_fmt yuv420p -crf 17 -preset veryslow -movflags +faststart -an -r 60 \
  public/brand/motion/cover-v6.mp4
```

## 5. Замеры

Арка (на экране):

| | |
|---|---|
| `cover-arch-full.mp4` | **505 КБ**, 240 кадров, 30 fps, CRF 22 |
| `cover-arch-lite.mp4` | **193 КБ**, 192 кадра, 24 fps, CRF 28 |
| `cover-arch-full.jpg` | **79 КБ** |
| Движение / дыхание | 15,3 % / 15,3 % кадра |
| Шаг между кадрами · шов | 0,13 · 0,83 (шум кодека, см. §7) |
| За 2,5 с меняется | 14,3 % пикселей больше чем на 3 уровня, 5,0 % — больше чем на 10 |
| Фон под текстом (левый низ) | **5,9 → 5,9** за всю петлю: контраст текста не дышит |

Вода (снята с экрана, файлы живы): 462 КБ / 173 КБ / 89 КБ, движение 16,5 %, шаг 0,08, шов 0,72, фон под текстом 5,9 → 5,9. Против прежней `cover-light.mp4` (6,4 МБ) — 12,7 раза легче.

Соц-карточка: **CRF 17, veryslow** — 6,4 МБ, SSIM к кадрам 0,9145. `-tune grain` на том же CRF даёт +0,008 SSIM за 16 МБ — сделка плохая.

## 6. Как это доставляется

`CoverHero` — клиентский компонент, решает после монтирования:

* **полный вес** — если уровень качества не `LITE`, окно шире 760 px и сеть не `slow-2g/2g/3g`;
* **лёгкий вес** — всё остальное;
* **только постер** — при `prefers-reduced-motion`, `Save-Data` или явной паузе.

Источники не запрашиваются заранее: `preload="none"`, `<source>` вставляются только когда полоса подошла к вьюпорту (`useNearViewport`, запас 200 px). На каждый вес ровно один файл: WebM-дубля нет, потому что H.264 на 434 КБ дешевле, чем постер у большинства сайтов, а второй кодек — это второй файл, который надо держать в синхроне. При уходе во вкладку видео встаёт на паузу, при возврате продолжает. Есть кнопка «Остановить свет», у неё `aria-pressed`; при `prefers-reduced-motion` кнопки нет.

Проверено в Chromium на плите с водой: десктоп 1440 px → полный вес, **LCP 272 мс**; телефон 390 px → лёгкий, **LCP 312 мс**; **CLS 0** на обоих; ошибок в консоли нет. Арка легче воды (434 против 462 КБ), разметка и логика выбора источника не менялись — но отдельного прогона именно на арке нет: песочница потеряла бинарь Chromium, ставить его нечем (сеть закрыта, кроме npm/PyPI/GitHub).

## 7. Слабые места

* **Кадр — вывод модели, а не съёмка.** Движение в нём посчитано, но сам снимок сгенерирован. Прежний герой был посчитан целиком; это была более сильная позиция и она стоила 6,4 МБ. Сказано прямо, потому что в разговоре о «честной технике» это первое, что спросят.
* **Шов в файле больше, чем на модели.** На модели последний кадр отличается от первого на 0,10 = обычный шаг; в mp4 — 0,77 (0,3 % яркости), потому что первый кадр I, последний P и квантуются независимо. Снижение CRF почти не помогает (проверено на воде: CRF 18 → 0,65, CRF 16 → 0,61 за +600 КБ), принудительный I-кадр на конце делает хуже (1,75). Вес не тратится, число названо.
* **Плашка выше 1200 px не растягивается.** Видео 1200×630 на экране 1440+ растянуто на 20 % — заметно на резких нитях в статике, при движении глаз не замечает.
* **У метода низкий потолок живости, и это его свойство, а не недоделка.** Смещение света двигает пиксели на 3–5 px: получается дыхание, а не течение. Замер: наш шаг 0,13, 14,3 % кадра меняется за 2,5 с; у клипа Seedance — шаг 1,81 и **52,9 %**. Дальше поднимать амплитуду нельзя: геометрия начинает плыть, и кадр превращается в резину. Если нужна настоящая вода — это внешняя модель плюс [`§9`](#9-внешнее-оживление-как-это-делается-сейчас).
* **ИИ-сцена читается как ИИ-сцена.** У арки это первое, что скажет зритель из индустрии: слишком чистая геометрия кольца, слишком идеальная вода. Порог и обложка-вода были фотографиями; здесь — сцена.
* **Нарисованная типографика осталась только в соц-карточке.** Это рисунок, а не шрифт: у `A` в слове `CAUSTICS` нет перекладины, две `S` не совпадают, промежутки разные. Набор вектором невозможен без перерисовки дизайна, поэтому карточка живёт в родном 1200 px.
* **a11y только Chromium.** Firefox и WebKit в песочнице не запускаются; «0 падений» относится к одному движку.

## 8. Промт для внешнего оживления

Свой рендерер даёт точную петлю за 80 секунд и 434 КБ, но словарь движения у него один: смещение света. Внешняя модель (Kling, Veo, Runway, Sora, Dreamina) даёт органику — пыль, пузыри, живое дрожание, — и берёт мегабайтами и необязательной петлёй.

### Для арки

> Locked-off tripod shot. A ring of black marble stands in still water, a golden net of caustics crawling across its inner surface, warm light behind it. The caustics on the stone breathe: the filaments slide and thicken, but the ring's silhouette never moves and the waterline stays exactly where it is. The reflection shimmers with fine ripples, drifting slowly outward. Dust hangs in the light behind the arch. Camera fixed, no push-in, no parallax. Colour: near-black shadows warmed to amber, no blue, no teal. Seamless eight-second loop. No text, no logos, no people, no new objects.

### Для воды (прежняя плита)

> Locked-off tripod shot. A single shaft of sunlight pierces deep, still water and lands on the wall behind it, where a living net of golden caustics crawls across the surface. The shaft slowly brightens and dims, as if the surface far above is breathing. The caustic filaments ripple along their own length — sliding, thickening, thinning — but their overall pattern holds: it never swims across the wall, never breaks apart, never melts. Fine dust and micro-bubbles drift upward through the beam. The water at the bottom shimmers with small soft highlights. Nothing else moves: the camera is fixed, the composition is untouched, the darkness on the left stays black. Colour: near-black shadows warmed to amber, no blue, no teal, no cyan. Subtle film grain. Seamless eight-second loop — the last frame is identical to the first. No text, no logos, no people, no fish, no new objects.

### Вода: боевой промт (2 363 знака, влезает в лимит 2 400)

Написан поверх версии владельца: та же сцена и та же оптика, но добавлены запреты на то, что модели делают сами, если их не остановить, и убрано «forward push-in» — он и увёл прошлый клип на 1,3× за десять секунд.

```text
Locked-off cinematic image-to-video shot, eight seconds, 24 fps. One majestic column of warm golden and amber sunlight descends through a pitch-black oceanic abyss onto a dark reflective water surface. Inside the beam, a luminous web of caustic filaments — thin, neural, molten gold — ripples, weaves and slowly pulses with plausible optical physics. Fine dust motes and tiny water particles drift upward through the light, glittering as they cross it. The water below breathes in soft rhythmic glints; ripples travel outward gently and never break into spray.

Motion discipline: everything moves slowly and continuously, like water in slow motion. The caustic web slides and re-thickens along its own threads; it never changes its overall pattern, never unravels, never crawls sideways across the wall, never melts. The light brightens and dims by a few percent, as if the surface far above were breathing. Dust drifts; it never streams.

Composition locked. The camera is on a tripod and does not move: no push-in, no zoom, no pan, no tilt, no roll, no parallax, no handheld drift, no rack focus, no cuts. The deep black void on the left stays black and unchanged — text will sit there, so no light may spill into it and nothing may enter it.

What must not happen: no falling rocks, stones, rubble, debris, dust chunks, sand or shards; nothing detaches, collapses, crumbles or drifts down from above. No splash, spray, foam, wave crest, flooding or rushing current. No new elements: no fish, creatures, people, boats, columns, doors or objects. No text, logos, watermarks or interface. Beam, waterline and silhouette stay fixed: no warping, no bending, no rubber geometry, no liquid-wallpaper morphing, no pattern swimming. No colour shift: shadows stay neutral-warm, never teal or cyan; no oversaturation, no lens flare, no bloom halos.

Look: pristine 35 mm grain, natural volumetric lighting, subtle chromatic dispersion on the caustic threads, high dynamic range, deep velvety blacks, warm amber highlights. Perfect temporal consistency: identical framing and grain in every frame, no flicker, no strobing, no banding.

Mood: majestic, timeless, contemplative, sacred — quiet power rather than spectacle. The last frame should feel like the first: same composition, same exposure, same grain, so the shot can be played forward and back as a seamless loop.
```

**Негативный промт** (отдельным полем, если интерфейс его даёт):

```text
camera shake, handheld, pan, tilt, zoom, dolly, push-in, parallax, cuts, jump cut, morphing, melting, warping, rubber, liquid wallpaper, pattern swimming, falling rocks, falling stones, rubble, debris, dust chunks, sand, collapse, crumbling, splash, spray, foam, waves, flooding, rushing water, bubbles streaming, fish, shark, people, boats, text, subtitle, watermark, logo, flicker, strobing, banding, colour shift, blue, cyan, teal, oversaturation, lens flare, bloom halo
```

**Если всё-таки нужен наезд** — замените абзац «Composition locked» на:

```text
Composition nearly locked. The camera makes one ultra-slow push-in of no more than two percent of the frame across the whole shot: no other camera movement, no pan, no tilt, no roll, no parallax, no handheld drift. The deep black void on the left stays black; nothing drifts into it.
```

Тогда петля собирается палиндромом, и наезд читается как вдох: 4 секунды вперёд, 4 назад.

**Почему в промте именно эти запреты.** Каждая строка — оплаченный сбой, а не вежливость:

| строка | что без неё бывает |
|---|---|
| no falling rocks, stones, rubble, debris | в «бездне» модель обязательно что-то роняет: камни, пыль, обломки |
| no pattern swimming, no liquid wallpaper | сеть каустик «плывёт» целиком — кадр превращается в резину |
| no push-in, no zoom, no parallax | пресет Hypnotic увёл камеру на 1,3×, и клип перестал зацикливаться |
| void on the left stays black | там стоит текст; если свет утечёт, контраст поедет |
| identical grain, no flicker, no banding | на тёмном градиенте это первое, что видно на телефоне |
| last frame should feel like the first | без этого петли нет вообще, только склейка |

**После генерации** — одна команда, она же и приговор:

```bash
python3 scripts/brand/loop-from-video.py --in=clip.mp4 --name=cover-water-ai --seconds=4 --grade=warm
```

Печатает вес против бюджета (1,5 МБ / 0,5 МБ / 250 КБ), шаг, шов, сколько кадра живёт и что происходит в зоне под текстом. Если шов выше трёх шагов — скажет сам.

### Для арки: боевой промт (2 284 знака)

Арка — это image-to-video: первым кадром идёт `images/art/` мастер, тот же, из которого собран `cover-arch-full.jpg`. Поэтому в промте нет сцены, только движение. Главный риск здесь не вода, а камень: модель обожает осыпать арку крошкой и пылью. Это запрещено отдельным абзацем, как и в воде.

```text
Image-to-video from this exact first frame. Eight seconds, 24 fps, locked-off tripod shot. Nothing is added to the composition: the arch, the pillars, the reflection and the black void on the left are already where they belong.

Motion, and only this motion: the golden caustic net on the arch's inner surface slides along the stone — filaments thickening and thinning, the weave rearranging itself — while the arch's silhouette stays exactly where it is. The reflected light in the still water shivers with fine ripples travelling slowly outward, and the reflection stays attached to the stone: same shape, same place, only the surface texture moving. The warm haze behind the arch breathes — dust drifting through the light, the glow brightening and dimming by a few percent, slowly. Everything else holds still.

What must not happen: no stone falls, crumbles, chips, cracks or detaches — not one grain, flake or pebble, from the arch, the pillars or the ceiling. No rubble, dust chunks, debris or sand dropping into the water, no drips, no falling stalactites. The water makes no splash, spray, foam or wave crest, and does not flood or rush. The arch does not rotate, swell, bend, melt or change proportion; the pillars stay vertical. No new objects: no people, figures, animals, boats, doors or statues. No text, logo, watermark or interface.

Camera: absolutely fixed. No push-in, no zoom, no pan, no tilt, no roll, no parallax, no handheld drift, no rack focus, no cuts, no orbit around the ring.

Composition and light: the black void at the left edge stays black and empty — text sits there. The warm glow behind the arch keeps its hue within a few percent; it must not bloom into white nor drift to teal, cyan or blue. Shadows stay warm-neutral and deep.

Look: photorealistic, 35 mm film grain, natural volumetric light, subtle chromatic dispersion along the caustic lines, high dynamic range, deep blacks, amber highlights. Perfect temporal consistency: identical framing and grain in every frame — no flicker, no strobing, no banding, no texture boiling on the stone.

Mood: sacred, silent, timeless — a doorway that has stood longer than anyone remembers. The last frame should feel identical to the first, so the shot can be played forward and back as a seamless loop.
```

Негатив — тот же, что у воды, плюс `crumbling stone, chips, pebbles, falling dust, stalactites, dripping water, reflection detaching, orbit around the ring`.

### Негативный промт

> camera movement, zoom, pan, dolly, parallax, handheld, push-in, morphing, melting, rubber, liquid net, pattern swimming, water flooding the frame, wave crash, waterfall, blue, cyan, teal, colour shift, flicker, strobing, cuts, scene change, text, watermark, logo, people, fish, shark, bubbles in streams, first frame not matching last

### Настройки

| | |
|---|---|
| Длительность | 8 с (если модель умеет 5 — 5 с, петлю соберём сами) |
| Кадры | 24 fps лёгкий вес, 30 fps полный |
| Камера | fixed / static / tripod — в интерфейсе тоже, если есть переключатель |
| Звук | выключен |
| Выход | H.264, без альфы, 1200×630 после кропа по центру |

Красная линия — **камера не двигается**. Параллакс и «кинематографичный наезд» превращают кадр в открытку; глубина здесь уже есть за счёт света, и любое движение камеры ломает её первым. Опыт §9 — ровно про это.

## 9. Внешнее оживление: как это делается сейчас

Владелец прогнал воду через внешнюю модель и принёс результат в ветку `FedorMilovanov-patch-3` (`dreamina-seedance-2.0-720p_b_Hypnotic_cinematic_c.mp4`, 12,67 МБ). Что измерено:

| | |
|---|---|
| Формат | 1280×720, 24 fps, 10,08 с, есть звуковая дорожка |
| Живость | шаг между кадрами 3,31 против 0,11 у нашего рендера — в 30 раз больше движения |
| Петля | нет и быть не может: последний кадр отличается от первого на **34,5** |
| Композиция | камера едет вперёд: за 10 с шахта расширяется примерно в 1,3 раза |
| Цвет | тени бирюзовые (4,9 / 11,8 / 14,7) — тот же случай, что у мастера до грейда |

В таком виде он в репозиторий не идёт: 12,67 МБ — 26 бюджетов веса, а петли нет вовсе. Из него собраны два кандидата (центр-кроп 1200×630, тот же грейд, палиндром «вперёд-назад», CRF 26): `cover-water-seedance-8s.mp4` 696 КБ и `cover-water-seedance-4s.mp4` 335 КБ, плюс лёгкий вес `-8s-lite.mp4` 334 КБ и постер 84 КБ.

Палиндром — единственный способ получить точную петлю из кадра, который не зацикливался: последний кадр буквально равен первому, шов 2,3 при шаге 1,9, то есть один шаг. Плата — камера едет вперёд и назад: это «вдох», и он виден. Фон под текстом при этом светлеет с 3,7 до 10,2 (у арки 5,9 → 5,9), то есть контраст текста дышит вместе с кадром. У 4-секундной версии наезд вдвое меньше: 3,7 → 6,0.

Сравнение глазами — `public/brand/motion/preview-water.html`. Ветку `patch-3` не сливать: единственное, что в ней есть, — исходник на 12,67 МБ в корне; производные уже здесь.

### Один шаг от клипа до обложки

Ручная сборка выше стала скриптом:

```bash
python3 scripts/brand/loop-from-video.py --in=clip.mp4 --name=cover-arch-ai --seconds=4
```

Что он делает: центр-кроп в 1200×630 → грейд теми же числами, что у наших плит (`--grade=none`, если кадр уже амбровый, как арка) → палиндром → полный вес CRF 26 и лёгкий CRF 30 → постер из первого кадра → отчёт.

Отчёт печатает то, из-за чего внешние клипы и не шли на первый экран: вес каждого файла с бюджетом (1,5 МБ / 0,5 МБ / 250 КБ), обычный шаг, **шов**, процент кадра, который меняется за 2,5 с, и диапазон яркости под текстом. Если шов выше трёх шагов, скрипт говорит это сам.

Проверено на клипе Dreamina из §9 (4 с, палиндром, 8 с петля): **653 КБ** полный, **318 КБ** лёгкий, постер 80 КБ, шаг 1,81, шов 2,27 (≈ один шаг), за 2,5 с меняется **52,9 %** кадра, зона под текстом 3,7 → 10,1. Против нашего рендера это в 3,7 раза больше движения и в 1,3 раза больше веса — вот и вся сделка.

Промт для арки — §8. Порядок такой: промт → Dreamina/Veo/Kling на 8 с → файл в `/tmp` → команда выше → смотреть отчёт и `preview-water.html` → только потом решать, менять ли плиту.

### Вода от Kling: что теперь стоит на первом экране

Третий внешний клип владельца, и единственный из трёх, который годится в обложку. Ветка `FedorMilovanov-patch-4`, коммит `3107427`, файл `kling-v3_a_Hypnotic_cinematic_c.mp4`, blob `aa30b6cbd81663c7082953c877b9e81bfb9d71b1`: 1904×1088, 5,04 с, 2,33 МБ, без звука. Пересобрать производные — двумя командами:

```bash
git cat-file blob aa30b6cbd81663c7082953c877b9e81bfb9d71b1 > /tmp/kling.mp4
python3 scripts/brand/loop-from-video.py --in=/tmp/kling.mp4 --name=cover-kling --seconds=2.5 --grade=warm
```

| файл | вес | зачем |
|---|---|---|
| `cover-kling-full.mp4` | **345 КБ** | 1200×630, 5,0 с, палиндром 2,5 + 2,5 |
| `cover-kling-lite.mp4` | **187 КБ** | тот же кадр, CRF 30, для телефона и медленной сети |
| `cover-kling-full.jpg` | **73 КБ** | постер, он же первый кадр |

Замеры против арки: шаг **0,73** против 0,13, шов 1,96, за 2,5 с меняется **45,1 %** кадра против 15,3 %, зона под текстом 3,6 → 4,3 против 5,9 → 5,9. То есть втрое больше движения при втрое более ровном фоне под текстом — ровно то, чего не хватало. Шов 1,96 при шаге 0,73 — это 2,7 шага, скрипт печатает предупреждение, и оно честное: на глаз шва не видно, но если кто-то будет искать — вот он.

Два других клипа из того же коммита на первый экран не идут: `truman-motion` — дневная улица, текст на ней не читается; `nocturnal-light` — 651 КБ в лёгком весе, это бюджет страницы фильма, а не обложки. Оба отданы Агенту 2, разбор — в `docs/HANDOFF-TO-AGENT-2.md`.

### Вихрь: арка, которая наконец двигается

Владелец принёс третью плиту — ту же арку, но снятую внешней моделью: `DMR-gemini-locked-off-motion.mp4`, коммит `f943336`, blob `781d7d3eb97809309e5bf3f6f2065f0e0e207b3`, 1280×720, 8,0 с, 24 fps, 1,62 МБ, постер `DMR-gemini-locked-off-poster.webp` 59 КБ. Это первый клип, который отвечает на вопрос «а как арка выглядит в движении» — процедурная плита двигала свет на 0,13 шага, здесь шаг 0,65.

| файл | вес | что внутри |
|---|---|---|
| `cover-gemini-full.mp4` | **531 КБ** | 1200×630, 7,96 с, палиндром 4 + 4, CRF 26, без грейда |
| `cover-gemini-lite.mp4` | **289 КБ** | тот же кадр, CRF 30 |
| `cover-gemini-full.jpg` | **73 КБ** | постер, он же первый кадр |

```bash
git cat-file blob 781d7d3eb97809309e5bf3f6f2065f0e0e207b3 > /tmp/gemini.mp4
python3 scripts/brand/loop-from-video.py --in=/tmp/gemini.mp4 --name=cover-gemini \
  --seconds=4 --grade=none --focus=top
```

**`--focus=top` — новое в скрипте, и вот зачем.** Клип 16:9, полоса 1,9:1: при ширине 1200 от высоты отрезается 45 px. У этой арки корона уже касается верхней кромки исходника (светлые пиксели в строке 0), поэтому центральный кроп срезал бы ещё 45 px от самого сильного силуэта в кадре. `--focus=top` отдаёт эти 45 px отражению снизу, которое и так уходит за край. Флаг есть у скрипта с этой правки: `top`, `center`, `bottom`.

Замеры против двух других плит:

| | Вода | **Вихрь** | Камень |
|---|---|---|---|
| шаг · шов | 0,73 · 1,96 | **0,65 · 1,53** | 0,13 · 0,83 |
| живое за 2,5 с | 45,1 % | **25,6 %** | 15,3 % |
| зона под текстом | 3,6 → 4,3 | **5,5 → 6,0** | 5,9 → 5,9 |
| вес full / lite | 345 / 187 КБ | **531 / 289 КБ** | 505 / 193 КБ |

Отдельно стоит посмотреть, **где** движется. Кадр 1200×630, разница между 0 и 2,5 с, сетка 3×3:

```
  0,0 %   30,7 %   28,2 %
  2,7 %   46,7 %   28,2 %
  0,0 %   46,1 %   47,3 %
```

Левая треть не меняется **ни на один уровень** — не «почти», а 0,0 %. Это ровно та треть, где стоит текст. У воды зона под текстом ходит 3,6 → 4,3, здесь 5,5 → 6,0: светлее, но абсолютно ровно, и раз текст лежит на неподвижной части кадра, читаемость не зависит от фазы петли вовсе. Это лучшая из трёх плит по контрасту-стабильности и вторая по живости.

Грейд не применялся: тени уже `r8 g5 b3`, гамма амбровая, чёрное — честный нуль (0,2 из 255 в левой трети). `--grade=warm` поднял бы черноту и убил бы главное достоинство плиты.

### Переключатель: три плиты и затвор

Владелец попросил «аккуратно и эпично» — то есть переход должен читаться как смена кадра, а не как склейка двух видео. Сделано так:

* **Реел, а не пара кнопок.** В правом верхнем углу три слота с номерами кадров `01 · 02 · 03`; номер активной подсвечен амбровым, слово — полным цветом. Номер здесь не украшение: он даёт читать состояние одним взглядом, не считая слов, и переживёт четвёртую плиту.
* **Затвор.** По нажатию полоса на 180 мс уходит в темноту (32 % чёрного), плита меняется **в самой тёмной точке**, и свет возвращается 420 мс. Асимметрия намеренная: вниз быстро, вверх медленно — так это читается как кадр в проекторе, а не как мигание. Стоит один `<span>` и двадцать строк CSS.
* **Кроссфейд 900 мс** под затвором: если глаз всё-таки поймает момент, он поймает растворение, а не подмену.
* **Стрелки ← →** ходят по реелу и переносят фокус вместе с выбором.
* **`prefers-reduced-motion`** убирает и затвор, и кроссфейд: плита меняется одним кадром, без движения.

Итого три плиты стоят читателю 225 КБ постеров, пока никто ничего не нажал; каждое нажатие — 345, 531 или 505 КБ (187 / 289 / 193 на телефоне), и только той плиты, которую включили.

Сравнить в живую: `public/brand/motion/preview-hero.html` — это полоса с теми же числами, что в странице, с таблицей замеров под ней.



Владелец не стал выбирать между аркой и водой — он попросил оставить обе и переключать кнопкой. Так и сделано: в правом верхнем углу обложки стоит пара `Вода · Камень`, `role="group"`, `aria-pressed` на каждой, и первый визит открывает воду (`OPENING_PLATE`), потому что в сомнении именно она.

Что это стоит читателю:

* **Простаивающая плита — это один постер, 80 КБ.** Видео за ней не запрашивается вообще: `preload="none"`, а `<source>` вставляется в DOM только в момент, когда плиту впервые включили.
* **Нажатие — 345 КБ** (187 КБ на телефоне), уже из кеша после первого раза.
* **Кроссфейд 700 мс**, и уходящая плита все эти 700 мс продолжает играть: заморозить её в середине движения — единственное, что было бы видно в такой короткой склейке.
* **`prefers-reduced-motion`** убирает и переход, и воспроизведение: переключатель остаётся, но превращается в смену постера, без движения.
* **Save-Data и медленная сеть** выбирают лёгкий вес для той плиты, которая играет, — как и раньше.

Убрать одну из плит — это удалить её объект из `PLATES` в `src/components/cover-hero.tsx` и три файла из `public/brand/motion/`. Больше ничего не знает о том, что плит две: оба веса, постер, подпись с длиной петли и кнопка берутся из этого объекта. Тест `tests/cover-hero.test.mjs` проверяет бюджеты по именам файлов, а не по списку, поэтому новая плита не может приехать без веса.

Если арку всё-таки оживят снаружи (§8, промт для арки), она меняется тем же способом, что и вода: новый клип → `loop-from-video.py --name=cover-arch` → заменить два `<source>` и постер у объекта `arch`. Переключатель и вёрстка при этом не трогаются.

