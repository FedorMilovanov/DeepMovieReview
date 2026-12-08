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
2. **Preview runtime gate (docs/77):** the integrated tree still freezes the draft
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
