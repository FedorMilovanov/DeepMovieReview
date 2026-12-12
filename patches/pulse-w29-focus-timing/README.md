# PULSE — outline focus timing on exact W29 package vs main

Chromium 158.0.8127.0, Linux, 390×844, indexing-enabled production build. Main `3fe10a77fac158440652f0cd7a3960dca8fb4a06`, and clean main + patch from LOGOS branch `979b316` (`docs/supermax/WAVES/W29/delta-vs-main-3fe10a7.patch`, sha256 `f842d01d3fa24b6723802557555d80e389ba38f5a560a2f1a52355275eb9c4a6`). Both patch apply and builds succeeded. This is a local synthetic measurement, not CI or production acceptance.

Using programmatic focus on the real outline trigger/link followed by actual keyboard Enter, `probe-timing.mjs` samples heading bounds and focus every animation frame from a requestAnimationFrame started immediately before Enter. This is one run, not a statistical latency claim. Times refer to the sampler's first frame, not a precise input timestamp. `visible` means the full H2 bounding box is within viewport, not that pixels are proven unobscured or the focus outline perceptually visible.

| condition | first sampled focused H2 | first sampled focused H2 within viewport |
|---|---:|---:|
| main, normal motion | 50 ms, top 4802px | 633 ms |
| W29, normal motion | 33 ms, top 6324px | 783 ms |
| main, reduced motion | 50 ms, top 311px | 50 ms |
| W29, reduced motion | 33 ms, top 310px | 33 ms |

The default page sets `html { scroll-behavior:smooth }` (`src/styles/shell/base.css`); `landAfterFragment` focuses heading with `preventScroll:true` during navigation while smooth scroll progresses. Reduced-motion CSS disables smooth scroll. The mechanism exists on main, not established as introduced by W29. Different page lengths/distances mean the two individual timings are not a controlled performance regression comparison. Potential concern: for a short period the active focused heading and its ring are offscreen while the browser scrolls. Whether this warrants a behavior change is a product/accessibility decision; no claim of WCAG failure and no CSS/product change proposed here.

`w29-focus-3s.json` is the six-scenario probe from `../pulse-w13g-focus/probe-focus.mjs`, run against the W29 tree above: keyboard CTA and outline have computed visible outlines at settled landing, pointer outline has marker removed after Tab, CTA pointer still shows section ring. Emulated Chromium forced-colors only; this does not establish actual raster visibility, physical forced colors, full keyboard Tab path, AT, Firefox/WebKit, interrupted scroll, current later heads, or CI. Run timing script from a project worktree with browser dependencies and server running: `LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts CHROME_BIN=/tmp/chromium BASE_URL=http://127.0.0.1:4200 node probe-timing.mjs`.
