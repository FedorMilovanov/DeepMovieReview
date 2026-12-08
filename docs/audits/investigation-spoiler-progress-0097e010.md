# Local research progress: spoiler downgrade and destructive overwrite

**SELF-VERIFIED, not independently accepted.** Product source and runtime: PR #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`; build created from its Git archive in an isolated temp directory with Node 24 and `npm ci` / `npm run build`. Public-style build (no preview opt-in); local production server. This investigation UI does not exist in main `6edf0d4a` at the same path. No product data or real personal notes were used.

## The user path and two causes

A reader at `/films/the-truman-show/dive?spoilers=full&act=sirius` may write a personal reflection about the ending in the Sirius act. The same early act is available at `NONE`. On a subsequent `NONE` request the synthetic high-context note appears in the textarea. The app promises that lowering the spoiler level hides higher-level notes without deleting them (`src/lib/investigation-state.ts` comment); it fails for this real path. Only the reader's own local note is involved: this is **not** a proven leak of editorial film content from SSR, nor a cross-user privacy breach.

The two hypotheses were (A) the server spoiler projection leaks the note, or (B) client persistence restores a note under the wrong level. Actual HTTP response for the `NONE` route did not contain the synthetic note; the hydrated textarea did. `FilmQuestEngine.update` assigns `recordedSpoilerLevel: act.spoilerLevel`, which is `NONE` for Sirius, regardless of the current `data.spoilerLevel` (`FULL` in this path). Local storage is keyed per film, but each act holds only **one** mutable record. `projectSessionStateForSpoilerLevel` correctly applies the level actually recorded; its input label is already wrong. The existing downgrade regression creates high-tier notes only on high-tier acts, so it never exercises a FULL-authored note on a NONE act. `scripts/investigation-witness/spoiler-progress-browser.cjs` checks the actual rendered client and storage, not a reimplementation.

An apparently simple fix—record the current level—exposes a second, independent data-loss hazard. With a **synthetically seeded** correctly tagged FULL record for Sirius, `NONE` correctly hides the note and FULL restores it (positive control). Editing the blank textarea at NONE replaces that same act's previously hidden FULL note and resets its level to NONE; returning to FULL shows only the replacement. The seeded record represents an invariant the proposed fix would create, not a claim that the unmodified UI currently creates such a Sirius record. `upsertActProgress` always merges/overwrites `state.acts[actId]` and assigns the new patch's level; projection hides, but does not isolate, the underlying write. Simply taking `max(oldLevel, newLevel)` is insufficient: it can still destroy the note and can make a low-level edit invisible. A correct design must prevent both disclosure and overwrite, preserve recoverable legacy notes, and explain the user-visible behavior. Options include per-act/per-tier records with a conservative, explicit migration, or a non-destructive write refusal when hidden higher-level state exists. These have different UX/storage trade-offs; do not silently relabel existing unproven notes as safe or discard them. This is a targeted witness, not a competing reader implementation.

## Reproduction and controls

1. Prepare an **isolated** checkout of the exact candidate, Node 24 + npm 11, policy-enforced `npm ci`, `npm run build`, and run its production server locally. Do not point the witness at production: it writes synthetic localStorage, although only in isolated Playwright contexts.
2. From that installed checkout run:

```sh
CHROMIUM_PATH=/path/to/chromium BASE_URL=http://127.0.0.1:3100 \
  node /path/to/spoiler-progress-browser.cjs
```

`playwright-core` is resolved from that checkout. Witness: same-level NONE write/reload PASS; FULL-authored Sirius note labelled NONE and shown at NONE (defect); independent synthetic FULL-labelled record hidden at NONE and restored at FULL (control); NONE edit replaces it and FULL no longer restores original (defect). An HTTP response assertion checks that the synthetic note is absent server-side. The witness intentionally asserts the **observed defects** and exits 0 when reproduced; it is not a release gate and must be inverted/replaced for regression testing after a fix. It uses `--no-sandbox` for the local test environment only; do not treat it as production browser policy.

## Visual and product observations

Actually viewed Chromium screenshots after fonts and a 2.2 s settle: article 1440×900 and 390×844, DIVE 390×844. The cinematic hero and gold/black typography form a consistent language; the mobile article moves naturally from compact cover to legible serif prose. DIVE is visually more austere and text-dense, with two collapsed navigation rows before the content; a clearer visual bridge back to the article could reduce the perceived jump between reading and investigation. This is a design observation, not a measured usability defect or approval to redesign a lane already owned by others. The screenshots alone do not establish accessibility, contrast, keyboard/touch behavior, real-device rendering, or complete route coverage. No UI changes were made.

## Remaining acceptance

An authorized owner should define spoiler-level provenance for user-authored state and migration of legacy ambiguous records; preserve per-film isolation and allow a reader to lower and re-raise without destroying any tier's notes. Test the three paths above, mixed interactions on the same act, browser Back/Forward, reload, storage-disabled/quota recovery, concurrent tabs, and data migration with both old and new records. Add positive and defect-sensitive controls to the existing regression suite. No WebKit, Firefox, iOS, assistive technology, independent witness, deployed runtime or full release gates were checked here. This finding does not change the existing release HOLD by itself.
