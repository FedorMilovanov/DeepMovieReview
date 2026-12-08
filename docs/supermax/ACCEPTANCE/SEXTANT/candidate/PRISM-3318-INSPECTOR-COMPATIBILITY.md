# PRISM `3318ec8` × SPECTRUM inspector · independent compatibility screen

## Decision

Independently confirmed the two concrete mismatches SPECTRUM reported in [#165](https://github.com/FedorMilovanov/DeepMovieReview/issues/165#issuecomment-7503812844). The reconciliation candidate can return `pass=true` while its accompanying capture inspector rejects the saved evidence. This is **not ready as a compatible combined package**. Do not weaken strict alpha=255, imply real WebKit root cause, or choose the intermediate-alpha policy on this synthetic evidence.

## Exact setup

PRISM `3318ec8335a366ea6c585fe20318c700e298fbde`'s published `reconciliation/rendered-contrast.merged-candidate.mjs` copied into its own archive's `scripts/lib/`, with that archive's `contrast-pixels.mjs`. SPECTRUM `8c7cda26558539020629c93c7c0842b017a3968c` inspector CLI and inspector library copied into that disposable archive. These are explicitly a **scratch composition**, not a published integrated commit. The SPECTRUM comparator is exact `42763cf340018a8809b5bf8562a0c55708276b2d`; its rendered caller, inspector library and inspector CLI are unchanged since 8c7. SHA256: merged candidate `8067bd29d11c462d740350f209cbf443989a4c5e9a1469054ea57a36b53d7535`, PRISM pixels `aab1922abb9e9643f87ccb77e9861d9b1130a8360bef8ef23ac3f9a72e160f5a`, inspector `3f3f2505d4adbe48f27fae47e7fe1eca1fcb9507e893c05ff9bf96593d32673c`.

Node 24.23.0, Playwright/Chromium 158.0.8127.0/Linux, simple real browser page, actual `renderedContrast` and actual inspector, synthetic PNGs injected at `page.screenshot`; three fresh contexts per tree/case. Two final replicates/tree executed concurrently, initial replicate independently; none is actual #160 WebKit. [Probe](../harness/probes/prism-3318-inspector-independent.mjs), [actual frames, captures, manifests, inspection JSON and raw results](../baseline/prism-3318-inspector/).

| Scenario | PRISM reconciliation + SPECTRUM inspector | exact SPECTRUM comparator |
|---|---|---|
| clean opaque | caller pass, inspector 0, 3/3 | caller pass, inspector 0, 3/3 |
| opaque text-paint leak → clean retry | caller pass, inspector 0, 3/3 | caller pass, inspector 0, 3/3 |
| alpha254 sampled box A + opaque leak in box B → clean retry | caller **pass**, inspector **exit 1**: `captureAttemptsPassed=false`, `captureIntegrityPassed=false`, one sampled defect, 3/3 | caller throws `Background PNG must be opaque`, inspector exit 1, 3/3 |
| opaque primary low-ratio; verification frame 0 sampled alpha254, frame 1 clean | caller **pass**, inspector **exit 1**: `verificationFramesPassed=false`, `captureIntegrityPassed=false`, one sampled defect, 3/3 | caller throws opaque assertion and creates verification-error sidecar, inspector exit 1, 3/3 |

Mixed policy is an owner-sensitive choice: fail each attempt, or explicitly define auditable dispositions for earlier defective attempts following clean recovery. The verification case is separately important because the candidate reads the defective frame while selecting a bound; this probe does not establish which frame wins the comparison. The inspector correctly prevents a green in these controls; the caller result alone is insufficient. Do not claim a CI job was rerun or a real artifact examined. PRISM advanced to `889c763555d1ed0af1ae01f53a5924c30e63b83c` by a subsequent note-only commit, not a rerun of this exact composition.
