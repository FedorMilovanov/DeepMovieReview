# SEXTANT — independent PDF inspector screen, current Reader `f9bccdf`

## Scope and identity

On 2026-11-30 screened the **actual unmodified CLI** `scripts/inspect-reading-pdf.py` on Reader #172 `f9bccdfdaff78f3c691ce3852669568b2d78ddcf` (empty CI retrigger of `2294eaff43d4b9f7f8d68f59963e455f4a9ccda2`); its SHA-256 is `9ad131ec05643db5ed118b0f67987bc946fd58b5e9f32164234912135ced98cc`, byte-identical to #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`. The producer SHA-256s differ: Reader `7f1a9fbf37435d15729815cda23fd181cde0ca2820bddb1ecee50afaed4f1f39`, #160 `97a5c9ee4e6c66e7e6a17d887d3088d78a702f057fc2de273d47086df3b4138e`. In both, the relevant producer enumerates the same eight FULL/JS matrix names and nine level names with theme/background/opened metadata.

This independently reproduces and narrows [ASTRO's report](https://github.com/FedorMilovanov/DeepMovieReview/pull/174#issuecomment-7506053688): **the exact inspector is not a reliable 17-scenario inventory gate**. This defect is shared with #160, not shown introduced by Reader. No browser was run: fixture PDFs and manifests are synthetic real PDF inputs, not evidence of actual producer output, reading layout, no-JS execution, print legibility, WebKit/native, or end-to-end acceptance.

## Method and controls

`harness/probes/pdf-inspector-2294-independent.py` (SHA-256 `6932305a23aafbfed9589cc49d6f8a594535e7fff02b5004b93dee9752b20188`) creates fresh actual PDFs with PyMuPDF 1.26.7/DejaVu Sans, a 17-record Chromium-shaped manifest, and runs the exact CLI in a subprocess against each isolated temporary directory. The independent oracle derives expected filename, level, JS, theme, background and open state from an explicit scenario table, **not from the manifest under test**; it extracts the PDF and checks the three known Russian FULL-only markers, requiring all in FULL and none in non-FULL. A separate synthetic level witness distinguishes fixtures (not an assertion that this marker exists in the product). Eight FULL variants contain identical text. PDF text lines can wrap: marker comparison normalizes Unicode and alphanumerics. The first exploratory run compared raw wrapped strings, falsely flagged correct FULL pages, and was discarded; after correcting the independent oracle, the positive control and all expected-outcome assertions pass. Raw passing results: `baseline/pdf-inspector-2294/results.json`, SHA-256 `f263e46dae789712ec16ccc5fe8b78134387a262db6c1d024817d5bc71f93b17`. Temporary raster/PDF files are intentionally not committed.

| Case (all real synthetic PDFs) | Exact | Inventory prototype | Independent oracle / explanation |
|---|---:|---:|---|
| Positive complete 17 / FULL markers / 8 equal matrix | 0 | 0 | no issues; 8 normalized CLI hashes, one unique |
| duplicate NONE/JS replaces FULL/noJS entry | 0 | 1 | duplicate + missing key |
| duplicate MINOR/JS replaces MINOR/noJS | 0 | 1 | duplicate + missing key |
| all nine level files declared NONE/JS and contain NONE | 0 | 1 | metadata and FULL/noJS marker mismatch; ASTRO-shaped counterexample |
| FULL/noJS declared NONE, contains NONE | 0 | 1 | FULL marker missing, metadata mismatch |
| FULL/noJS declared NONE, contains FULL | 1 | 1 | existing non-FULL leakage check catches this specific case |
| swap FULL/noJS and NONE/JS records **and** PDF bodies | 0 | 1 | filename-level-JS mismatch, independent FULL marker detects both |
| exchange MINOR JS/noJS flags | 0 | 1 | metadata mismatch |
| JS flag integer `1` instead of boolean | 0 | 1 | type mismatch |
| wrong matrix theme, background, or opened (three cases) | 0 | 1 | metadata mismatch each |
| matrix PDF declared NONE with NONE contents | 1 | 1 | exact fails its matrix count (7), not inventory validation |
| unknown filename replacing FULL/noJS | 1 | 1 | exact fails matrix count (9), not inventory validation |
| missing manifest entry (16 total) | 1 | 1 | existing length check |
| replace FULL PDF body only with NONE; inverse | 1 / 1 | 1 / 1 | existing FULL marker / leakage checks work when metadata is truthful |
| one matrix FULL text differs | 1 | 1 | existing 8-hash text parity check works |
| swap only NONE and MINOR PDF bodies, keep records | 0 | 0 | synthetic level witnesses differ; existing expected section lists happen to be shared by this fixture |

With `--prune`, exact exits 0 on the all-nine corruption, single corrupt FULL/noJS, and exchanged JS flags; in each it retains just the two representative matrix PDFs, deleting the corrupted level PDFs. The prototype exits 1 **before prune** and retains all 17 for these cases. Positive prune exits 0 with two intended PDFs for both.

## Small portable prototype, not an accepted production fix

`baseline/pdf-inspector-2294/inventory-prototype.patch` SHA-256 `bffe08e1e001f258a0d114aa73401684856ea9a3566e7445d8937890f4e5bb70` adds an expected 17-name mapping and validates uniqueness, filename ↔ level ↔ strict boolean javascript, theme, background and opened **before inspection and pruning**. It leaves existing FULL-only markers, text parity, renders and prune policy intact; it applies cleanly to the exact inspector. Prototype source SHA-256 `3bc20dacff1855951ff6023128259ef3531af3a72ded9a5c56f0b01fffac8e31`. Tests above are sensitivity controls for this local suggestion, not a claim owner adopted it or ran its CI. Reader owner should adapt and add regression tests to the existing inspector and verify actual generated manifests; MAX may selectively integrate the reviewed change. No foreign refs changed.

**Residual limits:** metadata validation cannot establish that the browser actually ran without JS, nor prove theme/background/disclosure or PDF provenance. The existing three fixed FULL markers become filename-anchored once the level metadata is validated; separate FULL-only text controls above independently confirm this. Shared or empty projected items can still conceal same-shaped non-FULL body swaps, as the NONE/MINOR fixture demonstrates. Product-specific independent unique-level assertions would require trustworthy stable markers; the synthetic witnesses cannot simply be installed as real-product expectations. Also, this does not solve malformed PDF handling/races comprehensively, visual legibility, or physical print. Keep real generated artifact inspection and applicable CI/native gates.

## Reproduce

From the repo with Git objects fetched, Python 3 and PyMuPDF 1.26.7 plus `/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`:

```sh
mkdir -p /tmp/pdf-screen/{exact,prototype}
git show f9bccdfdaff78f3c691ce3852669568b2d78ddcf:scripts/inspect-reading-pdf.py > /tmp/pdf-screen/exact/inspect-reading-pdf.py
cp /tmp/pdf-screen/exact/inspect-reading-pdf.py /tmp/pdf-screen/prototype/inspect-reading-pdf.py
(cd /tmp/pdf-screen/prototype && patch -p2 < "$OLDPWD/docs/supermax/ACCEPTANCE/SEXTANT/baseline/pdf-inspector-2294/inventory-prototype.patch")
python docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/pdf-inspector-2294-independent.py /tmp/pdf-screen/exact/inspect-reading-pdf.py /tmp/pdf-screen/prototype/inspect-reading-pdf.py /tmp/pdf-screen/results.json
```

Use a clean temp directory; the CLI `--prune` intentionally deletes inputs on success. The harness enforces all expected exit codes, marker oracle, equal matrix hashes and prune counts, and returns nonzero if they change. It does not run 17 browser audits.
