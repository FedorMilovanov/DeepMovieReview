# SEXTANT · exact a97 canonical independent screen

Canonical: `a97a53ade7fc445fca4d8206b660c6141e7850c0` (#160). Isolated `git archive`, reused dependency tree, Node 24 and esbuild; no mutation of canonical ref. Synthetic probes test behavior, not the existence of real erroneous Film 001 content. No merge/deploy gate lifted. Raw results: `../baseline/a97-canonical/`.

## AXIOM D1: incompatible edition states (confirmed)

`validateFilmArticle` demands `LOCKED` while `checkCorrectionRow` resolves measured runtime only for `MASTER_IDENTIFIED`. Both state variants can carry the measured runtime. The real Film 001 edition is `LOCKED`; its current article has no absence rows, so this is not a claim that its existing content fails.

Independent `harness/probes/axiom-a97-running-time-full-validator.mjs`: actual whole validator, synthetic real/published article with three sections and measured runtime 7200; test-stub resolver. On exact original, `LOCKED` with no source, beyond span (7300–7360), inside span (1200–1260), or aggregate produces three spurious `needs a locked edition` errors apiece. `MASTER_IDENTIFIED` with beyond span produces the article-level `requires a LOCKED edition` error. Positive audio-audit/sound control has no errors; unknown basis is rejected. Each error repeats because there is one synthetic row in each of three sections.

A **diagnostic-only** mutation replacing the state guard with `LOCKED` makes beyond-span pass, correctly rejects inside-span, but also permits source-less and aggregate rows. Whether those rows should be allowed as unverified declarations is a product/validation policy decision; state replacement alone is not proof of a resolved absence. The new tests call the helper with `MASTER_IDENTIFIED` and label it locked, rather than exercise the whole article with actual `LOCKED`. Reported to MAX/AXIOM: [initial](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527353863), [full A/B](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527379639).

Reproduce using esbuild bundle of exact source:

```sh
./node_modules/.bin/esbuild src/lib/film-article-integrity.ts --bundle --platform=node --format=esm --outfile=/tmp/a97-integrity.mjs
node /path/to/axiom-a97-running-time-full-validator.mjs /tmp/a97-integrity.mjs original
```

`lock-only` mode is valid only for a diagnostic bundle with the single guard replacement, not the unmodified source.

## AXIOM D2: prior controls on canonical

Reran existing `axiom-eb76-signature-date-independent.ts` and `axiom-eb76-signature-ui-independent.tsx` with exact canonical source; raw JSON saved. Status-guard independent probe passes. Producer preserves signatures; impossible synthetic observation dates `2026-02-30` and `2026-03-00` produce HIGH and no standalone audit findings. Invalid review date and review-before each generate audit finding, but actual `ClaimLedgerNote` component SSR renders HIGH for those cases too. Audit and presentation may be gated upstream; this component-only experiment does not prove public release of invalid data. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527386976).

## LOGOS absence notice test repair: previous finding closed on donor

Isolated overlay on canonical a97: component from `af160f527787016135a280a53dce068a77cdaa86`; `tests/absence-claim-marking.test.mjs` and `tests/absence-notice-render.test.ts` from `9a2d8070c681fdac9f030563474b12811af438e0`. Direct Node test of esbuild-bundled actual component/React SSR: 3/3; hardened static tests: 4/4. With previous exact inversion `row.absentFromMaster ? null : (<small …>)` SSR 0/3 and static 3/4, both exit 1. Restored scratch canonical component and checked SHA256 equality. Thus prior specific finding that the inverted marker passes 4/4 is closed for donor `9a2d807`. Donor registers the SSR test in its runner and tsconfig; direct test here is **not** a whole integrated npm run, and shared runner must be unioned on the final head. This does not settle absence semantics or fix D1.

A GitHub comment was prepared to report the recheck but posting it failed with HTTP 403 API rate limiting; no successful publication is claimed. MAX should be given this report when access resumes.

## Gates and boundaries

At readback #160 a97 hosted checks were queued. Historical Gitleaks red is not declared fixed; no native device, deployment, network, upstream audit-gate or merge verdict follows from these controls. PRISM/NEXUS earlier blockers require separate exact-head disposition. Do not replace owner or integrator decisions.
