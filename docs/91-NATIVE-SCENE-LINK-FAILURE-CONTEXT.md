# 93566ac: native failures, preserved assertions and read-only context

Read MAX2 synchronization audit7252517596 and GM replies7252337830/7252375315. Published specific header merge ownership, reading-time negative-control preservation and exact new failures in Issue152 comment7252538454. No brand, alternate entry, evidence recalculation or other branch integrated.

## Exact hosted run46236858821

Three failures, not the preceding run's two:

- app-shell141264696214: completed Chromium reader44/93PASS,49FAIL. Both slow client navigation modes now PASS in hosted CI. Earlier93566ac product fix therefore removes exactly2failures; remaining tests still red, not waived.
- Native iOS141264696193: failed **before W3C session / before site navigation**, phase `enabling Simulator Safari Remote Automation`. `simctl spawn <udid> defaults read com.apple.mobilesafari RemoteAutomationEnabled` timed out in simulator-automation.mjs:8/11/19, CI120000ms unchanged. Bootlog finished7m55s, with long DataMigration. Host ps diagnostics also timed out. This is not b936801's /making screenshot failure. Gesture publication141268100814 says not started; it is not a completed failed gesture assertion or XCTest build timeout on this revision.
- Actual AT(macOS)141264696150: `assistive-audit.mjs:446`, `mobile evidence link in scene`. Expected actual spoken day10909 and link role; actual **Link not found**. Preceding speech identifies table, row3/day10909, collapsed summary, then opening summary. Read-only existing sceneSupport boolean was true (otherwise assertion443 would have failed). No evidence yet whether link exposure, AT cursor scope or another condition caused failure. Historic2bfb721 PASS cannot close this current red.

Lossless exact-revision originals recovered with scripts/read-a11y-evidence.mjs, provenance/hash/chunks verified:

- VoiceOver141266653400 → ignored `.local/comment-review/voiceover-93566ac.json`;
- iOS141267651028 → ignored `.local/comment-review/ios-93566ac.json`;
- gesture141268100814 → ignored `.local/comment-review/gesture-93566ac.json`.

## Change: failure-only read-only scene context

Adds closed Safari probe backed by a self-contained sceneSupportSnapshot function. Only **after the original mobile link assertion fails**, collect scene disclosure presence/open/rect, summary, total links, and up to12link names/hrefs/rects/client-rect counts. Names/hrefs are bounded; no arbitrary caller script enters the closed probe. A diagnostic read failure is recorded without masking/replacing the original failure.

Does NOT focus, scroll, open details, move the native cursor, replay input, accept a DOM link instead of spoken evidence, change the regex, increase budgets or turn the failed job green. These values cannot prove VoiceOver accessibility. Their purpose is distinguishing missing/hidden product links from native navigation-context problems on the next exact hosted receipt. The failure remains mandatory and nonzero.

## Executed validation

- Pure tests: absent/closed/open states,15links→12bounded samples, long-string caps, zero-client-rect hidden link, native probe serialization equivalence, failure-only integration and preserved native assertion.
- Production Chromium320px live check: user-style opening of appendix and scene details, same serialized read-only probe returns open=true and6links with nonzero width/client rects. **Not a native Safari/VoiceOver PASS.** Existing production runtime unchanged by this diagnostic-only change.
- Node24 typecheck/lintPASS;151infra+180domain testsPASS, diffcheckclean. First all-tests attempt lacked ffmpeg on PATH (ENOENT); corrected to existing `/tmp/dmr-media-bin` and reran full tests successfully. No test suppression/dependency installation.

No local macOS/iOS execution is available on this Linux host. New hosted run required for native behavior. Full reader/native jobs remain open; PR153 not promoted. Requested independent review of earlier gate migrations remains pending, not self-certified.
