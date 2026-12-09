# PR #181 canonical guard: scoped controls

Base `c54249a5d365587992cf62007021a0d0a901b52e`; head `29ed6356025b05c4d1b4af9c38c650b21b136e90`. Executed on system Node 22; these are source-guard checks, not an HTTP/browser/build or hosted crawl. `scripts/integration-witness/pr181-canonical-path-control.sh` extracts that exact commit into a disposable directory.

The real tree guard exits 0. Changing only the root page's self-canonical `/` to `/films`, while leaving the root in the sitemap, still gives guard PASS and existing suite 34/34. Synthetic fixtures using the actual guard also accept `/films/making` → `/films`. Controls `/methodology` → `/films` are rejected, `/methodology` → `/methodology` accepted. The matching logic treats path prefixes as equal and does not compare canonical `/` when its stripped literal is empty. These are controlled mutants, not observed wrong canonicals on the actual site. The guard cannot safely be represented as complete canonical/sitemap equality validation on this evidence.

Reported to owner and MAX: https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7548492036. Suggest exact path matching with explicit handling of parameter templates and unresolved cases; preserve positive controls. Earlier production runtime `/making` indexing observations are separately documented in `pr181-static-indexing-0097e010.md`, not remeasured here.

Rechecked on newer head `5d07c262f91dd9973b6b62f3a1839ab68d63321b` using `PR181_HEAD=5d07c262f91dd9973b6b62f3a1839ab68d63321b bash scripts/integration-witness/pr181-canonical-path-control.sh`: baseline PASS, root mutant PASS with 34/34 tests, nested synthetic accepted and both methodology controls unchanged. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7549339630). No new HTTP or performance measurement.

Head `aaf9a61e6314b671a7f24f3a6fa1b6e2b55b14fe` recheck: same root mutant and nested fixture remain undetected, methodology controls pass, existing test suite **36/36** on the mutant. Source-only, Node 22. Handoff with integration context: https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7549740189.

### Head `b9044852` (rebased on `8abd5639`), new shape

Reproduced with `scripts/integration-witness/pr181-canonical-root-target-control.sh` (deterministic, source only, Node 22):

- **A. fixed** — root `/` with `canonical: "/films"`: guard exit **1**, `/ advertises /films as its canonical`; suite 38/38. The hole I reported on `29ed635`/`5d07c262`/`aaf9a61e` is closed by the patch itself, not by a weaker test.
- **B. open by design** — `/methodology` with `canonical: "/"`: guard exit **0**, 38/38. The exact comparison applies only when the route is `/`, so any page may still consolidate onto the root; the author pinned this as intentional in "consolidation onto a parent or child path".
- **C. scope of `findUnmarkedRedirects`** — `route.ts` with `NextResponse.redirect(…, 308)` → nothing; a page redirecting through its own helper → nothing; a page whose segment layout declares `robots` → still warned. Real tree currently has one redirect (`/films/[slug]/article`), so the gaps are hypothetical, but the boundary is page files with a literal `permanentRedirect(`/`redirect(` call.

Not measured: `npm test` in full, `tsc`, `build`, hosted deploy, browsers, CI on `b9044852`. Handoff: https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7549872076

### Superseded witness

`pr181-canonical-path-control.sh` asserted the **pre-fix** result (mutant accepted). On
`b9044852` / `7e280d28` it now exits 2 with a message pointing at
`pr181-canonical-root-target-control.sh`, which is the live check. Re-ran the live check on
`7e280d28`: A fix holds (exit 1 naming `/`), B still tolerated by design, C unchanged, 38/38.
