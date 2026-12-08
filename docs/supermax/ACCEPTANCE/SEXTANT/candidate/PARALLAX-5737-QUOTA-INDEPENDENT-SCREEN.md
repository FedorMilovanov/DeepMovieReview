# Independent DIVE quota recovery A/B — PARALLAX `5737a9f`

**Experimental overlay, not integrated acceptance.** Exact target `6526f11db8fbbffee32853c97d9093eb64c0c360`. PARALLAX old `fb37146bdb98dbd30a28bd6998018fbd733638a4` patch SHA-256 `aceafb96b245a65b207fd98f9ef9e9f61c68e34cc779561475994e6338fbcde2`; revised `5737a9f6bd0e16910fa2a4e9c8b876bf641fbaf9` `patches/dive-context-progress-6526f11.patch` SHA-256 `e9b6fec6fd55191ba6d07102310fdc34f9b5b770b93a9ede0c3ecc8bc954b3cc`. Each applied cleanly to the unmodified target in a disposable tree, and was separately built/served with Node24.23/npm11.21, preview flag ON. Chromium 153.0.8010.0, local synthetic storage only.

## Independent two-tab A/B

[harness](../harness/probes/dive-quota-two-tab-independent.cjs), raw `baseline/parallax-5737-quota/{old,revised}.json`: same origin, distinct pages and acts at FULL. Tab A's `setItem` is made to throw a synthetic quota exception; tab B writes and the witness checks B's note is actually on disk **before** the fault is removed. Then storage works again in A and A edits.

- Old `fb37146`: the earlier successful B note is absent from the saved v2 snapshot after A's retry; the harness explicitly expects this negative baseline. The test's exit 0 does **not** mean old behavior is acceptable.
- Revised `5737a9f`: B's previously persisted note stays intact, A's new text stays only in A's memory, and the status explicitly warns that edits are lost on navigation/reload. After reload the unsaved A text is absent as warned; a fresh A edit then persists while B still survives. This is deliberate write suspension, not automatic retry or merge.

Additional exact-overlay replay: independent same-document FULL→NONE, five-level, legacy, corrupt-context, failed-FULL→NONE, and delete-all suite **6/6** passes (`spa.json`); unchanged owner witness's six tests pass (`author-witness.log`, not an independent oracle). Full `npm test` **172/172 + 270/270** using Node24/npm11, ffmpeg7/ffprobe and exact target Git metadata. Production build passed. Patch and tests were not applied to canonical #160.

This deterministic ordering does not establish atomicity, simultaneous successful read/write behavior, partial multi-key delete recovery, same-note conflicts, UX or data migration approval, WebKit/iOS/AT, deployment or final integrated-head behavior. The original report at owner `5737a9f` retains an earlier paragraph saying a recovered unsaved snapshot may supersede B; its later follow-up describes this new suspension correctly. The old warning should not be presented as observed behavior of the revised implementation without retesting other paths. Keep the product trade-off explicit and re-run on the actual integrated head; HOLD.
