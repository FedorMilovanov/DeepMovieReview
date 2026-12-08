# Independent acceptance · PULSE Save-Data portable series

## Decision

The series has a **real, independently reproduced static Save-Data benefit** and preserves the sampled normal-mode controls, but its live revocation claim is incomplete for a previously activated header emblem. Ask PULSE to address this specific case and supply a regression control; no need to block unrelated ready integrations. No wholesale #174 merge and no claim of physical device, Safari, carrier, full CI or release acceptance.

## Provenance and portability

Exact #160 base `34daf42a174e0e5bccaf9e90be41262a026207b6`; PULSE published head `801294cf649eec9683f34f88f60cf91ad31081ce`. Exact [0001](../baseline/pulse-801-independent/0001.patch) SHA256 `35050fe93815f5f3ce45a55a64dd9e0d327d360b76c10b811d69a5030b219569`, [0002](../baseline/pulse-801-independent/0002.patch) SHA256 `e0d572e879fa190e9eb7dce23c2a23cd172117f30dc940c5ecdfc847a964acfd`; `git apply --check` and application of both on a clean 34daf42 archive succeeded. 0001 changes six product paths plus one TS test; 0002 extends existing browser audit. No product changes were made in #160.

At readback main is `6edf0d4a2052202238e9779010a1452893c24b39`, containing merged #173, **not** the old integration base. After deepening the shallow checkout sufficiently to recover common ancestor `4fc661bfb564318bee37c0df771a5e32c9069dd6`, a local read-only `git merge-tree --write-tree` of exact #160 and main reports four conflicts: `.github/workflows/secret-scan.yml`, `.gitleaks.toml`, `tests/lint-toolchain.test.mjs`, `tests/workflow-security-contract.test.mjs`. `tests/regression.test.ts` auto-merges; it is the sole path shared between the PULSE series and `4fc661b..6edf0d4a`. Both patches `git apply --check` on the *provisional conflict-containing* merge tree, but this is not proof of an acceptable resolved tree or an integration. Existing integration owner must reconcile main and security conflicts without dropping protections, then recheck the series on the resulting exact head. [Merge output and patch checks](../baseline/pulse-801-independent/).

## Independent browser A/B

Node 24.23.0, Playwright 1.64.1, headless Chromium 158.0.8127.0/Linux; production `next build` and `next start` with preview and indexing enabled. #160 build ID `1s363ic1Ku97jEjv8xKf7`; #160+series build ID `VYYQ4Rd7dWpcHWxA4eRuB`. Separate clean npm installs, builds ran concurrently. Injected `navigator.connection` before navigation; 1280×800; fresh context ×3 per scenario/tree; local HTTP, real pointer hover and reel scroll. Probe captures all `.mp4` requests, not mobile-network billing; no page errors. [Probe](../harness/probes/pulse-save-data-independent.mjs), [full JSON/logs](../baseline/pulse-801-independent/). All reported counts are per context.

| Scenario | #160 | #160 + 0001/0002 |
|---|---|---|
| Normal 4g, reel in view + header hovered | 4 media requests, hero on, 4 reel elements have src | same, 3/3 each |
| initial saveData=true, reel + header hovered | 3 media requests, hero on, 4 reel sources | **0 media requests**, hero off, 0 reel/header sources, 3/3 |
| initial slow-2g, reel in view | 3 media requests, hero on | **0 requests**, hero off, 3/3 |
| reduced motion or Lite | 0 requests each | 0 requests each, 3/3 |
| normal → saveData=true → normal, reel in view | old does not react | hero/reel sources removed on saver and reattached on restore, 3/3 |

The static-saver scenarios verify at least one loaded poster (not a visual design judgment). Compiled regression suite #160 **265/265**, +series **266/266**; style-contract **104/104** on each. These are independent focused tests, not the author's reported full 569-check browser-audit run, which was not rerun.

## Specific remaining defect: live header revocation

Source `site-header.tsx`: after `ambientMedia` is revoked the effect increments the generation and calls only `video.pause()`, leaving the earlier hover's `src`. To test the material risk rather than infer traffic from DOM, start normal, wait for hero readiness, throttle via CDP to 12,000 bytes/s, hover `.brand` using Playwright (starts `/art/caustics-hover.mp4`), then set `saveData=true` and dispatch connection `change` while response is in flight. Separate event trace uses CDP request ID; Node receive timestamps distinguish activity after toggle. On unmodified #160+series, emblem is paused but **still has src** after 700ms, and CDP delivered **45,221 data bytes after toggle**, completed the same pre-existing emblem request, 3/3. Repeated after rebuilding the unchanged series (build ID `XoavfCw63f8n8kxHWU5x3`), same 3/3. The earlier 34daf42 baseline also continues receiving and does not pause (pre-existing behavior); the issue is an incomplete promised live-stop improvement, not a newly introduced regression. There was **no new request after the toggle** in this experiment: this is continued transfer on an already-started request, not violation of the static initial Save-Data zero-request result.

Sensitivity control only: in scratch, on revocation also remove `src`, `load()`, and clear emblem-playing state; rebuilt `-0zT2yU66CTBUPh9fqrdd`, identical throttle/hover/toggle: source absent and **0 post-toggle CDP data bytes**, 3/3. This mutation is not proposed as production-ready: owner must test resume/re-hover, asynchronous play/error and unmount races, visual idle state, and other mode transitions. CDP payload data are not physical carrier byte accounting; synthetic emulation does not guarantee immediate cancellation on every browser. Raw timing and mutation patch are retained. The supplied 0002 initial-saver scenario never hovers emblem before toggling, and therefore does not cover this case.

Reproduce with two separately installed/built/served exact archives, then set `PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs CHROME_BIN=/path/to/chromium BASE_URL=http://127.0.0.1:<baseline> PATCHED_URL=http://127.0.0.1:<series> OUTPUT_FILE=/tmp/result.json node harness/probes/pulse-save-data-independent.mjs` from the acceptance directory. The executable assertions cover the observed original behavior; use `ONLY_PATCHED=1 SCENARIOS=hover-toggle EXPECT_DETACHED=1` for the isolated scratch mutation. No gate threshold changed.
