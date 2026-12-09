# PULSE · display-face fallback: why film@1440 shifts 0.029 and the fonts preload cannot fix it

Base: `main` = `c54249a5` (exact worktree, Chromium 158). Instrument: `scripts/pulse-cls-sources.mjs`
(layout-shift entries with `sources[]`, 3 runs × {390, 1440} × {film, reader}) and `scripts/pulse-plate-lines-probe.mjs`
(element heights with webfonts vs. webfonts blocked).

## Finding (measured)
- film / reader @1440: one shift of **0.0292** at ~250–350 ms, source node `null` — a pseudo-element. Rect
  `[44,203,1352,494] → [44,285,1352,412]`: it is `.filmEntryPlateCopy::before`, the bottom-anchored copy block of the entry
  plate losing **82 px of height** when the Oswald webfont replaces the fallback.
- Cause: `.filmEntryPlateQuestion` is `max-width: 30ch` in `--font-display`. Oswald is condensed; the same line in the
  system sans is ~1.2× wider (Truman question at 35.2 px: Oswald **1652 px**, Arimo/Arial-metric **2002**, Roboto **1961**,
  Open Sans **1977**). Without Arial Narrow / Aptos Narrow on the device the question is **4 lines before the swap and 3
  after** (`163 → 122 px`), and because the copy is `position:absolute; bottom:0`, its top edge drops across the full plate
  width → impact fraction large → 0.029. Font preload (`patches/pulse-fonts`) does not help here when the font arrives
  after first paint (300 ms RTT leg: 0.0144 → 0.0146 unchanged — as reported in #7537510262).
- @390 the plate is `position:relative` and the question is 4 lines either way; the 390 shift is the JetBrains Mono /
  Inter swap in the plate meta and header (+6…+18 px) — that one *is* the preload's domain.

## Patch `0001-oswald-metric-fallback-and-em-measure-main-c54249a5.patch` (2 files, +24 −3, CSS only)
1. `src/styles/tokens.css`: `@font-face "Oswald Fallback"` = `local("Helvetica Neue"|"Arial"|"Liberation Sans"|"Arimo Regular"|"Roboto Regular")`
   with `size-adjust: 80%`, inserted into `--font-display` after the narrow system faces. (80 % keeps every measured
   fallback ≤ Oswald's measure; 83 % — the mean — still broke one word boundary at exactly 540 px and gave 4 lines.)
   Note: `local()` matches the face's **full name**, not the family — `local("Roboto")` and `local("Arimo")` resolve to
   nothing (`FontFace.status = error`), `"Roboto Regular"` / `"Arimo Regular"` do.
2. `src/styles/article/entry-plate.css`: `max-width: 30ch` → `15.34em`, `24ch` → `12.69em` (the same 540 px / 264 px the
   current Oswald rendering has at 1440 / 390). Needed because `ch` is read from whichever face is painting: with the
   adjusted fallback the "0" is narrower, the box shrank to 438 px and the question went to **5** lines (`cls-src-fbv2.json`).

## Measurements (CLS, film page; `cls-src-*.json`)
| tree | 390 (3 runs) | 1440 (3 runs) | fallback vs webfont question lines @1440 |
|---|---|---|---|
| `main` | 0.0049 / 0.0049 / 0.0172 | 0.030 / 0.045 / 0.030 | 4 → 3 |
| + fallback 83 %, 30ch | 0.0049 ×3 | 0.0143 ×3 | 4 → 3 (box 600→540) |
| + fallback 83 %, em | 0.0049 ×3 | 0.0143 ×3 | 4 → 3 |
| + **fallback 80 %, em** (this patch) | 0.0102–0.0114 ×3 (plate meta, Mono swap, now un-cancelled) | **0.0008 ×3** | **3 → 3** |
| + this patch + `pulse-fonts` preload | **0 ×3** | **0.0007 ×3** | 3 → 3 |

Throttled A/B harness (`fonts-main-both.json`, both patches): `/` 390 CLS 0/0/0, `/` 1440@300 0.0001, film 390 **0/0/0**,
film 1440@300 **0.0008 ×3** (main: 0.0144). Combined tree: tsc 0, lint 0, regression 285/285, browser-audit **570/570**.

Rendering with Oswald loaded is pixel-identical in width (540 / 264 px) — checked by `pulse-plate-lines-probe.mjs`.
Not measured: real Arial Narrow / Aptos Narrow devices (they are ahead of the fallback face in the stack and were already
close to Oswald), WebKit.

## Addendum: session / dive routes (never measured before; PRISM W06/W07 covered them visually)
`scripts/pulse-cls-sources.mjs` now takes `ROUTES=` (comma-separated). On `main` `c54249a5`, 3 runs each, all deterministic (3/3 identical):

| route | 390 | source | 1440 | source |
|---|---|---|---|---|
| `/session` (gate) | 0.0142 | `gateInner` h669→663 | 0.0013 | `gateStandfirst` |
| `/session?spoilers=minor` | 0.0083 | `nav.movements` 653→628 | 0.0014 | `durationLine` |
| `/session/truman-session-02` | 0.0142 | `gateInner` | 0.0009 | `gateStandfirst` |
| `/dive` | 0.0165 | `P` 684→702 | 0.0006 | `eyebrow` |

All in the font-swap window (150–400 ms). With `pulse-fonts` + this patch applied: **0 on all 24 rows** (`cls-src-session-dive-both-patches.json`).
