# MOVIE · Проверка действующего показа

[Начало](../../AGENTS.md) · [Очередь](../../docs/07-ROADMAP.md) · [Редакторские случаи](../../docs/MOVIE-CASES.md) · [62 направления](INTENT.md) · [Правила главной](../../docs/11-HOMEPAGE-ARCHITECTURE.md).

Запусти `npm run movie:brief`. Прежде чем выбирать сценарий, сверь свой адрес, режим, уровень раскрытия и фактическую ревизию. Текущие прототипы показывают и сильные решения, и подтверждённые недостатки. Технический сценарий с устаревшей подписью исправляй вместе с содержанием, сохранив проверку самого действия.

## Что открыть

- `/` — пролог и ниже него `#films`. Сначала журнал, потом видеополоса. Публичный анонс «Форсажа» виден без доступа к его исследованию. Для обложки, переходов и студии проверить `node scripts/movie/epic.mjs` в целевом режиме, с движением и с `--gpu` на доступном WebGL.
- `/films/the-truman-show/watch` — порядок сцен, ракурсы и меню. Вход `#scene-9-3` после предупреждения о развязке. Проверить сцены 6–10 целиком, обе ветки и отсутствие ответа. Перемена ракурса и смена сцены различаются.
  Для коротких экранов и клавиатуры запусти `BASE_URL=http://127.0.0.1:3181 node scripts/movie/ending.mjs` после запуска сервера. Проверка проходит оба совета и пропуск, возврат, обновление, эскизы, источник, фокус и переход к последней сцене без WebGL.
- `/#study/the-truman-show/meeting/friend/1/0` — прямая ссылка, выбор стороны, возврат к тому же моменту. Для проверки перехода в исследование второго фильма нужен сервер в режиме предпросмотра, см. `node scripts/movie/return.mjs`.
- `/films/the-truman-show` — чтение. Вернуться из сцены к абзацу, из сноски к мысли. Короткий портрет открывается в диалоге. Большой текст имеет свой адрес.
- `/films/the-truman-show/heroes` — `BASE_URL=http://127.0.0.1:3181 node scripts/movie/issue.mjs`. Запусти с тем же `DMR_PREVIEW_CONTENT_ENABLED`, что и у сервера, на обеих сборках. Проверяются карточка второго фильма и доступ к данным, старый адрес статьи, защита финала, чтение без JavaScript, шесть поворотов, клавиатурный возврат, переход из обоих списков к Марлону и обратно. Проверка axe в этом сценарии охватывает указатель при ширине 390 px.
- `/films/the-truman-show/heroes/meryl` — `BASE_URL=http://127.0.0.1:3181 node scripts/movie/meryl.mjs`. Сверить кухню до просьбы и после неё, возврат к статье и ракурс сцены 4.
- `/films/the-truman-show/heroes/christof` — `BASE_URL=http://127.0.0.1:3181 node scripts/movie/christof.mjs`. Проверить две остановки перед спойлерами, встречу на мосту, сравнение Кристофа и Трумана, возврат к абзацу о власти и отдельную вкладку из сцены 7. Общий сценарий `issue.mjs` замеряет также сдвиг ссылок при задержке JavaScript и сохранность открытого короткого текста.
- `/films/the-truman-show/heroes/marlon` — `BASE_URL=http://127.0.0.1:3181 node scripts/movie/long-reading.mjs`. Проверить начальный HTML, защищённые главы, адрес отсутствующего портрета, оба вечера на мосту и объятие, быстрый переход клавиатурой, возврат из статьи и из показа. `?spoilers=major#promise` ведёт к обещанию. Из открытой встречи читатель переходит в новую вкладку. Закрытие вкладки оставляет прежнюю сторону и ракурс. Внутри чтения встречи открываются на месте и возвращают фокус к строке.
- `node scripts/canonical-inventory.mjs` после установки зависимостей показывает действующие пакеты. Краткая сводка работает до установки зависимостей.

## Как читать старые сценарии

Далее даны воспроизводимые приёмы проверки по исходному коду b08a8c2f. Они не предписывают размещение блока на главной, конкретный текст, число остановок будущего фильма или обязательность стиха. Перед изменением сравни реальную страницу с [редакционными требованиями](../../docs/MOVIE-EDITORIAL.md).

## Атлас дилемм

The optional entry at `/#loyalty` starts with a question about loyalty. Pick **Поступок**, **Тайна** or **Цена** to change both the illustrations and the two prompts. These illustrations share a vanishing point and are original interpretations. The source notes refer to the events in the film. The public build offers only the published case. The gated preview also includes the draft about Brian and Dom, with episode numbers pending verification against a specific cut.

Enter at any moment. Choose an impression in the first episode and return to it in the third. Compare the same question in the other film and go back. Each film keeps its own answer until the conversation closes. **Кому служит тот, у кого есть власть?** offers a separately confirmed final scene. The reading on Romans connects the end of chapter 12 with the beginning of chapter 13. Both links lead to full chapters.

**Ссылка на этот разбор** produces a location for a meeting, viewpoint or portrait. A fresh visit first requests the safe edition. Preview access, spoiler consent and personal choices never travel in the address. In the private HTML, append the supplied fragment to the address of the open file.

Run `node scripts/movie/dilemma.mjs` with the same server and preview flags as the character checks below. Set `MOVIE_WIDTH` to 320, 390, 667, 1024 or 1440. Use `--offline` after regenerating the private export. Use `--gpu` to require WebGL in the conversation.

### Сочувствие

At `/#loyalty` choose **Сочувствие**. Compare the earlier loyalty entry at `488e4b78`. Read either account twice, revisit the opening detail, compare or skip the answers, inspect sources, visit the conversation and return. Open the other film in preview. At the end, **Два фильма** puts the questions side by side. The two questions measure different things. No score, storage or telemetry. A fresh `#study/the-truman-show/reconsider` requests consent before fetching the episode on the server. The private HTML already contains the material for both films.

Run `MOVIE_WIDTH=390 node scripts/movie/reconsider.mjs --offline` after regenerating the export. Repeat at 320, 667, 790 and 1440. Use `--gpu` for motion and check the turn midway and at rest. With reduced motion all ten faces must change immediately. Verify the text on the cream button on hover. Omit `--offline` to test the server with the flags below. Only preview may offer the garage and the optional reading from James in this flow.

The four original still lifes under `public/movie/decisions` were generated with OpenAI ImageGen for this prototype. They illustrate the reading. Source evidence is listed separately. The 1672 × 941 contact sheet had SHA-256 `7ec6b09752ce66b5d8bc8e4ceea30b9460450e8f56b41ebc883470ca4c0700a8`. ImageMagick crops were 828 × 465 at +4+1 (cocoa), +840+1 (camera), +4+472 (garage) and +840+472 (wrench), encoded with `+repage -strip -quality 86` as WebP.

## Мотивы героев

В атласе открой **Мотивы героев** и подтверди раскрытие финала. У Кристофа дом при повороте становится замком. У Доминика в предпросмотре руль превращается в гаечный ключ. Можно выбрать ракурс кнопкой. Поступок, авторская мысль и её граница видны сразу и сохраняются при смене ракурса. **Сравнить оба взгляда** добавляет вторую трактовку. В разделе **Сцены и ссылки** первыми идут подтверждения выбранной версии, затем остальные эпизоды без повторов. Личный вопрос и разбор Писания необязательны.

To compare with the previous continuous reading at `06a948e6`, open the portrait directory from the closing montage. At 390 px check the cast list, angle labels and expanded notes. At 667 × 375 the question and sculpture should appear side by side with a clear drag target. Verify that returning from a conversation restores the angle. A fresh visit to a link ending in `/reverse` still asks for spoiler consent.

Run `MOVIE_WIDTH=390 node scripts/movie/profiles.mjs --offline` after regenerating the export. Repeat at 320, 667, 790 and 1440. Use `MOVIE_WIDTH=1024 node scripts/movie/profiles.mjs --offline --gpu` for the intermediate angles and simulated context loss. For a server, omit `--offline` and use the same environment as below. The local captures include `profiles-0-1-between-1024.jpg`, `profiles-0-1-passage-390.jpg` and `profiles-1-0-b-390.jpg` in preview. The public run must have just six portraits and one entry point.

## Герои и выбор

The studio opens a conversation without revealing the ending. Pick a chair or its caption. Each position changes what the reader knows and which question is at stake. The centre light restores the two-shot. Selected viewpoints have a short Scripture reading. Try **Место в зале → Друг** for the promise, or **Как меняется доверие?** in the opening conversation for three moments of friendship. The kitchen intentionally leaves the question open. A portrait may carry an editorial application and a link to the full chapter. No portrait requires a verse. The late portrait directory is also available from the closing montage. Follow someone back to their own scene or to the other person. Back keeps the selected perspective. Escape returns to the underlying reading.

An alternate film is a separate choice. In preview, **Мэрил** leads to a question of trust in Mia's relationship with Brian. The other film opens at its own minimum disclosure level after consent. Public responses to `/api/movie-people/[slug]` omit unpublished entries, including their links. The self-contained HTML embeds all levels and both films for private review only.

Run `node scripts/movie/people.mjs` with `BASE_URL` and `CHROME_BIN` against a running build. Set `DMR_PREVIEW_CONTENT_ENABLED=true` when testing preview. For the private export, run `node scripts/movie/preview.mjs` followed by `node scripts/movie/people.mjs --offline`. Repeat either check with `--gpu` to require a live WebGL canvas. The default check verifies the poster path with reduced motion.

Open `/films/the-truman-show/watch` or use **Разбор по сценам** in the studio below the film selection, cover reel, catalogue or article. **Читать статью** keeps the original reading path. The canonical article, DIVE, making-of dossier, studies and sessions retain their own addresses. The scene reader does not embed any of those screens.

## Home studio

Видеопролог с молниями открывает страницу. Фон самой студии ниже можно оставить неподвижным. The graphite camera and coated lens use a neutral key and rim. The slate and lamp retain their own warm lighting. The camera opens the published study. Use **Навести резкость** to find the object reflected in the glass. Select **Свет** and **Прочесть надпись** to read its label. **Сверить версию** now opens viewpoint two of the opening scene. This is still the NONE edition. Choose **Хлопушка** and **Хлопнуть** to mark scene 04. **К сцене 04** requests a jump to the kitchen. The reader asks before loading this edition. Changing objects resets the entry point.

One WebGL context draws the selected model only on demand. The small image reflected in the lens is rendered from the same lamp geometry used in the reading. The eight static WebPs are renders of the two stages. The editor’s film-cover loops are only attached when their reel cards come into view and motion is allowed. The large illustration under the reel now accompanies six native questions. Each magnification uses the same illustration. The former emblem and superseded plates remain together under assets/entrance-history, outside public.

## «Форсаж» в двух режимах

Публичная кинополоса показывает анонс без действия. Ни маршрут исследования, ни ссылки на неопубликованные данные не должны открываться. Для **предпросмотра** выбери «Форсаж» в студии ниже видеополосы. «Добавить газ» и «Первая гонка» позволяют сменить точку зрения. Тахометр иллюстрирует внимание и не показывает измерения из копии фильма. Один ракурс — мысленный опыт. При сопоставлении двух фильмов отдельно проверяй факты и основание каждой стороны.

Предпросмотр открывает черновое исследование из четырёх частей. `/watch` второго фильма пока отсутствует. Локальный HTML содержит материалы обоих фильмов и спойлеры. Это частный экспорт без серверных маршрутов. Не публикуй его вместо приложения.

Build the private review file in the ignored audit directory and exercise both rendering paths:

```sh
node scripts/movie/preview.mjs
node scripts/movie/parallel.mjs --offline
node scripts/movie/parallel.mjs --offline --gpu
```

With a live server and the matching environment below, run `node scripts/movie/parallel.mjs` to check the published or preview route. The generator and the site share the registry projections, scene reader, editorial text, components and styles. The generator embeds media locally and supplies the private draft list explicitly. It never simulates a preview endpoint.

## Что считать результатом

Прогоны со статическими кадрами, в WebGL, в обычном режиме и в автономном экспорте проверяют разные вещи. Укажи режим каждого результата. Для художественной проверки проиграй переход и осмотри экран самостоятельно. Для редакционной — прочти реплики включая соседние сцены, переход к источнику и возврат. Статус принятия отмечается в [дорожной карте](../../docs/07-ROADMAP.md).

## What to try

Start by turning the light. Read the label, then compare what the picture shows with what the subtitles explain. Move through the rain and the Pacific.

- In scene 4, present the cocoa label and look behind it. The hidden camera is an editorial metaphor. For evidence, use **Кухня и монитор** to compare the two credited stills.
- In scene 5, turn the small theatre around, then part the painted sky.
- In scene 6, run the projector and stop it. The model illustrates the act of looking. Its speed is not a measurement of the film's editing.
- In scene 7, turn the bottle towards its neck and offer advice. Choose **Открыть бутылку** to let the ship out. Going straight to the empty seat in scene 8 changes its opening question. Choosing the same answer again clears it. You can also skip the question. Nothing is submitted.
- In scene 8, take the neighbouring seat and turn up the folding seat to find the ticket. Open **Сцены** and **Как связаны сцены** to see how the kitchen and auditorium fit together.
- В девятой сцене поверни зеркало. Зал — модель, доступ к камере пользователя исключён. Отдельно проверь, что отражение не превращает зрителя фильма в соучастника передачи. Пределы применения Писания заданы в [редакционных правилах](../../docs/MOVIE-EDITORIAL.md).

- In scene 10, change channels, turn the television off, and read the closing reflection. **Завершить** opens the editing table. **Начать заново** clears the answer, bookmarks and permission to show later acts.

The editing table includes up to five pairs of original illustrations. Each appears once both viewpoints are available. **Право советовать** puts the bottle and the lens side by side. Swipe the strip or use the arrow keys to select a pair. Open either frame to visit its exact viewpoint and choose **К монтажной** to return. You can unlock each act in turn or explicitly choose **Открыть весь разбор с финалом** at the first prompt.

The deck plays eight short optical transitions in either direction. The ship cuts directly to the empty seat. Each transition uses the two local model renders, releasing the previous WebGL scene before the next one starts. A key, touch, tab switch or resize interrupts the effect. Index jumps, history, shared links, reduced motion and static mode skip it altogether.

The arrow keys change viewpoints and move between scenes. Escape closes a panel. **Читать глубже** remembers the selected chapter length, expanded notes and scroll position when dismissed. The chapter link opens the original section at the permitted spoiler level.

## Как проверяются вопросы и ссылки

`node scripts/movie/people.mjs` сверяет отрисованные портреты и ракурсы зеркала с [проекциями текущего выпуска](review-data.mjs). Если в редакционных данных нет вопроса или отрывка, пустого элемента на экране тоже не должно быть. Если есть отрывок, проверяются контекст, применение и ссылка. Проверка не выбирает стих по имени героя и не решает, верна ли аналогия. Эту часть отдельно прочти по [правилам редакции](../../docs/MOVIE-EDITORIAL.md).

## Data and rendering

The MOVIE mark and homepage follow the V7 work in [#184](https://github.com/FedorMilovanov/DeepMovieReview/pull/184). The share image and touch icon originated in the [PRISM raster work](https://github.com/FedorMilovanov/DeepMovieReview/commit/7c7e66fd3c2bd4301c5a461f90c038cdc9b92c2f). The registered edition of The Truman Show is the only one with a staging score.

- [Projection](../../src/data/movie/project.ts) joins the locked package, article, dossier and evidence. [Score](../../src/data/movie/score.ts) supplies the authored reading and [selection](../../src/data/movie/selection.ts) supplies the short essays. The long version keeps the registered paragraphs. Interpretations and technical observations remain separable.
- The initial document contains the first scene at NONE. The server projects each subsequent edition after a positive choice. The level is a reader preference, not authentication. Duplicate or malformed level parameters are rejected. The fragment `#scene-5-2` names a scene and a view only. Following a shared link still asks before revealing later events. A reader without JavaScript or native dialogs gets the opening and a direct link to the article.
- The film stills route remains the only source of critical stills. Zoom changes the viewing window on the same image. There are no additional frame binaries. With stills disabled the comparison and zoom controls disappear, and the reader keeps the text, observations and source notes.
- Original models load by scene under the site's media policy. On devices that limit motion or lack WebGL, the stills show the same poses. The globe credits Natural Earth via world-atlas and [GeoNames](https://www.geonames.org/2198148/suva.html) in [globe.ts](../../src/components/movie/scene/globe.ts). The local Cormorant Garamond licence is in [OFL.txt](../../public/movie/fonts/OFL.txt).

## Reproduce

Use the repository's Node 24 setup and a local Chromium executable. Run the server with the same preview and indexing flags used for the build. Repeat once with preview enabled and once with it disabled.

```sh
npm ci
npm run typecheck
npm run lint
npm test
export DMR_SITE_INDEXING_ENABLED=true
export DMR_PREVIEW_CONTENT_ENABLED=false
export DMR_SITE_URL=https://deepwaters.example.test
npm run build
npm run start -- -p 3181
```

In another shell run the following checks from the repository root.

```sh
export BASE_URL=http://127.0.0.1:3181
export CHROME_BIN=/path/to/chromium
node scripts/movie/booth.mjs
node scripts/movie/entries.mjs
node scripts/movie/verify.mjs
node scripts/movie/montage.mjs
node scripts/movie/contrast.mjs
node scripts/movie/visual.mjs
node scripts/movie/optics.mjs
```

Restart the server with `DMR_FILM_STILLS_ENABLED=false` and run `node scripts/movie/verify.mjs --without-stills`. The visual run expects stills enabled. The scripts use the ignored `.audit-build/movie/` folder for local visual review. Keep captures local, particularly those containing film stills.

The contrast pass uses the repository's paired original and masked captures to resolve text over layered backgrounds at 320, 390 and 1440 pixels. It samples one viewpoint per scene and holds the pointer on the selected response. Inspect the live 3D compositions separately. Browser emulation does not establish physical-device GPU performance.

Run `node scripts/movie/booth-posters.mjs` after changing the home studio, the lamp geometry or the featured edition. For a reader model, regenerate its three lightweight views with `node scripts/movie/posters.mjs theatre projector`, substituting the relevant model names. Review the resulting files before committing.
