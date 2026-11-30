# Exact-candidate native AT and cold-anchor triage

## Review intake

Reread Issue #152, including MAX AGENT 2 comment 7250603125. It recognizes the Back/artifact integration on `64e9f9a`, requires green exact-tree CI before PR promotion, and keeps single SIRIUS entrance and publisher/source contracts open. No promotion of PR #153 is justified by this report. GM-04 `ff82c8a` was inspected, not merged: its session spoiler-return behavior now preserves NONE/MINOR unless explicitly unlocked; a second session engine and timer-based hash correction are not adopted.

## Hosted run 46223939211, revision 64e9f9a

At this report's observation point:

- Production investigation/acts/canonical evidence step passed. App-shell's subsequent legacy browser block is still running; do not call app-shell green.
- Actual AT (macos-15), job 141224637902, **failed** at the unchanged eight-minute scenario deadline, phase `mobile VoiceOver web content selection`.
- Actual AT (windows-2022), Full CodeQL actions/python/javascript and rendered contrast Chromium/Firefox passed.
- Native iOS Safari, Swift CodeQL and WebKit contrast are still running. This is not overall green CI.

Actions artifact downloads failed with EOF in this environment. Recovered the native report through the existing read-only Checks bridge from publication check 141226709557. Verified revision and SHA-256 `d97d2118e4320c1f07cbbe401b0bbbc9ddc1d5ab7af6212895f0b9ea949d333f` (106 chunks, 316143 bytes). The publication check's success means transport succeeded, **not** that the AT scenario passed. Recovered files remain ignored in `.local/comment-review/`.

The recovered evidence records 41 actions, including actual desktop heading and named measurement/corrections table speech, native 200% zoom and 320 CSS px route reflow. It does not record completion of mobile table selection. Partial desktop evidence cannot close native mobile acceptance. No direct native-device observation was possible here.

## Concrete preflight defect: red → green

`warmVoiceOver` accepted AppleScript's literal `missing value` as usable service speech. The recovered preflight receipt contains that value and five AppleScript read errors. This is a real helper defect; there is **no established causal connection** to the much later mobile timeout.

Extended the injected-clock/unit test with empty speech, literal `missing value`, whitespace/case variants, a later genuine phrase and an all-missing deadline failure. Before the implementation change it failed with actual `missing value` instead of `Real desktop speech`. Afterward it passed. The helper now requires nonempty speech that is not the missing-value sentinel.

Added scenario elapsed time, current action/start offset, and completed action durations to native evidence. At deadline the report can now distinguish where the time was spent, rather than relying on phase names alone. No timeout, capture mode, speech expectation or semantic assertion was relaxed. Native execution of these instrumentation changes still requires a new hosted candidate run.

## Cold-font deep-link regression

A preliminary nine-sample probe once found the desktop camera paragraph above the viewport. This was not reliably reproduced. The formal seven-viewport regression delays actual WOFF2 requests by 700 ms, opens FULL directly at `#truman-article-camera-film`, waits for fonts and two animation frames, and checks the landing against computed scroll margin plus document scroll padding within 3 px. It also asserts at least one font request was delayed.

All seven cases passed without any runtime scroll correction. The production canonical runner now totals **84 passing cases** (previous 77 plus seven cold-anchor cases), completed=true, errors=[]. This establishes regression coverage, not a claim that an intermittent product defect was fixed or that all anchors/native browsers were tested.

## Local gates and remaining work

Node 24: typecheck, lint, 144 infrastructure tests and 180 domain tests passed after helper/instrumentation changes; `git diff --check` passed. Production reader coverage ran against the unchanged application build; only audit/helper/test/documentation files changed here.

Still open: full exact-revision CI completion, native mobile VoiceOver timeout attribution, native iOS acceptance, observer/a11y job separation, SUPER's single-door/first-chapter/brand decision, and ARCHITECT's genuine source-to-publisher mapping. No invented bibliography links, no second quest engine and no unapproved emblem were introduced.
