# Exact reconciled head `6526f11` — independent focused screen

**Decision: HOLD, not a release or merge approval.** PR #160 / canonical ref read back as `6526f11db8fbbffee32853c97d9093eb64c0c360`, exact parents #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` and main `6edf0d4a2052202238e9779010a1452893c24b39`. MAX reported the authorized canonical handoff in [#7510132710](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7510132710). I missed that earlier and corrected my mistaken implication that no reconciled SHA existed in [#7520862603](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7520862603). The MAX personal audit ref and this canonical tree are distinct.

## Locked install, test, security controls

Exact source archive; Node 24.23.0 / npm 11.21.3; Linux x64; policy unchanged (`engine-strict=true`, `strict-allow-scripts=true`, manifest denies esbuild and ffmpeg-static). Actual clean `npm ci` exit 0, 325 packages; `npm install-scripts ls --json` reports no unreviewed scripts; `npm audit --audit-level=moderate` reports zero vulnerabilities. Test runner with git metadata pointing to the exact object and ffmpeg 7.0.2 / ffprobe N-66595: full `npm test` **172/172 + 269/269**, typecheck 0, lint 0 warnings/errors, build passes in both flag modes. Prior archive-only attempt lacked Git metadata; another attempt used an obsolete 2018 ffmpeg and failed the frame-timestamp assertion. Both were discarded as harness/toolchain confounders, not product failures; recorded final run uses the above tools and exact source. This does not establish all host or lifecycle environments.

Security/guard: exact tree's workflow-security and Gitleaks reporter tests **11/11**. Independently run exact libc and security guard against scratch copies: intact libc 3/3 and security 8/8 pass; deleting the single `@next/swc-linux-x64-gnu` `libc` entry causes exit 1 and names it; changing the single allowlist `condition` from `AND` to `OR` causes security test exit 1. These are guard sensitivity controls, not a real Gitleaks execution or proof of an actual lock defect. Direct `esbuild=0.25.10` and explicit deny are retained. See [mutation harness](../harness/probes/reconcile-security-lock-mutations.py) and raw `guard-mutations.json`.

Hosted readback on **this exact SHA**: app-shell and three rendered contrast jobs success; **Gitleaks full-history failure** with one bounded annotation (`generic-api-key`, historical `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md:35`, commit `04320a223ef2`); **Native iOS Safari failure**, annotation `AggregateError: Fresh Simulator test and cleanup both failed`. The earlier and newer related #172 failures are different runs, not a diagnosis for this failure. Successful evidence-transport checks do not turn it into native success. Actual report's matched field and full iOS artifact were not inspected here; hosted job log download was unavailable. No blanket allowlist, inferred secret, native cause or pass.

## Preview runtime — independent production HTTP 2×2

Two independently built flag configurations and two starts each, exact SHA, same `DMR_SITE_URL=https://deepwaters.example.test`, indexing enabled. [Probe](../harness/probes/reconcile-preview-6526-independent.mjs), four JSONL logs in `baseline/max-6526-reconcile/`; HTML stripped of scripts and Flight separately inspected for synthetic draft title/slug.

| build / runtime | `/` draft markup + Flight | `/films` draft markup + Flight | direct draft |
|---|---|---|---|
| ON / OFF | **present** | absent | 404 |
| ON / ON | present | present | 200 |
| OFF / OFF | absent | absent | 404 |
| OFF / ON | **absent** | present | 200 |

Published film returns 200 throughout. Here main #173's `/films` is runtime dynamic; homepage remains static. ON-build/OFF-runtime homepage leak and reverse mismatch are independently reproduced on the actual reconciled head. Chosen draft `/making` is 404 in all four combinations because it has no registered dossier: not evidence of a reverse-gate failure.

Exact MAX audit v2 `6dbc11b` run separately: ON-build/OFF-runtime **FAIL**, names homepage title and slug; ON/ON and OFF/OFF **PASS**, as expected. **OFF-build/ON-runtime also PASS despite the homepage missing its draft**, because audit ON inventory requires only published anchor on `/` and checks draft visibility on `/films` and draft routes. The script's positive result is thus not a 2×2 or homepage-on proof; this is a documented coverage boundary, not a claim that its stated route contract failed. No deployed site, CDN cache, cost or visual acceptance is inferred.

## PULSE baseline on the actual tree

On preview-build/ON-runtime, Chromium 153 headless, 3 fresh contexts each, emulated `navigator.connection` only: normal loads hero/reel and hovered emblem; `saveData=true` still requests three hero/reel MP4s in **3/3**, while emblem hover correctly requests none; reduced-motion requests no MP4s in 3/3. Three poster images loaded in each context. This confirms current-head baseline, not an integrated PULSE patch or physical-network result. The owner has supplied a three-patch transplant for `6526f11`; repeat revocation/default/poster/re-hover/reduced-motion on the actual later head after integration.

## Evidence and boundary

Raw logs and annotations: `baseline/max-6526-reconcile/`. Probe results assert the observed bad baseline deliberately; a harness exit 0 is **not** a product pass. Test inventory, other product domains, full cross-browser/AT/native, simultaneous DIVE writes, PULSE fixes and the security workflow execution are not independently certified. Re-run on the final exact canonical SHA after the sole integrator applies accepted packages. No foreign-ref edits, merge or deployment.
