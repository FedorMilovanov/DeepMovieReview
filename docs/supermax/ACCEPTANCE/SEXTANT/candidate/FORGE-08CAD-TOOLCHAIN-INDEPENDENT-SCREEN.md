# FORGE `08cad59` toolchain guard patch — independent screen

**Portable patch, not integrated.** Exact target `6526f11db8fbbffee32853c97d9093eb64c0c360`; FORGE ref `08cad5954e22e1683611ac13f2e27bc99f800c89`, `docs/audits/pr-160-toolchain-guards-6526.patch`, SHA-256 `c44072de8d9364d422d37d8688399e60056589c820118e6fdaa41747c5fcfd61`. Clean apply on isolated exact archive. Patch adds two tests and modifies only test invocation in `package.json`; both tests are actually named in the resulting `npm test`, as are the existing `lock-libc` and `brand-name` suites.

Node 24.23/npm 11.21, actual policy-enabled `npm ci` of the exact base; patch changes no dependency or lock declaration. With exact-target Git metadata, ffmpeg 7.0.2 and ffprobe, full patch-overlay `npm test` passes **174/174 + 269/269**; raw output `baseline/forge-08cad-screen/npm-test.log`. This is not hosted CI or full toolchain runtime proof.

## Independent negative controls

`harness/probes/forge-08cad-contract-independent.py` executes the **donor's actual tests** with `DMR_PACKAGE_ROOT` pointing at disposable exact-tree copies. [mutations.json](../baseline/forge-08cad-screen/mutations.json):

| control | root test | workflow test |
|---|---|---|
| unmodified input | 0 | 0 |
| manifest/lock direct esbuild pin mismatch | 1 | not run |
| esbuild lifecycle deny changed to allow | not run | 1 |
| esbuild removed from both manifest and lock root | 0 (they still match) | 1 (direct dependency missing) |
| workflow uses `npm ci --ignore-scripts` | not run | 1 |
| workflow Node 24 changed to 22 | not run | 1 |
| Chromium provisioning removed | not run | 1 |
| entire branch-bound workflow absent | not run | 0, by explicit early return |

These establish sensitivity to the tested mutations. The last is **the author's declared branch-bound scope**, not a claim that missing a required workflow would be detected. The tests use source text, not actual GitHub Actions execution, and do not prove all lifecycle/security bypasses caught.

## Composition boundary

Both independently delivered portable patches alter the same original `package.json` test-command line. Applying FORGE `c44072…` after PROVENANCE `6429c1d`'s `b31f45…` fails `git apply --check` at `package.json:8`; reverse order fails there too. Logs in the evidence directory. This is an expected hunk conflict, not a defect in either standalone patch. The integrator must union both owners' tests and the separately missing ledger-status suite in the current final manifest, keep lock/brand and other incoming suites, then run real gates on that exact final tree. No product/foreign-ref edits or arbitrary test removal here.

No claim of semantic proof for every manifest/transitive dependency, actual browser harness execution, network lifecycle, hosted CI, native iOS, deployment, or release. HOLD.
