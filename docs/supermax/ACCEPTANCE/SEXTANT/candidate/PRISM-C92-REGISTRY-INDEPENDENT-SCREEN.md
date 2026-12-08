# SEXTANT · PRISM c92 visual-asset disk guard

## Exact identity and patch scope

PRISM `c92f48d541ecab016960cd206ac09bdb4d819f2d`, previous `b429ca477ac932c4ecfc28b00528515068553c5e`, exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`. The exact `b429..c92` two-file diff adds a test and corrects two declared byte sizes. It **does not apply directly** to target #160 because PRISM's earlier tests changed the end of `tests/regression.test.ts`. An independent narrow transplant adds the same test body/imports and same data correction to #160 without those earlier PRISM tests; clean-check/applies in a separate target scratch, patch SHA256 `9f63d6ee5d702bc928b84fa399d6434925dbbca7bc3ce778b8c62cc4a4bde2b3`. This is not a wholesale clean-port claim. Both patch forms, raw logs and controls: [baseline/prism-c92-registry](../baseline/prism-c92-registry/).

On both exact archives disk sizes for `truman-making-wide.avif` and `truman-making-master.avif` are **72,908** and **113,481** bytes. #160/b429 declared **73,318** and **113,918**; c92 corrects both. The previous metadata drift is pre-existing; no image change was needed or demonstrated.

Node 24.23 compiled TypeScript regression runner: exact #160 **265/265**, #160+narrow transplant **266/266**, full PRISM c92 **268/268**. This is the runner's six listed compiled suites, not a full npm test, build, visual audit or acceptance.

## Independent controls against actual compiled test and registry

`harness/probes/prism-c92-registry-controls.mjs` compiles real source first, then in disposable archive mutates its compiled `film-share-assets.js` and/or a scratch copy of an image, runs the actual new compiled test with a name filter, and restores the bytes/hash and JS in `finally`. Each case once in both exact PRISM and target+transplant; outputs retained. Compiled-JS mutations model altered registry values; they do **not** edit source in the real branch or demonstrate a current defect in published data. Focused tests are followed by all six compiled suites for three cases, not full npm test.

| Controlled scratch case | New named test, both configs | Six compiled suites |
|---|---|---|
| unchanged shipped files/declared sizes | pass | clean baseline 266/266 target, 268/268 PRISM |
| old 73,318-byte declaration for 72,908-byte file | fail, size mismatch | not run for this mutation |
| remove generated AVIF file | fail, missing file | not run for this mutation |
| append one byte to AVIF | fail, size mismatch | not run for this mutation |
| change first byte, preserve length | pass | 266/266 target, 268/268 PRISM |
| replace AVIF file with directory, set declaration to that directory's `stat.size` | pass | 266/266 target, 268/268 PRISM |
| `src: /../package.json`, remove optional `byteSize` | pass named test | **fails** another cover test 265/266 target and 267/268 PRISM because required AVIF size is missing |

The first-byte mutation changes SHA256 from `b6372ffe1910af9d8c72b0bb8dfa46aced7bf2091d8de4158e16aaa9463836d8` to `36a78955f8902c22166a262eb00c6d54e0e313605575add99706a9d82a597206`; no decode or visual test was performed. The directory control is synthetic and sets its declared size to that directory's `stat` size (60 bytes on this machine); `existsSync` and `statSync().size` do not assert a regular file. The path-control finding is **only a weakness of this named test**, not a false-green entire compiled suite: the existing separate cover test fails. `isAppRootAssetPath` currently permits `/../` syntax, and `public${src}` can leave `public`, but we have not demonstrated a security exploit, actual HTTP serving behavior, or a current malicious manifest. Declaring optional size or deliberate fixture exemptions means this gate proves existence/declared length for its documented scope, not content identity, image decoding, file type, containment, correct dimensions or browser servability. It is still a useful narrow guard for missing generated files and byte-size drift.

## Reproduction and boundaries

Archive the exact refs, install locked dependencies with Node24, clean-apply the retained narrow transplant to #160. Run `node scripts/run-regression-tests.mjs`; separately compile `node node_modules/@typescript/native/bin/tsc -p tsconfig.tests.json`, then set `SCRATCH_ROOT` to a disposable `/tmp/...registry...` archive and `OUTPUT_DIR` before invoking the probe. It intentionally mutates scratch files; never run on an actual checkout. The runner lists only its six files. Test source changes are not a fix for Reader, accessibility or domain validation generally; no server, visual review, CI rerun, merge or deploy.
