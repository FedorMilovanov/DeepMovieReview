# PULSE — contrast mask transition candidate

Base: PR #184 `a807a7b57e89be511429447e8c8ca27d42181e53`, main `3fe10a77`. Portable patch `0001-harness-svg-transition-a807a7b.patch` (SHA-256 `86938e277441cc7ca508ffd73ccce96ef1aec7c33748f9677f8c9031bc1da4e2`). Changes only `scripts/lib/rendered-contrast.mjs` and `scripts/lib/contrast-calibration.mjs`; no product CSS or application semantics changed.

## Mechanism and limits

The mask temporarily saves inline `transition-property` and its priority, disables transitions on masked foreground/decorations, forces a style/layout flush, then applies the foreground mask. Restoration restores foreground paint under the override, flushes, then restores the prior inline transition declaration/priority. This prevents the mask from itself triggering the 550ms fill transition and avoids a transition from transparent during restore. Existing checks still reject foreground not removed and low contrast; no waiver or threshold change. Disabling transitions can interrupt an unrelated transition already in flight on a masked element; exact phase continuity of previously running transitions is **not verified**, and this is not a general-purpose animation-preservation claim. Use only in the audit's isolated browser page. CSS animations and other engines need separate verification.

## Measured

- Dedicated Chromium 158, production-like SVG fill `.55s ease`, `.30s` delay: on the unmodified harness, high and low fixtures both fail as `Text mask did not remove foreground` (`alpha=255` after two frames). With candidate, high contrast **PASS**, minimum 10.064; low contrast **FAIL**, minimum 1.798, no missing range or mask-validation failure. Hence low contrast does not become a fabricated PASS.
- Full `calibrateRenderedContrast` Chromium 158: **PASS**, including new high/low SVG transition fixtures. Those fixtures assert restored inline priority, computed fill/transition, and that a later fill change creates a transition.
- `node --test tests/style-contract.test.mjs`: 104/104; ESLint on two changed files: 0; `next build`: exit 0.
- Full `A11Y_BROWSERS=chromium node scripts/run-contrast-audit.mjs`, exact #184 + candidate, indexing enabled: **28 axe scans / 21 rendered assessments / 3 failures** (see `chromium-product.log`). `/` at 1440 and 390 has one missing owner each; `/films/the-truman-show?spoilers=full` at 390 stops on pre-existing hidden `.readingOutlineWord`. No `Text mask did not remove foreground` ranges reported. This is NOT a green full gate; the two product issues are separate ASTRO-owned work. Candidate does not include earlier 0003/0004 or alter the carousel/status.
- Local runtime Node 22.22.3 / Chromium 158, Linux sandbox. Firefox, WebKit, iOS/native, exact-head CI and ongoing-transition phase continuity **NOT VERIFIED**. No keyboard revalidation of LOGOS W13-g here.
