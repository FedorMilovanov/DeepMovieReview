# РЕД.113 — the diagram frame's height floor must scale with the type it carries

**Wave 41.** Product commit `263435d` on `arena/dcd061ab-deepmoviereview`, parent
`147749b`. Transfer pair **C53 / C53b** for PR #160, rehearsed on head
`14e21cfcfba90504874504aa4b35b3670e851bba`.

## The defect

`src/components/labs/six-lenses-lab.module.css` `.frame` clips its overflow and
holds an **absolute** height floor — `620px`, `560px` at `<=1080px`. Its
annotations are `position:absolute` at a percentage `top`, typed in `rem`
(`0.68rem` / `0.76rem`). Out-of-flow children never contribute to the parent's
height, so the frame cannot grow to fit them.

Under text-only zoom (WCAG 1.4.4 — enlarge the type, not the viewport) the label
grows and the box does not. `overflow:hidden` cuts the tail. There is no
scrollbar and no page-level spill, so every overflow check reports clean.

## Why rem is the right unit — the analytic core

The perturbation sweep binary-searched the smallest floor that stops the loss and
compared it with an independent content model. Because the annotation's `top` is
a percentage of the frame, the required height is `need(f) = p·f + c`, so the
threshold floor is `c / (1 − p)`. Measured in **rem it is constant across zoom
levels**: 28.21, 28.35, 28.55, 28.35, 28.45, 28.55 rem. Measured in px it grows
linearly with the root font size.

That is the whole argument:

| zoom | root | shipped 560px expressed in rem | required | verdict |
|---|---|---|---|---|
| 1 | 16px | 35.00rem | ~28.2rem | fits |
| 1.5 | 24px | 23.33rem | 28.21rem | **clips** |
| 2 | 32px | 17.50rem | 28.35rem | **clips** |
| 3 | 48px | 11.67rem | 28.55rem | **clips** |

A `35rem` floor stays 35rem at every zoom, permanently above the requirement.

## Measurement

Per character, against **both** padding edges, with animations frozen and
`content-visibility` neutralised. 6 lens tabs × 11 widths × 5 zoom levels =
**330 cases**.

- **base 87 losing cases, 3622 characters** — every one inside 681–1080px, at
  zoom 1.5 or above (`loss-sweep-base.json`, reproduced on a clean worktree at
  `147749b` in `loss-sweep-base-clean.json`, identical numbers).
- **fixed 0 losing cases, 0 characters** (`loss-sweep-fixed.json`).
- At 768/z2 CRAFT lost `of the scene grammar.`; at z3 the frame needed 1026px and
  was held at 560px.

Below 681px `.annotation > div` is `display:none`, so the phone breakpoint keeps
its px floor — there is no text in the frame to scale. Above 1080px the reading
article shares the grid row and stretches the frame past the floor, which is why
1440 never reproduced.

## Value preservation

`38.75rem = 620px` and `35rem = 560px` at the shipped 16px root (verified stable
at every width, `probe-root.mjs`).

- **66/66** zoom-1 loss-sweep cases identical in `min-height` **and** used height.
- **70/70** screen A/B cases byte-identical, comparing the full per-element
  identity + geometry corpus — **33,091 elements**, 0 changed (`screen-ab.json`).
- **164/164** printed pages text-identical, hairline inventory **±0**; A/A run
  first as the sensitivity control (`paper-ab.json`).

## Robustness

- **Perturbation 6/6**: threshold matches the independent content model, cured at
  the threshold, still losing 0.1rem below it (`perturbation.json`).
- **Mutation 14/14 killed**, carrier restored (`mutations.json`,
  `mutation-proof.py`). A mutant counts only if the РЕД.113 guard itself fails.

## The family, and what was deliberately not touched

`family-census-*.json` sweeps three carriers × 15 widths × 6 zooms = 270 cases.

| carrier | base | after C53 | decision |
|---|---|---|---|
| `six-lenses <module>.frame` | 21/90, 787 chars | **0/90** | fixed |
| `home .coverReelLink` | 21/90, 505 chars | 21/90 | **held for the integrator** |
| `living-frame <module>.frame` | 6/90, 81 chars | 6/90 | **held for the integrator** |

A combined candidate (`candidates/g2-six-lenses-plus-cover-reel.json`) did cure
the cover reel too — 21/90 → 0/90, with all 15 zoom-1 cards keeping both width
and height to the pixel. It was **withdrawn**: the existing guard *"cover reel
never pairs an aspect ratio with a px height floor"* bans any numeric height
beside `aspect-ratio`, and that guard is not weakened to accommodate this wave.
The cover reel overflows **upward**, so `scrollHeight == clientHeight` for most of
its failing cases — a bottom-overflow-only check calls it clean while 26
characters are gone. That is recorded here so the integrator does not have to
rediscover it.

`living-frame .frame` fails only at zoom ≥ 2.5, above the AA threshold, and its
floors are pinned as literals by the РЕД.112 guard. Left untouched.

## Axes measured and ruled out this wave

Six independent censuses came back clean. They are kept in `ruled-out/` because
a negative result is only useful if the method is on record.

1. **Vertical clipping at zoom 1** — 70 clipping boxes, 0 real losses. The first
   run reported 20 candidates on the film hero; all were `.visuallyHidden`
   descendants. The probe now checks the text's **own** ancestry.
2. **Structural accessibility** — 0 duplicate IDs, 0 broken IDREFs, 0 missing
   alt, 0 unnamed controls, 0 heading skips across 14 routes × 2 spoiler levels.
   The 499 "nested interactive" hits are all `role="region"` keyboard-scroll
   containers (`filmSceneTableWrap`, `evidenceRegisterWrap`, …) — correct.
3. **Focus-ring clipping** — 926 tab stops, 886 with a ring, 0 clipped. The first
   run reported 7; `outline-offset:-4px` draws the ring **inside** the control,
   where no ancestor can clip it. Outward extent is `max(0, width + offset)`.
4. **In-page anchor landing** — 726 anchors clicked, 0 landed behind the sticky
   header, 0 missing targets.
5. **Printed ink contrast** — 0 spans below the WCAG floor on white across 164
   pages (`print-ink.json`).
6. **On-screen text overprint** — 266 raw pairs reduced to **0 real** after
   occlusion, then 6 line-box artefacts confirmed clean by pixel inspection
   (`linebox-not-ink-*.png`). Two probe corrections were needed: an opaque
   ancestor that paints above the other text *occludes* rather than overprints
   (the footer experience panel, `z-index:80`, `background:rgb(5 5 5)`), and only
   the **shared region** may be tested, not whole line rects.

## Files

| file | what it is |
|---|---|
| `loss-sweep-{base,base-clean,g1,fixed,head-c53,head-noc53}.json` | 330-case per-character sweeps |
| `family-census-{base,g2,fixed}.json` | 270-case three-carrier census |
| `vclip-census-zoom{1,2,3}.json` | 14-route vertical-clip census at each zoom |
| `perturbation.json`, `mutations.json`, `mutation-proof.py` | robustness proofs |
| `screen-ab.json`, `screen-{base,fixed}.json.gz` | 70-case screen corpus diff |
| `paper-ab.json`, `paper-ab.py` | 164-page print diff with A/A control |
| `gates.json`, `head-verification.json`, `repo-verification.json` | gates and transfer record |
| `frame-floor-before-after.png`, `shot-*.png` | visual evidence |
| `candidates/` | g1 (shipped lever), g2 (withdrawn combined candidate) |
| `C53-frame-floor.patch`, `C53b-frame-floor-test.patch` | the transfer pair |
| `probe-*.mjs` | every probe, including the six ruled-out axes |
| `ruled-out/` | negative-result evidence |

## Not verified locally

Native browser zoom (this wave used root-font scaling, which is text-only zoom);
Firefox/WebKit/Safari; real GPU; field INP/LCP/Lighthouse; real-device touch and
AT; OS forced-colors; CPU throttling; full CI; real printing and the system
dialog; other paper sizes.
