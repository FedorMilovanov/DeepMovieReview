# MOVIE · По сценам

Open `/films/the-truman-show/watch` or use **Смотреть по сценам** in the opening studio, cover reel, catalogue or article. **Читать статью** keeps the original reading path. The canonical article, DIVE, making-of dossier, studies and sessions retain their own addresses. The scene reader does not embed any of those screens.

## Home studio

The MOVIE mark becomes a three-dimensional camera over the existing Depth cover. The shot list comes from the published registry. Use **Навести резкость** to find the object reflected in the glass. Select **Свет** and **Прочесть надпись** to read its label. **Сверить версию** now opens viewpoint two of the opening scene. This is still the NONE edition. Choose **Хлопушка** and **Хлопнуть** to mark scene 04. **К сцене 04** requests a jump to the kitchen. The reader asks before loading this edition. Changing objects resets the entry point.

One WebGL context draws the selected model only on demand. The small image reflected in the lens is rendered from the same lamp geometry used in the reading. The six static WebPs come from that same stage. The background keeps the owner's video and stills. The large illustration under the reel now accompanies six native questions. Each magnification uses the same illustration. The former emblem and superseded plates remain together under assets/entrance-history, outside public.

## What to try

Start by turning the light. Read the label, then compare what the picture shows with what the subtitles explain. Move through the rain and the Pacific.

- In scene 4, present the cocoa label and look behind it. The hidden camera is an editorial metaphor. For evidence, use **Кухня и монитор** to compare the two credited stills.
- In scene 5, turn the small theatre around, then part the painted sky.
- In scene 6, run the projector and stop it. The model illustrates the act of looking. Its speed is not a measurement of the film's editing.
- In scene 7, turn the bottle towards its neck and offer advice. Choose **Открыть бутылку** to let the ship out. Going straight to the empty seat in scene 8 changes its opening question. Choosing the same answer again clears it. You can also skip the question. Nothing is submitted.
- In scene 8, take the neighbouring seat and turn up the folding seat to find the ticket. Open **Сцены** and **Как связаны сцены** to see how the kitchen and auditorium fit together.
- In scene 9, open the book, then turn the mirror towards the auditorium. The reflection is a model of the seats. This uses no camera input. Check the two inscriptions separately. The note distinguishes the numbering of the psalm from a claim about authorial intent.
- In scene 10, change channels, turn the television off, and read the closing reflection. **Завершить** opens the editing table. **Начать заново** clears the answer, bookmarks and permission to show later acts.

The editing table includes up to five pairs of original illustrations. Each appears once both viewpoints are available. **Право советовать** puts the bottle and the lens side by side. Swipe the strip or use the arrow keys to select a pair. Open either frame to visit its exact viewpoint and choose **К монтажной** to return. You can unlock each act in turn or explicitly choose **Открыть весь разбор с финалом** at the first prompt.

The deck plays eight short optical transitions in either direction. The ship cuts directly to the empty seat. Each transition uses the two local model renders, releasing the previous WebGL scene before the next one starts. A key, touch, tab switch or resize interrupts the effect. Index jumps, history, shared links, reduced motion and static mode skip it altogether.

The arrow keys change viewpoints and move between scenes. Escape closes a panel. **Читать глубже** remembers the selected chapter length, expanded notes and scroll position when dismissed. The chapter link opens the original section at the permitted spoiler level.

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
