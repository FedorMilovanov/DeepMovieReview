# VoiceOver chooser query capture overhead

## Observed mechanism and recovered native timing

Inspected the locked Guidepup 0.39.0 implementation in `lib/macOS/VoiceOver/VoiceOverKeyboard.js` and `VoiceOverClient.js`. `type(text, options)` iterates over characters and awaits `enqueueAndTap` for each character. With `capture: "all"`, every character is followed by item-text and stable-phrase polling. The local harness typed the eleven-character `web content` chooser query this way at three call sites (one reused for document positioning).

Hosted `581368f` then failed at the same eight-minute mobile query deadline. Recovered publication check 141230258997 through the verified Checks bridge; SHA-256 `3047d84998b6c13ef3be66e312a6b5514c07418b4d48ec0511c31b09445ad2f6`, revision `581368fbfdd9f0d456a0b18a1a17365e1cf1221d`. Publication success is transport only. Raw recovery remains ignored at `.local/comment-review/voiceover-581368f.json`.

Measured completed query actions:

| Query | Duration |
| --- | ---: |
| Initial web content | 66,224 ms |
| Measurement table web content | 65,017 ms |
| Corrections table web content | 64,544 ms |
| Total three completed queries | 195,785 ms |

The mobile query began at 461,491 ms and the scenario terminated at 480,003 ms (18,512 ms into that query). Thus repeated full-query input consumes a substantial measured fraction of the budget; the mobile query is not independently shown to hang. Guidepup's full-phrase polling includes speech-length-based delays; simply increasing a caller timeout is not a justified repair.

Warmup now records genuine `Welcome to macOS. VoiceOver is on.` (plus six retained initial read errors), so the absent-value preflight repair did not eliminate the later timeout. Forty-one completed actions still establish partial desktop evidence only. The proposed batching improvement remains natively unvalidated.

## Focused harness change

`typeVoiceOverQuery` types the query exactly once with per-character capture disabled, then performs one public Guidepup full capture after the complete query. It does not nest a queued type call inside a queued capture, which would deadlock the serial Guidepup queue.

All three native chooser query actions use the helper **with concurrent native last-phrase observation**. They still require actual `/web content/i` speech. The following Enter action, web-area entry, focus checks, named table/role/row/disclosure assertions and eight-minute scenario deadline are unchanged. No DOM text is substituted for speech. Neither typing nor capture errors are swallowed or retried.

## Validation and limits

- Regression initially failed because the helper did not exist; afterward passes exact-once typing, unchanged caller options, one post-query full capture, error propagation and no capture/replay after a typing failure.
- The regression checks all three scenario call sites retain concurrent observation and required speech matching; no direct old `reader.type("web content", ...)` remains.
- Node24 typecheck/lint, **146 infrastructure and 180 domain tests passed**. The additional call-site assertions also passed in a targeted rerun.
- This Linux sandbox cannot execute actual macOS VoiceOver. No native PASS or measured speedup is claimed. Hosted validation is required after pushing the next candidate.
- Optional actionlint binary retrieval failed on the restricted release-assets host; no actionlint PASS claimed. The preceding independent-job change has YAML parsing and workflow contract coverage.

## Sequencing

Keep this work on the current branch only. The independent axe gate is already local commit `e633381`; remote `581368f` run 46224812029 is still executing while this change is prepared. Do not repeatedly cancel active native evidence with new pushes. The macOS job outcome and timing are now recorded above, but app-shell/native iOS/other jobs remain active. Preserve their evidence too before submitting the new candidate for exact-SHA CI; no PR promotion based on partial or historical results.
