# SEXTANT — NEXUS b477 PDF inventory fix, independent real-PDF recheck

## Result

NEXUS fixed the **previously demonstrated filename/level/JS and duplicate inventory failures** for the sampled scenarios. Exact inspector on current #172 `20b18bcf54ed2d38de7cfc25121483312417cc7b` is the b477 fix, SHA-256 `64bbc7402b6e8ba4689918d63f8c62b528dca8d0ca10d6bd06ddf56538fd518c`; compared to exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`, SHA-256 `9ad131ec05643db5ed118b0f67987bc946fd58b5e9f32164234912135ced98cc`. Actual CLI A/B over synthetic real PDFs, PyMuPDF 1.26.7, same independently defined 17 names/markers as our earlier screen.

| Case | #160 inspector | b477 inspector |
|---|---:|---:|
| Positive 17; FULL markers; eight equal normalized hashes | 0 | 0 |
| duplicate NONE/JS instead of FULL/noJS; duplicate MINOR/JS instead of MINOR/noJS | 0 / 0 | 1 / 1 |
| all nine level files/records set to NONE/JS | 0 | 1 |
| FULL/noJS declared NONE and contains NONE | 0 | 1 |
| swapped FULL/noJS and NONE/JS bodies **and** records | 0 | 1 |
| swapped MINOR JS/noJS flags | 0 | 1 |
| matrix theme/background/opened wrong | 0 each | 1 each |
| 16 entries; valid-metadata FULL→NONE or NONE→FULL body-only; unequal matrix text | 1 each | 1 each |

Positive `--prune` retains exactly the two representative matrix PDFs on both. For all-nine corruption, FULL/noJS declared NONE, or swapped flags, b477 exits 1 **before** pruning and retains all 17; #160 exits 0 and leaves two. Existing FULL-marker checks now follow the enforced filename-level binding for correct-typed normal entries. Positive does not assert actual browser JS state or print legibility.

## Small remaining contract discrepancies, not a regression from #160

NEXUS's [handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/172#issuecomment-7508381840) describes matching five fields for each entry; actual preflight verifies `theme`, `background`, `opened` only in the matrix branch. Synthetic `level-minor-js.pdf` records with `theme=light`, `background=true` or `opened=true` each exit **0**, despite the actual producer assigning dark/false/false; with `--prune` each leaves just two representative PDFs. Likewise `javascript: 1` for the JS level file passes Python equality (`1 == True`) even though the producer emits a JSON boolean; matrix branch already checks `is True`. These are adversarial synthetic manifest controls, not evidence the actual producer produces wrong values or JS execution. The previous shared NONE/MINOR body-only swap with matching fixture projections also passes both, since no independent per-level content oracle exists.

Recommended small owner follow-up: for `level-*` enforce expected `theme="dark"`, `background is False`, `opened is False`, and `javascript is want_javascript` (strict JSON bool), plus positive/negative tests. No need to invent real-product level markers or start another browser campaign. Whether to require the three non-name fields as a contract is the owner's integration decision; the known primary filename/level/JS scenario fix is still a genuine improvement. MAX retains the single integration writer and final-head gates.

## Method / reproduce

[`harness/probes/pdf-inspector-b477-owner-recheck.py`](../harness/probes/pdf-inspector-b477-owner-recheck.py) SHA-256 `8af10373489cba427230324afe768323c4102cca78715eabbcf093240779a7ba`; [results](../baseline/pdf-inspector-b477/results.json) SHA-256 `acfe77125112d5b75cba1f318371eb960617af603f1795b0a8cdcf1ca87de479`. The JSON label `prototype` refers to the exact owner CLI, not our old scratch prototype. Fixtures are independently generated one-page PDFs and are removed from temporary directories; names, dimension metadata and the three Russian FULL-only phrases come from the independent oracle, not the mutated manifest. Runs compare real CLI exit, markers, 8-hash parity and prune survivor count; no browser/actual generated artifact/native test.

```sh
git show 34daf42a174e0e5bccaf9e90be41262a026207b6:scripts/inspect-reading-pdf.py > /tmp/pdf-base.py
git show 20b18bcf54ed2d38de7cfc25121483312417cc7b:scripts/inspect-reading-pdf.py > /tmp/pdf-owner.py
python docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/pdf-inspector-b477-owner-recheck.py /tmp/pdf-base.py /tmp/pdf-owner.py /tmp/pdf-owner-results.json
```

Requires PyMuPDF 1.26.7, Python 3, and `/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`. Output paths must be disposable: the CLI intentionally deletes PDFs on successful `--prune`. Hosted tests, whole Reader branch, visual checks and final integration head are outside this screen; no foreign refs modified.
