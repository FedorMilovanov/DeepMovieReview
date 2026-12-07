# Product audit sweep on the final tree (v1)

Status: measured on `arena/b6938c4d-deepmoviereview` @ `6bd56e6` with the
production build and `DMR_SITE_INDEXING_ENABLED=true`.

Purpose: the repo ships ten of its own audit scripts. Four of them are not in
`npm test`, so they had not been run against this tree. This records what they
say, which failures are the product's and which are the environment's, and the
two probes that closed open questions from earlier rounds.

## Scripts that pass

| Script | Result |
| --- | --- |
| `audit:film001` | 72/73 checks — the one miss is a check that needs the live Paramount page |
| `audit:homepage --base` | 42/42 markup checks |
| `audit:premium` | 62/69, score 90/100 (needs the image corpus, not markup) |
| `audit:evidence` | unchanged; see `docs/118` |

## The two failures, both environmental

`audit:reading` and `audit:outline-handover` both drive a browser. Both fail
here for one reason, and it is the engine's, not the product's:

- The sandbox's only usable browser is **Chrome 92.0.4512.0**.
- `playwright-core` 1.64 calls `element.checkVisibility`, which landed in
  Chrome 105 → `TypeError: element.checkVisibility is not a function` on any
  locator visibility wait. That is a harness/driver mismatch.
- More fundamentally, Next 16 ships a bundle containing a class static block
  (`static { … }`), which **Chrome 94** introduced. Proven directly on this
  engine, not inferred:

```
new Function("class A { static { this.x = 1 } }")
  -> SyntaxError: Unexpected token '{'      // exactly the string in all 51 page errors
"inert" in HTMLElement.prototype -> false  // needs Chrome 102
```

So hydration is dead on this engine by construction: `audit:reading` records 34
failures and 51 page errors, every one of them that single `SyntaxError`.

## What the reader still gets, measured

This is the part worth recording, because it is the product's own fallback and
it works.

The article marks scripting readers with an inline script that runs *before*
the bundle can fail:

```js
root.setAttribute('data-scripting-reader', '1');
setTimeout(verify, 30000);
addEventListener('error', e => { if (e.target instanceof HTMLScriptElement) withdraw(); });
```

The plain contents list is hidden for that marker and the hydrated header
control replaces it. When hydration never arrives, the failed script element
fires `error`, the marker is withdrawn, and the list comes back:

```
t=0s  {marker:"1",  display:"none", height:0,   links:1}
t=5s  {marker:null, display:"grid", height:289, links:1}   <- rescued by the backstop
```

The `30 s` `setTimeout(verify)` is the second line of that defence; the `error`
listener is what actually fires here, at ~5 s.

Probed peer-to-peer, so the audit script's own driver bug does not mask it:
**4/4 protected-reader journeys pass** — `scripts-blocked` and `no-js`, at
390×844 and 768×1024. The one scenario that cannot pass on this engine is
`hydrated`, because hydration cannot run at all.

Conclusion: `audit:reading` and `audit:outline-handover` are **UNKNOWN on a
supported engine**, **PASS for every protected reader class**, and **FAIL only
for the scripting reader** — a class that cannot exist below Chrome 94.

## Two questions from earlier rounds, closed

**Session anchors (item 6): clean.** 106 internal fragment links across six
routes were followed to their own target URL and checked against that page's
`id` set: **0 broken**. An earlier probe reported `truman-article-machine` as
broken; that was the probe's bug — it compared a fragment against the page it
was standing on rather than the page the link opens. Verified by following the
link: `?spoilers=minor#truman-article-machine` resolves, heading «Когда
привычный мир начинает противоречить себе», `top: 174` with scripts disabled.

**Spoiler echoes at NONE (item 6, second half): none that are defects.** The
only route that mentions ending-adjacent words at NONE is `/making`
(«поклон», «создатель»), and those are production facts — the director's bow
and the screenplay's author — not plot. `docs/54` records the dossier as «один
уровень, спойлеров нет по построению», so it is a deliberate design, and the
reader is told before the content that it discusses the ending.
