# Reader comparison disclosure: targeted audit repair

## Scope

Rechecked current review comments and actual canonical reader source. docs/80 already distinguishes obsolete legacy layout assumptions from product requirements. This change addresses only one demonstrated mismatch: comparison is intentionally inside the native, initially collapsed `.filmReadingAppendix`. A visible-text or radio assertion before user disclosure is not a valid absence test.

Do not classify every reader failure as drift. The former homepage/lens fixtures, spoiler-bar ordering, unified return path, sticky navigation, typography and full-reader journey still require explicit migration/acceptance. They are not deleted or skipped here. No runtime, content, artwork or consent projection changed.

## Change

Add a small `openReaderAppendix(page)` audit helper: require exactly one native appendix; if closed, focus its direct summary and press Enter; require it to actually be open. An already-open appendix must stay open. No DOM open mutation or hidden `textContent` substitution.

Use it before existing no-JS/scripts-blocked comparison visible-text checks and before hydrated comparison radio visibility/interaction. Preserve all prior Havel, control, table, keyboard and spoiler assertions. All other full-reader cases remain enabled and may still fail.

## Executed evidence

- Helper regression covers keyboard path, already-open idempotence, failed keyboard opening and missing appendix; red before helper implementation, green afterward.
- Production Chromium probe: **21 PASS**, seven widths (320/390/430/768/1280/1440/1920) × no-JS/scripts-blocked/hydrated. At each, comparison starts hidden, opens through summary keyboard input and exposes Havel; no-JS and blocked cases retain six disabled radio controls, blocked mode proves script requests aborted; hydrated changes second character to Christof and requires the actual status update. No runtime errors or page-width overflow. Report completed=true, failures=[] in ignored `browser-audit/reader-disclosure/report.json`.
- Directly reviewed `comparison-390.png`: narrow paired comparison cards and complete research text present, no claim of a full visual/native audit.
- Node24 typecheck/lint, **148 infrastructure +180 domain tests passed**. Lint/tests repeated after CodeQL correction below.
- Full legacy reader suite, Firefox/WebKit and native AT were not executed locally in this change. This is not a full reader PASS. Application production build is unchanged from preceding application candidate; audit/helper/test files only.

## Exact-candidate CI and own CodeQL repair

On `2bfb721`, run 46226175196, **Accessibility axe (three engines) job 141232324296 passed** independently. macOS/iOS/app-shell and other checks were unresolved at this observation. Windows actual AT and actions/python CodeQL passed; javascript CodeQL failed, so overall CI is not green.

Recovered the lossless security evidence from check 141232625571 with revision/hash verification (SHA-256 `1bff3c6ce8fb6c0fc59e4bae60aa03d4bd4c013d8274623e49be9fcdc1e158ff`). Decoded original SARIF: one `js/regex/missing-regexp-anchor` finding in my new workflow-contract test, `tests/style-contract.test.mjs:1051`, where `^    needs:` was alternated with unanchored forbidden command strings. Separate the anchored dependency assertion from the other forbidden-content assertion, keeping both requirements explicit. No suppression, suite narrowing or gate relaxation. Hosted CodeQL rerun is still required; do not claim it passed locally.

Same-branch CI queue policy now permits submitting this next candidate without cancelling the active run. PR #153 remains unpromoted. Native VoiceOver batching and iOS baseline diagnostics still require hosted evidence; no result from another SHA is borrowed.
