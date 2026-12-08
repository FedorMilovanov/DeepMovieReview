# Промт-банк DeepMovieReview · 90 промтов

> Всё выведено из `docs/01-VISUAL-CONSTITUTION.md`, `docs/19-DESIGN-SYSTEM-V1.md`, `docs/23-VISUAL-ASSET-MANIFEST-V0.md`.
> Промты — на английском (генераторы понимают его точнее). Пометки — на русском.

---

## 0. Как пользоваться

### 0.1 STYLE CORE — вставлять в КАЖДЫЙ промт

```
Ultra-dark cinematic editorial photography, obsidian cinema aesthetic.
Palette strictly: near-black #050505, graphite, warm ivory #f2eee6,
muted amber #b9925b, deep crimson #8f2027 only as a rare event.
One directional light source, deep clean blacks without banding,
fine 35mm film grain, restrained halation, subtle and expensive.
```

### 0.2 NEGATIVE — вставлять в КАЖДЫЙ промт

```
no text, no letters, no numbers, no captions, no watermark, no logo, no UI,
no purple, no blue, no cyan, no neon, no rainbow chromatic aberration,
no glossy plastic, no generic bokeh balls, no floating particles,
no grid, no radar chart, no pie chart, no glowing orb, no lens starburst,
no HDR halos, no oversaturation, no CG look, no symmetrical mandala,
no stock-photo smiles, no brand logos, no recognizable actors
```

### 0.3 Три правила, которые нельзя нарушать

1. **Текст рисуем кодом, не нейросетью.** Любая надпись на картинке = мусор.
2. **Негативная зона ≥ 30% кадра.** Где именно — указано в каждом промте.
3. **Негативный промт важнее позитивного.** Если появляется синева — виноват NEGATIVE, а не «добавь темноты».

### 0.4 Размеры под репозиторий

| Куда | Размер | Ratio |
|---|---|---|
| `public/art/*-master.jpg` платформенные | 1600×672 | 2.39:1 |
| Карикатуры / signature | 1536×1024 | 3:2 |
| Иллюстрации | 1600×1067 | 3:2 |
| Постеры | 1000×1500 | 2:3 |
| OG | 1200×630 | 1.91:1 |
| Сторис / мобилка | 1080×1920 | 9:16 |
| Поле / панорама | 1600×900 | 16:9 |

---

# A. Платформенные фоны 2.39:1 → `public/art/`
12 промтов. Это «обложки секций». Все с пустой зоной под текст.

### A01 · `bg-atlas-master` · 2.39:1 · атлас фильмов
Зрительный зал, луч проектора справа, левая треть пустая. **Уже сгенерирован:** `backgrounds/bg-atlas-master.png`

```
Ultra-dark cinematic editorial background for a serious film-analysis platform.
A vast empty vintage cinema auditorium at night seen from the back of the hall,
rows of seats receding into pure blackness. One single restrained amber projector
beam cuts diagonally through drifting dust and haze from the upper right; a small
dim screen glows far ahead. Composition intentionally weighted to the RIGHT:
the entire LEFT THIRD is almost pure near-black empty negative space for typography.
Wide cinematic composition, 2.39:1 anamorphic.
```

### A02 · `bg-forensics-master` · 2.39:1 · моральная форензика
Архивный стол, лупа, плёнка, лампа справа. **Уже сгенерирован.**

```
Ultra-dark cinematic editorial background, moral forensics mood. A dark archival
examination desk in a black room lit by one low warm lamp from the right:
scattered contact sheets and film strips, a magnifying loupe, a single slide on a
light table glowing faint ivory. Dust motes in the lamp beam; everything outside
the pool of light dissolves into near-black. LEFT HALF nearly empty for typography.
Wide cinematic composition, 2.39:1 anamorphic.
```

### A03 · `bg-fog-master` · 2.39:1 · неполное знание
Коридор в тумане, дальний силуэт. **Уже сгенерирован.**

```
An empty concrete corridor at night disappearing into pale cold fog; the fog
thickens with distance until the far end is a wall of soft grey light. One distant
anonymous human silhouette stands far away, small, motionless, back to camera,
almost swallowed by haze. Wet floor with faint reflections. Corridor runs slightly
right of centre; LEFT THIRD nearly black and empty for typography.
No warm amber here — this section is deliberately colourless. 2.39:1 anamorphic.
```

### A04 · `bg-scripture-master` · 2.39:1 · режим Писания
Тёплая стена, один луч. **Уже сгенерирован.**

```
Calm quiet warm editorial background for the Scripture / principle mode: the
visual language deliberately calms down here. A bare textured plaster wall in near
darkness with a single soft shaft of warm morning light falling diagonally across
it, revealing the plaster grain and one thin architectural shadow line.
Nothing else — no objects, no props, no people. Quiet luxury minimalism.
Light shaft on the right; LEFT HALF in near-darkness for typography. 2.39:1.
```

### A05 · `bg-timeline-master` · 2.39:1 · моральный таймлайн
Долгий коридор с рядом тусклых ламп — метафора временной оси.

```
A very long empty underground service corridor photographed dead-on in perfect
one-point perspective, the vanishing point far in the distance. Along the ceiling
a single row of small dim amber lamps recedes and shrinks to a dot. The floor is
dark polished concrete with a wet sheen. Nothing else: no doors, no signage,
no people. The corridor itself reads as a timeline. Top-left area kept dark and
clean for typography. Symmetrical but not decorative. 2.39:1 anamorphic.
```

### A06 · `bg-decision-master` · 2.39:1 · камера решений
Дверной проём в конце тёмного зала, выбор между двумя проёмами.

```
A dark empty concrete hall with TWO identical tall doorways side by side at the far
end, each opening onto a different light: the left doorway spills cold pale ivory
light, the right one warm amber #b9925b. Everything between is unlit concrete and
deep shadow; the floor shows two long thin reflections leading to the doors.
No people, no signage, no furniture. Pure spatial decision. Foreground lower left
kept black for typography. 2.39:1 anamorphic.
```

### A07 · `bg-craft-master` · 2.39:1 · ремесло
Кинотехника: объективы, камера, но абстрактно и темно.

```
Extreme close-up still life in near darkness: three large cinema prime lenses
standing upright on a matte black surface, their glass catching one thin warm
amber highlight along the rim each. Focus falls off into complete black behind
them. Dust in the air. Tactile metal and glass, fingerprints and micro-scratches
visible — this is a working instrument, not a showroom product.
Right side holds the lenses; LEFT THIRD empty black for typography. 2.39:1.
```

### A08 · `bg-relationship-master` · 2.39:1 · обсерватория отношений
Две фигуры в темноте, свет между ними.

```
Two anonymous human silhouettes standing still in an almost totally dark space,
facing each other at a distance of several metres. Between them, one narrow
vertical shaft of pale ivory light falls from above, catching only the edge of
each figure's shoulder and a thin strip of floor. No faces, no features, no
expressions — only posture and distance. The surrounding blackness is vast.
Figures placed right of centre; LEFT THIRD empty for typography. 2.39:1.
```

### A09 · `bg-family-master` · 2.39:1 · семья и юность
Дом снаружи, одно окно горит.

```
A plain suburban house at night seen from the street from a low angle, entirely in
silhouette against a dead black sky. Exactly ONE window on the upper floor glows
warm amber #b9925b, everything else is dark. A bare tree, a low fence, a strip of
unlit lawn. No people, no cars, no signage, no modern clutter. The single lit
window is the only colour in the frame. LEFT SIDE deep black for typography. 2.39:1.
```

### A10 · `bg-meaning-master` · 2.39:1 · идеи и смысл
Один объект в пустоте, почти sacral.

```
A single empty wooden chair standing alone in a vast dark void, lit only by one
soft top light that creates a small pool of pale ivory on the dark floor and a
long soft shadow stretching away. Nothing else exists — no walls, no horizon, no
props. The image should feel like a question rather than a scene.
Object right of centre; LEFT HALF pure black for typography. 2.39:1 anamorphic.
```

### A11 · `bg-permission-master` · 2.39:1 · нарративное разрешение
Сцена/подмостки, приподнятый занавес.

```
Inside an empty theatre, close on the stage floor and the base of a heavy dark
velvet curtain that is pulled slightly open, revealing a narrow vertical slice of
harsh white light from behind. Worn painted floorboards in the foreground, dust
in the light. No performers, no audience, no seats visible. The mood is exposure
and permission, not spectacle. Curtain right; LEFT THIRD black for typography. 2.39:1.
```

### A12 · `bg-autopsy-master` · 2.39:1 · вскрытие сцены
Кадр-улика на световом столе, разрезанный на слои.

```
A single 35mm film frame lying on a dark glass light table, glowing faintly from
beneath, photographed at a shallow angle. The frame is partially peeled apart into
two thin layers that separate by a few millimetres, casting a soft double shadow.
A pair of fine tweezers rests beside it. Everything beyond the pool of light is
pure black. No readable image inside the film frame — just abstract blurred forms.
Subject right of centre; LEFT HALF empty black for typography. 2.39:1 anamorphic.
```

---

# B. Вертикали
8 промтов. Мобильная рекомпозиция — по манифесту это **отдельная композиция**, не кроп.

### B01 · `mob-hero-9x16` · 9:16 · мобильный герой
```
Vertical 9:16 cinematic background. Bottom two thirds: a dark cinema aisle seen
from standing height, seat backs as soft silhouettes. Top third: a narrow vertical
beam of amber light falling down from off-frame onto the aisle. Generous empty
dark area in the lower third and along the top edge for typography.
2.39:1 anamorphic feel compressed into a tall frame. Vertical composition, 9:16.
```

### B02 · `mob-fog-9x16` · 9:16 · мобильный туман
```
Vertical 9:16 cinematic background. A tall narrow concrete doorway filled entirely
with pale cold fog, photographed from a few steps back. The fog glows softly and
fades to black at the top and bottom edges of the frame. Empty black margins left
and right of the doorway. No people, no signage. Vertical composition, 9:16.
```

### B03 · `poster-4x5` · 4:5 · постер анализа
**Промт сгенерирован наполовину — лимит; повторить:**
```
Vertical 4:5 film-analysis poster artwork, original, not any existing film.
An anonymous male silhouette in a coat and hat stands at the very bottom centre,
tiny, seen from behind, looking up at an enormous curved wall of pale sky that has
a visible seam and a thin vertical crack. Below the seam, a sliver of ordinary
suburban roofline in darkness. Quiet dread and dignity, not spectacle.
Near-black lower two thirds, pale desaturated ivory-grey sky at top, one muted
amber rim light on the shoulder, one thin deep crimson line in the crack.
Generous empty dark area in the lower third for typography. 4:5.
```

### B04 · `poster-2x3` · 2:3 · вертикальный постер
```
Vertical 2:3 poster artwork for a film-analysis essay about self-deception.
A single long dark corridor seen head-on, its far end filled with a perfectly
rectangular opening of pale daylight. Between camera and opening, the floor is
covered in dozens of identical empty picture frames lying flat, receding into
perspective, catching faint ivory highlights on their edges.
Obsidian palette, one warm amber reflection. No people, no text. 2:3.
```

### B05 · `story-9x16-quote` · 9:16 · сторис под цитату
```
Vertical 9:16 background designed for a single large quotation: an almost entirely
black field with one very subtle horizontal band of warm amber light low in the
frame, like light escaping under a door. Fine grain, gentle gradient into pure
black at the top 60% where text will sit. Nothing else in frame. 9:16.
```

### B06 · `mob-core-9x16` · 9:16 · ядро на мобилке
```
Vertical 9:16. A single obsidian faceted artefact floating in absolute black,
centred in the upper half of the tall frame, with a restrained warm amber glow
inside its fissures and one deep crimson vein. Lower 40% pure black and empty for
typography. Studio product photography of an impossible object, 85mm, dust-free. 9:16.
```

### B07 · `mob-timeline-9x16` · 9:16 · таймлайн вертикально
```
Vertical 9:16. A single thin vertical line of pale ivory light running the full
height of the frame slightly right of centre, with five small amber nodes of
varying brightness along it — like a moral timeline turned vertical.
Everything else is pure black. No labels, no dots other than the five nodes. 9:16.
```

### B08 · `mob-house-9x16` · 9:16 · дом вертикально
```
Vertical 9:16. A tall narrow suburban house facade at night, entirely in silhouette
except ONE small glowing amber window near the top. Dead black sky above, dark lawn
below, bare tree branch crossing the upper left corner. Nothing else. 9:16.
```

---

# C. Текстуры-оверлеи
10 промтов. Все монохромные, под `mix-blend-mode: screen` / `overlay`. **Уже сгенерированы C01, C03, C04, C05.**

### C01 · `tex-grain-halation` · 2.39:1 · зерно + halation ✅
```
A pure abstract film texture plate on black for screen-blend overlay. ONLY:
extremely fine 35mm film grain distributed evenly, one soft horizontal streak of
warm amber halation bleeding from an off-frame light near the upper edge, one faint
thin diagonal light leak in muted gold near the lower right corner.
Everything on a mostly empty near-black field. No objects, no shapes, no geometry,
no borders, no vignette rings, no digital repeating pattern, no tiling seams. 2.39:1.
```

### C02 · `tex-fracture` · 2.39:1 · разрыв ✅ *(в папке как tex-fracture)*
```
A single violent fracture pattern spreading across a sheet of black glass
photographed from directly above on a near-black surface. Cracks razor-thin and
luminous, glowing with deep restrained crimson #8f2027 fading to warm ivory at the
thinnest splinters. Fracture starts from one off-centre impact point near the right
side and radiates asymmetrically; large areas remain completely black.
No shards flying, no sparks, no symmetric mandala. 2.39:1.
```

### C03 · `tex-fog-smoke` · 2.39:1 · дым ✅
```
Soft volumetric smoke and haze drifting horizontally across a near-black field,
lit from the left by cold pale ivory light so the smoke reads as pale grey wisps
with soft edges. Smoke occupies the lower half and left side; upper right stays
clean black. Only smoke: no objects, no room, no silhouettes, no sparks,
no lens flare starbursts, no visible light source. 21:9.
```

### C04 · `tex-film-dirt` · 2.39:1 · плёночные артефакты ✅
```
Authentic vintage 16mm film damage on near-black: a few fine white dust specks and
short hairline scratches, two faint vertical emulsion scratches running full height,
one small soft dark blotch where the emulsion lifted, extremely fine grain
everywhere. Sparse and believable, large areas stay clean black.
Monochrome only — no colour at all. No frame numbers, no sprocket holes. 2.39:1.
```

### C05 · `tex-vignette` · 2.39:1 · виньетка-рамка
```
A pure radial vignette plate: pure black at the extreme edges falling smoothly to
a clean mid-dark grey at the centre, with no visible banding, no rings, no
gradient steps. Perfectly smooth falloff suitable for compositing over imagery.
Nothing else in the frame. 2.39:1.
```

### C06 · `tex-halation-bloom` · 2.39:1 · ореолы
```
A plate of isolated warm amber halation blooms: three soft irregular smudges of
light bleeding around invisible bright sources, positioned asymmetrically, with
feathered organic edges and faint horizontal streaks. Everything else pure black.
No starbursts, no defined light sources, no lens geometry, no blue. 2.39:1.
```

### C07 · `tex-dust-scratches` · 2.39:1 · сухая пыль
```
A sparse field of fine realistic dust and lint particles on black, photographed
on a film scanner: tiny irregular translucent specks at varying focus, plus two
long thin scratches. Density low enough to read as texture, not noise.
Monochrome ivory. No colour, no pattern, no repetition. 2.39:1.
```

### C08 · `tex-concrete` · 16:9 · бетон как фон
```
Extreme close macro of raw dark concrete, raked by a single low side light so the
aggregate and form-work grain become visible ridges. Very dark overall — deep
graphite, almost black in the shadows, with pale grey highlights on the peaks.
No objects, no stains that read as figures, no graffiti. 16:9.
```

### C09 · `tex-fabric` · 16:9 · бархат/ткань
```
Extreme close macro of heavy black velvet in near darkness, lit by one grazing
light from the right so the pile reads as soft vertical folds. Deep black with
restrained warm ivory sheen on the fold crests. No objects, no glitter. 16:9.
```

### C10 · `tex-glass-refraction` · 16:9 · преломление (для LENS)
```
Macro photograph of light refracted through a thick imperfect piece of optical
glass lying on a black surface: one soft caustic of warm amber light bent into an
irregular luminous shape, surrounded by total darkness. Only optical truth —
no rainbow dispersion, no chromatic fringing, no glitter. 16:9.
```

---

# D. Signature-объекты
Это уникальные «скульптуры смысла». Самая ценная категория — их нет ни у кого.

### D01 · `core-master` · 3:2 · Moral Core ✅ **сгенерирован**
```
A procedural sculptural object representing the moral structure of a film:
a single obsidian-black faceted monolith floating in absolute darkness, geometry
asymmetric and slightly unstable, like a crystallised fingerprint. Deep inside,
restrained warm amber light #b9925b glows through thin fissures and one deeper
crimson vein #8f2027 runs through the mass. Polished cold surface, thin ivory rim
light from upper left. Studio product photography of an impossible artefact.
No glowing orb, no sphere with grid lines, no radar chart. 3:2.
```

### D02 · `core-closed` · 3:2 · «покаяние → закрытие геометрии»
```
The same family of object: an obsidian faceted form whose fissures are visibly
CLOSING — the cracks filled with solid warm amber light instead of empty shadow,
the geometry nearly symmetrical and calm, its surfaces meeting cleanly.
Reads as resolution rather than rupture. Single soft key light, seamless black
background, dust-free. Amber is the dominant internal colour, crimson absent. 3:2.
```

### D03 · `core-open` · 3:2 · «высокая плотность вины»
```
The same family: an obsidian faceted form violently asymmetric, its mass dense and
heavy, fracture lines deep and numerous, with crimson #8f2027 light bleeding from
many of them and only a thin sliver of amber deep inside. Surface unstable —
slightly glossy where light hits, matte elsewhere. Hot rim light from the right.
Seamless black background. Unsettling, not decorative. 3:2.
```

### D04 · `core-fog` · 3:2 · «неопределённость»
```
The same family: an obsidian faceted form whose surface is veiled by a thin layer
of moving grey fog, so parts of the geometry are hidden and only suggested.
Faint cold ivory light from above, almost no warm colour, no crimson.
The object should feel unresolved — you cannot see its whole shape. 3:2.
```

### D05 · `core-contrast` · 3:2 · пара для сравнения фильмов
```
Two obsidian faceted artefacts of similar size floating side by side in absolute
darkness, separated by a clear black gap: the left one denser, more fractured,
with crimson veins; the right one calmer, more symmetrical, with warm amber glow.
Identical lighting and scale so they can be compared honestly. No labels, no
connecting lines, no versus graphic. 3:2.
```

### D06 · `core-macro` · 3:2 · макро-деталь ядра
```
Extreme macro of the surface of an obsidian faceted artefact: one fissure crossing
the frame diagonally, filled with warm amber light that fades to crimson at its
deepest point. The stone's micro-texture — tiny chips, polish marks, dust — is
visible at extreme magnification. Shallow depth of field, single hard light.
No object silhouette visible, only surface. 3:2.
```

### D07 · `field-master` · 21:9 · Message Field ✅ **сгенерирован**
```
An abstract analytical data-field rendered as a physical object: a wide dark plane
covered in thousands of hair-thin ivory contour lines forming a soft topographic
terrain of peaks and valleys, like a landscape drawn by pressure. A very few small
nodes of muted crimson sit at the sharpest peaks. Lines extruded slightly, catching
raking light from the left, reading as thin ridges of silk thread on black velvet.
No axes, no labels, no legends, no charts, no grid, no radar. 21:9.
```

### D08 · `field-permission` · 16:9 · карта нарративного разрешения
```
An abstract physical map of how a story treats its own actions: a horizontal dark
field divided by faint vertical seams into irregular regions. Within each region,
hair-thin lines either CLUSTER densely (intensely examined) or disperse and fade
(left unchallenged). Three small markers: two crimson, one warm amber.
Reads as a landscape of attention, not a chart. No axes, no numbers, no legend. 16:9.
```

### D09 · `field-relationship` · 16:9 · обсерватория отношений
```
An abstract three-dimensional constellation in darkness: a few dozen small ivory
nodes suspended in black space at different depths, connected by extremely thin
taut ivory lines. Two nodes are noticeably larger and linked by the shortest,
brightest line; one node is nearly isolated, connected by a single faint thread.
Soft focus falloff into black. Physical threads, not a network diagram. 16:9.
```

### D10 · `field-timeline` · 21:9 · моральный таймлайн
```
A horizontal band of darkness across the frame with a single fine ivory line
running its full width. Along the line, sparse events: several tiny dots, one deep
crimson fracture mark, one thin split diamond, one small ivory flare, one warm
amber pulse where the line thickens briefly. After each event a faint trace
expands and diffuses like a ripple in dust. Nothing else. 21:9.
```

### D11 · `field-dissection` · 16:9 · вскрытие фильма
```
A single cinematic image being physically opened into components: a dark
rectangular plane sliced into three parallel layers that separate from each other
by a few centimetres at a shallow angle, each layer thinner than paper and glowing
faintly at its cut edge. Between layers, thin threads of light cross the gaps.
The original image on the front layer is abstract and unreadable.
Physical installation, not a Photoshop montage. 16:9.
```

### D12 · `field-fog-chamber` · 16:9 · камера незнания
```
A dark glass chamber photographed from the side, half filled with dense pale fog
that has settled to the bottom. Above the fog line, one corner of a small object
is visible and sharp; below it, the rest is completely erased by fog.
Cold ivory light from above, no warm tones. Reads as a physics experiment about
what a character can and cannot know. No labels, no measurement marks. 16:9.
```

---

# E. Иллюстрации-разрезы (графит, сепия)
6 промтов в стиле `truman-illu-*` (1600×1067). Монохром-сепия, штриховка, разрез здания.

### E01 · `illu-house-section` · 3:2 · разрез дома
```
A meticulously detailed graphite and charcoal cross-section illustration of a
suburban two-storey house at night, walls cut away to reveal every room at once:
kitchen, bathroom, bedroom, stairwell, garage, attic. Each room lit by one small
warm lamp, everything between rooms in deep shadow. Fine cross-hatching,
sepia-grey monochrome, visible paper grain.
Physically plausible construction, correct plumbing and wiring visible in the cut
edges. No text, no labels, no arrows, no annotations. 3:2.
```

### E02 · `illu-street-section` · 3:2 · разрез улицы
```
The same graphite technique applied to a city street at night, cut away to show
three buildings in section simultaneously: a shop, an apartment, a workshop.
People drawn as small, precise, faceless figures going about ordinary tasks.
Monochrome sepia, heavy cross-hatching, one warm light source per interior.
No labels, no text, no signage with readable letters. 3:2.
```

### E03 · `illu-layers` · 3:2 · слои одного кадра
```
A graphite illustration of a single cinema frame drawn as three physical plates
stacked in exploded view, each plate carrying a different layer of the same scene:
background street, middle-ground room, foreground figure. The plates are joined by
thin drawn guide lines showing alignment. Precise draughtsman's linework,
cross-hatched shading, sepia monochrome, architectural drawing precision.
No text, no measurements, no labels. 3:2.
```

### E04 · `illu-crowdcut` · 3:2 · аудитория как разрез
```
A graphite cross-section of a large auditorium cut through the seating, showing
rows of anonymous spectators from the side, all facing one direction, all drawn
with identical simplified posture. The screen itself is not visible — only the
light falling on their faces from off-frame. Dense cross-hatching, sepia monochrome.
Unsettling uniformity. No text, no logos, no faces in detail. 3:2.
```

### E05 · `illu-machine` · 3:2 · механизм
```
A graphite technical illustration of an impossible machine that resembles a film
camera crossed with an observatory instrument: brass and iron gears, a large lens
barrel, a strip of film threading through the mechanism, a small dark aperture at
the centre. Drawn with engineer's precision, cross-hatched shading, sepia monochrome,
slight paper texture. No text, no diagrams, no numbers. 3:2.
```

### E06 · `illu-map` · 3:2 · карта местности фильма
```
A hand-drawn graphite map of a small coastal town seen from above, in the manner of
an old surveyor's plate: streets, pier, houses, a lighthouse, a seawall.
Everything rendered in fine cross-hatched sepia monochrome with no colour.
The sea is indicated only by sparse horizontal strokes.
No text, no place names, no compass rose, no scale bar. 3:2.
```

---

# F. Сюр-живопись (масло, в духе Магритта)
6 промтов в стиле `truman-caric-*` (1536×1024). Палитра: приглушённая бирюза, крем, охра.

### F01 · `oil-canvas-sea` ✅ идея репозитория — переосмыслить
```
An oil painting in the manner of mid-century surrealism: a small wooden sailing
boat with one man aboard is sailing directly INTO a giant hanging canvas that
depicts the same sea, the fabric dimpling and creasing around the bow as if the
painted water were a physical surface. To the right, a folding chair and a thermos
sit on a dark wooden floor.
Restrained palette: muted teal sea, warm cream canvas, ochre sail, deep brown
shadows. Visible brushwork, craquelure, museum varnish.
No signature, no text, no frame. 3:2.
```

### F02 · `oil-door-wall` · 3:2
```
Surrealist oil painting: a freestanding door frame standing alone in an empty
desert plain at dusk, opening onto nothing but more desert. Through the doorway the
light is subtly different — cooler, older. Long shadows, dusty air.
Muted palette: ochre sand, cold slate sky, cream highlights, deep brown shadow.
Visible brushwork and craquelure. No people, no text, no signature. 3:2.
```

### F03 · `oil-mirror` · 3:2
```
Surrealist oil painting: a large ornate mirror leaning against a plaster wall in an
empty room, but the reflection it shows is of a room that does not exist — brighter,
emptier, with one window nobody can see. The mirror's frame is chipped gilt.
Muted palette: warm cream, faded gold, cold grey reflection, deep brown.
Visible brushwork, craquelure. No people, no text. 3:2.
```

### F04 · `oil-stairs` · 3:2
```
Surrealist oil painting: a wooden staircase in an empty house that ascends
normally but arrives at a ceiling, the last step meeting plaster with no opening.
Late afternoon light from a single window rakes across the steps.
Muted palette: warm ochre wood, cream wall, cold shadow, deep brown.
Visible brushwork, craquelure. No people, no text. 3:2.
```

### F05 · `oil-curtain` · 3:2
```
Surrealist oil painting: an enormous heavy theatre curtain hanging in the middle of
an open field under a grey sky, its bottom edge touching grass, slightly parted to
reveal nothing but more field behind it. Wind moves the fabric.
Muted palette: deep teal-green curtain, cream sky, ochre grass, brown shadow.
Visible brushwork, craquelure. No people, no text, no stage. 3:2.
```

### F06 · `oil-window` · 3:2
```
Surrealist oil painting interior: a lit window at night seen from inside an unlit
room, but the view through the glass is of the SAME room, identical in every detail,
with one small difference — a chair is empty there that is occupied here.
Muted palette: cold blue-grey glass light, warm cream interior, deep brown.
Visible brushwork, craquelure. No people visible, no text. 3:2.
```

---

# G. Постеры фильмов
5 промтов. По манифесту — семейство `poster`, вертикаль, без текста (типографика сверху).

### G01 · `poster-identity` · 2:3
```
A vertical film poster image about identity and performance: a single figure in a
plain coat standing centre frame, lit hard from the front, casting a shadow on the
wall behind that is subtly WRONG — the shadow is of a different, more confident
posture. No face visible, only the back of the head and shoulders.
Near-black wall, one warm amber key light, thin ivory rim. 2:3.
```

### G02 · `poster-watching` · 2:3
```
A vertical poster image about surveillance: the frame is filled edge to edge by an
enormous dark camera lens seen head-on, its glass reflecting a tiny distant human
figure standing alone. Precision-machined metal, dust on the glass, one cold ivory
highlight on the rim. Deep graphite and near-black only. 2:3.
```

### G03 · `poster-exit` · 2:3
```
A vertical poster image about leaving: a half-open door at the end of a long dark
hall, a hard rectangle of pale daylight spilling across the floor, and a single
small suitcase standing in the foreground in the dark. No people.
Near-black interior, one warm ivory light source, deep shadow. 2:3.
```

### G04 · `poster-choice` · 2:3
```
A vertical poster image about a difficult decision: two long corridors branching
left and right from a single dark junction, one ending in cold pale light, the other
in warm amber. The fork is photographed from directly above, symmetrical, with the
camera's own shadow falling into the junction. No people, no signage. 2:3.
```

### G05 · `poster-community` · 2:3
```
A vertical poster image about a crowd watching together: rows of anonymous
silhouetted heads in darkness, all facing away from camera toward an unseen screen
whose cold pale light just catches the edges of their heads. Deep black, one cold
ivory light source, absolutely no faces. 2:3.
```

---

# H. OG / share-карточки
4 промта. **Текст рисуем в коде** — картинка даёт только фон.

### H01 · `og-base` · 1200×630
```
Background plate for a 1200x630 social share card: an almost entirely black field
with a very subtle warm amber glow bleeding in from the bottom right corner and a
soft fine-grain texture. The left two thirds are clean, even black for white
typography. No objects, no shapes, no logo. 1.91:1.
```

### H02 · `og-film` · 1200×630
```
Background plate for a film share card: black field with one thin horizontal slot
of pale ivory light near the right edge, as if a cinema screen were seen edge-on
through a crack. Restrained amber bleed. Left two thirds clean black for typography.
No text, no logo. 1.91:1.
```

### H03 · `og-texture` · 1200×630
```
A share-card background made of pure texture: dark concrete macro with one raking
light from the left, deep graphite and near-black, fine grain, no objects.
Left half evenly dark for typography. 1.91:1.
```

### H04 · `og-fracture` · 1200×630
```
A share-card background: black field with one thin crimson fracture line running
diagonally across the right third, glowing faintly, everything else pure black and
clean for typography. Sparse, expensive, restrained. 1.91:1.
```

---

# I. Пустые состояния / служебные экраны
5 промтов.

### I01 · `empty-no-films` · 2.39:1
```
An empty cinema auditorium with all seats covered in dust sheets, photographed from
the front of the stage looking back. One dim work light far away. Everything in
near-black. Melancholy but dignified, not comic. No people, no signage. 2.39:1.
```

### I02 · `empty-404` · 2.39:1
```
A single empty film reel standing upright on a dark floor in a completely black
void, lit by one narrow top light, a loose end of film trailing across the floor
and out of frame. Deep shadow everywhere else. No people, no text. 2.39:1.
```

### I03 · `empty-loading` · 16:9
```
A dark optical instrument: a single large glass lens seen edge-on with one thin
warm ivory highlight tracing its curve, floating in pure black. So minimal it reads
as a loading state. Dust in the air, nothing else. 16:9.
```

### I04 · `empty-restricted` · 2.39:1
```
A heavy closed steel door in a dark concrete wall, photographed straight on, lit
only by a thin sliver of light escaping along its bottom edge. No handle, no sign,
no keyhole visible. Reads as "content locked". Near-black, one warm ivory sliver. 2.39:1.
```

### I05 · `empty-error` · 2.39:1
```
A shattered film strip lying on a dark surface, the frames torn and curling, lit by
one hard raking light from the right so the tears cast long shadows.
The frames are blank — no images inside them. Deep graphite and black. 2.39:1.
```

---

# J. Производные: depth-map и маски
Не генерировать «на глаз» — по манифесту это offline-пайплайн.

### J01 · Depth-map
Инструменты: `Depth Anything V2`, `Marigold`, `MiDaS 3.1`.
Правило из `docs/23`: **вручную проверить** края лица/волос/рук, пересечения переднего плана, разрывы глубины. Отклонить карту, которая даёт «картонную вырезку» или деформацию лица.
Лучше статичный кадр без эффекта, чем сломанный параллакс.

### J02 · Маски (роли из манифеста)
`foreground` · `subject` · `background` · `object` · `custom`.
Инструменты: SAM 2 / BiRefNet. Экспорт — PNG с альфой, 0–255, без сглаживания краёв.

### J03 · Промт для «псевдо-глубины» без модели
Если нужен быстрый вариант — генерировать сразу как grayscale-плейт:
```
A grayscale depth map of this scene: pure white for the nearest foreground,
smooth continuous falloff to pure black for the farthest background, soft edges
between depth planes, no texture detail, no outlines, no colour whatsoever.
```

### J04 · Промт для маски-силуэта
```
A pure black silhouette mask on pure white: the complete outline of a standing
human figure, filled solid black, no interior detail, no shading, sharp clean edges,
isolated on white. Flat vector-like mask. 1:1.
```

---

# K. Плейты для Scene Autopsy
4 промта. Кадр-улика, который потом размечается анкор-точками в DOM.

### K01 · `autopsy-room` · 16:9
```
A dim interior scene photographed as if it were evidence: a room with a table, two
chairs, a window with curtains, a lamp. Everything lit by one window light from the
left, deep shadows on the right. Ordinary, unremarkable, and slightly wrong —
one chair is pulled out and turned away. No people. Photoreal, 35mm grain. 16:9.
```

### K02 · `autopsy-gesture` · 16:9
```
Extreme close-up of two hands at a table, one hand withdrawn, the other reaching,
fingers not quite touching. Shallow depth of field, single warm lamp from the right,
everything else black. No faces, no context. Photoreal, 35mm grain. 16:9.
```

### K03 · `autopsy-object` · 16:9
```
A single ordinary object on a dark table — a closed pocket watch — photographed as
evidence under one hard raking light so it casts an unexpectedly long shadow.
The rest of the table is empty darkness. Photoreal, macro, 35mm grain. 16:9.
```

### K04 · `autopsy-doorway` · 16:9
```
A doorway seen from inside a dark room, the door ajar, warm light spilling in
through the gap and across the floor. Through the gap, nothing is identifiable —
only light and vague shape. Photoreal, 35mm grain, deep shadow. 16:9.
```

---

# L. Image-to-image задачи
8 промтов для работы **от существующих ассетов**. Правило репозитория: AI-картинка — сырьё, а не финал.

### L01 · Из `hero-master.jpg` → мобильная версия 9:16
```
Recompose this exact scene into a vertical 9:16 frame. Do not change, add or remove
any object; do not alter the lighting, the architecture or the atmosphere.
Extend the composition only: more empty darkness above, more foreground floor below.
```

### L02 · Из любого мастера → depth-friendly версия
```
Increase the separation between foreground, middle ground and background without
changing any object: deepen the blacks of the background, keep the subject edge
crisp, add a subtle atmospheric distance haze. Photography only, no new elements.
```

### L03 · Из текстуры → вариант под светлую тему
```
Invert the tonality of this texture plate: keep the exact same grain and structure,
but make it read as ivory dust on warm off-white #f2eee6 instead of light on black.
No new objects, no colour other than warm off-white.
```

### L04 · Из `core-master` → цветовой вариант
```
Keep this exact sculptural object and its geometry completely unchanged. Change
only the internal light: replace the crimson vein with calm warm amber, and reduce
the number of visible fissures so the form reads as resolved rather than ruptured.
```

### L05 · Из `field-master` → вертикальный кроп
```
Reframe this field visualisation into a vertical 9:16 crop keeping the densest
cluster of lines in the upper half and leaving the lower third clean black.
Do not regenerate the pattern — only extend it naturally into the new area.
```

### L06 · Из карикатуры → вариант в графите
```
Redraw this exact composition as a graphite and charcoal cross-section
illustration: same objects, same arrangement, same proportions, rendered in fine
cross-hatched sepia monochrome with visible paper grain. No colour, no text.
```

### L07 · Из иллюстрации → живописный вариант
```
Reinterpret this exact composition as a mid-century surrealist oil painting:
same objects and arrangement, muted teal / cream / ochre palette, visible
brushwork and craquelure, museum varnish. Do not change the composition.
```

### L08 · Из мастера → тексто-безопасный вариант
```
Produce a version of this image optimised for overlaid text: darken and flatten the
LEFT THIRD into near-uniform near-black without losing the rest of the image, keep
all objects intact, no new elements, no vignette.
```

---

# M. Чего не делать
Прямые запреты из `docs/01` §19 — если сгенерированное похоже на это, брак:

| Брак | Почему |
|---|---|
| Пурпурно-синие неоновые градиенты | «AI-SaaS», убивает кинематографичность |
| Красное свечение на каждом элементе | красный = редкое событие, иначе он ничего не значит |
| Каждая карточка из стекла | стекло только там, где есть оптика |
| Бесконечные частицы, летающие точки | дёшево |
| Круглый светящийся шар «моральное ядро» | прямой запрет: «не generic sphere, не radar chart» |
| Мыльные боки (bokeh balls), звёздочки от фонарей | рекламный глянец |
| Избыточная хроматическая аберрация, радужные края | запрещено |
| Текст в растре | всегда превращается в кашу |
| Узнаваемые лица актёров | права + уход от «плаката фильма» |
| Симметричная мандала | декоративно, а не аналитично |
| Пересвет, HDR-ореолы | убивает «дорогую» тёмную тональность |

---

## Итог по количеству

Актуально на партию 11. **Бюджет: 10 картинок за подход; баттл = 2; максимум 3 баттла за ответ = 6 картинок.**

| Категория | Промтов | Готово | Осталось |
|---|---|---|---|
| A. Фоны 2.39:1 | 12 | **12** ✅ | 0 |
| B. Вертикали 9:16 | 8 | 0 | 8 |
| C. Текстуры | 10 | **5** + SVG | 5 |
| D. Signature-объекты | 12 | **9** | 3 |
| E. Графит-разрезы | 6 | **6** ✅ | 0 |
| F. Сюр-живопись | 6 | 0 | 6 |
| G. Постеры | 5 | **2** | 3 |
| H. OG | 4 | **4** ✅ | 0 |
| I. Пустые состояния | 5 | **5** ✅ | 0 |
| J. Depth/masks | 4 | **4** ✅ | 0 |
| K. Autopsy | 4 | 0 | 4 |
| L. Image-to-image | 8 | 0 | 8 |
| **Всего** | **84** | **49** (48 PNG + 1 SVG) | **35** |

### I. Пустые состояния — 5/5, кодом (`empty/`, 1200×800)

Штрих `#f2eee6` при 0.15–0.35, тёплый акцент `#b9925b`, разрез `#8f2027`, фон `#030303`.

| Файл | Состояние |
|---|---|
| `empty-atlas` | атлас без фильмов: сетка пунктирных кадров, один слот тёплый |
| `empty-notes` | нет заметок: линейки, гаснущие книзу |
| `empty-search` | ничего не найдено: кольцо с разрывом и перекрестием |
| `empty-locked` | запертое издание: рамка обрезана плоскостью, ниже пусто |
| `empty-error` | ошибка: одна трещина в пустоте |

### J. Depth / masks — 4/4, кодом (`depth/`, 1600×672, grayscale)

| Файл | Назначение |
|---|---|
| `depth-vignette` | центр далеко, края близко (эффект сферы) |
| `depth-horizon` | верх далеко, низ близко |
| `depth-focus` | гауссово пятно справа = близко, вокруг далеко |
| `depth-plateau` | низкочастотный шум, мягкие ступени |

Белый = близко, чёрный = далеко. Использовать в `feDisplacementMap` / parallax,
не как картинку. `depth-plateau` делается только через `gaussian_filter(sigma=(52,78))`
по полю шума — попытка апскейлить 66×28 через PIL дала спекл.

### Кодом уже закрыто 4 категории

A (12), E (6), H (4), I (5), J (4) — **31 из 49 готовых ассетов не требуют генерации**.
Это надёжнее баттлов: нет брака, нет расходования бюджета.

### Осталось 35, всё требует генерации

- B. Вертикали 8 (9:16, старые забракованы)
- C. Текстуры 5
- D. Signature 3 (`field-craft` — рекомендую не добивать)
- F. Сюр-живопись 6
- G. Постеры 3
- K. Autopsy 4
- L. Image-to-image 8

### Отклонено

| Ассет | Причина |
|---|---|
| `tex-fracture-SPIDERWEB` | паутина → заменён SVG |
| `field-permission-v1` | «венки» в рамках → переделан |
| `mob-hero` / `mob-fog` / `mob-core` | не понравились |
| `poster-2x3` v1 (коридор с рамами) | буквальный концепт |
| `core-fog` (туман) | дымка ≠ незнание |
| `bg-relationship-v1` (две фигуры) | клише |
| `bg-relationship-v2` (два стула) | не зашло |
| `bg-meaning-AUTOGEN` (кубик-плинт) | автогенерация, не выбран |
| `field-craft` ×2 | слот избыточен, `bg-craft` уже есть |
| `og-base` v1 (дуга света) | бессмысленно |
| `tex-dust-scan` (пыль на стекле) | «просто грязь» |
