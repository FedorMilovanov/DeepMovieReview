# SEXTANT cycle 71 — NEXUS native server-readiness ordering

**Decision: the new readiness barrier is not yet a demonstrated fix for a cold first baseline.** On both a scoped #160-plus-patch tree and the full exact NEXUS source, the caller issues the FULL and NONE article baseline requests *before* calling the new barrier. If the local server is not yet listening, either request can fail immediately and the barrier is never reached. This is an independently reproduced ordering gap, not a claim that it caused any prior CI failure.

## Identity and isolation

- BASE #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`; NEXUS #172 `29c0fe23f413021a091a03c801bd6c9ec1cacf04` (readiness change introduced by `38f7374`).
- The two-file diff in [`native-server.patch`](../baseline/nexus-29c-readiness/native-server.patch), SHA256 `a730d9f73e26c2a655a12cc06551f5a988db9749e95a26c34823cb6890c4f858`, checks/applies cleanly to a scratch #160 archive; resulting `scripts/lib/ios-xctest-gesture.mjs` and `tests/ios-gesture.test.mjs` are byte-identical to #172. This is *not* an integration of other NEXUS changes, including its alpha-254 relaxation and observer code.
- Separately repeated the ordering witness against a full archive of exact NEXUS. Linux Node 24.23.0; the archive was supplied only `@xmldom/xmldom` 0.9.12, matching the #160 lockfile, not a full `npm ci` or application build. The controlled HTTP server and synthetic article HTML exist only on loopback `127.0.0.1:3213`; the witness stops on an intentional route 503 before any Simulator, xcrun or XCTest command. No product output or native interaction is simulated as a success.

## Independent end-to-end caller order

[`nexus-native-readiness-order.mjs`](../harness/probes/nexus-native-readiness-order.mjs) calls the **actual** `runNativeGestureXCTest` and records attempted real loopback fetch paths. One trial each; deterministic harness, not production failure frequency. Full results: [`base-order.json`, `after-order.json`, `nexus-order.json`, `reordered-control-order.json`](../baseline/nexus-29c-readiness/).

| Controlled state | #160 baseline | #160 + scoped patch and full NEXUS |
|---|---|---|
| Server begins listening 800ms later | Both article requests immediately fail, no `/` request, phase `fetching independent FULL and NONE HTML baselines` | **Same**: both article requests first, no `/` request, same failing phase |
| Server already responds; synthetic article SSR is valid, `/films` is 503 | FULL and NONE article requests, then strict marker baseline fails 503 | FULL and NONE article requests, **then `/` readiness probe**, then strict marker baseline fails 503 |
| Root returns 200 but article route returns 503 | Article baseline fails closed | Article baseline fails closed before reaching `/` |

After the delayed-start failure, a separate direct call to `waitForNativeServer` does retry and eventually sees root 200 (17 probes in this run). A standalone injected 503 control fails after all three configured attempts and retains the 503 as cause. Thus the barrier function works for these isolated cases; the failure is its **placement in the caller**, not proof that a real Next server is slow. Author's targeted existing tests pass **2/2** but test the function in isolation; they do not exercise its ordering in `runNativeGestureXCTest`.

As a sensitivity/positive control only, moved that one `await` before the first article request in an untracked scratch copy ([`reorder-control.patch`](../baseline/nexus-29c-readiness/reorder-control.patch), SHA256 `601167f3cdc171137ce41f3f920514f1c6aad97d6e2c7e93100057f8126ab6cb`). In the same delayed scenario, the root was probed until the server started, then both article baselines were fetched. The later **intentional** `/films` 503 still failed; when `/` was 200 but article SSR returned 503, the article baseline still failed. This distinguishes readiness ordering from weakening or retrying actual evidence. Scratch-only movement is **not** an approved product patch: a root 200 does not prove individual routes are ready or identify which process owns the listening port, and native lifecycle/cleanup/time budgets require separate review.

Default helper budget is 40 attempts with a 5s per-request `AbortSignal.timeout` plus a 250ms pause after each failure: if each attempt takes its full timeout and honours abort, the configured components total about **210s**, not 10s. Actual scheduler/transport timing and the encompassing CI budget are unmeasured here.

## Tests and reproduction

A full `node --test tests/ios-gesture.test.mjs` on the archive returned **24/26** base and **25/27** patched. The same two tests fail in both because these are `git archive` trees with no `.git`: `git ls-files` and `git rev-parse HEAD` fail. They are not reported as candidate regressions or as a full-suite PASS. The filtered baseline/readiness tests on the patched tree are **2/2**. Raw successful and failed logs are preserved. No test required changing the actual #160 or NEXUS refs.

To reproduce, use disposable `$TMP` and repository absolute `$ROOT`; Node 24 and npm are required. The script requires exclusive use of local port 3213 and stops the temporary server in `finally`.

```sh
mkdir -p "$TMP"/{base,after,nexus,tools}
git archive 34daf42a174e0e5bccaf9e90be41262a026207b6 | tar -x -C "$TMP/base"
git archive 34daf42a174e0e5bccaf9e90be41262a026207b6 | tar -x -C "$TMP/after"
git archive 29c0fe23f413021a091a03c801bd6c9ec1cacf04 | tar -x -C "$TMP/nexus"
EVID="$ROOT/docs/supermax/ACCEPTANCE/SEXTANT/baseline/nexus-29c-readiness"
(cd "$TMP/after" && git apply --no-index --check "$EVID/native-server.patch" && git apply --no-index "$EVID/native-server.patch")
npm install --prefix "$TMP/tools" --no-audit --no-fund node-linux-x64@24.23.0 @xmldom/xmldom@0.9.12
for v in base after nexus; do ln -s "$TMP/tools/node_modules" "$TMP/$v/node_modules"; done
cp -a "$TMP/after" "$TMP/reordered"
(cd "$TMP/reordered" && git apply --no-index --check "$EVID/reorder-control.patch" && git apply --no-index "$EVID/reorder-control.patch")
NODE="$TMP/tools/node_modules/node-linux-x64/bin/node"
PROBE="$ROOT/docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/nexus-native-readiness-order.mjs"
for v in base after nexus reordered; do
  variant="$v"; [ "$v" = nexus ] && variant=after; [ "$v" = reordered ] && variant=reordered-control
  MODULE_PATH="$TMP/$v/scripts/lib/ios-xctest-gesture.mjs" VARIANT="$variant" "$NODE" "$PROBE" > "$TMP/$v-order.json" || exit 1
done
(cd "$TMP/after" && "$NODE" --test --test-name-pattern='native gesture audit waits|native baseline failures' tests/ios-gesture.test.mjs)
```

## Status

At readback #172 was open at `29c0fe2`; its exact-head native job was queued, WebKit contrast and app-shell in progress. These are not results. #160 remained `34daf42` with native iOS and WebKit contrast FAIL; #166 OPEN, release HOLD. We did not run macOS/iOS, XCTest, WebKit, full CI or a real production server. No inference about the actual cause of any prior fetch failure; no product edits, CI rerun, PR creation, merge or deploy.
