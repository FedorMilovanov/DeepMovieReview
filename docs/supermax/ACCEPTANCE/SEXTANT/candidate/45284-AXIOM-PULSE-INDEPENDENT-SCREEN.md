# Exact `45284b9` — AXIOM and PULSE independent screen

**HOLD, not a release/merge approval.** Exact #160 `45284b9d2539fff0a3e2b5881707955b6de258e4`, comprising `bc61ff3` plus AXIOM `4bbc9d2` and PULSE `45284b9`. Isolated archive, Git HEAD/object metadata set to this SHA, clean policy npm ci Node 24.23/npm 11.21, ffmpeg 7.0.2. `npm test` **195/195 + 274/274**, lint and typecheck pass; production preview-ON build succeeds. Five new domain tests in the reconciled regression file are present (three AXIOM, two PULSE). Raw logs and controls: `baseline/45284-exact/`.

## PULSE — independent integrated-head local Chromium checks

Chromium 153.0.8010.0, headless, production Next server, synthetic `navigator.connection` and CDP throttling; three independent browser contexts per scenario. Existing [media probe](../harness/probes/pulse-save-data-independent.mjs) on this exact head:

| Scenario | Sampled result, each of 3 |
|---|---|
| normal | hero/reel and hovered emblem request/play; three sampled posters decode |
| Save-Data, slow-2g, reduced-motion, lite | zero MP4 requests; three sampled posters decode |
| live Save-Data toggle | hero/reel detach, motion off; restoring permission reattaches reel |
| hover then Save-Data | emblem source detached and paused |

Separate [integrated revocation probe](../harness/probes/pulse-452-integrated-revocation-independent.mjs), adapted from prior A/B, actually asserts CDP bytes and restore/re-hover: active hover → Save-Data aborts emblem request and records **zero `Network.dataReceived` payload bytes after toggle**, 3/3; restore and re-hover plays with readyState 4, 3/3. In a separate controlled delayed-play rejection 3/3, no page errors, idle face restored and re-hover plays. The injection suppresses the initial media request, so that is a lifecycle control, **not** a network revocation test. No claim about physical carrier bytes, Safari, native iOS, AT, visual quality or every asynchronous race. Local server stopped.

## AXIOM — validator and visible qualification

Actual exact-head `validateFilmArticle` whole synthetic published-real-film probe reproduces prior results: bare absence and the two cross-modality pairs reject; `running-time` + sound without a beat time, calculation or audit receipt returns no errors; malformed runtime enum values also return no errors (ordinary typechecked source rejects those invalid types). These are synthetic controls, not a claim that real published content contains them or that the claimed audit was false.

For a separate synthetic row with that admissible `running-time` basis, React SSR of the actual `ArticleCorrectionTable` yields the supplied absence statement under **«Что удалось проверить»**, with **no method or statement that evidence is unverified**. The renderer never reads `absenceBasis` or `absenceOf`; product markup is not changed by this test. Current Film 001 data has zero `absentFromMaster` rows. Integrator's documented semantic qualification therefore does not itself establish a reader-visible qualification on hypothetical future absence rows. If the owner means (b) to be visible to readers, it needs implementation and SSR/no-JS/AT controls; if documentation alone is intended, that is a product decision. [Synthetic SSR probe](../harness/probes/axiom-452-correction-table-ssr.tsx) and exact output are retained. Reported [#7525501141](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7525501141), [#7525514231](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7525514231).

This is a focused screen, not full 2×2 preview, fresh hosted/security, native or final-head acceptance. #160 checks were queued at readback. No merge, deployment or foreign ref change.
