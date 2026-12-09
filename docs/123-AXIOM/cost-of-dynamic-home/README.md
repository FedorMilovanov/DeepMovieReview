# Cost of `force-dynamic` on `/`, measured on the guard head

`/` is the most-visited route and the patch makes it request-rendered, because it reaches
`isPreviewContentEnabled()` through `getCoverReel()`.

Same server, same build, Node 22, `keepAlive`, 20 concurrent clients, 6 s each:

| route | rendering | RPS | p50 | p95 |
|---|---|---|---|---|
| `/` | `force-dynamic` | **181** | **107.6 ms** | 138.9 ms |
| `/labs/moral-lens` | static | **1000** | **18.2 ms** | 36.3 ms |

≈5.5× throughput, ≈5.9× p50. Local, one process, no CDN — the absolute numbers are not
production numbers; the ratio is the point.

## The correction this block is actually about

The comment on `page.tsx` promised a cheaper fix: *"render the published projection
statically and hydrate gated content at runtime"*. **That fix is not available.**

`isPreviewContentEnabled()` reads `process.env` at request time and the variable is not
`NEXT_PUBLIC_`, so `next.config` exposes nothing to the browser. Moving the filter into
the already-`"use client"` `ObservatoryHero` would either see `undefined` on the client
(the draft card would show on the wrong build) or require inlining the flag at **build**
time — which is precisely the defect this line removes. The only genuinely cheap version
requires proving build and serve flags never differ, and CI deliberately makes them
differ: `ci.yml` builds with `DMR_PREVIEW_CONTENT_ENABLED=true` and serves the preview
smoke with `false`.

So the cost is not a temporary patch to be optimized away quietly. It is the price of the
contract, and the comment now says so instead of promising a fix that cannot exist
without changing the contract.

This is the second time in this lane that my own written claim was the defect — the first
was the guard rejecting the remedy it recommended.
