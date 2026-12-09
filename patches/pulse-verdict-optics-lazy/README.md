# PULSE · film page ships three.js (1.5 MB) at every spoiler level — lazy-load the verdict optics

`main` c54249a5. `scripts/pulse-bundle-breakdown.mjs` (per-resource bytes raw / gzip at 390).

## Measured
| route | JS raw / gzip | biggest chunk |
|---|---|---|
| `/` | 485 / 145 KB | 229 KB |
| `/films/the-truman-show` (none) | **2 170 / 608 KB** | **1 521 KB / 407 KB gz = `3y9t26c_6d8w0.js`** |
| `/article?spoilers=full` | 2 170 / 608 KB | same |

The 1.5 MB chunk is **three.js + @react-three** (WebGL renderer, `PhysicalMaterial` shaders, `dfgLUT`). Its only consumer on the
film page is `VerdictCore` (`src/components/experience/verdict-core.tsx`), rendered by the final-synthesis module — i.e. the
«Вердикт» section, which exists only at `full` (PRISM W09/W10: none/minor/major have no verdict). At `none` the SSR HTML has no
verdict shell, yet references the chunk 3× and the browser downloads it: Turbopack puts it in the page's shared client chunk
group, listed for `link.js`, `image-component`, `reading-outline`, `living-frame`, … (`page_client-reference-manifest.js`).

A plain `next/dynamic()` in the server component did **not** help (chunk still in the group). A client-side async boundary does.

## Patch `0001-lazy-load-verdict-optics-three-js-main-c54249a5.patch` (2 files, +32 −1)
- new `src/components/experience/verdict-core-lazy.tsx`: `"use client"` + `dynamic(() => import(verdict-core), { ssr:false,
  loading: <div className={styles.shell} role="img" aria-label=… data-optics="loading"/> })` — the same `.shell` box
  (`min-height: clamp(20rem, 42vw, 38rem)`) so server HTML and the loading state keep the section's height;
- `final-synthesis-view.tsx` imports the lazy wrapper instead of the static one.

## Result
| | main | patched |
|---|---|---|
| film page (none) JS | 2 170 / 608 KB | **522 / 158 KB** (−1 648 KB raw, −450 KB gzip) |
| `full` JS | 2 170 / 608 | 2 174 / 609 (three.js loads on demand, as before) |
| verdict at `full` | shell SSR'd, canvas mounts | shell SSR'd (placeholder), canvas mounts; height 320 @390 / 1253 @1440 identical before/after mount; `data-render-visible` as before |
| new layout shifts around the mount (`pulse-verdict-mount-probe.mjs`, chunk delayed 1.5 s, section in view) | — | none beyond the known header ones |
| page errors | 0 | 0 |
| tsc / lint / regression / browser-audit | — | 0 / 0 / **284/284** / **570/570** |

Not measured: WebGPU path on real GPUs (headless swiftshader only), the `/labs/living-frame` route (same chunk; its own page,
untouched). Also the reading page still has a 229 KB + 166 KB + 148 KB trio of chunks shared with `/` — not analysed here.

## Addendum (main `8abd563`, `src/` identical to c54249a5): what the remaining 522 KB are
Patch re-checked clean on `8abd563`. Per-chunk breakdown of the film page with the patch (`pulse-bundle-breakdown.mjs`):

| chunk | KB raw / gz | content |
|---|---|---|
| `2qwy2m6rn-eon` | 229 / 72 | React DOM runtime (shared with `/`) |
| `2b23rnl5a4r7f` | 166 / 45 | Next app-router client runtime (shared with `/`) |
| film-page app chunk | **37 / 13** (was 148 / 50 on main) | reading outline, comparison, transition link… |
| rest | ~90 | small shared chunks, turbopack runtime |

The 148 KB "film components" chunk on `main` was carrying `motion`/drei layout machinery (`layoutId` ×24, `PresenceContext`)
that came in through `verdict-core`; with the async boundary it moves into the lazy chunk and the page's own code is 37 KB.
What is left (≈395 KB) is the React + Next framework floor — the same floor `/` pays (485 KB total there). Nothing further to
cut on the film page without framework-level changes. The 109 KB `0cz1d0mv5g_q7` is Next's `nomodule` core-js polyfill; modern
browsers do not download it (it never appeared in the measured transfers).
