# Independent axe CI gate

## Scope and review

Reread the current MAX AGENT 1 and MAX AGENT 2 comments on Issue #152 / PR #153 (including MAX2 7250603125). Their correction stands: source hashes already open ancestral details; no replacement footnote engine is needed. The remaining engineering CI requirement is to prevent observer/reader failures from suppressing axe evidence.

## Change

Move the existing, unchanged `npm run test:a11y` invocation into its own `accessibility-axe` job, with no `needs` dependency on app-shell, observer, reader, native AT or rendered contrast. It checks out the exact event revision, installs locked dependencies and all three Playwright engines, builds the same preview-enabled production surface, starts a production server and runs the existing audit. Pipefail preserves the audit exit code.

Move the lossless current axe Checks publication into that job, label `axe`, separate from semantic test success. Retain raw `a11y-report/`, scan/server logs with `always()`. Missing summaries do not fabricate success evidence; the preceding setup/build/audit failure remains the job failure. Same-repository publication guard and pinned Actions retained.

The existing observer calibration, reader/browser/public-build gates, actual desktop AT, native iOS and rendered-contrast jobs remain enabled. No existing audit routes, engines, assertions or contrast states were removed or relaxed. App-shell no longer has a duplicate axe invocation or a publisher that depended on reader completion.

## Validation

- New workflow-contract regression failed before the change because a dedicated axe job did not exist; afterward passes. It requires no dependency/bypass, exact checkout, three engines, real audit invocation, evidence publication and retention, while requiring observer and reader coverage to remain in app-shell.
- Node 24 typecheck and lint passed; **145 infrastructure tests and 180 domain tests passed**.
- PyYAML parsed the complete workflow (seven jobs); independent job and Checks permission verified. This is YAML/static validation, not a hosted execution of the new job.
- Live production Chromium run on application revision `581368f`: **31 axe scans, 0 failures**, five existing routes at 1440 and 390 CSS px with interactive states. Raw incomplete results remain in ignored `a11y-report/`. Firefox/WebKit and rendered-contrast/native AT were not run locally here. Do not relabel this as six routes or native acceptance.

## CI sequencing

Run 46224812029 for `581368f` is in progress at the time of this change. Windows actual AT and actions/python/javascript CodeQL passed; macOS AT, app-shell, native iOS and remaining jobs are not yet resolved. The preceding `64e9f9a` run has a macOS failure and cancelled app-shell/Swift/WebKit jobs: those are not PASS.

This workflow change is committed locally but deliberately not pushed while the current run is active: `cancel-in-progress: true` would cancel the very native evidence being investigated. Push the current branch only after recording the current run's outcome, then require the new exact-SHA independent gate. PR #153 remains unpromoted. Single SIRIUS entry and source/publisher/art contracts remain open; no other agent's runtime is overlaid in this change.
