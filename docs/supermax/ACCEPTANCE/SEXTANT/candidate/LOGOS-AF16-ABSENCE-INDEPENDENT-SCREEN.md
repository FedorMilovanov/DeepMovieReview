# LOGOS `af160f5` absence notice — independent SSR and test-sensitivity screen

**Scope:** isolated #160 `45284b9d2539fff0a3e2b5881707955b6de258e4`, with only component and new test from `af160f527787016135a280a53dce068a77cdaa86` applied cleanly; scoped two-path patch SHA-256 `ceb064f8a83dbee6ddf0515f2ab436966db890a390b25039934a812dfc3e8b04`. The donor's `package.json` hunk belongs to a different test inventory and was **not** used wholesale. A manual scratch union added the one new test token to the canonical 14-token list. With exact-head Git metadata and the existing locked installation (Node24/npm11/ffmpeg7), full `npm test` **199/199 + 274/274**, lint and typecheck pass. This manual union is not a clean apply of the donor's full commit.

## Actual React SSR A/B

[Independent SSR probe](../harness/probes/logos-af16-absence-ssr-independent.tsx) renders one synthetic `absentFromMaster` row and one synthetic cited row against the actual component. Baseline prints neither notice; patched component puts the visible «Заявлено, но не проверено» notice **only on absence**, retaining the normal row's evidence link. This is a positive result for the proposed component behavior; actual article content has no absence rows today. It is not a native/AT or visual evaluation. Raw output is in `baseline/logos-af16-absence/`.

Version clarification: LOGOS's own branch at this commit lacks `absenceOf` and `absenceBasis`, but they **do exist** on the tested #160 `45284b9` after `4bbc9d2`. The two observations concern different bases; no current data or signatures were invented. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7526811680).

## The new guard is insensitive to an inverted implementation

The four donor tests inspect source text with regex, not rendered DOM. In scratch only, change the conditional to `row.absentFromMaster ? null : (<small …>)`. This syntactically valid mutant **removes the notice from the absence row and incorrectly adds it to the cited row**, as independently shown by React SSR; nevertheless the new `node --test tests/absence-claim-marking.test.mjs` stays **4/4 PASS** because the regex matches the condition and a separate `: null}` elsewhere. The donor's unmutated implementation itself was correct on our fixture. Mutation restored after the control. Request a test of rendered absence and cited rows, with the inverted implementation demonstrably failing. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7526835594).

This is neither integration nor owner approval. HOLD, no foreign-ref writes, merge or deployment.
