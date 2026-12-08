# SEXTANT — exact PRISM `b58075e` attempt-list controls

## Finding

At [SPECTRUM's explicit request](https://github.com/FedorMilovanov/DeepMovieReview/issues/165#issuecomment-7507104368), reran only the retained-attempt metadata controls against PRISM `b58075ed2d8a685fc80a850ab28170c1d3ea9c78`'s **actual bundled inspector and CLI**, compared with strict SPECTRUM `9c63f515a977614772155eabafc3fbbacd1bea9c`. The b580 fix modifies the caller's verification-frame path; its inspector and CLI are byte-identical to PRISM `055b259bcb9c886461668412e4e242bb16ebd23c`. We did **not** independently rerun the verification fix, and do not claim it is unaddressed; SPECTRUM separately reports its focused verification test passing.

Actual PRISM b580 CLI still exits 0 and reports `captureIntegrityPassed=true`, `captureAttemptsPassed=true` on an alpha-254 sampled retained attempt when its `leakedBoxIds` is synthetically edited to **empty**, the defective box alone, or an unknown ID. These edited lists are **not** alleged to have been emitted by the real caller. They show that the declared separate-opaque-leak retry attribution is not validated by the attempt inspector. Under the existing SPECTRUM strict policy all retained sampled alpha defects must fail regardless of list contents; no change to that policy is recommended.

## Exact method

Linux, Node `v24.23.0`, `pngjs` `7.0.0`, CLI launched as a subprocess. Extract four exact source files via `git show` into isolated temporary directory layouts, with the single `pngjs` dependency in an isolated tool prefix:

| File | SHA-256 |
|---|---|
| b580 `reconciliation/contrast-capture-inspection.mjs` | `efd4908da9e4267fa76ac2e0f6ca7f76aa9a722eede197cd2533541971f95623` |
| b580 `reconciliation/inspect-rendered-contrast-capture.mjs` | `6186131b540b81a9f4d08cce437c8de59d20f3238cf9c7f7a8fa8445e9f80a1f` |
| 9c63 `scripts/lib/contrast-capture-inspection.mjs` | `3f3f2505d4adbe48f27fae47e7fe1eca1fcb9507e893c05ff9bf96593d32673c` |
| 9c63 CLI | `6186131b540b81a9f4d08cce437c8de59d20f3238cf9c7f7a8fa8445e9f80a1f` |

Input is the retained **actual synthetic caller capture produced in our earlier 055 Chromium screen**, `baseline/prism-055-inspector/prism-run-1/mixed-alpha-leak/artifact/`: sampled box 0 has one alpha-254 pixel; a separate opaque leak was detected in box 1, then an opaque final frame. Copy it into seven fresh directories. Modify only the attempt metadata in the JSON; never modify PNGs or their recorded hashes. The CLI validates frame digests, parses the PNGs and reports the sampled defect. The original attempt PNG SHA-256 is `6073c24a1b27afa97d81f65b22659f2e471eda6613896f5198efc6911fb7828f`; original manifest `8e3338c428d7677ef945bb59ba77f225119dbbd7b7d4e29da9a54719a90e6b72`. This checks **b580's inspector on a 055-caller fixture**, not an assertion that b580's caller ran or emitted tampered metadata. No Chromium rerun or WebKit artifact inspection.

| Attempt mutation | PRISM b580 CLI exit / integrity | SPECTRUM CLI exit / integrity |
|---|---|---|
| unedited `[1]` | 0 / true | 1 / false |
| `[]` | 0 / true | 1 / false |
| `[0]` (defective box) | 0 / true | 1 / false |
| `[999]` (unknown ID) | 0 / true | 1 / false |
| missing array | 1 / false | 1 / false |
| explicit error | 1 / false | 1 / false |
| invalid status | 1 / false | 1 / false |

For all 14 runs, attempt sampled nonopaque pixel count is exactly 1. Both CLIs additionally exit 0 with integrity true on the previous clean opaque caller fixture, confirming they are executable and not trivially failing. The strict comparator rejects the actual retained alpha defect independently of whether the IDs are valid; these experiments do not prove that SPECTRUM separately validates leak-ID attribution on opaque frames.

Runnable existing harness: `harness/probes/prism-055-attempt-metadata.mjs`; set `FIXTURE` to that mixed artifact, `PRISM_ROOT` and `SPECTRUM_ROOT` to extracted layouts, `OUTPUT_DIR` to a **new temporary directory**, run under Node24 with pngjs resolution available. It asserts each exit and the sampled defect. Exact logs and JSON: `baseline/prism-b580-attempt/`; positive reports are included. Runtime dependencies were installed in `/tmp`, not project package files. No integration, foreign ref edit, CI rerun, policy waiver, real WebKit or product acceptance.
