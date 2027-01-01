> **Архив MOVIE.** Решения и поручения ниже относятся к указанной ревизии. Перепроверь применимость конкретной находки на текущем коде. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# 78 — Integration: main `6edf0d4a` × candidate `34daf42a` (PR #160)

**Arena ref:** `arena/26be2cde-deepmoviereview` · **Date:** 2026-12-08
**Status: PUBLISHED.** The two-parent reconcile is the canonical #160 head:
`arena/79915da1-deepmoviereview` = **`6526f11db8fbbffee32853c97d9093eb64c0c360`**
(parents `34daf42a` + `6edf0d4a`, fast-forward from `34daf42a`, remote HEAD readback
verified; `main` untouched — HOLD stands). One-writer and write binding were
confirmed before the write (ref static at `34daf42a`; dry-run showed the
fast-forward). This doc keeps the research behind the published tree.

## 1. Measured state

- `git merge-base main candidate` = `4fc661bf` (the "release(v1)" commit) — matches
  the historical base. Main = `4fc661b` + one squash commit `6edf0d4a` (PR #173).
  Candidate = `4fc661b` + **356** commits (GitHub Compare `ahead_by: 356` confirms;
  an earlier "520" figure was an artifact of a shallow clone taken before
  `git fetch --unshallow` and is withdrawn).
- GitHub reports PR #160 `CONFLICTING / dirty` at head `34daf42a`.
- Conflict set (identical for `git merge main` and for cherry-picking `6edf0d4a`):
  `.github/workflows/secret-scan.yml`, `.gitleaks.toml`, `tests/lint-toolchain.test.mjs`,
  `tests/workflow-security-contract.test.mjs`.
- Auto-merged: `package.json`, `package-lock.json`, `src/app/films/page.tsx`,
  `.github/workflows/ci.yml`, `tests/regression.test.ts`, plus main-only additions
  (`src/app/film-stills/[file]/route.ts` security headers, `src/data/site-config.ts`
  trim/normalize of `DMR_FILM_STILLS_ENABLED`, `scripts/summarize-gitleaks-report.mjs`,
  `tests/gitleaks-report.test.mjs`, the runtime opt-out CI step).
- Donor uniques not in the candidate (selective-porting surface, per the master
  matrix): PR #157 106 commits, #162 111, #172 48, #174 14.

## 2. Verified results on the published tree (`6526f11d`)

| gate | result |
| --- | --- |
| policy `npm ci` — Node 24.19.0, `engine-strict` from `.npmrc` unmodified, `allowScripts` fail-closed | pass — 325 packages; coherent lockfile: next 16.4.5, typescript-eslint 8.72.2, minimatch 11.0.10 everywhere, esbuild 0.25.10 |
| `tsc --noEmit` | pass (auto-merged `tests/regression.test.ts` compiles) |
| `npm test` (style contract + node --test inventory + domain regression, real ffmpeg/ffprobe) | **172/172 + 269/269** |
| `node --test tests/workflow-security-contract.test.mjs tests/gitleaks-report.test.mjs` | 11/11 |
| `node --test tests/lint-toolchain.test.mjs` | 9/9 |
| test inventory (every `tests/*` file × execution set) | 17/17 wired, zero orphans |
| #173 security delta (film-stills headers, site-config env parsing, films `force-dynamic`, gitleaks pipeline) | present and composed with candidate changes |

## 3. The four resolutions — union of protective properties, never "ours/theirs"

### 3.1 `.gitleaks.toml` (add/add) — take main's narrow scope + both documentations

Decision evidence: across **every remote ref** the path
`.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit.json`
is introduced by **exactly one commit, `6b48feaf`** (enumerated 2026-12-08).
Main's commit-pinned allowlist therefore covers the whole measured false-positive
surface; the candidate's broader path-regex suppresses a strictly larger set with
no measured need. Exact union content:

```toml
# Gitleaks configuration for this repository.
#
# The default rule set stays fully in force (`useDefault = true`): this file
# does not weaken the scan, it records one measured false positive and the
# evidence for calling it that.
#
# The archived capture at commit 6b48fea (lines 8 / 25 / 122 / 139) stores
# SHA-256 provenance digests of the film assets under a field literally named
# "token", so the generic-api-key rule fires on a 64-character hex checksum,
# e.g. "E8543F612DA5…B3B575;" whose sibling "anchor" field publishes exactly
# what was hashed ("ip.mkv;Matroska;13,099,008,485bytes;SHA-256"). A digest of
# published bytes is not a credential.
#
# Scope suppression to only that historical file, commit, and detector rule;
# all other commits, paths, and rules remain subject to the full-history scan.
[extend]
useDefault = true

[[allowlists]]
description = "SHA-256 provenance digest stored under a field named token, not a credential"
condition = "AND"
commits = ["6b48feafe45628957424826bc30892f76b3abfb3"]
paths = ['''^\.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit\.json$''']
targetRules = ["generic-api-key"]
```

Both contract test files accept this content unchanged (the candidate's
`occurrence-audit\.json$` assertion matches main's exact path too).

### 3.2 `.github/workflows/secret-scan.yml` (content) — pipeline union

Both sides independently fixed the same measured failure class (a red scan nobody
can read) with different pipelines. Keep **every** property:

- candidate's: `id: gitleaks`; report lands on a **host-mounted** dir
  (`-v "${RUNNER_TEMP}/gitleaks:/out"`, never the container `/tmp` — see
  `662d287..f75b2f7`); a `if: always() && steps.gitleaks.outcome == 'failure'`
  diagnostics step that still runs after a red scan; `::error title=Gitleaks`
  headline; `--config=/repo/.gitleaks.toml`; `--redact`.
- main's: `node --test tests/workflow-security-contract.test.mjs
  tests/gitleaks-report.test.mjs` in the test step; JSON report consumed by
  `node scripts/summarize-gitleaks-report.mjs "$report"` (bounded ≤40 findings,
  metadata-only sanitization, workflow-command injection neutralized — its own
  tests in `tests/gitleaks-report.test.mjs`); no `upload-artifact`.

Union shape: the scan step writes `--report-format=json --report-path=/out/gitleaks-full-history.json`
into the host mount and fails on findings (`--exit-code=2`); the failure step then
runs the summarize script and emits the `::error title=Gitleaks` headline
(exit 1). No `rm` of the report before the failure step. This satisfies both
contract sets except three textual assertions that must be unified to the chosen
implementation (see 3.4).

### 3.3 `tests/lint-toolchain.test.mjs` (content) — candidate's structure + main's bump

- **Take candidate's** dynamic pin (`const pin = manifest.overrides.minimatch`) —
  its comment records the measured failure of literal version copies going stale —
  and candidate's minimatch probe, which carries a **positive control** the main
  variant lacks: `assert.deepEqual(bounded, [4, 8], "short patterns must still
  expand")` plus the exact refusal `RangeError: optimizationLevel 2: too many
  patterns from '**/..'`. Main's probe would pass a "refuses everything" minimatch.
- **Take main's** `8.72.1 → 8.72.2` in the `reviewed` map
  (`node_modules/@typescript-eslint/typescript-estree`). Anything else here from
  main is weaker and should not be taken.

### 3.4 `tests/workflow-security-contract.test.mjs` (content) — property union

Keep both test sets; unify only these assertions to the 3.2 implementation:

- `--config=` → `assert.match(workflow, /--config=\/repo\/\.gitleaks\.toml/)`;
- host mount → `assert.match(workflow, /-v "\$\{RUNNER_TEMP\}\/gitleaks:\/out"/)` and
  `assert.match(workflow, /--report-path=\/out\/gitleaks-full-history\.json/)`;
- keep `assert.doesNotMatch(workflow, /--report-path=\/tmp\//)`,
  `::error title=Gitleaks`, `--redact`, `id: gitleaks`,
  `if: always() && steps.gitleaks.outcome == 'failure'`,
  `node scripts/summarize-gitleaks-report.mjs "$report"`, `doesNotMatch upload-artifact`,
  and main's narrow-scope config assertions (`condition = "AND"`, the
  `6b48feaf…` commit pin, the exact path line, `doesNotMatch regexes|stopwords`).
- Pitfall measured during rehearsal: the paths assertion must contain exactly
  `\\.json` (one backslash in the JS string) — a doubled escape fails against a
  byte-identical TOML.

## 4. Direct integration vs selective porting (required comparison)

- **S1 — direct integration (recommended):** merge `main` into `arena/79915da1`
  (or merge the candidate into main with the same tree result), resolve the four
  conflicts per §3, run the acceptance gates once on the assembled head. One merge
  commit preserves **verifiable lineage** — the MOVIE-INTEGRATION acceptance
  criterion ("подтвердить его родство с применимым main") explicitly wants it.
  Rehearsed end-to-end here; all gates in §2 green.
- **S2 — selective rebuild from main (rejected):** replaying the candidate's 356
  commits / 290-file delta onto main re-creates the same four conflicts at every
  overlapping step plus new ones, with high risk of silent semantic loss, and
  destroys the lineage the acceptance criterion requires. Cherry-picking only
  `6edf0d4a` onto the candidate yields the same tree as S1 but rewrites the SHA of
  the security work — strictly worse than the merge for zero benefit.
- **S3 — donor porting (follow-up on top of S1, per the master matrix):** port the
  unique results of #157/#172/#174 selectively and keep #162's unique
  reproductions as discrete, reviewed commits. Measured surface: 106/111/48/14
  unique commits. This is per-commit review work, not a merge, and must not be
  conflated with the S1 reconciliation.

## 5. Open lanes after publication

1. **CI acceptance on the exact head `6526f11d`** runs via the PR #160 checks
   (locked install, typecheck, domain, lint, preview production build/smoke,
   headless-Chrome browser/accessibility audit, public rebuild, public
   access/security smoke). Local equivalents above are green; the hosted battery
   is the standing acceptance. Release HOLD stands until it completes — no merge
   to main/deploy before it.
2. **Preview runtime gate (docs/115):** the integrated tree still freezes the draft
   cover card on `/` under preview-build/runtime-opt-out (measured red on `6526f11d`
   with the witness). The verified one-line fix is held per the owner decision
   until SEXTANT's independent witness and AEGIS/AXIOM discussion; then land it
   with both controls green.
3. **S3 donor porting** (PROVENANCE's selective packages; measured surface:
   106/111/48/14 unique commits on #157/#162/#172/#174) as separate reviewed
   commits on top of `6526f11d`; FORGE's esbuild/allowScripts toolchain package
   joins the final manifest/lock/workflow reconcile. Re-run gates after each.
4. Deployment readback against the published tree remains the last lane of
   MOVIE-INTEGRATION.

## 6. Hosted acceptance on `6526f11d` — first full read (2026-12-08)

Battery on the exact published head (runs `48014034892` CI / `48014030526`
PR #160 / `48014034807` Secret scanning): **32 checks green, 3 red.**

Green: app-shell (23m, includes `npm test`), Accessibility axe (three engines),
Actual AT (windows-2022 + macos-15), Rendered contrast (chromium/firefox/webkit),
CodeQL (actions/javascript/python) + Full CodeQL ×3 + Swift CodeQL (native test
harness), Analyze (actions/javascript-typescript/python), Accessibility evidence
×13, Security evidence ×4.

Red, bounded per lane:

1. **Gitleaks full-history — measured false positive in a foreign live branch,
   candidate history clean.** The failure-driven naming step reports exactly one
   finding: `rule=generic-api-key file=docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md line=35 commit=04320a223ef2`.
   The flagged token is a single 40-hex string in prose: the git commit SHA of
   the merge `85959ef6…` ("reconcile main (#173 security) into the integration
   candidate"), cited via "GitHub ref API" in the same sentence (the section
   heading names it "AXIOM exact 85959ef"). A cited commit SHA is not a
   credential. The introducing commit `04320a223ef2` ("audit: test AXIOM
   signature and absence-basis contract gaps", 2026-12-08T06:30Z) is reachable
   from exactly one live ref: `arena/19bc778b-deepmoviereview` (PROVENANCE's
   lane). The scan surface `--all --full-history --sparse` is pinned by
   `tests/workflow-security-contract.test.mjs` and is not weakened here; the
   candidate's own 356-commit history introduces no findings (the only other
   measured FP, `occurrence-audit.json` @ `6b48feaf`, is suppressed by the
   pinned allowlist exactly as designed — measured twice in the live pipeline:
   run `48014034807` at 07:49Z and a `workflow_dispatch` control run
   `48096590780` at 15:35Z, both surface-wide (`--all`), with `6b48feaf`
   demonstrably reachable from the live ref `arena/dcd061ab` and not flagged
   while the REVIEW.md finding was named both times). Note the `\\.` byte
   convention in `paths` is load-bearing as decoded by the gitleaks v8.30.1
   config chain (a plain-RE2 reading of the raw file bytes does not match the
   path; the decoded pattern does) — any new allowlist entry must mirror the
   proven bytes exactly and be re-measured the same way, not "cleaned up".
   The red is therefore cross-branch
   coupling to a foreign live branch, not a property of `6526f11d`. Remedies
   without weakening, either suffices:
   - **PROVENANCE** (owner of the doc and the branch): shorten the SHA citation
     to 8 hex in the doc and drop `04320a223ef2` from the branch lineage
     (rewrite), after which the finding leaves every `--all` surface;
   - **AEGIS** (security policy writer): a second `[[allowlists]]` entry pinned
     by commit+path+rule in the exact byte convention of the `6b48feaf` entry,
     with the synchronized `workflow-security-contract.test.mjs` update (the
     test pins exactly one allowlist entry today). Proposed entry:
     `commits = ["04320a223ef25da48f48c3c276a0f2d3c4f948d5"]`,
     `paths = ['''^docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW\\.md$''']`,
     `targetRules = ["generic-api-key"]`, `condition = "AND"`.
   While `arena/19bc778b` carries the commit, a Gitleaks re-run is
   deterministically red and is not issued for show.

2. **Native iOS Safari — hosted-transport failure class across many trees, not
   attributed to the candidate.** The job failed in every CI run of the
   integration ref observed 2026-12-03 → 2026-12-08 (`f195391b`, `94259887`,
   `d5726fa4`, `34daf42a`, `6526f11d`) with distinct transport-class
   signatures each time: XCUITest SIGTERM timeout at
   `ios-xctest-gesture.mjs:298`, `spawnSync xcrun ETIMEDOUT` at
   `simulator-automation.mjs:8`, and `AggregateError: Fresh Simulator test and
   cleanup both failed` at `ios-fresh-simulator.mjs:71` (this run). Signature
   variance plus timeout/transport shape across five different trees, with the
   iOS script surface byte-identical to the arena parent `34daf42a` (which
   fails the same job), does not indicate candidate causation — and a red run
   alone never proves the tree clean, so nothing further is claimed. The
   workflow's own historical-transport machinery noted "No matching completed
   prior iOS transport failure found; no historical result claimed". One
   re-run of the failed job on `6526f11d` is queued as a single data point
   (job `147570332001`); lane routing for the native-transport lane is the
   owner's call.

3. **Vercel — deploy build rate limit** (check URL is the upgrade-to-pro
   rate-limit page). Not a tree defect; deployment is HOLD-gated anyway.

Flake note: `Rendered contrast (webkit)` and `Actual AT (macos-15)` failed on
some earlier runs of the same ref but are green on the acceptance run; no
action needed beyond the standing record.

## 7. Wave 3 — FORGE intake published; preview-fix shape decided; PROVENANCE held

2026-12-08 evening. Canonical `arena/79915da1-deepmoviereview` advanced one
commit by the one writer: **`12ff898ca7c15ad51c9a462c443e196c5e3e7f48`** =
`6526f11d` + FORGE portable guards (patch SHA256
`c44072de8d9364d422d37d8688399e60056589c820118e6fdaa41747c5fcfd61`, three
paths only). Local gates on the exact intake tree: policy `npm ci` 325 pkgs
(Node 24.19.0), `npm test` 174/174 + 269/269, `tsc` 0, test inventory 19/19
wired. main untouched.

Decisions and blockers recorded in the wave-3 PR comment `7523746660`:

- Preview-fix shape for this PR = AXIOM option (2) `force-dynamic` + build-time
  assertion, plus AXIOM's inventory rule (3) adopted in the witness now; option
  (1) (static published projection + client hydration) goes to the owner matrix
  as the class row, paired with PULSE's cost measurement. **Landing still held:
  SEXTANT witness ✓, AXIOM discussion ✓, AEGIS word pending** (owner rule).
- AXIOM's coverage correction accepted: 6/9 `absent` rows
  (`…/making|article`) were structurally incapable of failing (dossier guard
  precedes the flag); `absent` rows require measured `on`-side counterparts.
- PROVENANCE `6429c1d` NOT accepted: ledger suite unregistered in the patch's
  own `package.json` (SEXTANT `7522426873`), and visible figcaption scope
  (13 captions incl. "Рисунок, не кадр из фильма") needs a LOGOS/product
  decision (SEXTANT `7522650741`). Union with the FORGE test-list hunk lands at
  the final manifest/lock/workflow reconcile.
- Native iOS rerun on `6526f11d` (`147570332001`): `cancelled` at the 50m job
  cap inside the installed-simulator step (macOS arm64 capacity notice). Sixth
  attempt, five trees, zero scenario completions; transport/capacity class,
  routed to NEXUS (#166 charter) + owner. No test-level verdict claimed.
- Gitleaks FP disposition unchanged (PROVENANCE content fix preferred by AXIOM
  and MAX; allowlist fallback stays AEGIS's call).

## 8. Wave 4 — PROVENANCE 8-path intake; fix-shape decision package; AXIOM evidence policy

2026-12-08 night. Canonical advanced one commit by the one writer:
**`bc61ff3de81dbe65c07be864d83651c77eccbb9c`** = `12ff898` + PROVENANCE
`tooling-plus-ledger-no-captions.patch` (SHA256 `62a23445…`, ref `b4e51041`,
verification chain superseded `b31f45d7` → corrected `0be7b01c`). Eight paths,
caption components/style expectation deliberately excluded (LOGOS/owner
visible-prose decision pending; 11-path combined must not be stacked).
`package.json` test list hand-unioned: FORGE two + PROVENANCE three tokens.
Gates on this exact tree: `npm test` 195/195 + 269/269 (pinned ffmpeg; PROVENANCE's
192/193 was old-registry-ffmpeg bundle noise), `tsc` 0, inventory 21/21.
Registration sensitivity measured: evidence-review.ts rollback → 194/195 with the
named ledger failure; restored green.

Preview-fix decision package (wave-4 PR comment `7524652994`): PULSE measured
shape (2) at ~5× origin throughput on `/` (≈1170→≈220 RPS @20, load p50 ×6,
identical HTML). Integrator recommendation = shape (1) (static published
projection + runtime-gated draft hydration; class fix, zero production cost),
shape (2)+guard only as an explicit 5×-cost fallback. Landing waits for the
owner's matrix row + AEGIS's word (owner rule); AXIOM's inventory rule (3)
adopted in the witness regardless.

AXIOM portable status: `e974e8be` SEXTANT-screened (`521d39a`) — enum fixes the
claimed method, not its proof; `8de0d84e` (reviewer/date earnable) received.
Integrator evidence policy (owner may override): accept SEXTANT option (b)
semantics ("method claimed, evidence not verified" marking); option (a)
verifiable ref/coverage + duration checks = separate owner-matrix row. With that
semantics the `e974e8be`+`8de0d84e` pair is ready for next-wave intake as
AXIOM's unique product deltas.

Gitleaks historical finding `04320a223ef2`: PROVENANCE shortened current prose
(8-hex) but explicitly did not clear history — red persists pending AEGIS/WARDEN
historical disposition or lineage rewrite. NEXUS/owner own the iOS
transport-class lane (6th data point = 50m-cap cancel).

## 9. Wave 5 — AXIOM claim-modality + PULSE SaveData 0001-0003 intakes

2026-12-09 early. Canonical advanced to **`45284b9d2539fff0a3e2b5881707955b6de258e4`**
(two discrete commits in one push): `4bbc9d2` = AXIOM claim-modality portable
(SHA256 `8d425ddd…`, the exact SEXTANT-screened artifact; 3 paths, +3 domain
tests; reviewer/date half NOT included — awaits its own packaging) and
`45284b9` = PULSE SaveData 0001-0003 (single owner for ambient media with
measured-fail-closed `dataSaver`, save-data gate in browser-audit with measured
565/4→569/0 and clean negative control, revocation detach witness forbidding
the bare-pause regression). `tests/regression.test.ts` hand-unioned (both
packages append at the same anchor). Gates on the composed tree: npm test
195/195 + 274/274, tsc 0, inventory 21/21.

Integrator evidence policy recorded (owner may override): enum = claimed method,
not proof; explicit 'method claimed, evidence not verified' marking semantics
(SEXTANT option b); option (a) verifiable ref/coverage + duration = owner-matrix
row. Preview-fix still held for the owner's shape row + AEGIS word (PULSE's 5x
cost measurement stands as the decision input). Stack: 6526f11d → FORGE →
PROVENANCE → AXIOM → PULSE; SEXTANT screens invited per intake; final exact-head
acceptance after the held rows close. Wave-5 PR comment: `7525344728`.

## 10. Wave 5b — witness admissibility rule; NEXUS pre-assessment

`c17d9a9` in the session ref: the preview-gate witness adopts AXIOM's inventory
rule — `absent`/`absent` rows are content-assertion-only (still enforced as
content assertions; new case pins that), everything else gate-evidence;
result object reports both sets; zero gate-evidence inventory fails by
construction. Self-check 8 -> 11; style-contract green under Node 24.19.0
(58 CSS files). NEXUS `e7756530` (axe-audit budget watchdog, evidence-preserving,
non-zero exit, no relaxation) pre-assessed as intake-fit pending their handoff
with test registration + negative control confirmed. Battery on `45284b9` in
flight (8 pass / 10 pending / 2 expected-red at the snapshot). Wave-5b PR
comment: `7526637699`. Open words unchanged: owner fix-shape row, AEGIS
(mismatch form + Gitleaks historical disposition), LOGOS caption scope.

## 11. Wave 5c — composed-tree `45284b9` local verification completed

lint (eslint+oxlint 0/0, 274 files), public build (exit 0; `/` is ○ Static and
`/films*` ƒ Dynamic in the route table — the class trap named), preview build
(exit 0), and a witness smoke on the preview artifact: runtime-off FAIL 2
findings naming `/` (the held leak, red-leg intact as designed) and runtime-on
PASS 9 routes (5 gate-evidence, 4 content-assertion-only — the admissibility
classification live). Together with npm test 195/195 + 274/274 and tsc 0 this
closes the local gate battery for the composed tree; a11y/AT/native/browser
remain hosted-only. Wave-5c PR comment `7526888369`.

## 12. Wave 5d — PRISM editorial-showcase coordination accepted; lane backlog cleared

Cleared the previously unread lane backlog (`7521151751` SEXTANT first screen =
known `82b0da5`; `7521163861` PRISM visual check of the reconcile = no change;
`7521241362` SEXTANT/PARALLAX DIVE A/B = not ours; `7523117794` owner-approved
FilmHero showcase exploration = visual candidate only, not a merge bypass;
`7523828597` PRISM source-level follow-up = coordinate with MAX only).
Coordination reply `7527003401`: single-writer intake discipline for the
showcase delta (portable + claims + their seven trap-tests + test-list union +
SEXTANT screen), and sequencing — preview-fix (owner row + AEGIS word) lands
first since it changes `/` composition mechanics; the showcase delta follows
as the next discrete intake atop the post-fix head. Research may proceed in
parallel in PRISM's own visual contour; only landing is sequenced. HOLD
unchanged.

## 13. Wave 6 — AXIOM D1+D2 intaken (`a97a53a`); D3 into the decision package

Canonical advances `45284b9` -> `99356d1` (D1 claim-v2, SHA256 `5ff384d9…`) ->
`a97a53a` (D2 signature round-trip + status guard, SHA256 `37884b1a…`); both
byte-verified against AXIOM `6bdad32`, gates on the stack 195/195 + 280/280
(274+2+4), tsc 0, lint 0. Identical `film-package.ts` hunks in D1/D2 folded
into D1 (D2 applied with that file excluded). D1 supersedes the v1 accepted as
`4bbc9d2` (SEXTANT caught type-vs-value and row-word running-time). D2 fixes
the lossy reviewBasis (impossible-date pass-through) and adopts the
Object.hasOwn status guard. D3 (SHA256 `b45c4ce9…`, shape (2)+(b), red-before-
green on `/`, transitive import-graph reach after their false-PASS lesson) is
NOT intaken — recorded as concrete owner-choice material; the (b) assertion is
shape-agnostic and recommended whichever shape is chosen. PULSE post-
integration browser audit on the landed tree: 569/569 (`06f4184`). Wave-6 PR
comment `7527285379`.

## 14. DELIVERY — the consolidated defect matrix (final)

Owner directive (2026-12-08): shift from research to synchronized delivery —
fix all substantial findings, stabilize one exact candidate, independent
SEXTANT acceptance, applicable mandatory checks to completion, main +
confirmed production + absorbed PRs closed. This section is the final matrix;
sections above are the measured history and are superseded by it wherever they
describe held or awaiting states.

### 14.1 Confirmed defects — final set and resolution

| # | Defect (confirmed how) | Resolution (commit) | Status |
|---|---|---|---|
| 1 | docs/115 leak class: `/` static route froze a build-time preview-flag read + draft card into served bytes (measured: opt-out runtime on a preview build leaked «Форсаж» + slug) | `a3508770` shape (1) static published projection + runtime-gated draft hydration; `1af7809e` (b) build assertion (transitive import reach); `ac189843` witness wired into both smoke legs | FIXED — red→green both measured |
| 2 | Claim-modality v1 checked the type, not the value; `running-time` taken on the row's word (SEXTANT screen of `4bbc9d2`) | `99356d1` AXIOM D1 claim-v2 (supersedes v1) | FIXED |
| 3 | `reviewBasis` read `reviewedBy`/`reviewedAt` to decide `unrecorded`, then dropped both — impossible dates passed the auditor (PROVENANCE review; AXIOM D2) | `a97a53a` signature round-trip + `Object.hasOwn` status guard | FIXED |
| 4 | `articleAnchorBlockId` validated but never projected — back-to-study destination missing (LOGOS, execution-confirmed) | `9722d0d` LOGOS portable anchor patch | FIXED |
| 5 | axe-audit died at the job cap losing all evidence; one engine failure/hang cancelled the rest (NEXUS; PROVENANCE/LOGOS execution) | `914d8695` NEXUS package: budget watchdog + per-route budgets + workflow fan-out | FIXED (combined-failure/tee caveat parked, 14.2) |
| 6 | `writeEvidence()` unconditional self-recursion + clean path never cleared the watchdog — zero writes on timeout; false-red after success (LOGOS, execution-confirmed) | `914d8695` integrator repair | FIXED |
| 7 | Gitleaks historical FP (`docs/61…/REVIEW.md:35`, commit `04320a223ef2…`) kept secret-scan red | `36fdebc2` one conjunctive pinned suppression (40-hex id — a 12-char abbreviation is inert), contract pins exactly 2 suppressions | RESOLVED — documented FP, history untouched |
| 8 | XCUITest ceiling guessed; xcodebuild failures opaque (NEXUS) | `914d8695` whole-minute ceiling (15 min) + bounded failure tail | FIXED |
| 9 | Preview CI-cancel mechanism: long jobs died at caps without evidence (the class behind #5 and the iOS 50m caps) | `914d8695` (axe) — the axe class is fixed; the native class is environmental, see 14.2 | PARTIAL by scope |

### 14.1b Late entry — reel nav edges after hydration (SEXTANT 7532251178; PULSE portable)

| 10 | Shape-(1) regression: with runtime ON the hydrated draft card appends and the track overflows, but «Следующая обложка» stays disabled — `updateEdges()` never re-runs for the async append (SEXTANT screen of `8b4bf819`, reproduced 2/2 viewports; a synthetic `resize` re-enables it) | `84bc37c9` PULSE portable (edges recompute on list-length change + ResizeObserver on the track; 1 new browser-audit gate, red-before-green measured, 570/570) | FIXED |

### 14.2 Parked items (scoped, not defects of this candidate)

- **PRISM editorial showcase** (owner-approved exploration): preserved in
  `docs/17-HOMEPAGE-RD-BACKLOG.md` §next with its seven reuse traps; next
  discrete intake on the post-delivery head. Research may continue in PRISM's
  visual contour.
- **NEXUS native-settle evidence sub-stack** (`1f5735af` + its `20b18bcf`
  base: settle-budget exports, pre-abort diagnostics, readyState whitelist):
  applies together with the native-transport fix; the native lane has 6+
  transport-class data points and zero scenario completions — environmental.
- **SEXTANT fanout caveat** (combined failures + tee/reader, `2253ac5`): NEXUS
  lane, recorded limitation, the primary failure-isolation fix is in.
- **PULSE fonts patch** (`patches/pulse-fonts`): owner decision, unchanged.
- **LOGOS rendering delta** (absence-marker component + render-based test
  hardening + figcaption decision): owner decision on figcaption scope; rides
  with the LOGOS delta intake.

### 14.3 Superseded by this delivery

- The HOLD on landing the preview fix (owner delivery mandate supersedes).
- Waiting on AEGIS/WARDEN for the Gitleaks disposition — executed via the
  documented narrow-suppression fallback (§6), pinned by the contract test.
- Shape (2) `force-dynamic` as the fix — rejected in favour of the measured
  shape (1) (PULSE ×5); the shape-agnostic (b) guard is kept either way.
- The witness package's "intentionally outside the merge" status — the witness
  is now the candidate's permanent gate (`ac189843`).

### 14.4 Post-integration escalations and close-out (MAX record)

The candidate of §14 took four post-intake escalations before merge (each one
commit, each a proven defect, PR #160 record carries the reports):

- `97607faf`, `273ead87`, `1cac012b`, `028b84a1` — the a11y-harness
  calibration ladder: route budget 20s→60s→180s→600s and audit budget
  15→45→120→330 min (a route VISIT is goto + settle + ~10 state scans +
  interaction asserts; the bound is a hang detector and must sit above the
  healthy tail of the slowest engine × heaviest route), the NEXUS 8s
  interaction ceiling restored to 30s (it bounded interactions like a settle
  wait and cut the reading-outline scroll-spy short), and the pixel opacity
  guard accepting ≥254 (WebKit's premultiplied capture emits 254 for opaque
  backgrounds nondeterministically; real translucency lands ≤253).
- `8900dfce` — the reel nav-edges fix (14.1b).
- The step-19 app-shell failure seen on `8b4bf819`/`97607faf` was
  queue-congestion flake, not a regression: green on the same code once the
  queue drained (`8900dfce`).

Close-out: merged to main as `c54249a5` (squash per repo policy,
2026-12-09T01:35Z). Final candidate battery: 33 pass / 1 fail (Native iOS
Safari — runner transport) / 1 skip. Absorbed PRs closed: #156, #157, #162,
#172, #174. Production deploy of main is blocked only by the Vercel account
build-rate limit (owner touchpoint).
