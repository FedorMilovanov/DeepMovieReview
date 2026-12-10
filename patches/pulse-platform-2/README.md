# PULSE · PLATFORM 2.0 lane — static/ISR/dynamic home × robots/preview matrix

Base: `main 3fe10a7`. Runner: build `/` under build env (idx=on × prev=on/off), serve the
same `.next` under 4 runtime envs, probe `<meta name=robots>`, `X-Robots-Tag`, draft markers
in HTML and `/api/preview-cover-reel`, `robots.txt`, `x-nextjs-cache`. Full rows:
`robots-preview-matrix.md` (32 cells, 4 variants × 8). Load: `scripts/pulse-home-dynamic-cost.mjs`, CONC=20.

| variant | `/` render | RPS / p50 / cold | robots follows RUNTIME (8 cells) | open→closed | closed→open | drafts in HTML |
|---|---|---|---|---|---|---|
| V0 main (`force-dynamic`) | ƒ | 216 / 89.7 ms / 188 ms | meta 8/8 | ✓ | ✓ | 0/8 |
| V1 static + proxy `X-Robots-Tag` (layout meta kept) | ○ + ƒ Proxy | 742 / 23.3 / 34.8 | header 8/8, **meta baked** | ✓ (header) | ✗ if built with prev=on/idx=off (baked noindex wins) | 0/8 |
| V2 ISR `revalidate = 60` | ○ (ISR) | ≈V1 | **meta baked** (revalidation re-reads env only on regen; first 60 s + any HIT stale) | delayed ≤60 s | delayed ≤60 s | 0/8 |
| **V3 static + header-only robots** (layout `robots: undefined`, proxy on `/`) | ○ + ƒ Proxy | **742 / 23.3 / 34.8** | header 8/8, meta never emitted | ✓ | ✓ | 0/8 |

Findings
1. Drafts never reach static HTML in any variant: `/` import graph does not touch the preview flag;
   drafts travel only via `/api/preview-cover-reel`, which is request-time in all variants (API draft=1 only when runtime prev=on).
2. The only thing that forces `/` dynamic today is `<meta robots>` computed from env inside `export const metadata` of the
   root layout (baked at build for static routes). `generateMetadata` does not help: env reads are not dynamic APIs, so
   it is still prerendered. A segment layout has the same limit. ISR just moves the bake to the regen moment.
3. V3 is the only static shape correct in BOTH directions, because robots is carried exclusively by the response header,
   decided per request in `src/proxy.ts`. Google/Bing honour `X-Robots-Tag` equal to meta. Cost: `/` 3.4× RPS of main,
   p50 89.7→23.3 ms, cold 188→34.8 ms; TTFB floor goes back to the CDN/static tier.
4. Gates on V3: `assert-static-preview-routes` PASS, regression 284/284 PASS, `assert-static-indexing-routes` RED by design
   ("/ declares no robots") — it must learn one more legal shape: route covered by the proxy matcher. It also still matches
   `isPreviewContentEnabled(` inside comments (defect reported in #152 #7583296809).
5. Not solved by V3 alone (needs MAX decision, shared contract): the layout today provides a blanket `noindex` fallback for
   every route without its own `robots` (e.g. 404, labs). With `robots: undefined` the proxy matcher must widen to those
   routes (or they keep per-route `robots`). Films/methodology stay as they are (own `robots`, request-time).

Verdict (KEEP/FIX/REPLACE/RETIRE), PULSE lane
- KEEP: request-time robots.txt/sitemap, per-route `robots` on `/films/[slug]` and `/methodology`, API-only draft path, CSP.
- FIX: `assert-static-indexing-routes` (proxy-aware; strip comments before matching) — small, no contract change.
- REPLACE (proposal, MAX decides): `/` `force-dynamic` → V3 static + header-only robots. Patch:
  `experiment-v3-static-home-header-only-robots-main-3fe10a7.patch` (page.tsx, layout.tsx, src/proxy.ts). Experiment-grade:
  needs the gate fix + matcher scope decision before it is PR-grade.
- RETIRE: ISR for `/` (V2) — no correctness win, adds a stale window.
- Deferred until measured need (no evidence today): SSR islands, OffscreenCanvas/worker, Three.js/WebGPU, D3 Canvas.
  Field targets p75 LCP ≤2.5 s / INP ≤200 ms / CLS ≤0.1; current lab numbers already inside, bundle breakdown unchanged.

#168 fonts (self-host + preload) — status
- CLS 0.031→0 in Chromium with preload; WebKit `load` never fires in CI. No local WebKit → cannot bisect here.
- Hypothesis ranking: (a) `Access-Control-Allow-Origin` on `/fonts/*` — LOW: fonts are same-origin, `crossorigin=anonymous`
  on a same-origin preload does not trigger a CORS check; adding the header is harmless but unlikely to be the fix.
  (b) preload/`@font-face` request-mode or URL mismatch → WebKit keeps an unconsumed preload in the load-event set — MEDIUM.
  (c) manual `<head>` / `next/font/local` interaction — MEDIUM.
- Ask: one CI diagnostic run (webkit, reader-regression) with the preload patch + a `performance.getEntriesByType("resource")`
  dump for `/fonts/*` and `document.readyState` at timeout; that separates (b) from (c) in one run. Self-host without preload
  gives no CLS gain, so "self-host only" is not a fallback worth shipping.
