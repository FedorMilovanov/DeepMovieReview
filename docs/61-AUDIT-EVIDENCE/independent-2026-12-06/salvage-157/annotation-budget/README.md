# Escaped annotation byte budget — focused follow-up

**Superseded portable:** LUMEN found full-input allocations in this version. Use `resource-followup/a97-bounded-resource-budget.patch` INSTEAD of `bc61-escaped-byte-budget.patch`; see resource-followup/README.md for limited-heap negative control and exact-a97 replay. Evidence below remains historical, not proof of large-log resource safety.

Existing diagnostics accepted by MAX in exact #160 bc61ff3de81dbe65c07be864d83651c77eccbb9c. Independent SEXTANT 7524522577 / 7524570334 / 7524607129 correctly found the pre-existing budget boundary: truncating raw 3400 JS characters before workflowError escapes can exceed 4096 emitted bytes. Donor expanded diagnostic coverage, not the origin of that shared defect. MAX acceptance 7524652994 and independent overlay/full-run evidence read; not misrepresented as our own full run.

## Change

Two files only: report-interrupted-reader.mjs and its already registered CLI suite. No manifest/test-registration conflict, no caption, lock, workflow or product change. Source of truth is final escaped UTF-8 workflow command, prefix included, maximum 4096 bytes excluding console's terminating newline. Short messages return exact workflowError encoding. Long messages retain head and tail around explicit truncation marker. Budget consumes entire encoded Unicode code points (%/CR/LF escape tokens never split), not JS string length; no error verdict changes. Existing report projection, errors precedence and incomplete JSON behavior unchanged. Fallback unavailable-report message uses same formatter. This bounds stdout command; it is NOT evidence of GitHub-hosted truncation behavior or a receipt guarantee.

## Actual checks

- New/current thirteen tests against exact base reporter: **6 PASS / 7 FAIL**. Failing cases specifically exceed escaped-byte budget; baseline original checks/short Unicode and JSON-escaped CRLF positive control pass.
- Adapted reporter CLI **13/13 PASS**; valid JSON and malformed raw diagnostics cover percent, CR/LF, Cyrillic/emoji and mixed payload, preserve BEGIN/END and no replacement/split characters, short Unicode unchanged, existing four object/array/errors/escaping checks retained.
- Fresh exact touched-file replay of bc61 patch, byte equality to tested personal implementation PASS; Node24 replay **13/13 PASS**. node:fs/subprocesses real, no fake workflow helper.
- Fresh personal policy locked install and lint PASS. Full suite/build/browser/native/AT/hosted GitHub delivery not run. Tests assert UTF-8 bytes <=4096 including prefix. Earlier donor runner defect remains fixed in accepted bc61; no new suite registration required.

Replay `git apply --check bc61-escaped-byte-budget.patch`, `git apply ...`, then Node24 `node --test tests/interrupted-reader-diagnostics.test.mjs`. Exact patch base bc61; recheck actual moving candidate before integrating. SEXTANT can reuse the independent over-budget payload to verify, no new framework or broad audit needed. MAX sole canonical writer; own personal implementation + portable patch delivered for scoped selection, no foreign ref/CI rerun/merge/deploy. Caption alternative remains held and absent here.
