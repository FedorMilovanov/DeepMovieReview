# Checkpoint 6 — interrupted diagnostics, selective adaptation

Inputs remain source `577108c2418ad8088df4cb356b8bd130f9d48e6c`, candidate `34daf42a174e0e5bccaf9e90be41262a026207b6`. Parent personal `4a6c6c58f2225c00ed49294062472eb19942d120`.

## Selected source intent and required correction

Source report-interrupted-reader.mjs adds canonical/reader-mutation/investigation report and log paths and `failures ?? errors` fallback. These are useful bounded diagnostics only. Exact source investigation-audit.mjs and investigation-acts-audit.mjs write arrays; source reporter projects those arrays through an object schema, producing `{}` and dropping all rows. Adaptation keeps `checks` and last three rows for arrays, retaining the existing object projection, malformed-JSON fallback, 3400-character pre-encoding excerpt and workflow command escaping. Explicit failures (including an empty array) retain precedence over errors. No retries, audit verdicts or workflow conditions changed.

Personal reporter originally byte-equal candidate. It now includes this narrow adaptation plus four CLI tests invoked by npm test. Tests execute the real script in an isolated fixture cwd, not a mocked filesystem; any unrelated absolute /tmp logs are excluded from test assertions by exact diagnostic path. Subprocesses terminate under 10s and fixture directories are removed in finally. No real API writes.

Actual A/B: baseline **0/4**, unchanged source **3/4**, adapted **4/4**; source fails specifically array row retention. Fresh exact-candidate standalone patch **4/4**. Cases: checkpoint identity/errors/recent rows, two array-producing reports, failures precedence, truncated JSON/head+tail retention/command escaping. This is not evidence of a real interrupted CI job or freshness validation. Existing reporter also trusts local files; a revision field is printed, not authenticated.

## Other reviewed source hunks (not transferred)

| Paths | Decision / basis |
|---|---|
| publish-a11y-evidence.mjs, publish-full-codeql-evidence.mjs, publish-swift-codeql-evidence.mjs | Useful bounded intent, unresolved transfer: all three add AbortSignal.timeout(60000) to every Checks request. This includes response body consumption and all methods. No per-publication aggregate budget or aborted-write recovery evidence supplied. Current narrow transport adaptation intentionally does not treat arbitrary TimeoutError/AbortError as retryable; do not quietly broaden it or replay POST/final PATCH. Preserve exact source intent pending bounded timeout/reconciliation design and controls. |
| film001-audit.mjs | Unresolved I18 scan change: src/data *.ts→all src *.ts/*.tsx recognizes art references in components, but textual occurrence is not live reachability. Needs owner decision on audit meaning, and an actual new-consumer/dead-reference control before transfer; no whole-script copy. |
| inspect-reading-pdf.py | Reject replacement: candidate checks editorial heading has body text on same page; source reintroduces removed standalone Редакция kicker and drops heading/body widow check. Not equivalent typographic coverage. No PDF run here. |
| investigation-audit.mjs, investigation-acts-audit.mjs | Logging-only source changes at existing successful checkpoints; no new assertions or product behavior. No transfer needed to establish audit coverage, preserve source for optional owner logging choice. No browser run claimed. |
| ios-observer-smoke.mjs | Reject wholesale: source removes two explicit appendix-navigation taps in positive and synthetic-control paths, while adding catch/workflow logging. Error logging is separable but not needed for selected reporter; actual touch/navigation contract stays owner-controlled. No native test or synthetic-touch acceptance. |

These nine paths are reviewed here; previously documented reader/homepage/loop/runner/native decisions remain separate. Remaining browser/accessibility/mobile/reader/study scripts and product/assets are not silently classified by association.

## Coherent replay package

- `candidate-diagnostics.patch`: standalone delta from exact candidate (reporter, four tests, npm test registration).
- **`candidate-selected-cumulative.patch`**: alternative single patch from exact candidate combining previously selected diagnostic-only native message, narrow transport, caption removal, caption contract, candidate security-suite registration, and this reporter adaptation. **Nine paths**: eight changed, one added test. Does not include pre-salvage waves or rejected source replacements.

Use one package, not both. Standalone package.json edits in earlier patches touch the same single test-command line and cannot be blindly stacked. The cumulative patch explicitly unions all candidate suites with security and diagnostics. Fresh git apply --check/apply and nine-path byte equality PASS; exhaustive existing-tree byte comparison finds only the expected eight changed paths. No source/candidate architecture snapshots substituted.

Fresh locked candidate install PASS; selected style + evidence-transfer + iOS mock/unit + security + diagnostics **162/162 PASS**, lint/typecheck PASS. Candidate tests used personal GIT_DIR solely for mocked historical-recovery fixtures; code and dependencies came from disposable exact candidate. Personal related tests **30/30**, domain **284/284**, lint/typecheck PASS, fresh locked install PASS. Full npm test not rerun; missing ffmpeg remains documented, no full-suite PASS. Native message tests are Linux mocks, not native acceptance.

Replay from a disposable exact candidate with Node24/npm12.2.3:

```sh
git apply --check /path/to/candidate-selected-cumulative.patch
git apply /path/to/candidate-selected-cumulative.patch
npm ci
node --test tests/style-contract.test.mjs tests/evidence-transfer.test.mjs tests/ios-gesture.test.mjs tests/workflow-security-contract.test.mjs tests/interrupted-reader-diagnostics.test.mjs
npm run lint
npm run typecheck
```

A real Git checkout is needed by historical recovery fixtures, unlike an unadorned git archive. Raw logs and verification.json record actual setup. No browser/build/geometry/CLS/AT/native/network fault proof, independent acceptance or release-ready claim. HOLD persists; MAX sole integrator.

Resume recovery again verified all **223** published paths byte-identical, backed them up and checked staged tree equality before fast-forward from BASE to checkpoint 5. No session reset/force or foreign-ref writes. Source/candidate refs fetched only for reading. Full context review remains incomplete; no new coordination coverage claimed.
