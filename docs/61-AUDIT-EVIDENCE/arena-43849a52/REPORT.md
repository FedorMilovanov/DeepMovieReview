# REPORT — DeepMovieReview, ELITE ENGINEERING · FULL MODE (capstone)

Agent: **Arena.ai Agent Mode**, Arena ID **`43849a52`** (from branch name; stable across the session).
Branch: **`arena/43849a52-deepmoviereview`** (active). BASE: **`34daf42a174e0e5bccaf9e90be41262a026207b6`** —
PR #160 head checkpoint, independently verified current against `git ls-remote` at session start.
Published HEAD: see `DELIVERY.md` (readback-verified after every block; latest at this report:
**`98db1f9794e651a714248f98ea724617a325a7f3`**).

This report consolidates; per-block detail with raw logs lives in `DELIVERY.md` (block 1),
`BLOCK2.md`, `BLOCK3.md`, `NOTE-165.md`, `NOTE-DRIVE.md`, `gate-summary.json`,
`pixel-equivalence-experiment.json`, `study-evidence-manifest.json`. Separation rules of the
mission are applied throughout: OWN vs ATTRIBUTED, FACT vs HYPOTHESIS, VERIFIED vs UNVERIFIED,
LOCAL vs CI/PRODUCTION.

---

## 1. What I delivered (own engineering, all readback-published)

| # | Deliverable | Commit | Verification |
|---|---|---|---|
| 1 | `src/data/site-media.ts` — media registry (CR12); `observatory-webp` kept per `docs/59-BRANCHES-AND-IDEAS-AUDIT.md:97` no-delete | `f9ea843d` | build/tsc/lint/tests green |
| 2 | 9 `--duration-*` tokens value-identical to literals (FINDING #2 prep) | `fd1dcac8` | style-contract, pixel equivalence |
| 3 | R73 measure-first contrast port (MAX §17 finding, OCTANT `312c0235` mechanism) | `3571a715` | W39 grid 105/105; mutation-proven (in-predicate throw → exactly 1 red) |
| 4 | Audit-tool fixes (CR11 8 dead rules + parser CR07/MO04) | `d201cff3` | premium 62→66/69 (96/100) |
| 5 | FINDING #1: slow-nav probe pinned to a data-gated target (`film-index-filter.tsx:24`) — root cause: `input[type=search]` inside `src/data/…`-gated content, container overflows after `scale(0.92)`; fix: probe `document.documentElement.dataset.qualityTier` (`experience-quality-provider.tsx:241`) | `42a5d31d` (evidence) | 93/93 ×2; mutation (marker removal → 8 fails, revert 93/93); bisect-proven NOT product |
| 6 | Reading-quality flake: probe race (popup URL read at `about:blank`) — `waitForURL` fix, asserts unchanged | `47ee9d71` | 33/0 ×2 on same build (was 32/1→33/0) |
| 7 | РЕД.56 flavor-aware evidence check (root cause in `BLOCK2.md`) | `4beb4a95` | study-evidence 30/0 BOTH flavors; W9 pin (`regression.test.ts:7930`) untouched |
| 8 | One browser env resolver `scripts/lib/chromium-exe.mjs` + 20 launchers + contract `tests/chromium-env.test.mjs` (3/3, in `npm test` chain) | `05395ec6` | live smoke both directions (30/0 CHROME_BIN-only; 8/8 CHROMIUM_PATH-only) |
| 9 | §2.6/P2 REFUTATION + pinning grid: manual «Уменьшенное» DOES stop CSS animations | `2e4b6301` | named-animation probe 11→0 in 210 ms; grid mutation-proven |
| 10 | Evidence: BLOCK3 candidate review (1311/1311 readback with corrections), NOTE-165, NOTE-DRIVE | `2e4b6301`, `98db1f97` | see files |

**Gates on final tree `98db1f97`** (product untouched since `a3778fe6` — `git diff a3778fe6..98db1f97 -- src public` = 0 lines): npm test **266/266 domain + 176/176 contracts** · tsc 0 · lint 0/0 · style-contract file **105/105** · battery on `a3778fe6` product: canonical 91/91, axe 31/0, contrast 23/0 (R73 predicate), mobile 16/16, outline 8/8, homepage 42/42, reading-quality 33/0 ×2, study-evidence 30/0 ×2 flavors, session-evidence all-pass.

**Visual equivalence (own experiment)**: decoded-pixel comparison 24/24 (6 pages × 320/390/768/1440) pre/post my CSS-token work; the homepage hero byte-hash ghost was PROVEN a font-raster capture race (comment-only edit flips the hash) — compare decoded pixels (`.audit/pixdiff.mjs`), never PNG bytes.

## 2. Root causes I established (FACT, measured)

1. **РЕД.56 (pre-existing on `34daf42a`)** — two independent causes: (a) flavor coupling (public builds drop draft cards by design; `site-config.ts:28`); (b) probe/contract mismatch — W9 (`7862c882`) moved the draft badge to the right slot `coverReelStatus` **without** `data-state`, while the evidence probe still collected `coverReelAvailability[data-state]`. Old markup is provably dead (`grep`; `regression.test.ts:7886` asserts the new pair). Resolution = probe-side mapping + flavor awareness; the W9 pin wins (product edit reverted).
2. **Reading-quality "outline: modified click"** — probe race, not product (bisect: 33/0 on baseline/style/media commits; same build 32/1→33/0).
3. **FINDING #1** — stale probe target + `src/data`-gated DOM (details above).
4. **`next build` reuses `.next` cached pages** — clean rebuilds (`rm -rf .next`) mandatory for A/B (this bit me once; all published numbers come from clean rebuilds).
5. **Env-name split** (three names for one browser) — root cause of silent fallbacks (deliverable #8).
6. **#165 (attributed: MAX finding, OCTANT measurement)** — opacity assert inside a `.filter()` predicate destroyed 100% of a measurement on 0.01% bad pixels; fix = measure-first, judge-after, gate NOT relaxed.

## 3. Confirmed / refuted prior conclusions (corrections to inherited claims)

| Inherited claim | Verdict after my verification |
|---|---|
| "P0 plate contrast (worst 1.31) open" | **STALE** — fixed in candidate (`74a46e0`, `90c0930`); all widths pass (worst 5.12–15.04). Owner risk: transparent top scrim. SEXTANT sign pending. |
| "R29/R33 not transferred" | **STALE** — transferred and measured in candidate (`34464e8`, `f2e8bd0`), mutation-verified there. |
| "test 34 red (255/256)" | **STALE** — green on current head (my runs 266/266). |
| "Manual «Уменьшенное» leaves CSS animations running (§2.6/P2)" | **REFUTED** on this tree (named-animation probe: 11→0 ≤210 ms). Pinned so it cannot silently regress. |
| "53:46" timecode at session knife/tools frame | **STALE (fixed by IRIS `a6cb10c`)** — correct mark 54:25 (3265.943 s); my earlier notes still said 53:46 — corrected here. |
| "reader regression 47/93 → gates stale" (IRIS) | **CONFIRMED independently** — my FINDING #1 is the same class; four step-20 audits were stale against the #152 rewrite. |
| "npm audit 7 moderate (GAUGE)" | Unverifiable here (offline registry view); candidate records npm-audit 0 after `cross-spawn` 7.1.2 + `minimatch` 11.0.10 — Dependabot threshold is authoritative (15 entries). |

## 4. Attributed work (NOT mine; verified by me where stated)

MAX §17 (contrast/lint findings; R73 measure-first concept), OCTANT (R73 measurement `312c0235`; R29 snap fix `ecc6acf3`; R33 honesty fixes), IRIS (integration candidate: transfers, step-20 rewrites, P0 plate fix, public-reel projection fix `128e770`, CI seam fixes; the INTEGRATION-CANDIDATE.md report itself), GM-02/ENG/BRAND/REGE verticals (product features per `INTEGRATION-CANDIDATE.md` §8 — "не доехало: пустая" independently spot-checked by me: canonical 91/91, homepage 42/42, browser-audit 562/2-GPU-bound, both flavors 30/0). R73's W39 patch did NOT apply to this line's `tests/style-contract.test.mjs` — ported standalone block only.

## 5. Remaining problems (honest; with why and owner)

| Item | Status | Why open / owner |
|---|---|---|
| #165 WebKit opaque-254 | Mechanism fixed & verified (NOTE-165); WebKit scenario **UNMEASURED** (no WebKit in sandbox) | a11y vertical / CI; proposal `PROPOSALS/WEBKIT-OPAQUE-CAPTURE.md` |
| #166 Native iOS XCUITest | Inherited driver SIGTERM flake | CI infra; not a product defect |
| LA08 (10 prelude px > 8) | BLOCKED | responsive redesign = design owner |
| LA09 (15→≤6 breakpoints) | BLOCKED | design decision |
| IM03 (PNG ban) | BLOCKED | policy vs `docs/59:97` no-delete |
| MO02: 4 bespoke 900/1100 ms timelines | Pre-existing | owner decision |
| P0 plate top scrim residual risk | Owner proposal `PLATE-TOP-SCRIM.md` | GM-02/ENG; SEXTANT sign needed |
| Doors consolidation, spoiler-level canonicals, budget FULL (2.33 MB/354 `<details>`) | P2 (candidate) | owner |
| Perf/LCP (3.6–4.3 s throttled) | Acceptance decision | owner |
| Drive archive delivery | **BLOCKED: 403 account storage quota exceeded** (NOTE-DRIVE, verbatim) | owner: free space / raise quota; payload + sha256 + recovery path preserved |
| Lint-toolchain `next`-vs-oxlint contract drift (was: R73 pin drift) | Guard added (my line); `next` 16.4.6 bump deferred by integration policy | owner hygiene after SEXTANT sign |

## 6. Reproduction (exact)

```bash
export PATH=/home/user/bin:/home/user/node24/node_modules/node-linux-x64/bin:$PATH
export LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib
npm test                                # 176/176 contracts + 266/266 domain
node --test tests/style-contract.test.mjs   # 105/105 incl. W39 :1504
node --test tests/chromium-env.test.mjs     # 3/3
# battery (public):  DMR_SITE_INDEXING_ENABLED=true npm run build --no-lint && npx next start -p 3219
#   BASE_URL=http://127.0.0.1:3219 REEL_FLAVOR=public node scripts/study-evidence.mjs   # 30/0
# reduced-motion probe: details.experienceControls → input[motion-preference=reduced],
#   sample document.getAnimations()  # 11 → 0
```

Delivery history with remote readbacks: `DELIVERY.md` + block files. Every push used
`git push origin HEAD:refs/heads/arena/43849a52-deepmoviereview` followed by `git ls-remote`
readback (§5 identity checks). No force-push, no resets, no other branches.
