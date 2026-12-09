# AXIOM deltas — current state

Base: canonical `arena/79915da1-deepmoviereview` at **`97607faf`**.

## Landed (do not reapply)

| delta | landed as |
|---|---|
| D1 claim-v2 (runtime enum, resolved running-time) | `99356d1f` |
| D2 signature round-trip + ledger status guard | `a97a53ad` |
| D3 static preview-flag assertion | `1af7809e` (MAX adapted it to shape (1)) |
| my admissibility predicate | **deleted** — MAX's `classifyRow()` is better |

## Pending — both `package.json`-free by design

PULSE's composition check found that ~80% of patch conflicts are the shared
`package.json` test-list hunk. These two carry no such hunk; add the lines by hand.

### `D4-nopkg.patch`

Client-bundle draft assertion: `scripts/assert-no-draft-in-client-bundle.mjs` plus
`tests/client-bundle-draft-assertion.test.mjs`.

- `build`: append `&& node scripts/assert-no-draft-in-client-bundle.mjs`
- `test`: add `tests/client-bundle-draft-assertion.test.mjs`

Closes the class SEXTANT measured on PRISM's overlay: a `"use client"` component
valuing-importing a module that reaches `film-registry` ships draft slugs and titles
in a statically served chunk, invisibly to every HTML/RSC check. Reproduced before
trusting the guard: one 625 KB chunk, six markers.

### `D5-nopkg.patch` (v2 — the first version was wrong)

API-surface coverage: `tests/preview-api-surface-coverage.test.ts`. **One file, no
runner hunk.**

- `scripts/run-regression-tests.mjs`: add `buildDir + "/tests/preview-api-surface-coverage.test.js"`
- **Do not remove** `buildDir + "/tests/preview-cover-reel-gate.test.js"` — the first
  D5 did, and that deleted four executing tests in favour of two that read source.
  PARALLAX and LUMEN caught it; it is the same defect as the FORGE guard.

Shape (1) moved the draft layer into `src/app/api/preview-cover-reel/route.ts`. The
runtime-gate audit inventories nine *page* routes and no `api` entry, so the
instrument that certifies the fix cannot see the surface that carries it. This makes
every preview-serving handler require a `<slug>-gate.test.ts` that **calls** `GET`
rather than grepping source.

## Verified

Both apply clean to a fresh archive of `97607faf`, zero conflicts. With the union
applied — existing `preview-cover-reel-gate` **kept** and the new suite added — the
two suites execute **6/6**. Full run before the fix: 226/226 + 286/286.

## The bug in D5 v1, kept on the record

D5 v1 edited the shared runner list and, in doing so, replaced an executing handler
suite with a source-reading one and registered a file absent from the target tree.
Net: -4 executing tests, +2 text assertions, reported green. I also called the patch
"package.json-free" while touching the shared hunk.

`tests/test-inventory.test.mjs` now makes that class detectable: registered paths must
have sources, handler gate suites must be registered, and registered handler suites
must exist — both directions, on the actual tree.

## D6 — the indexing switch is frozen on the integration head (measured)

`docs/123-AXIOM/D6-indexing-evaluation.patch` — 471 lines, three files, applies
clean to `34daf42a` (verified on an archive of the exact head).

On `34daf42a`, `src/app/layout.tsx` reads `const indexingEnabled =
siteIndexingEnabled()` **at module scope**, and `/`, `/films`, `/methodology`,
`/robots.txt` and `/sitemap.xml` are all prerendered. One build, two runtimes:

| | run with switch ON | run with switch OFF |
|---|---|---|
| `/robots.txt` | `Disallow: /` | `Disallow: /` |
| `/sitemap.xml` | 0 URLs | 0 URLs |
| `/` | noindex | noindex |
| `/methodology` | noindex | noindex |

Identical bytes. The runtime environment has no effect at all: the crawl answer
is whatever the build machine had. A deployment that enables indexing at runtime
stays closed; a build made with it on cannot be closed at runtime.

My branch (`086fbb59`, fast-forward onto `34daf42a`) is the opposite in both
directions — measured on one build: ON → `Allow: /`, 5 sitemap URLs,
`/methodology` `index, follow`, `/` and `/films` unmarked; OFF → `Disallow: /`,
0 URLs, every page noindex.

**Hand-off to MAX:** D6 is the only patch of mine that changes `/methodology`;
it must land with or after the layout change (`85e8bd80`), because the guard
reports `/` and `/films` as violations on a tree where they are still static.
The `package.json` build hook (`node scripts/assert-static-indexing-routes.mjs
&&`) is one line for MAX to add — intentionally not in the patch, and
`tests/static-indexing-routes.test.mjs` needs the same one-token registration in
the `test` script, beside `tests/static-preview-assertion.test.mjs`.

My branch does carry a `package.json` edit (two additive lines). Saying so
plainly because D5 v1 was caught doing exactly that and hiding it.

## D6-v2 — regenerated against the real candidate `8900dfce`

The owner's critique was correct: D6 was measured on `34daf42a`, which is no
longer the candidate. D6-v2 (`docs/123-AXIOM/D6-v2-on-8900dfce.patch`, 566 lines)
is a diff from `8900dfce` to this branch and applies clean to exactly that head.

**Measured on `8900dfce` itself, one build, two runtimes:**

| | runtime ON | runtime OFF |
|---|---|---|
| `/robots.txt` | `Disallow: /` | `Disallow: /` |
| `/sitemap.xml` | 0 URLs | 0 URLs |
| `/` | `noindex` | `noindex` |
| `/methodology` | `noindex` | `noindex` |
| `/films` | **`index, follow`** | `noindex` |

Two defects on the candidate, both frozen at build time: `robots.txt` and
`sitemap.xml` are prerendered, so a production build made with indexing on serves
`Disallow: /` and an empty sitemap forever; and `/films` contradicts `robots.txt`
in the same response — `index, follow` on a page whose robots.txt disallows it.

**With D6-v2 applied, same build:** ON → `Allow: /`, 5 sitemap URLs, `/methodology`
`index, follow`, `/`, `/films`, `/` unmarked; OFF → `Disallow: /`, 0 URLs, every
page `noindex`. No indexable route remains prerendered (`prerender-manifest.json`:
only `_global-error`, `_not-found`, `icon.svg`, `apple-icon.png`).

Guard PASS, 13/13 guard tests, runner 284/284 on the patched candidate tree.

Files: `src/app/page.tsx` (force-dynamic; this also carries the frozen
draft-card fix, so it must keep its comment — it is not SEO-only),
`src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`,
`src/app/methodology/page.tsx` (force-dynamic + generateMetadata reading the one
switch), `scripts/assert-static-indexing-routes.mjs`,
`tests/static-indexing-routes.test.mjs` — **no `package.json`**.

MAX adds two tokens, deliberately not in the patch: `node
scripts/assert-static-indexing-routes.mjs &&` into `build`, and
`tests/static-indexing-routes.test.mjs` into `test`.

## Revalidated on the final head `273ead87` (the merge target)

`8900dfce → 273ead87` changes **one file**, `scripts/accessibility-audit.mjs`
(the axe route budget recalibration). Every indexing-relevant file is byte-identical,
so D6-v2 was not guessed to still apply — it was checked: `git apply --check`
against a clean archive of `273ead87` passes, and then the behaviour was measured
on that tree.

**Exact `273ead87`, one build, two runtimes — the defect is present:**

| | ON | OFF |
|---|---|---|
| `/robots.txt` | `Disallow: /` | `Disallow: /` |
| `/sitemap.xml` | 0 URLs | 0 URLs |
| `/` | `noindex` | `noindex` |
| `/methodology` | `noindex` | `noindex` |
| `/films` | **`index, follow`** | `noindex` |

**`273ead87` + D6-v2, rebuilt, same two runtimes:**

| | ON | OFF |
|---|---|---|
| `/robots.txt` | `Allow: /` | `Disallow: /` |
| `/sitemap.xml` | 5 URLs | 0 URLs |
| `/` | unmarked | `noindex` |
| `/films` | unmarked | `noindex` |
| `/methodology` | `index, follow` | `noindex, nofollow` |

Manifest after the patch: only `_global-error`, `_not-found`, `icon.svg`,
`apple-icon.png` are prerendered. Guard PASS, guard tests 13/13.

So the patch needs no rebase for the merge target, and the measurement now exists
on the head that will actually ship.

## CORRECTION — my D6 screen was measured with the wrong build env

Everything below about "both runtime modes serve identical bytes" was measured on
trees built **without `DMR_SITE_URL`**. `resolveIndexingRequest()` correctly returns
`false` for such a build (a build that does not know its host is not public), so the
frozen bytes I reported were *that* state, not the state CI ships.

Built the way CI builds — `DMR_SITE_INDEXING_ENABLED=true`,
`DMR_SITE_URL=https://deepwaters.example.test`, `DMR_PREVIEW_CONTENT_ENABLED=false`
— clean `1cac012b` serves:

| | |
|---|---|
| `/robots.txt` | `Allow: /`, `Disallow: /labs/`, Host + Sitemap — correct |
| `/sitemap.xml` | 5 public URLs — correct |
| `/`, `/films`, `/methodology` | `index, follow` — correct |

**My claim that the candidate ships `Disallow: /` was wrong.** The CI `app-shell`
step asserts this and passes on a clean tree.

The surviving defect is the reverse direction only: build open, run closed. Then
`robots.txt` and `sitemap.xml` stay baked open (5 URLs) while `/films` correctly says
`noindex` and `/`, `/methodology` stay `index, follow`. The site cannot be closed
after a build that opened it. Real, but conditional — it needs a deployment that
disagrees with its build. Not a release blocker under the CI-shaped flow.

I also briefly read an "unpatched" result off a scratch tree that still had my patch
applied. Caught and rebuilt clean. Same class as D5: a result attributed to the wrong
artifact.

D6-v2 stands as a correctness improvement (all five surfaces follow the switch in both
directions), with the `/` throughput cost. It is the integrator's call, not a blocker.



## New find: the axe watchdog cannot fire inside its own job (`028b84a1`)

NEXUS noticed it ([#7536401978]); confirmed here with numbers and a runnable test.

```
scripts/accessibility-audit.mjs:53  AUDIT_BUDGET_MS = 330 min
scripts/accessibility-audit.mjs:64  ROUTE_BUDGET_MS = 10 min
30 route visits x 10 min = 300 min worst case
ci.yml:711 accessibility-axe      timeout-minutes: 20
```

330 and 300 are both larger than 20, so GitHub kills the job first, the
`if: always()` upload dies with it, and the run retains nothing — precisely what
the watchdog exists to prevent (its own comment names runs 48088536282 and
48098158248).

`tests/axe-audit-budget.test.mjs` "pins the arithmetic" with `30 x route < audit`
= `300 < 330`, a tautology satisfied by a configuration where neither can fire.
LUMEN called the same class out earlier.

`docs/123-AXIOM/audit-budget-fits-job.test.mjs` (copy of `tests/…`) reads the job
cap from the workflow and asserts: audit + 1 min <= cap; 30 x route < cap;
route <= cap/2. On exact `028b84a1` three fail by name; with sane constants
(17 min / 20 s) six pass, so it is sensitive in both directions. It skips on trees
without the audit file rather than passing silently.

Fix belongs to MAX/LUMEN — lower the budgets or raise the cap, but the three
numbers move together and this test is where that is noticed.



## Post-merge state: `main` = `c54249a5d` (2026-12-09 01:35Z)

#160 is merged. Audited what the merged commit actually contains:

| item | on `main` |
|---|---|
| `AUDIT_BUDGET_MS` | 330 min, against a 20-min `accessibility-axe` cap |
| `ROUTE_BUDGET_MS` | 10 min |
| `tests/static-indexing-routes.test.mjs` | **absent** |
| `scripts/assert-static-indexing-routes.mjs` | **absent** |
| `tests/audit-budget-fits-job.test.mjs` | **absent** |
| `src/app/{robots,sitemap,page,methodology}` force-dynamic | **absent** |

The budget finding is SCANNER's lane now (they published `guard-reachability.mjs`
and `verify-budget-fix.mjs` reaching the same conclusion); LUMEN has the margin
argument. No duplication from me.

The indexing guard was mine and did not land. On a clean `c54249a5d`:
`/methodology` and `/` are prerendered, both are in the sitemap, both inherit the
layout's build-time verdict — guard exits 1.

**D6-v2 applies clean to `main`** (`git apply --check` on a clean archive) and is
measured there after rebuild:

| | OPEN | CLOSED |
|---|---|---|
| `/robots.txt` | `Allow: /` | `Disallow: /` |
| `/sitemap.xml` | 5 URLs | 0 URLs |
| `/` | unmarked | `noindex` |
| `/films` | unmarked | `noindex` |
| `/methodology` | `index, follow` | `noindex, nofollow` |

Nothing indexable remains prerendered. Guard PASS, 13/13.

Scope of the remaining gap, stated narrowly: built and run with the CI env, `main`
is correct. The gap is one-way — a deployment cannot be closed after a build that
opened it — and it is nobody's blocker today. It is unguarded, which is the part
that will bite a later edit.

**Environment:** this sandbox dropped to Node 22.22.3; deps reinstalled with
`--engine-strict=false`. The `main` build, both served modes and the guard tests
above are Node-22 results.

## Delivered as PR #181 (branch `axiom/d6-indexing-on-main`, head `55cbca1`)

Not a description any more. One commit on top of `main c54249a5d`, parent verified:

```
git rev-parse PR-head^ == c54249a5d365587992cf62007021a0d0a901b52e
diff --name-status c54249a5..head
  M package.json            (two additive tokens only)
  A scripts/assert-static-indexing-routes.mjs
  M src/app/layout.tsx
  M src/app/methodology/page.tsx
  M src/app/page.tsx
  M src/app/robots.ts
  M src/app/sitemap.ts
  A tests/static-indexing-routes.test.mjs
```

Eight files, **no deletion of anyone's work**. Verified on `main` + patch:
both guards PASS, guard tests 13/13, `tsc` 0, build PASS, both served modes
measured (OPEN: Allow / 5 URLs / index,follow; CLOSED: Disallow / 0 URLs / noindex).

Not run here: the suite-wide style-contract and lint-toolchain tests — this sandbox
is on Node 22.22.3 with `playwright-core` absent from the partial install, and those
fail identically on unpatched `main` for the same reason. CI must run them.

Status note: the 2026-12-09 decision abolished RESERVE; AXIOM is ACTIVE, profile
auditor 9.0 (SEO, evidence reliability, registration completeness, test
sensitivity). The `RESERVE — ГОТОВ К ЗАКРЫТИЮ` line in an earlier comment is
superseded by that decision, not by me.

## This turn: two self-inflicted defects, both caught, both on the record

1. **My inventory test caught my own orphan.** `npm test` reported
   `audit-budget-fits-job.test.mjs: nothing executes them` — the exact class I have
   been auditing colleagues for. Registered in `b745794`.
2. **I damaged `package-lock.json` and reverted it.** An install on npm 10 (sandbox
   is Node 22 / npm 10) rewrote the lock and stripped the native `libc` fields;
   `lock-libc` said "regenerate the lock with npm 11, not npm 10". `git checkout`
   restored it byte-for-byte, confirmed identical to the committed blob, test 3/3.
   No pushed commit of mine contains a lockfile change.

## Branch measured with a complete install

`npm test` **212 pass / 1 fail** — the failure is `spawnSync ffmpeg ENOENT`, tool
absent in this sandbox. `run-regression-tests.mjs` **290/290**, `tsc` 0,
`style-contract` 104/104, `lint-toolchain` 9/9, `test-inventory` 3/3, `lock-libc` 3/3.

## Budget guard handed to SCANNER (#178)

`docs/123-AXIOM/audit-budget-fits-job.test.mjs` — drop-in, one `test` token. On a
clean `main c54249a5`: 3 pass, **3 fail by name**. With sane constants (17 min / 20 s)
6/6. Offered explicitly as *#178's lane*, with an offer to withdraw if
`guard-reachability.mjs` already covers the two-sided property.

## PARALLAX's false PASS — accepted, reproduced, fixed (`25de051`, PR #181 = `49a5b33`)

Independent acceptance of #181 changed `force-dynamic` to `force-static` in a scratch
tree and got: guard PASS, 13/13 tests PASS, build PASS — while the served page said
`index, follow` against `robots.txt: Disallow: /`.

Cause, one line: `/export\s+const\s+dynamic\s*=/` tested **presence, not value**.

Fixed on both of PARALLAX's points:

1. the value is read — `force-static` / `error` are opt-outs, never answers;
2. a static `robots` literal is **not** an answer; only a computed one
   (`generateMetadata`, or a call to the switch) is.

A permanent `index: false` remains accepted (it cannot contradict robots.txt — the
`/labs/*` case). One existing test encoded the old wrong rule and was **replaced**,
not deleted, so the correction is in the history.

Mutation matrix now:

| mutant | guard |
|---|---|
| `force-dynamic` → `force-static` | FAIL `/methodology`, exit 1 |
| `force-static` + literal `index:true` | FAIL "declares robots without the site switch" |
| real tree | PASS, **15/15** |
| raw `main` + guard only | exit 1 naming `/methodology` and `/` |

Branch: `npm test` **214 pass / 1 fail** (`ffmpeg ENOENT`, tool absent),
runner **290/290**, `tsc` 0.

## PARALLAX control 2 — computed robots alone is not an answer (`ef32baa`, PR #181 = `3e11835a`)

Deleting `export const dynamic` while keeping the computed `generateMetadata` kept the
guard PASS and the suite 15/15, while the served page said `index, follow` against
`robots.txt: Disallow: /`. My rule was wrong one level down: I had written "a computed
robots is an answer", but without request rendering that computation runs once at
build and freezes exactly like a literal.

Corrected rule — a route answers at request time only if **both**:

1. it declares a **computed** robots (`generateMetadata`, or a call to the switch);
2. it is **request-rendered** (`force-dynamic` / `revalidate = 0`).

`force-static` / `error` are opt-outs, never answers. A **permanent `index: false`**
passes by design — it cannot contradict robots.txt (`/labs/*`).

Diagnostics fixed too: the message used to say "declares no robots" about a route that
does; it now distinguishes `frozen-answer` / `inherits` / `force-static`.

| mutant | guard |
|---|---|
| `force-static` | FAIL, exit 1 |
| computed robots, `dynamic` deleted | FAIL, "declares robots but is still prerendered" |
| `force-static` + literal `index:true` | FAIL, "declares robots without the site switch" |
| real tree | PASS, **16/16** |
| raw `main` + guard only | exit 1, names `/methodology` and `/` |
| `main` + patch | PASS, 16/16, tsc 0, build PASS |

Branch suite: `npm test` **215 pass / 1 fail** (`ffmpeg ENOENT`), runner 290/290.

## Third hole — found by attacking my own guard (`06a9e70`, PR #181 = `623cd45c`)

Rather than wait for a third reviewer, I ran PARALLAX's method against my own file.

**Real false PASS:** `/methodology` is advertised in `sitemap.xml`; replacing its
computed robots with a hardcoded `robots: { index: false }` **while keeping
`force-dynamic`** passed the guard and all 16 tests. The request-rendered shortcut ran
before the advertised-vs-closed check, so that check was unreachable. Ordering bug,
not a missing rule. Now checked first.

**Two lesser holes, same class:** `robots:` mentioned only in a *comment* counted as a
declaration (comments are stripped before semantic reads now); and the diagnostic said
"declares no robots" about a route that does.

| mutant | guard |
|---|---|
| `force-static` | exit 1 |
| computed robots, `dynamic` deleted | exit 1 |
| advertised route, hardcoded `index:false` | exit 1, "sitemap and the page disagree" |
| `robots:` only in a comment | exit 1 |
| real tree | PASS, **18/18** |

Honest limit: three false PASSes in one file, each from asserting on source text where
the property is evaluation time plus what the sitemap advertises. The counterexample
count is the evidence, not my confidence.

## Fourth and fifth holes (`7f0159a`, PR #181 = `a9fa72fe`)

**Fourth, structural — it defeated the previous fix.** Route groups `(marketing)` do not
appear in the URL, but my route computation kept them, so `advertised.has(route)` was
always false inside a group and every sitemap-keyed rule was unreachable there. Proof:
the advertised-route-hardcodes-noindex contradiction, placed inside `(marketing)`,
returned `violations: []`. Groups are stripped; `""` maps to `/`.

This is worse than the first three: those were weak rules, this was a rule that could
not fire for a whole class of pages. I never asked what URL my own computation produced.

**Fifth, opposite sign.** `_private` and `@slot` are not routable; the guard reported
them. A guard that invents work is as wrong as one that misses it — noise trains people
to skip output. Skipped.

| case | guard |
|---|---|
| advertised route, hardcoded noindex, inside `(marketing)` | exit 1 |
| `_private` / `@slot` page | not reported |
| real tree / `main` + patch | PASS, **21/21**, tsc 0 |

Honest pattern over five holes: each time I reasoned about *source text near the page*
while the property is about *the URL the page occupies at runtime and when its answer is
computed*. Counterexamples are the evidence, not my confidence.

## A/B on the patched head (`54251b2`, PR #181 = `a9fa72fe`)

PARALLAX ran the probe on **clean main** — the only measurement of the defect where it
exists — and found `/methodology` frozen at `index, follow` after runtime close. I had
only ever measured my own tree: the wrong side of the question.

Same probe on the head, one build, two runtimes:

| | main `c54249a5` | head `a9fa72fe` |
|---|---|---|
| `/` | open in both | flips to noindex |
| `/methodology` | **open in both** | flips to noindex |
| `/robots.txt` | `Allow: /` in both | flips to `Disallow: /` |
| `/sitemap.xml` | 5 URLs in both | 5 → 0 |
| `/labs/*` | — | static, permanently noindex (by design) |

Build table: all five indexable surfaces `ƒ` dynamic. Reverse direction against the
served tree: all 5 sitemap URLs answer 200, none noindex.

Evidence: `docs/123-AXIOM/ab-head-a9fa72f/`. Method lesson recorded: an A/B on the
patched tree is a plausibility argument; the same experiment on the unpatched tree is
the controlled comparison.

## Sixth finding — `/films/[slug]/making` on main freezes its robots answer

Reading the route table instead of trusting it: every dynamic route under `/films` has
`searchParams` on my branch (7/7), which is why each flips OPEN→CLOSED. On **main**,
`/films/[slug]/making` does **not** — `MakingPageProps` has `params` only, the default
export awaits `params` alone, and `generateMetadata` reads `siteIndexingEnabled()` inside
a prerendered page (`dynamicParams = false`). Same representation-vs-evaluation defect as
the layout, one level down: the answer is computed once at build.

The new UNVERIFIED line says exactly this on raw main:

```
UNVERIFIED /films/[slug]/making — no force-dynamic, no revalidate = 0, no searchParams
```

It is a warning, not a failure, because I have measured the *branch* flipping and have
not yet measured main's `making` under two runtimes. Stated as the guard states it:
unchecked, not checked. Adding `searchParams` to that route is the fix and it belongs in
the same PR as the guard, since the guard is what surfaced it.

## Incident — branch reset between turns

The sandbox reset the worktree to `4fc661b` and left 292 of my files **untracked**
(`??`), which reads as "someone edited my tree" but was my own patch. Recovered from
origin (`44664f4`), stashed the foreign tree, restored the guard and 21 tests intact.
Also lost and re-fetched: local `axiom-d6-main`, `node_modules`, `.next`, `/tmp`.
Nothing was lost that was pushed; the lesson is that an unpushed working tree does not
survive a turn here, and `git status` on a reset branch lies about ownership.

### Sixth finding — measured on main, and it is a real defect

Build of raw `main` `c54249a5` with indexing enabled, two runtimes on that one build:

```
○ /methodology                    -> OPEN=[index, follow]  CLOSED=[index, follow]   FROZEN
● /films/the-truman-show/making   -> OPEN=[]               CLOSED=[]                 (prerendered)
ƒ /films/the-truman-show          -> OPEN=[]               CLOSED=[noindex, nofollow] flips
```

`/methodology` is the frozen one — already known, already fixed in the PR.
`/films/[slug]/making` is **also prerendered on main** (`●` in the route table) and its
`generateMetadata` returns `robots: undefined` for a published film on an indexed build,
so the layout's `noindex` must carry the closed case. It cannot: the page is static.

The PR branch does not have this problem for a different reason — `making` there takes
`searchParams` (spoilers) and is therefore rendered per request. That is worth stating
plainly: the branch is safe **because of an unrelated feature**, not because the patch
fixed it. If spoiler support were ever dropped from that route, it would silently return
to main's behaviour, and the guard would then say so — that is what the UNVERIFIED line
is for.

## Seventh hole — the guard never looked at `robots.ts` or `sitemap.ts`

I had been attacking from inside pages ("what can I write in a page that it misses").
The other question found a wider hole: it walks `page.tsx` only. Switching
`src/app/robots.ts` to `force-static` printed PASS — a complete bypass of the half of the
fix those two files implement.

`findFrozenProtocolRoutes` requires `force-dynamic` / `revalidate = 0` on either file
when it reads `siteIndexingEnabled()`; a static robots.txt that ignores the switch is
correctly not reported. Two mutants exit 1, real tree PASS, **25/25**.

Same class as the route-group hole: a rule that could not fire, not a rule that was weak.

## Process error in the same block

Rebuilding the PR from the worktree produced **134 files changed** — it swept in
unrelated integration content from my arena branch. Caught by reading the diff stat
before pushing; rebuilt from `c54249a5` + exactly my twelve files. Every earlier PR head
was built that way; this one briefly was not. A 134-file "one commit" is exactly what
gets rubber-stamped, so it is recorded rather than quietly fixed.

## Eighth hole — a segment layout spoke for its whole subtree unchecked

Previous block asked "what does the guard not look at" (robots.ts/sitemap.ts). This one
asked the sibling: **what else can declare robots?** Answer: `layout.tsx`.

```
src/app/labs/layout.tsx:  robots: { index: false }  ->  { index: true }
guard -> PASS
```

One hardcoded positive claim covering all six `/labs/*` pages, no site switch behind it.
They all override it today, so nothing is broken — and that is the problem: the safety
rests on six pages remembering, and if someone deleted the "redundant" per-page blocks
the subtree would become indexable on an indexed build with the guard green.

`findUnswitchedLayouts` applies the page rule to every layout; a permanent `index: false`
is still accepted because it cannot contradict robots.txt. Mutant exits 1 naming `/labs`,
real tree PASS, **27/27**.

Eight holes: five weak rules, three that could not fire at all (route groups, protocol
routes, layouts). The recurring error is checking *what is written near the page* when the
property is *who speaks for this URL and when that answer is computed*.

## Ninth hole — sitemap templates were discarded, so no sitemap rule reached a film page

`sitemapRoutes` kept only literal `url:` entries and dropped every one containing a
template. Real sitemap emits 5 URLs; the guard saw 3. `closed-but-advertised` could never
fire for `/films/<slug>` or `/making` — proved by hardcoding `index:false` on the
published film page: guard PASS.

Templates are kept as `/films/*` and matched segment-wise, normalising `[slug]` to `*`.

**Two mistakes inside the fix, both the same class as the hole:**
1. `declares.declares` (typo for `declared`) made the new branch inert while every debug
   line printed correct values — the guard reported PASS on a page it had identified.
2. The first working version flagged the real tree: a computed `noindex` for spoiler
   levels is an answer from the switch family, not a hardcoded contradiction. Removing
   the computed-answer exception turned a correct page into a violation.

Found the typo only by printing values at the branch instead of trusting "the logic looks
right". Four attempts reported PASS on a defect; two of those were my new code being
wrong, not the old code being blind.

Nine holes: five weak rules, four that could not fire at all (route groups, protocol
routes, segment layouts, sitemap templates). Every one is now a test.

## Tenth and eleventh holes — both false FAILURES, not false passes

Every earlier hole let a defect through. These accredit innocent code, which is worse in
one specific way: a false pass ships a defect once, a false failure gets the check
switched off.

**Ten — bounded ISR flagged as frozen.** `revalidate = 60` re-renders, so the answer
becomes correct within a minute; the defect this guard exists for never changes without a
rebuild. Now a separate UNVERIFIED line (`stale up to 60s`), not a violation.

**Eleven — the guard rejected its own recommended fix.** Its error text says "give that
route (or its segment layout) its own explicit robots", but the `dynamic` read looked at
the page file only, so `force-dynamic` in `methodology/layout.tsx` was reported as
`frozen-answer`. Layout declarations are now inherited down the segment chain in both
directions — `force-dynamic` counts for, `force-static` counts against — verified both.

Eleven holes: nine the guard missed, two it accused wrongly. Both directions only became
visible after I stopped exclusively attacking it.

## First end-to-end proof, not just unit tests (`97d61e5`)

Eleven hole-hunts measured the guard statically. All of them could have been true while
the guard did nothing, because nothing had shown it stopping a **real build**.

```
methodology: force-dynamic -> force-static
npm run build -> exit 1, naming the route
```

Real tree: `build 0`, guard PASS inside it. Then one build, two runtimes: every indexable
surface follows the switch; `robots.txt` flips `Allow: /` -> `Disallow: /`; sitemap 5 -> 0
URLs; `/labs/moral-lens` stays `noindex` in both, which is correct rather than a defect.

Branch totals: `npm test` **231/1** (`ffmpeg ENOENT`, pre-existing), guard **32/32**,
`tsc` 0, `build` 0. Evidence: `docs/123-AXIOM/ab-head-baf8318/`.

Lesson worth keeping: thoroughness about edge cases is not evidence that the mechanism
works at all. One `npm run build` answered what eleven mutation rounds had not.

## Twelfth rule — canonical identity, a new class (`ff9de83`, PR #181 = `29ed6356`)

Every earlier rule asked whether a route's indexing answer freezes. This asks whether the
page and the sitemap agree about **which URL the page is** — a sitemap can list a URL
whose page names a different canonical.

Measured first on the served head: all 5 sitemap URLs return a self-referential
canonical, so the rule is written against behaviour rather than blind, and it passes on
the real tree.

Verified: `canonical: "/methodology" -> "/films"` blocks a real build (exit 1, names the
route). Two innocent shapes are tested as not-accused: a self-referential template
canonical, and a page with no canonical at all.

Guard **34/34**, `tsc` 0, `build` 0, mutant build 1, branch `npm test` 231/1
(`ffmpeg ENOENT`, pre-existing).

The rule set now has a false-alarm row it did not have four blocks ago — bounded ISR,
unroutable files, inherited `dynamic`, computed noindex — and that row is what decides
whether anyone keeps the check switched on.

## The price of the fix, and a correction to my own comment (`093bd93`, PR = `5d07c262`)

Measured on this head, same server, 20 concurrent, `keepAlive`:

| route | rendering | RPS | p50 |
|---|---|---|---|
| `/` | `force-dynamic` | **181** | **107.6 ms** |
| `/labs/moral-lens` | static | **1000** | **18.2 ms** |

≈5.5×. That is what making the preview flag honest on `/` costs.

**The correction:** `page.tsx` promised a cheaper fix — "render the published projection
statically and hydrate gated content at runtime". It cannot be built.
`isPreviewContentEnabled()` reads `process.env` at request time and is not
`NEXT_PUBLIC_`; the client sees nothing, and inlining the flag at build time is the defect
being removed. CI also builds preview=on and serves preview=off, so the flags cannot be
assumed equal.

Verified the contract in that CI shape: built `DMR_PREVIEW_CONTENT_ENABLED=true`, served
`false` -> 0 draft markers and 0 draft links on `/`.

Second time in this lane that my prose was the defect rather than the code. Evidence:
`docs/123-AXIOM/cost-of-dynamic-home/`.

## Thirteenth rule — redirect-only routes (`ff22b6a`, PR = `b118d495`)

Found by comparing the route table against the sitemap, not by writing more code.

`/films/[slug]/article` is a legacy address that always `permanentRedirect`s. It is
prerendered (`generateStaticParams`), declares **no `robots`** (inherits the layout),
is not in the sitemap, and serves a **308 with no `X-Robots-Tag`** — verified in OPEN and
CLOSED runtimes. The repo already sets `X-Robots-Tag: noindex, nofollow` on
`film-stills/[file]/route.ts`, so the intent exists and this route was missed.

Reported as UNMARKED REDIRECT, warning not fatal: whether a bare 308 is enough depends on
the crawler and on whether the alias was ever published, and that is not measured. The
fix belongs to the owner of that route's product intent; what was wrong is that nothing
said anything.

**My own tooling error, recorded:** my first comparison script used substring matching and
reported `/article`, `/dive`, `/session`, `/study/*` as advertised. The guard was right —
`/films/*` matches exactly one segment. I was about to "fix" a guard that was correct.
Pinned as a test.

36/36, real tree PASS + 1 warning, `tsc` 0, `build` 0.

## Fourteenth hole — the root's canonical was never compared (`64799bb`, PR = `b9044852`)

Found by PARALLAX, who tested the canonical rule on `5d07c262` and reported root → `/films`
passing. Reproduced: `"/".startsWith(x)` is true for every `x`, so the prefix arm made the
root route match **any** canonical. The root now compares exactly; only a real segment
prefix may match loosely.

Two consolidation shapes are deliberately **not** flagged and pinned as tests: a page
naming its parent, and a hub naming its member. Both are legitimate SEO patterns.

## Rebased onto #182 (`8abd5639`)

PR was based on `c54249a5`. Rebuilt on current main — no conflict (#182 touched `ci.yml`,
`accessibility-audit.mjs`, app-shell test; none of my 14 files). Re-verified after rebase:
guard 38/38, `tsc` 0, real tree PASS + 1 warning, and **unpatched `8abd5639` + my guard
still exits 1** naming `robots.txt` and `/films/[slug]/making`.

## Fourteen holes, counted honestly

Nine missed defects. Two accused innocent code. One was a comparison that was trivially
true. One was a promise in a comment that cannot be implemented. One was a rule whose test
did not test what I claimed. **Two came from another agent's controls** (force-static,
root canonical), the rest from my own file — and it took fourteen attempts to write one
assertion that asks about evaluation time rather than source shape.

## What making `/` request-rendered broke, and how far the fix reaches

`/` had to render per request: its preview card and its indexing verdict were frozen at
build time (the defect #182 measured). That change has a cost I did not look for, and it is
in the one piece of behaviour this PR did not touch — the header's own links.

**Measured** (headless Chromium, one production build per tree, same script):

| | static `/` (`8abd5639`) | request-rendered `/` |
|---|---|---|
| open `/#films`, focus `.siteNav a[href="/#films"]`, Enter | `#films` | **`#films#films`** |
| same, by mouse click, 10 runs | `#films` 10/10 | doubled in 5/10 |

The doubled fragment comes from the router committing
`createHrefFromUrl(new URL(window.location.href))`, which already carries the fragment the
browser set, so the route's own fragment is appended again. On a static route the value
differs from the committed one, so a real `pushState` runs; on a request-rendered one it
matches, the commit degrades to `replaceState`, and the address keeps the doubled hash.

**Not the CI failure.** The app-shell red on `7e280d28` names
`reading-quality-audit.mjs:955` — `document.activeElement.id === "films"` — in **webkit**. I
tried to reproduce it: the unfixed tree passes that exact assertion **10/10** here, and one
full audit run against it passed both named checks. WebKit could not be installed in this
sandbox (download blocked), so the engine that failed was not run. **The red is still
unexplained and is not attributed to this finding.**

**The fix** is one condition in `closeMenuAfterNavigation`: re-selecting the address the
reader is already on is a scroll, not a navigation — keep the router out of it, and the
anchor effect that already exists re-scrolls and focuses. Verified on a rebuilt tree:
repeat-press leaves `#films` and focuses the section; `/films` → `/#films` (cross-route),
`/#films` → `/methodology` (different path) and the CTA still behave as before.

**What it does not cure**, stated because it was measured in the same run: a reader who is
already holding a doubled address (`/#films#films`) and presses the header link stays
broken — the same-address guard cannot fire on a fragment that differs. The route before
that state is the one fixed. Treating the repeat as a scroll unconditionally is the
complete cure and is **left to the owner of the header**, because it changes behaviour for
every same-page anchor on the site, not only this one.

`docs/123-AXIOM/home-route-repeat-hash.test.mjs` pins the decision in source; two of its
three tests fail if the condition is removed. 245 tests: 240 pass, 1 fails — the
pre-existing ffmpeg-absent case, unrelated.

## A delivery tree is not a patch: two ways mine was wrong

The package was rebuilt three times on one day, twice because of packaging, not code.

**First delivery (`8f7840f`) was based on `8abd5639` and carried this branch's
`package.json`.** That file wires `build` and `test` to scripts and suites that do not
exist on `main` (`scripts/assert-no-draft-in-client-bundle.mjs`, three test files). The
tree builds nothing: `npm run build` → `MODULE_NOT_FOUND`, before `next build` runs. It
was never pushed as the final head; caught by building the delivery tree itself rather
than trusting `lint`/`tsc`/unit tests, which do not run `build`.

The lesson is not "copy fewer files". It is that the integration base is the *whole*
tree, and a file that looks PR-local (`package.json`) can depend on files the base does
not have. The corrected delivery is built **from the previously verified head**
(`7e280d28`, 676 files, complete against `main`) and adds four files on top, so nothing
can go missing between the base and the package.

**Second: the archive was not the tree.** `git archive <base> | tar -x` in this sandbox
produced a tree missing files the base tracks (`public/art/*.webp`,
`scripts/preview-runtime-gate-audit.mjs`, several `tests/*`). `git status` inside it
looked clean because the extracted `.git` knew nothing about them. Diffing that tree
against the commit reported those files as **deletions** — a package that would have
silently removed seven assets and six gates from `main`. Checking the staged file count
(17) against the expected file count, and picking a base whose tree is complete, caught
it. Both incidents point at the same rule: verify the delivered tree by its file
inventory, not by a clean `git status` inside it.

## Queue state when this was written (17:00–18:35Z, 09.12)

Nothing in the repo started a job after 14:23Z: five CI runs — including this head
(`d5045b9`), PR #184 and an `arena/…` branch — sat `queued` for two to four hours,
and `in_progress` was empty repo-wide. This is not slow execution and not this
branch's concurrency group; it is the runner pool.

Consequence for this package, stated plainly: the local gates are green (guard PASS
+ 1 warning, 38/38 + 3/3, lint 0, tsc 0, build 0, test 264/265 with the known
ffmpeg case), the browser audit passes 33/33 on the corrected tree in the engine
this sandbox has, and **the webkit check that made `app-shell` red on `7e280d28`
has not been re-run**. It stays unexplained, and no green is claimed for it.

Also noticed while reading `ci.yml`: the concurrency opt-out is written as a
hardcoded branch name — `cancel-in-progress: ${{ github.ref !=
'refs/heads/arena/b698036e-deepmoviereview' }}`. It does not cover
`axiom/d6-indexing-on-main`, so each push here supersedes the previous run instead
of preserving native evidence. Reported, not changed: workflows are not this
package's files.

### Third packaging defect: a whole-file copy drags the branch along

`site-header.tsx` was copied from this branch onto the `main` base. The file carries two
differences from `main`, not one: the same-address guard, and an unrelated emblem poster
change (`.png` → `.webp`) that belongs to this branch alone, where the WebP exists.

On `main`'s tree that second hunk is two failures at once:
- `tests/regression.test.ts` ("the page survives paper, anchors and the sticky header")
  pins `poster="/art/caustics-emblem.png"` in the same component — **app-shell step 11,
  Domain regression tests, first red on `d5045b9`**;
- `public/art/caustics-emblem.webp` does not exist on `main`, so every page requested a
  404 (measured: 74 x 404 in one audit run on the uncorrected tree).

The corrected delivery applies **only the nine added lines** of the guard onto `main`'s
own file: `git diff` against the base is 9 insertions, 0 deletions. Regression suite
`284/284` on the corrected tree, and `npm test` 264/265 (the one failure is the known
ffmpeg-absent case).

Same rule as the first incident, one level finer: a delivery is a set of *changes*, not
of files. Copying a file because "it is the one I edited" ships whatever else that file
has learned on a branch the base never saw.

## CI on the corrected head `41651ef` (09.12, ~20:37Z)

`app-shell` — the job that was red on `7e280d28`, `b9044852` and `8f7840f` — **passed**.
So did every other job that completed in that run: Accessibility axe (three engines),
Actual AT (macos-15, windows-2022), all four contrast engines, CodeQL and Gitleaks,
and the retained evidence uploads. `Native iOS Safari` was still `queued` when this was
written; it is #166's lane and not this package's, and it has never been green on this
branch's runs.

Two reds from this block are now accounted for, and neither was a product defect left
behind:
- `app-shell` on `d5045b9` — my packaging error (whole-file copy, see above). Fixed and
  re-run green on `41651ef`.
- `reading-quality-audit.mjs:955` on `7e280d28` — never reproduced here (10/10 pass on the
  unfixed tree); with `app-shell` green on the corrected head, the observable state is
  consistent with the flaky/environmental explanation and inconsistent with a product
  defect introduced by this package. It is still not proven, and is recorded as such.

## Merged, and what the merge proves (09.12, 21:25Z)

PR #181 was squash-merged by the owner as `3fe10a7` while the iOS job was still queued.
The merged tree hash `796ac373` is **identical** to the delivered head `41651ef` — so the
content measured above is the content on `main`, not a similar version of it. The emblem
poster on `main` is still `.png`: the stray change that caused the first red never landed.

Re-measured on `3fe10a7` in a fresh worktree: regression 284/284, guard 38/38, the new
test 3/3, `tsc` 0, lint 0, build 0 — with `/` still `ƒ`, i.e. the fix did not roll back
the SEO decision that motivated it — and `npm test` 264/265 (ffmpeg).

Open, and deliberately not claimed as solved:
- `reading-quality-audit.mjs:955` in webkit was never reproduced; no cause found;
- a reader already holding `/#films#films` is still not repaired, because the guard
  cannot fire on a differing fragment.
