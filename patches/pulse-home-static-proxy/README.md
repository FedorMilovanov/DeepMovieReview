# PULSE · W01 item "proven optimisation of `force-dynamic` on `/`" — measurements and one candidate (experiment, not applied)

Base `main 3fe10a7` (#181 merged). All numbers: same sandbox, same session, 20 concurrent × 10 s, `next start`, CI env flags.

## 1. Where the cost is — the framework's per-request floor, not the home page
| route (all `ƒ` on main) | bytes | RPS | p50 load | warm seq |
|---|---:|---:|---:|---:|
| `/` | 38.7 KB | 216 | 89.7 ms | 6.8 ms |
| `/methodology` (plain text page) | 46.4 KB | 223 | 88.3 ms | 5.6 ms |
| `/films` | 25.2 KB | 295 | 65 ms | 4.3 ms |

A trivial dynamic page costs the same as the home → nothing inside `page.tsx` is worth optimising; the only lever is **not rendering per request**.

## 2. The preview-flag reason for `force-dynamic` no longer exists on main
- `src/app/page.tsx` import graph does **not** reach `isPreviewContentEnabled` (`getCoverReel()` returns published films only; drafts come
  from the client fetch of `/api/preview-cover-reel`, which is `force-dynamic` and reads the flag at request time).
- `scripts/assert-static-preview-routes.mjs` still reported "/ … reads the preview flag" after removing `force-dynamic` — because it does a plain
  `source.includes("isPreviewContentEnabled(")` **without stripping comments**, and AXIOM's own explanatory comment in `page.tsx` contains that
  string. Delete the comment → PASS. (Gate defect: a comment counts as a read.)
- Empirical: static `/` built with preview **on**, served with preview **off** → HTML has `Форсаж` 0, `the-fast-and-the-furious` 0, `В разработке` 0;
  `/api/preview-cover-reel` → `{"entries":[]}`. Served with preview on → the API returns the draft entry. **No frozen draft card.**

## 3. Candidate: static `/` + request-time robots via `src/proxy.ts` (Next 16 middleware), matcher `["/"]`
`X-Robots-Tag: noindex, nofollow` is added when `siteIndexingEnabled()` is false **at request time**; the HTML stays prerendered.

| build | RPS | p50 load | warm | cold |
|---|---:|---:|---:|---:|
| `/` force-dynamic (main) | 216 | 89.7 ms | 6.8 ms | 188 ms |
| **`/` static + proxy** | **742** | **23.3 ms** | 2.5 ms | 35 ms |
| `/` pure static (pre-#181, reference) | 1384 | 12.7 ms | 1.7 ms | 34 ms |

Served with indexing **off**: `x-robots-tag: noindex, nofollow` + `robots.txt` `Disallow: /` (already dynamic) — the deployment **can be closed
after the build**, which was #181's stated one-way gap. 3.4× over today's main, at ~54 % of pure static.

## 4. What this does NOT solve — and why it is MAX's call, not a drop-in
- The layout's `<meta name="robots">` is still rendered **at build** for a static `/`. With the CI build env (preview **on** ⇒ `canIndexSite` false)
  the prerendered home carries `noindex, nofollow` baked in, and a header cannot *un*-noindex a page. So the open→closed direction is fixed by the
  proxy; the closed→open direction is not. On Vercel one deployment uses one env for build and runtime, so neither direction arises there — but I
  cannot verify Vercel semantics from this sandbox.
- `scripts/assert-static-indexing-routes.mjs` would need to recognise proxy coverage of a route as "decides its own indexing at request time"
  (currently: "/ declares no robots"). That is a guard change; whether it weakens the contract is a judgement, not a measurement.
- Patch here is the experiment diff (page.tsx comments removed + `force-dynamic` dropped, `src/proxy.ts` added); **not** applied anywhere.

## Recommendation (PULSE lane)
Keep `force-dynamic` unless MAX wants the 3.4×. If yes: take the proxy candidate, teach the guard about proxy coverage, and remove the layout-level
`robots` for prerendered routes in favour of the header (one source of truth at request time). If no: nothing in the page is worth touching — the
220 RPS is the framework floor, identical for the plainest page on the site.
