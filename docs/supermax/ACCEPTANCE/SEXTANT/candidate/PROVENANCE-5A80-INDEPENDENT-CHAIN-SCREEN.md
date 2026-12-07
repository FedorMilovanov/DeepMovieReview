# SEXTANT cycle 68 — independent PROVENANCE cumulative patch screen

## Identity and scope

Independent controlled A/B on exact integration candidate **#160 `34daf42a174e0e5bccaf9e90be41262a026207b6`**, not the PROVENANCE branch wholesale. Apply four exported patches in order from PROVENANCE **`5a80ca5184f9672764e36b17d5c1f92a64620807`**, `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/`:

1. `wave2/candidate-34daf42-cumulative.patch` → `w2.patch` SHA256 `be87a3447a34775f8fd3c3f569ab5b159a53aaa36df7518359dd73ecb3365396`
2. `wave3/candidate-after-wave2.patch` → `w3.patch` SHA256 `103830449a0445ae61b675677f6c16f32cb438cf7eff8887db5d32735833f8c0`
3. `wave4/candidate-after-wave3.patch` → `w4.patch` SHA256 `daff3eeab4cb969f412aa92fccfeafa530ef20c3b39d4e3fc754896ce0fef452`
4. `wave5/candidate-after-wave4.patch` → `w5.patch` SHA256 `b4a1e4e58ff86a4a67a33fdf8d521acaffc05bd4d4ab6f907e90d2f2639e3fd6`

All four checked then applied cleanly in sequence. Both clean archives installed from lock with `npm ci --no-audit --no-fund` and compiled the tests under Node **24.23.0**, Linux. This is bounded diagnostic evidence for the cumulative chain, **not** a PR head, integration or merge-ready certification. The patches and complete records are preserved under [`baseline/provenance-5a80-chain/`](../baseline/provenance-5a80-chain/); the independent in-memory mutation runner is [`harness/probes/provenance-chain-witness.cjs`](../harness/probes/provenance-chain-witness.cjs).

## Results — independent package mutations

`requireFilmPackageBySlug('the-truman-show')` ran with the same measurement, illustration, context-source and claim resolvers as the registry. Both unmodified packages produce **zero** validation errors. Mutations below apply to separate clones, not persisted content; full diagnostics are in `base-results.json` and `after-results.json`. Some cases exercise general runtime boundaries rather than the latest wave alone; no attribution to an individual patch is claimed.

| Mutation/control | #160 baseline | #160 + cumulative chain |
|---|---|---|
| unsupported review material, other basis unchanged | 0 errors | 2 errors including unsupported material |
| `seen`, observed 10 and 20 seconds while actual evidence anchor is 163.9 | 0 errors | 2 errors for outside window / missing anchor observation |
| `listed` anchor relation, deleted `observationTimes` | 0 errors | 1 error requiring times |
| valid approximate clip-frame observation at real anchor | 0 errors | 0 errors |
| valid subtitle track at anchor, reviewer explicitly unrecorded | 0 errors | 0 errors |
| pending frames outside anchor window, reviewer/date unrecorded | 0 errors | 0 errors |
| source href `/\t/attacker.invalid/file` (literal tab, synthetic domain) | 0 errors | 1 unsafe-href error |
| valid local `/docs/film%20notes` | 0 errors | 0 errors |
| scene spoiler lowercase `none` | 2 downstream monotonic errors, no canonical-level diagnostic | 3 errors including canonical-level diagnostic |
| same scene with canonical `NONE` | 0 errors | 0 errors |

The WHATWG URL constructor normalizes the synthetic tabbed value relative to `https://app.invalid/` into `https://attacker.invalid/file` (no request made). This is a **validation-boundary witness**, not proof that the current site contains such a source or an exploitable live link. Case-normalized *query parsing* and canonical stored data are distinct; this test checks the latter. Valid `FULL`→`NONE` reveal is true and `NONE`→`FULL` false on both; direct `isSpoilerLevel('none')` changes true→false.

Review conversion additionally checks four valid statuses with zero and one frame. Both return no basis for zero frames and the expected `seen`, `subtitle`, `pending`, `refused` outcomes for one frame. Invalid `UNREVIEWED` and inherited-property-like `constructor`, with zero and one frame, do not throw on baseline but throw `status must name a recorded ledger result` with the chain. These tests deliberately inject invalid runtime objects: TypeScript's discriminated unions are not themselves a runtime schema, and this sample does not establish exhaustive validation of every malformed object, relationship, or semantic claim. No film material was independently watched and no evidence claim was fact-checked here.

## Regression runner nested-inventory negative and positive controls

In each scratch tree injected the same standalone, compiled `tests/sextant-inventory/nested-sentinel.test.ts` which always fails with marker `SEXTANT_INVENTORY_EXPECTED_FAILURE` (fixture saved as `nested-negative.ts.txt`):

- Baseline `node scripts/run-regression-tests.mjs`: **exit 0, 265/265 pass**, marker absent; separately confirmed compiled `.test-build/tests/sextant-inventory/nested-sentinel.test.js` existed after compilation. The baseline runner's hard-coded list omits it.
- Patched: **exit 1, 324 pass / 1 fail / 325 total**, marker and nested test location reported.
- Replaced sentinel in patched tree with `nested-positive.ts.txt`: **exit 0, 325/325 pass**, named sentinel present. The runner cleaned `.test-build` after each run. Thus the failing control detects the omission, while the positive control excludes failure solely from test discovery. Full logs preserved; the extra tests were scratch-only.

The inventory experiment ran the domain suite, not every project quality gate. It does not certify tests outside the compiler's `tests/**/*.test.ts` inventory or establish equivalent results on a different head or operating system.

## Reproduction outline

From the repository root, set `NODE24_BIN` to a Node 24 directory with `node` and `npm`; set `EVID` to the absolute path of `docs/supermax/ACCEPTANCE/SEXTANT/baseline/provenance-5a80-chain`, `PROBE` to the absolute path of `docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/provenance-chain-witness.cjs`, and use a disposable directory. The patch files are checked-in copies of the four upstream artifacts (hashes above).

```sh
export PATH="$NODE24_BIN:$PATH"
mkdir -p "$TMP/base" "$TMP/after"
git archive 34daf42a174e0e5bccaf9e90be41262a026207b6 | tar -x -C "$TMP/base"
git archive 34daf42a174e0e5bccaf9e90be41262a026207b6 | tar -x -C "$TMP/after"
for p in w2 w3 w4 w5; do
  (cd "$TMP/after" && git apply --no-index --check "$EVID/$p.patch" && git apply --no-index "$EVID/$p.patch") || exit 1
done
for v in base after; do
  (cd "$TMP/$v" && npm ci --no-audit --no-fund && node node_modules/@typescript/native/bin/tsc -p tsconfig.tests.json && EXPECT_VARIANT="$v" node --require ./scripts/test-path-alias.cjs "$PROBE" > "$TMP/$v-results.json") || exit 1
done
for v in base after; do
  mkdir -p "$TMP/$v/tests/sextant-inventory"
  cp "$EVID/nested-negative.ts.txt" "$TMP/$v/tests/sextant-inventory/nested-sentinel.test.ts"
  (cd "$TMP/$v" && node scripts/run-regression-tests.mjs > "$TMP/$v-negative.log" 2>&1); echo "$v negative exit=$?"
done
cp "$EVID/nested-positive.ts.txt" "$TMP/after/tests/sextant-inventory/nested-sentinel.test.ts"
(cd "$TMP/after" && node scripts/run-regression-tests.mjs > "$TMP/after-positive.log" 2>&1); echo "after positive exit=$?"
```

Exit expectations above are observations, not assumptions for a new environment; inspect logs and compiled sentinel if they differ. The runner removes `.test-build`, so compile again before inspecting it.

## Decision and limitations

These controls support the stated narrow improvements and compatibility with the tested real historical package, not a broad approval of the entire PROVENANCE chain. No independent lint, preview/public build, browser, iOS, WebKit, assistive-tech, security, live-source verification or full integration suite was run for this chain. #160 remained open at `34daf42` with failed WebKit contrast and native iOS checks at readback; previous Reader pre-hydration issues remain open. **HOLD**; no changes made to #160, main, other refs, or product behavior, and no merge/deploy/CI rerun. NEXUS `5e2d42a8b5537799faef5bedf43958cc88e9c08d` added spoiler/inventory tests and documentation since prior source inspection, not a new HashLanding behavioral fix; no new NEXUS runtime verdict is implied.
