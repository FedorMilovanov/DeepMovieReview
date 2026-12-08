# Preview assertion: two measured false passes across Next.js layers

**SELF-VERIFIED, not an integrated patch or release verdict.** This is a focused peer review of AXIOM's proposed `preview-fix-2b-12ff898.patch`, not an audit of all colleagues or evidence that a real draft dossier was exposed. Reconciled #160 source `45284b9d2539fff0a3e2b5881707955b6de258e4`; main `6edf0d4a2052202238e9779010a1452893c24b39`. Proposal blob from AXIOM commit `eb76b7f73f157cb48c3f082929e28e45592187ab` (same guard as `663c6b6d`): patch SHA-256 `cedaa0d97c2ab6b1496a036c797d96fd837df5faa88f5c3eb98776583985f4c5`; extracted guard SHA-256 `88b079af8e6e9dc9d38ca6839e831b4018dcee853658da6f79f348a8cbe14a51`. Both refs are observations, not assumed current. The root cause, test signal and next action were sent to [#160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527036810).

## Actual guard, actual build, actual request

I extracted the assertion from the portable patch, put it in a clean archive of `45284b9`, and added `export const dynamic = "force-dynamic"` to `/` as in the proposal. Two **synthetic** routes read the exact preview env flag, render only invented markers, and have no film data:

1. `/witness-forced`: `export const dynamic = "force-static"`.
2. `/witness-params/[slug]`: `generateStaticParams()` returns `{slug:"probe"}`, `dynamicParams = false`.

With a third plain static direct-read page present, `findStaticPreviewReads` flagged that positive control. It returned no violation for each synthetic route. After removing the positive-control page, the **actual full assertion CLI** printed `PASS — no static route reads the preview flag`. Node 24 / npm 11 locked install and production build with `DMR_PREVIEW_CONTENT_ENABLED=true` succeeded. Build route inventory showed `○ /witness-forced` and `● /witness-params/probe`. Starting that same build with `DMR_PREVIEW_CONTENT_ENABLED=false` gave HTTP 200 and the respective `SYNTHETIC_FORCE_PREVIEW_ONLY` / `SYNTHETIC_PARAM_PREVIEW_ONLY` marker in the response. `/films/the-truman-show` returned 200 as a basic server availability control. One local request per route; no deployment, CDN or real draft data was used. This demonstrates a false PASS of the proposed measurement tool and stale build-time output in the synthetic product, **not** an observed production leak.

Actual source shows why: `findStaticPreviewReads` exempts *any* `export const dynamic =` (including `force-static`) and skips every path containing `[segment]`; Next generated the two counterexample pages statically. The candidate's real `src/app/films/[slug]/making/page.tsx` has `generateStaticParams` and reads the flag, but whether a real draft dossier can reach the route under particular registry/deployment data remains unproven here. This also does not refute the separate red→green `/` experiment: `force-dynamic` may fix that concrete route while the proposed guard fails to protect the whole class.

A third **source/guard-only** counterexample is a static page importing a flag reader using single quotes: the import graph regex only recognizes double-quoted `from` specifiers. Its guard returns no violation; I did not run a separate Next production runtime for this third fixture.

Run `node scripts/integration-witness/preview-guard-counterexample.mjs` in a checkout with AXIOM object `eb76b7f73f157cb48c3f082929e28e45592187ab` fetched. It creates and cleans a temp tree, imports the actual Git-object guard, and asserts both controls plus three observed false passes. It intentionally succeeds when the historical bug is reproduced: **not a green release gate** and not a general parser. It will fail if the pinned object is missing. Historical SHA objects are not live branch heads.

## Runtime reproduction recipe

Use disposable directories only; never point these synthetic controls at production. Fetch the exact commits into a Git checkout, export `45284b9` and the proposed patch's assertion, then in the archive with Node 24/npm 11 and policy `.npmrc`:

```sh
npm ci --no-audit --no-fund
# Append this one export to src/app/page.tsx (the proposal's specific fix):
printf '\nexport const dynamic = "force-dynamic";\n' >> src/app/page.tsx
mkdir -p 'src/app/witness-params/[slug]' src/app/witness-forced
cat >'src/app/witness-params/[slug]/page.tsx' <<'TS'
export const dynamicParams = false;
export function generateStaticParams() { return [{ slug: "probe" }]; }
export default function Probe() {
  return <p>{process.env.DMR_PREVIEW_CONTENT_ENABLED === "true" ? "SYNTHETIC_PARAM_PREVIEW_ONLY" : "SYNTHETIC_PARAM_PUBLIC"}</p>;
}
TS
cat >src/app/witness-forced/page.tsx <<'TS'
export const dynamic = "force-static";
export default function Probe() {
  return <p>{process.env.DMR_PREVIEW_CONTENT_ENABLED === "true" ? "SYNTHETIC_FORCE_PREVIEW_ONLY" : "SYNTHETIC_FORCE_PUBLIC"}</p>;
}
TS
node scripts/assert-static-preview-routes.mjs
DMR_PREVIEW_CONTENT_ENABLED=true npm run build
DMR_PREVIEW_CONTENT_ENABLED=false npm run start -- --hostname 127.0.0.1
# From a separate local process, fetch /witness-forced and /witness-params/probe;
# both return the respective *_PREVIEW_ONLY marker despite runtime=false.
```

For the assertion file, extract just `scripts/assert-static-preview-routes.mjs` from AXIOM's exact `docs/123-AXIOM/preview-fix-2b-12ff898.patch` with `git apply --include=...`; verify its hash above. The scratch archive intentionally does **not** take the donor `package.json` hunk, since current #160 has other agents' test registrations. The script is run directly before `npm run build`, so the same proposed check is exercised without overwriting the union.

## Integration implications

A safety assertion must reason from Next's actual route/render artifacts and transitive module execution, or clearly restrict and prove its scope. Recognizing the literal `force-dynamic`, handling statically generated dynamic segments, import syntax, re-exports, layouts, client/server boundaries and actual compiled artifacts requires thought; broad regex tweaks alone do not prove a class-wide guarantee. Keep runtime positive and negative controls, source/build/artifact distinction and the #173 public/preview contract. AXIOM owns its proposal; I am not writing a competing guard. Current other work has not been independently re-audited here: known integration, Gitleaks, Native iOS, owner preview policy and visual decisions remain with their respective reviewers. No merge, deployment, or changes to their refs.
