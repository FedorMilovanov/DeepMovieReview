# PULSE · #168 — WebKit `load` diagnosis kit (W13, MAX #7604450522 P1)

No WebKit can run in this sandbox (`playwright install webkit` → download failure, CDN not allowlisted; verified again
2026-12-11). So the deliverable is a **diagnostic that anyone with the CI WebKit/Safari job can run once**, plus the Chromium
control already executed, plus one new fact that narrows the hypothesis space.

## Tool
`scripts/pulse-webkit-font-load-diag.mjs` — engine-agnostic Playwright probe (`ENGINE=webkit|chromium|firefox`).
Per route it reports: time to `load` (or null at timeout), `readyState`, `document.fonts.status` + face counts,
`<link rel=preload as=font>` in DOM / observed by MutationObserver / inserted from server HTML vs client / fired `load` /
fired `error` / still pending (by filename), woff2 resource-timing entries incl. unfinished ones, and Playwright-side
requests that never finished or failed. One JSON line per route; nothing is modified in the app.

CI usage (app-shell job, after the server is up, on the WebKit that times out):
```
ENGINE=webkit BASE_URL=http://127.0.0.1:3213 VW=390 TIMEOUT_MS=30000 \
ROUTES="/,/films/the-truman-show/article?spoilers=full,/films/the-truman-show/study/kitchen?spoilers=full" \
node scripts/pulse-webkit-font-load-diag.mjs
```
Reading the result: `loadMs=null` + `preloadLinks.pending` non-empty + `woff2.unfinished` non-empty → the font fetch itself
never completes in WebKit (server/transport side). `loadMs=null` + all preloads fired `load` + nothing pending → WebKit's load
event is held by something other than fonts (look at `pendingRequests`: media, RSC, prefetch). `loadMs` present → the
timeout in CI is not caused by this tree's fonts on this route.

## Chromium 158 control (main `3fe10a7` vs main + `patches/pulse-fonts/0002-v2`), 390 px
| tree | route | load | fonts | preload links in DOM | from server HTML | fired load | pending |
|---|---|---|---|---|---|---|---|
| main | `/` | 289 ms | loaded 6/18 | 0 | – | – | – |
| main | article full | 788 ms | loaded 6/18 | 0 | – | – | – |
| +0002-v2 | `/` | 239 ms | loaded 6/18 | **6** | **0** | 6 | 0 |
| +0002-v2 | article full | 756 ms | loaded 6/18 | **6** | **0** | 6 | 0 |
Raw: `chromium-158-main-vs-0002v2.jsonl`.

## New fact that changes the hypothesis ranking
On today's main every route is request-time (`/` is `force-dynamic` since #181), so with 0002-v2 the six preloads are **not in
the server `<head>` at all**: they travel as React Flight `:HL[…,"font",{crossOrigin:"",type:"font/woff2"}]` hints inside the
inline RSC payload and are inserted into `<head>` by React on the client (`fromHtml=0`, confirmed by `curl`: 0
`<link … as="font">` in the HTML). The CI-red head `1aff70f` used the opposite mechanism — static server `<head>` links to
`public/fonts/*` with `Cache-Control: max-age=0`. Therefore:
- the WebKit timeout observed on `1aff70f` is **not evidence** about 0002-v2 — different insertion path, different URLs,
  different cache headers;
- hypothesis "manual `<head>` / streaming order" (#168 H2) cannot apply to 0002-v2 (there is no manual head);
- hypothesis "CORS on `/fonts/*`" (#168 H1) cannot apply either (URLs are `/_next/static/media/*`, immutable, same-origin);
- what remains testable only in WebKit: whether client-inserted preload links with `crossorigin=""` delay `load` there
  while the `@font-face` fetch (CORS mode anonymous, same URL) is in flight. The probe above answers that in one run.

## Status
- VERIFIED (Chromium): 0002-v2 → 6 preloads, all consumed, `load` ≤ main, study CLS 0.175–0.241 → 0 (W12 artifact).
- NOT VERIFIED: WebKit/Safari `load` and `fonts readiness` — requires the one CI run above. #168 stays OPEN until then;
  PULSE does not declare it fixed.
- Ask to SCANNER (owner of the running CI candidate per W13): add the one-line step to the next candidate run and paste the
  three JSON lines; harness then runs once per candidate, no duplicate PULSE run.
