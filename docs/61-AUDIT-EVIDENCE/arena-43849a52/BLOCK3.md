# Block 3 — browser env unification + candidate review + §2.6 refutation

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Branch `arena/43849a52-deepmoviereview`.
BASE `34daf42a174e0e5bccaf9e90be41262a026207b6` (PR #160 checkpoint).

## 3.1 One browser resolver (commit `05395ec6`)

Problem (own discovery): three env names configured one thing — `CHROME_BIN`
(11 launchers), `CHROMIUM_PATH` (4), `DMR_CHROMIUM_BIN` (1) — plus two hardcoded
Playwright-shell fallbacks. A run exporting only one name silently fell back for
the scripts reading the others.

Fix: `scripts/lib/chromium-exe.mjs` (precedence documented in AGENTS.md terms:
explicit DMR_CHROMIUM_BIN > CHROME_BIN > CHROMIUM_PATH > preferred/fallback), all
20 launchers route through it (`assistive-audit.mjs` keeps `channel: "chrome"` as
default, env overrides). Contract: `tests/chromium-env.test.mjs` (3 tests, in the
`npm test` chain): precedence unit test, no raw env reads outside the resolver,
every launcher imports the resolver. The test caught the one miss
(`assistive-audit.mjs`) during development — worked as intended.

Live verification (both directions, candidate tree):
- `study-evidence.mjs` (historically `CHROMIUM_PATH`) with only `CHROME_BIN` set:
  30/0.
- `reader-outline-handover-audit.mjs` (historically `CHROME_BIN`) with only
  `CHROMIUM_PATH` set: 8/8.

Supersedes the symlink workaround documented in INTEGRATION-CANDIDATE §3.15
(`~/.cache/ms-playwright/.../chrome-headless-shell` symlink) — no longer needed.

## 3.2 Candidate review — full readback of `docs/supermax/INTEGRATION-CANDIDATE.md` (1311/1311)

The integration-candidate report is a living document; several of my working
notes taken from its early sections are now STALE. Corrections (my independent
position after the full read plus my own runs on `34daf42a`-lineage):

| Earlier note of mine | Status after full readback + my evidence |
|---|---|
| "P0 plate contrast (1.31) open" | **FIXED in candidate** (`74a46e0` per-copy scrim; `90c0930` kicker crop `aspect-ratio:auto` <720px). Numbers 320/390/1440 all pass (worst 5.12–15.04). Residual owner risk: transparent top scrim (PLATE-TOP-SCRIM.md). SEXTANT sign still pending — visual change. |
| "R29 snap fix not transferred" | **Transferred and verified in candidate** (`34464e8`, from OCTANT `ecc6acf3`): 33→37 ranges, 4→0 missing, gate exit 0, mutation 98/2. My FINDING #5 (WebKit opaque-254) remains the one open seam (PROPOSALS/WEBKIT-OPAQUE-CAPTURE.md; measure-first fix lives on `arena/070bf537`). |
| "R33 fixes not integrated" | **Integrated** (`f2e8bd0`): NHTSA authority honesty + `claim-hopper-one-day` rename + 2 grids, mutation-verified. |
| "test 34 red / 255/256" (doc epoch) | **Green on current head in my runs**: 265/265 → 266/266 domain. ACCEPTANCE-MATRIX "closed 2026-12-02 (C+A)" matches my measurement. Doc §3.6/§3.17 are historical. |
| "P2: manual «Уменьшенное» does not stop CSS animations (§2.6)" | **REFUTED for this tree** — see §3.3. |
| "reader-regression 93/93 (my slow-nav fix)" | Distinct from the doc's step-20 rewrite (IRIS rewrote 4 audits to post-#152 product: reader 93/93, mobile 16/16, reading-quality 33/33, browser 562/2-GPU). Same class of defect as my FINDING #1 (stale probes vs current product) — independently corroborated. |
| "public homepage reel leaked draft" | Was real (root: `getCoverReel()` without status projection), fixed `128e770`, A/B proven. My РЕД.56 flavor-aware evidence check complements it; the old probe could not see the badge because of the W9 markup move (my root-cause), while the leak itself was the projection bug (their root-cause). Both stand. |

Verified in my runs (unchanged): gates all green on `a3778fe6` + block-3 commits
(see gate-summary updates), pixel equivalence 24/24, РЕД.56 flavor-aware 30/0.

Open on the candidate (owner lanes, per the doc + my checks): SEXTANT signs
(plate scrim, mobile reel 16/11), doors consolidation (P2), spoiler-level
canonicals (P2), budget FULL 2.33MB/354 details, LA08/LA09/IM03 (my FINDING #2
lane), #165 webkit opaque (a11y vertical), #166 iOS XCUITest driver, perf
acceptance (LCP 3.6–4.3s throttled), next 16.4.6 hygiene after sign.

## 3.3 §2.6 / P2 refuted: the manual «Уменьшенное» switch DOES stop CSS animations

Claim (INTEGRATION-CANDIDATE §2.6, P2 item 1): the quality panel toggle writes
`data-motion-preference` but no CSS consumes it; only JS motion stops; 8
animations remain (lensReveal etc.); system setting gives 0.

Method: Chromium on the public build of `a3778fe6`, homepage 1440, named
animations via `document.getAnimations()` (playState === "running" with
constructor + animationName + target). Toggle:
`details.experienceControls` → `input[name="motion-preference"][value="reduced"]`.

Result:

```
BEFORE: 11 running — brandEmblemGlint, brandVortexA, brandEmblemEcho,
        6× lensReveal@LI.sixLensCard, lensReveal@ASIDE.proverbsAside,
        lensReveal@DIV.methodChain
+~30ms:  2 — CSSTransition:opacity@circle (fade finishing),
        CSSTransition:transform@SUMMARY (panel opening)
+~90ms:  1 — CSSTransition:transform@SUMMARY
+~210ms: 0 … and stays 0
revert to "system": animations return
```

Root mechanism (read, then measured): `experience-quality-provider.tsx` computes
`reducedMotion: systemReducedMotion || (motionPreference === "reduced")`
(`readCapabilities`), writes `root.dataset.reducedMotion` — which is exactly the
attribute every CSS gate reads (`experience.css` kill block, `lenses.css`
`html:not([data-reduced-motion="true"])` around `lensReveal`,
`optics/accessibility.css`). `data-motion-preference` is an additional,
informational attribute; no stylesheet needs to consume it. The design is
correct: one canonical signal fed by both sources.

Only true residue: in-flight CSS transitions complete (~200ms) — correct
behavior, not motion the switch fails to stop. The doc's "8 remaining" was
measured on an earlier tree or raced the one-frame dataset write; it does not
hold on the current tree.

Pinning (strengthening, mutation-proven): `tests/regression.test.ts` — new test
"the manual reduced-motion switch reaches the same CSS gates as the system
setting": the manual preference must feed `readCapabilities` as
`forceReducedMotion`; the provider must publish `root.dataset.reducedMotion`;
the `lensReveal` rule must stay behind `html:not([data-reduced-motion="true"])`;
the `experience.css` kill block must keep disabling animations. Mutation
(`motionPreference === "reduced"` → `"never"` in the provider): exactly this test
red (265/266); revert 266/266. Domain 266/266, `npm test` green, lint 0/0,
tsc 0.

## Reproduction

```bash
# env unification
node --test tests/chromium-env.test.mjs                       # 3/3
CHROME_BIN=/tmp/chromium BASE_URL=... node scripts/study-evidence.mjs          # 30/0
CHROMIUM_PATH=/tmp/chromium BASE_URL=... node scripts/reader-outline-handover-audit.mjs  # 8/8

# §2.6 refutation probe (see block log): open details.experienceControls,
# check input[name=motion-preference][value=reduced], sample document.getAnimations()
```
