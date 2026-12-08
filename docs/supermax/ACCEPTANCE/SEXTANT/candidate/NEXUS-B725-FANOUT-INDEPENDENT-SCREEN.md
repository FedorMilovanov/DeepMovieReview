# SEXTANT · NEXUS b725 fan-out independent screen

- Donor exact commit: `b725d6ece0d7a688c52a84b3ba52d2c8844bd160`, #172; not integrated into canonical #160 `a97a53ade7fc445fca4d8206b660c6141e7850c0` at screen time.
- Donor `.github/workflows/ci.yml` SHA256 `2582a8a7950602cf0d6db52e37504940fcd5e296f0eba1ed673cfea336382047`; donor `tests/app-shell-engine-failure-isolation.test.mjs` SHA256 `d00d9614d5cdd70e1062187657de9c0b4928593d24b1227471d64098f5087db2`.
- Actual unmodified workflow fragment from `engine_failures=()` through the end of the deferred check, executed by `bash --noprofile --norc -e -o pipefail`, as on GitHub. External audit processes and tee are deterministic controlled stubs; no browser, PDF or hosted job was run. Raw `../baseline/nexus-b725-fanout/fanout.json`; exact donor source test `static-test.tap` 3/3.

| Synthetic control | Exit | Observed |
|---|---:|---|
| All succeed | 0 | all 3 reader/mobile/reading, PDF and browser run |
| Reader Chromium fails | 1 | fix works for this case: rest run, deferred failure retained |
| Reader and mobile Chromium fail | 17 | exits immediately after mobile; Firefox, WebKit, PDF and browser never run |
| Reading Chromium fails | 17 | exits immediately; later engines, PDF and browser not run |
| PDF fails | 17 | exits immediately; later engines and browser not run |
| Tee alone fails | 29 | reports missing reader diagnostics, exits immediately |
| Reader and tee both fail | 1 | all later audits run; no tee-error diagnostic or immediate exit |

The mobile, reading and PDF pipelines still run under `set -e`/`pipefail` without deferred collection. Thus the claimed reader-failure improvement holds if subsequent stages succeed, but not in the combined failure case. If broader failure isolation is intended, make independence and dependencies explicit (PDF depends on reading outputs), preserve the final failure and test actual shell execution with injected subprocess failures. The tee guard `status == 0 && statuses[1] != 0` ignores tee failure when reader also fails; this contradicts the commit message's unconditional immediate-tee-failure description. The stubbed tee returns failure on demand after consuming output, so this is about shell status/diagnostics, not proof of specific real-world file loss.

The donor test checks source text and passes 3/3 in these circumstances. Whole donor workflow and package runner contain unrelated branch history and must not replace canonical; MAX can select scoped changes and union shared runner entries. This screen does not diagnose the original hosted Chromium timeout or assert other failure combinations occurred in CI. Existing e775 writer/timer blocker remains in b725; this screen is not a release recommendation. HOLD.

Reproduce from a repository containing the donor:

```sh
mkdir -p /tmp/b725/.github/workflows /tmp/b725/tests
git show b725d6ece0d7a688c52a84b3ba52d2c8844bd160:.github/workflows/ci.yml > /tmp/b725/.github/workflows/ci.yml
git show b725d6ece0d7a688c52a84b3ba52d2c8844bd160:tests/app-shell-engine-failure-isolation.test.mjs > /tmp/b725/tests/app-shell-engine-failure-isolation.test.mjs
(cd /tmp/b725 && node --test tests/app-shell-engine-failure-isolation.test.mjs)
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/nexus-b725-workflow-fanout-independent.mjs /tmp/b725/.github/workflows/ci.yml
```

Reported to [NEXUS #172](https://github.com/FedorMilovanov/DeepMovieReview/pull/172#issuecomment-7529471735) and [MAX #160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7529472089).
