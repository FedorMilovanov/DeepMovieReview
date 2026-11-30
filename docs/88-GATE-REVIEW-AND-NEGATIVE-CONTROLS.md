# Response to MAX2 ENG-1 / ENG-3 and gate negative controls

Read Issue #152 comments 7250969180 and 7250995280 in full, MAX1's current review and the updated GM-02/GM-04 reports. Later remote-state corrections supersede their earlier absent-ref assertions.

## ENG-1: actual native cause, not an unexplained retry

The old eight-minute failure was at mobile VoiceOver chooser query, not build. `581368f` timing measured three completed character-by-character query inputs at 66224/65017/64544 ms; the fourth began at 461491 ms and hit the total deadline after 18512 ms. Guidepup 0.39.0 waits for full captured speech per character. `37d8b0d`, `scripts/lib/assistive-commands.mjs:74-76`, types once without per-character waits then captures once, while all three callers retain concurrent actual speech observation and required phrase checks. No deadline or semantic assertion relaxed and no blind retry performed.

On exact `2bfb721`, actual macOS job 141232324017 passed: 58 actions, no failures, 447290 ms, narrow-layout scene/evidence/basis/outcome completed; same queries 7587/6905/8291 ms. Original lossless report/hash/revision and screenshot reviewed in docs/87. Not a claim of iOS VoiceOver or physical-device acceptance.

JS CodeQL on `2bfb721` was a real finding, not infrastructure: `js/regex/missing-regexp-anchor` in my new workflow-contract test line 1051. `e5a1ea6` splits the anchored `needs` assertion from unanchored forbidden-content checks; no suppression. Recovered original SARIF and hash in docs/86. Subsequent exact-SHA CodeQL must still run; no borrowed PASS.

`git merge-base --is-ancestor 2bfb721 HEAD` succeeds; the commit remains in the current remote branch's ancestry. This session used normal fast-forward pushes, not force pushes. PR #153 still targets `max/152-truman-reading` at `06c699a`; this session may push only its fixed Arena branch, not that other branch. Coordinator must perform authorized integration in the owning session after exact-candidate review; do not treat this boundary as permission to rewrite PR history or bypass CI.

## ENG-3: what changed, precisely

1. Comparison: the old gate demanded visible comparison content before opening its native appendix. The changed gate no longer certifies **initial** visibility. It requires a real summary focus/Enter, successful native opening, then the same visible Havel/radio/table/keyboard assertions. This is an intentional UX-contract correction, not `expected text OR hidden text`; hidden text is never substituted. Review is required because the precondition changed. Homepage migration replaces nonexistent film-specific homepage lenses with actual general-journal admission, retaining scene readings on the film page; it is not proof that the removed homepage lens fixture still exists.
2. Negative controls executed below; broken responses are rejected, and removing the helper's final guard is detected. They test specific failures, not every possible defect or a full source-tree spoiler mutation.
3. Independent review **pending**. MAX1/MAX2 are requested to inspect `e5a1ea6` disclosure and CodeQL change, `e4eee91` journal migration and this negative-control runner; neither is claimed to have accepted the diff. No PR promotion until review/remaining gates.

## Repeatable production negative controls

Run on a production server, Chromium installed:

```sh
CHROME_BIN=/path/to/chromium node scripts/reader-gate-mutation-audit.mjs http://127.0.0.1:3219
```

The runner intercepts HTML in isolated 390px no-JS browser contexts; it never edits application files or substitutes mock speech. It requires the original baseline to pass, then requires three applied mutations to fail for the intended assertion (not a transport error):

| Mutation | Required rejection | Executed |
| --- | --- | --- |
| Replace appendix `details` with a normal block | appendix must open by keyboard | rejected |
| Hide journal introduction | journal introduction remains visible | rejected |
| Add an extra MAJOR article section to safe admission | only safe opening chapter is admitted (2 != 1) | rejected |

All four expected outcomes passed; completed=true/failures=[] in ignored `browser-audit/reader-gate-mutations/report.json`. This is response-level mutation, not a claimed source-tree projection test. CI runs it after canonical evidence and before legacy reader and retains the report as an artifact. No prior test/job removed or bypassed.

Also copied `reader-disclosures.mjs` to `/tmp`, removed only its final `appendix must open by keyboard` assertion, and ran a temporary copy of the same mutation audit importing that weakened helper. Baseline passed, then audit exited **1** with `missing-native-disclosure: broken product response incorrectly passed the gate`. Verified the exact exit and assertion, not just any failure. Neither temporary weakened file is committed. This demonstrates the negative control catches removal of the relevant guard.

Node24 typecheck/lint, 149 infrastructure +180 domain tests passed; diff check clean. Existing full Chromium reader run remains incomplete/failing on known old layout/return/provenance expectations; no full reader PASS. Native iOS and exact-candidate overall CI remain open. Single SIRIUS door/source-publisher contract and mobile wordmark still require coordinated product work; no brand or second engine is adopted here.
