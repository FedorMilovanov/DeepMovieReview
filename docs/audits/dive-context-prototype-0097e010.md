# DIVE context persistence — portable experiment

**Status: experimental / SELF-VERIFIED, not an integrated fix or release approval.** Patch `patches/dive-context-progress-34daf42.patch` is based on exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`, not main `6edf0d4a`. Main does not contain the candidate files; the patch is intentionally delivered as a portable artifact rather than creating a second integrated candidate. The complete patch applied to a fresh candidate archive and all three resulting files were byte-identical to the tested tree. Reader/scene-study/navigation code was not changed. Scope was sent to LOGOS in [#153](https://github.com/FedorMilovanov/DeepMovieReview/pull/153#issuecomment-7509712314); no acknowledgment observed during this experiment.

## Design and explicit trade-offs

A single per-film/per-act record cannot safely represent both FULL and NONE notes. The prototype isolates the whole local progress snapshot by film **and active reader spoiler level**, not just by the minimum spoiler level of the act. Five contexts remain separate; changing level deliberately does not automatically copy progress. The UI explains this adjacent to the note and in settings. The old v1 data is ambiguous: it was labeled by act, not by context, so it can contain a FULL note labeled NONE. To avoid silently disclosing it at a lower tier, it is offered as a read-only fallback only at FULL, retained unchanged when the new FULL snapshot is written, and removed only on the existing explicit delete-all action. This conservatively hides even benign old progress until FULL; product/reader acceptance of that trade-off is required. New and old keys remain local only. This is not a claim that v1 content is definitely spoiler-bearing.

The prototype re-reads the latest snapshot immediately before a write, preserving earlier completed sequential writes from another tab to a different act. If storage is corrupt or cannot be read, it does not overwrite it; the reader can continue in memory with a warning. If a write fails, subsequent edits stay in memory, with a warning. Explicit delete-all covers old and all five context keys. Partial delete failures can leave some keys deleted; the UI reports failure, not atomicity.

**Important limitations:** localStorage has no atomic compare-and-swap: truly simultaneous writes can still race and same-note edits conflict. When an unsaved in-memory snapshot exists and storage later becomes writable, it may supersede another tab's concurrent update; no merge/conflict UI is claimed. Failed-write in-memory edits are lost on navigation/reload, as the warning implies. The implementation doesn't provide cross-tier progress carry-forward, a selective legacy import, or automatic conflict resolution. Do not market it as a full multi-tab solution. Unknown/corrupt snapshot handling, quota, recovery, five-level navigation, delete semantics, UX and legacy migration need independent acceptance before integration. A more sophisticated strategy must be justified by actual product requirements, not by claiming this prototype is transactional.

## Evidence

- Node 24 / npm 11 policy-enforced clean install of exact candidate before changes. After patch: typecheck PASS; lint 0 errors/0 warnings; domain runner **266/266**; `next build` PASS. Full `npm test`, full CI and release inventory not run.
- Identical browser witness against separate local production builds: exact candidate exits **1** at FULL→NONE (synthetic FULL note appears at NONE); prototype exits **0**. `scripts/investigation-witness/context-progress-browser.cjs` then demonstrates NONE and FULL coexistence/reload, ambiguous legacy fallback only at FULL and retained raw v1, sequential two-tab writes to different acts, corrupted-data non-overwrite, and quota-failure in-memory continuation. Earlier original-defect witness is intentionally expected to fail on this prototype. Browser tests use isolated synthetic localStorage and `--no-sandbox` for the local sandbox; never target a deployment.
- The sequential two-tab test found a real lost-update in the initial prototype; re-read-before-write fixed that measured sequence. This does not prove simultaneous writes safe.
- Chromium screenshots actually compared at 390×844 and 1440×900 before/after, including note field. An initial full-width notice disrupted the hierarchy; it was moved to the note and settings. Final screenshots showed the explanatory line above the textarea without visible clipping in these two viewports. No automated contrast, zoom, touch, AT, Firefox/WebKit/iOS or independent visual acceptance was performed.

## Reproduce

Create an isolated candidate checkout/archive at `34daf42a`, install with Node 24/npm 11 and run the unmodified production build. From that checkout run the witness against a local server, with `CHROMIUM_PATH` and `BASE_URL` set; it should fail on FULL→NONE. Apply `git apply /absolute/path/to/patches/dive-context-progress-34daf42.patch`, rebuild and restart, then run:

```sh
CHROMIUM_PATH=/path/to/chromium BASE_URL=http://127.0.0.1:3100 \
  node /absolute/path/to/scripts/investigation-witness/context-progress-browser.cjs
```

The witness uses `playwright-core` from the candidate checkout and asserts fixed behavior; exit 0 is not a complete acceptance. `node scripts/run-regression-tests.mjs`, `npm run typecheck`, `npm run lint` and clean production build are separate checks. Integration owner must reconcile with current target changes, examine the storage/UX trade-off and remaining race, and obtain independent browser, migration and release-gate evidence on the final exact tree. No write to #160 or main was performed.
