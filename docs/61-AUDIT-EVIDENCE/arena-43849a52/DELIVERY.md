# arena/43849a52 · block delivery 1 — premium contract remediation + gate repairs

Date: 2026-12-06 · Agent: Arena.ai Agent Mode, session `arena/43849a52-deepmoviereview`
(git author FedorMilovanov per sandbox config; codename not assigned).
Baseline: `34daf42a174e0e5bccaf9e90be41262a026207b6` — PR #160 head checkpoint,
independently verified current 2026-12-06 (`git ls-remote` + `gh api`).
All work in isolated worktree `.audit/candidate` (detached at the baseline).
No remote branches other than `arena/43849a52-deepmoviereview` were written.

## What changed (own work unless attributed)

1. **Premium contract regression remediation (62/69 → 66/69, 96/100).**
   `audit:premium` is orphaned (runs in no CI gate) and the candidate drifted vs
   main (main scores 69/69 on the same script).
   - CR11: 8 dead CSS rules removed surgically (5 of them #152 leftovers whose
     markup left in `d25774b1`/`45ee2415`, 3 `dive*` rules). Root cause of the
     hidden drift: the check's hand-maintained scan list (`slice(0,6)`) hid 80
     orphaned selectors (77 of which were FALSE positives rendered by
     film-study pages). The check now derives its scan from the tree
     (`src/{app,components,data}`).
   - CR07: 5 raw `#f2eee6` literals → `var(--ink-1)` (value-identical) in
     `home/cover-reel.css`.
   - CR12: new `src/data/site-media.ts` — single-owner media registry
     (6 records, role/status/provenance; observatory webps `retained` per
     `docs/59-BRANCHES-AND-IDEAS-AUDIT.md:97` no-delete rule). Header emblem
     wires through `CAUSTICS_EMBLEM`/`CAUSTICS_HOVER_LOOP` consts. The check
     now derives its data-file list from the tree.
   - MO04: **own discovery** — the duration parser misread leading-dot
     fractions (`.25s` → "25s") and used first-match semantics; fixed to
     longest-of-line with proper boundaries. True bespoke set = 31 lines
     {300,350,400,460,500,600,650,700,800,900,1100ms}; 9 new `--duration-*`
     tokens added to `tokens.css`; 27 lines tokenized value-identically;
     4 long-choreography lines (900ms bench sweep, 1100ms hero frame, 1.1s
     frame transform, 1.1s stroke-dashoffset) stay bespoke within the check's
     own ≤6 tolerance — tokenizing them would breach MO02's ≤800ms token cap.
     **Named for the design owner: signed 900/1100ms choreography vs the 800ms
     motion budget.**
   - Remaining RED (documented, not fixable here): LA08 (article chain `@media`
     preludes alone carry 10 distinct px values > the ≤8 budget — needs
     breakpoint consolidation = visual change), LA09 (15→≤6 breakpoints = same
     redesign), IM03 (PNG ban vs media no-delete rule = owner decision).
2. **Regression pin updated together with the registry wiring**
   (`tests/regression.test.ts`): the source-text pin now asserts
   `poster={CAUSTICS_EMBLEM}` AND the registry declaration — stronger than the
   old literal pin. Rendered HTML unchanged (verified).
3. **Reader-regression probe fix (own finding):** the "slow client navigation"
   probe waited for `input[type=search]`, which renders only when
   `films.length > 1` (`film-index-filter.tsx:24`) — a one-film production
   build never shows it (CI preview has 2 films, so CI never saw the bug).
   The probe now waits on the hydration marker
   `document.documentElement.dataset.qualityTier`
   (`experience-quality-provider.tsx:241`). Product itself verified WORKING
   under slow fetch in both motion modes before the fix. 93/93 after.
4. **Contrast gate repair (SELECTIVE PORT, attributed):** `contrast-pixels.mjs`
   asserted opacity INSIDE the pixel loop while callers ran it inside a
   `.filter()` predicate — one alpha-254 pixel destroyed the whole measurement
   ("254 !== 255", no coordinates, recovery ladder unreachable, failing frame
   not retained). Finding MAX's (§17 LVII/LVII-bis), implementation OCTANT R73
   commit `312c02359120feac47493060beb56a8a5d42225e` on `arena/070bf537`:
   measure first (alphaDefects as data), judge after the ladder and after the
   PNG is written; gate NOT relaxed (255 still required); failure now names
   count/share/alpha values/first coordinate. Ported here with tests (the
   self-contained W39 test; the R73 D69-test hunk belongs to that line's
   `style-contract.test.mjs` and does not exist in this line — not ported).
   **WebKit case remains UNMEASURED** (no WebKit in sandbox); chromium+firefox
   capture clean.

## Verification (logs in this directory; exact commands in gate-summary.json)

- `npm test` exit 0 (style-contract pass; 173/173 contract; 265/265 domain)
- `node --test tests/*.test.mjs` 179/179 · `tsc --noEmit` 0 · `next lint` 0/0
- `next build` 0 · `reader-regression.mjs` 93/93 · `premium-audit.mjs` 66/69
- Pixel-equivalence of the style refactor proven and the capture-race
  controlled — see `pixel-equivalence-experiment.json` (a comment-only
  baseline change reproduces the "diff" exactly).

## Not done / known debt

- LA08/LA09/IM03 + motion-budget conflict: owner/design decisions (above).
- Env-var naming inconsistency (CHROME_BIN / CHROMIUM_PATH / DMR_CHROMIUM_BIN)
  across gate scripts: minor defect, documented for a later block.
- Full browser battery on the final build (canonical-reader, axe, contrast,
  mobile, session-evidence, outline, homepage) follows in the next block;
  reader-regression + domain + contract suites above already run on this exact
  tree.

## Block 10 — assignment 7468327270: controls, battery, handoffs (2026-12-07)

Published HEAD `d3bfbf59e030face9b12ca9d6793695b61e04ef6` (= remote = local).
- Contrast port handed to SPECTRUM: issue #165 comment `7491224608`
  (measure-first R73/W39, strict opaque invariant preserved; no second
  measurer developed).
- `5b679ed6` — reproducible controls: `tools/pixel-controls.mjs`
  (compare / race-check / hash-stability over decoded RGBA) + live run:
  6/7 pairs byte-stable across 4 captures and 2 comment-only rebuilds;
  `home-390.png` cold-start motion-settle race quantified (+/-1 RGB at
  40,241). NOTE-VISUAL-CONTROLS.md; evidence 2.4 MB.
- `d3bfbf59` — browser battery finished on exact tree: browser-audit
  564/564 exit 0 (canonical env: DMR_PREVIEW_CONTENT_ENABLED=true at BOTH
  build and runtime; contract documented); `tools/responsive-motion-grid.mjs`
  56/56 cells (4 pages x widths 320/360/390/719/720/768/1440 x default and
  reduced motion, no overflow, reduced-motion state correct). Evidence 660 KB.
- Asset provenance + unique visual decisions handed to PROVENANCE: issue #157
  comment `7491838836` (pseudo-assets safe; media-registry display-variant
  contract; art-activos/IM03/LA08 owner-gated; verification tools listed).
- Constraints held: choreography / PNG retention / breakpoint budget untouched;
  LA08/09/IM03 remain honestly blocked; no new PR/branch; own ref only.

## Block 11 — media-registry gate, reconciliation, live retention (2026-12-07/08)

Published HEAD `c92f48d541ecab016960cd206ac09bdb4d819f2d` base for this block;
further evidence commit follows with this entry.
- `c92f48d5` — media-registry disk-integrity contract test (all file pointers
  of the canonical aggregate; sourceKind "fixture" is the only exemption).
  Caught real drift: 783219fe swapped two truman-making AVIFs without the
  manifest (73318/113918 vs disk 72908/113481 since v1). Data fixed to the
  shipped bytes; mutation kills exactly the new test. 268/268 + 177/177.
- #165 `7500054157` — concrete PRISM<->SPECTRUM reconciliation: the one
  semantic fork is the mixed path (PRISM retries on the clean leak, SPECTRUM
  `044fe71` throws before retry; both screens cited), mechanical map table,
  composition recommendation (their capture-record layer + my
  measure/judge layer). Awaiting owner/SPECTRUM policy word.
- Live retention verification: run-contrast-audit exit 0 on `c92f48d5`;
  calibration ladder run preserved both superseded frames (retention-witness/
  16 KB). New tool `tools/inspect-anomaly-frame.mjs` profiles alpha-defect
  captures; the real webkit-390-0 CI frame (run 47696132753, artifact
  16007337856, expires 2026-12-13) is NOT downloadable from this sandbox
  (artifact storage outside egress allowlist) — one-command recipe shipped
  in NOTE-165 for whoever holds the bundle.
- Sandbox resets #4/#5 recovered by protocol (696/696 sha-verified each);
  env rebuilt each turn (node24, npm ci, ffmpeg n9.0.2, Chromium 158).

## Block 12 — QUALITY FIRST wave: merged #165 candidate live-smoked (2026-12-08)

New rules read in full (QUALITY FIRST comment 7502613575; AuditRepo PR #683
operating model + PR #673 ARENA CORE - open PRs, applied as owner directive).
Reconciliation assembled and verified: `reconciliation/rendered-contrast.
merged-candidate.mjs` = SPECTRUM `044fe71` record layer + PRISM measure-first/
judge-after (4 deltas; my -anomaly writer retired in favour of their attempt
series - no double retention). Live smoke on the swapped file: exit 0,
31 scans / 23 rendered assessments / 0 failures; calibration ladder preserved
attempt-0/1 + capture.json (witness kept). Policy switch (mixed path: retry
vs fail-closed-immediate) documented at one named point; decision stays with
owner/SPECTRUM. Shipped file restored byte-identical.
