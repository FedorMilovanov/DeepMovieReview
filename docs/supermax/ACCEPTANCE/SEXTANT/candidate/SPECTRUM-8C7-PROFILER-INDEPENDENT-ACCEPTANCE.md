# SPECTRUM `8c7cda2` profiler boundary: independent acceptance

## Decision

The requested rectangle hardening works for the prior concrete controls; **do not rely on its claimed input-overwrite protection with aliased paths yet**. An existing symlink or hardlink used as `--json` can overwrite the source PNG, including on exit 0 for an opaque image. This is an optional diagnostic tool, not product code or the contrast gate; do not block unrelated changes or infer a real WebKit result.

## Exact scope and controls

SPECTRUM exact `8c7cda26558539020629c93c7c0842b017a3968c`, parent `f6e5271130c671ebfa8f9fa3d3c8588da5d9a842`, only new CLI, one style test and note. CLI SHA256 `46650c689414328b8dd4028e85e75c2137a14a797ef3b617cf51bfa073873e83`. Node 24.23.0/Linux, exact archive, existing compatible npm dependencies, generated fixture only; no actual CI artifact. [Exact CLI, fixture, logs, independent results and sensitivity mutation](../baseline/spectrum-8c7-profiler/); [reproduction script](../harness/probes/spectrum-8c7-profiler-independent.mjs).

Fixture 8×6, four alpha defects: 253 at (7,0), 254 at (2,1), 0 at (4,4), 128 at (7,5), all others opaque. Independent in-memory pixel oracle checks 7 valid cases (full image, clean and defective 1×1, right edge, bottom-right, left half, explicit full rectangle): sampled count, defective count, first pixels/RGB, histogram and exit all match. Full is 48/4; clean interior exits 0, defective exits 1. Report explicitly withholds leak vote.

Eleven invalid rectangles, including previous negative x, fractional x, outside, partly outside, zero width and malformed, plus unsafe integer, overflowing sum, trailing/empty field and negative zero all exit 2, no stdout or report file. Missing `--rect`/`--json`, duplicate `--rect`, unknown option also exit 2. Direct same-path output is rejected and leaves PNG hash unchanged; a separate report file is written correctly. Exact author's focused test 1/1 and style-contract suite 88/88 pass. This directly confirms the previously observed d48 CLI rectangle defects are addressed **for the tested cases**, not that every input or browser is certified.

## Input integrity counterexample

`parseArgs` compares only `resolve(jsonPath) === resolve(inputPath)`. Distinct strings can address the same inode; `writeFileSync` follows them. Each case below starts with its **own disposable generated source**; no actual artifact is modified. All tests use the actual CLI and filesystem.

| JSON output alias | Source PNG alpha | Exit | Source after invocation |
|---|---|---:|---|
| identical path | defective or opaque | 2 | unchanged |
| symlink pointing to input | defective | 1 | replaced with JSON |
| input is symlink, output is its target | defective | 1 | replaced with JSON |
| hardlink to input | defective | 1 | replaced with JSON |
| symlink or hardlink to input | opaque | **0** | replaced with JSON |
| distinct report file | defective | 1 | unchanged, report matches stdout |

For the opaque controls original PNG SHA256 `a4f444e0cc54f6a8c2b620b66f781b4e22cb981b7a52af8039f75f5a34c816e4` becomes JSON SHA256 `841e021a2fb4e2f26fa6519359a7a615fb83cdc473343f11964999d442bb0eab`. Exit 1 for defective frames is the profiler's normal alpha-result status, not detection of an alias. The destructive behavior is limited to a user choosing aliases to the same file; this evidence does not show that an existing actual WebKit frame was destroyed.

A scratch-only pre-write `stat` dev/inode equality guard makes all five alias controls reject with exit 2 and preserve input, while seven valid/invalid rectangular and separate-report controls still pass; exact author's focused test also remains 1/1. This is a **sensitivity control, not a production fix**: a check then write is subject to filesystem races, and proposed hardening must choose appropriate non-destructive file creation/writing semantics and test actual supported cases. In particular it should preserve existing input bytes and reject aliases for clean and defective PNGs. No changes to SPECTRUM's ref or product gate, no WebKit/native/AT evidence or CI rerun.

Reproduce: from this acceptance directory, `REPO_ROOT=/path/to/exact-8c7-archive OUTPUT_DIR=/tmp/profiler-boundary node harness/probes/spectrum-8c7-profiler-independent.mjs`; install the archive's npm dependencies first. The independent harness deliberately asserts the original alias defect; run only with disposable generated files. `EXPECT_ALIAS_REJECTED=1` runs the same controls against the saved sensitivity mutation.
