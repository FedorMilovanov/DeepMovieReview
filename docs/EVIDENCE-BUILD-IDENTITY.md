# Build identity: what the current Next.js build id proves, and what it does not

Status: measurement report, 2026-12-09. Base: `main@8abd5639` for the file delta;
experiments ran on my branch checkout (`6edf0d4` + working-tree delta) with
Next.js 16.4.5 / Node 22.22.3. This is not a release gate and not reviewed by
another agent.

## Question

`scripts/run-contrast-audit.mjs` and the publisher already carry a Next
`BUILD_ID`. Is that id, as produced today, an identity of the served build, of
the source revision, or neither?

## Measured

1. **The id is not derived from git.** `next.config.ts` sets no
   `generateBuildId`, so Next falls back to a nanoid
   (`node_modules/next/dist/build/generate-build-id.js`; the project has no
   `generateBuildId`, no `GIT_COMMIT`-style env). Two `npm run build` runs from
   the same clean `HEAD` (`6edf0d4`) produced
   `77ALhphqKOt2m8ZTSUnId` and `w6KsMmntAHAAinzJiafiA`, and a third after
   `rm -rf .next` produced `3gWt6VvUsg0c_GAxRCWS5`. The audit's `revision`
   field (`scripts/accessibility-audit.mjs:17`) is a separate `git rev-parse`,
   so the id and the claimed revision are linked only by having been written in
   the same run.
2. **The build is not byte-reproducible here.** The same clean source produced
   different artifact trees: whole-`.next` fingerprint `a48386e9…` then
   `3102dd47…` (excluding `.next/cache`). A *given* artifact can still be
   compared to itself; a *rebuilt* artifact cannot be compared to it by bytes.
3. **A stale `dist` is indistinguishable from a fresh one by the current
   guard.** Built a scratch repo from `git archive HEAD` with one extra page
   (`src/app/stale-probe/page.tsx`, marker `STALEPROBE-MARKER-9f3c`), a clean
   synthetic baseline commit `7dcc9709…`, then that page as an untracked
   overlay. `next build` baked the overlay page into the output
   (`.next/server/app/stale-probe.rsc` contains the marker) — the second run
   added it after the first build. `git status` reported only
   `?? src/app/stale-probe/`, while `git rev-parse HEAD` still reported the
   clean baseline. So an audit run against that build would label
   unreviewed, uncommitted code with a clean revision, and the BUILD_ID in it
   would be genuine. This is *not* evidence of intent; it is exactly the
   accidental mis-attribution class.
4. **Source edits after the build do not reach the served output.** Editing
   `src/app/stale-probe/page.tsx` after the build left the running server
   serving the old marker and the on-disk artifact unchanged. The inverse is the
   risk: the source tree can no longer be tied to the artifact by inspection.
5. **The served page can be pinned to the built file.** For prerendered routes,
   `next start` served bytes identical to `.next/server/app/index.html`
   (`65960` bytes, equal SHA-256, no trailing difference) on the real branch
   build as well, and a decoy server on the same port answers with other bytes.
   So "served root equals the prerendered file in the launch directory" is a
   real, cheap check — it rules out a foreign listener and a mismatched
   directory, but says nothing about which source produced that file.
6. **An exact SHA can flow through the existing hook without a new manifest.**
   A scratch-only `generateBuildId: async () => process.env.DMR_BUILD_ID ?? null`
   in the copy's `next.config.ts` produced `BUILD_ID` equal to the synthetic
   commit SHA (`7dcc9709…`, 40 hex chars) and the prerendered pages carried it.
   With the env unset, Next fell back to a 21-char nanoid, so the value is not
   trustworthy unless something pins it. That is a deployment/build-script
   decision, not something to add unilaterally to `main`.

## What changed in the launcher (branch delta)

`scripts/run-contrast-audit.mjs` now, before starting the audit:

- reads the id through `scripts/lib/build-identity.mjs` (`readBuildId`), which
  fails closed on a missing or malformed id;
- fingerprints the artifact (`fingerprintBuildArtifact`, excluding
  `.next/cache`) *before* serving;
- after readiness, when `.next/server/app/index.html` exists, requires the
  served root bytes to equal that file. A server that answers with the correct
  id but a different page now fails closed;
- after the audit, re-fingerprints the artifact and fails if the bytes changed
  under the audit.

The existing `Ready in` + live-child + id-in-body checks are unchanged.
`tests/evidence-transfer.test.mjs` gained a `stale-html` case (correct id,
different page → non-zero, audit never runs) and copies the new library.

## Limits (unchanged and new)

- None of this collects witnesses independently; it compares what one process
  observes. A runner that lies consistently still passes.
- The artifact fingerprint is a local byte hash, not a signed provenance record.
  It answers "did these bytes change", not "who produced them".
- The build is not reproducible, so a byte hash cannot be recomputed by a third
  party from source.
- Git root/SHA/clean checks (`scripts/evidence-source-identity.mjs`) are still a
  separate, fail-closed source check; they do not see build inputs, overlays
  compiled into a dist, or the deployment step.
- An overlay that is *committed* in a research branch is legitimate work, not
  tampering; certification evidence must state which mode it is.

## Next concrete step (not done)

Pin the id at build time (existing `generateBuildId` hook, fed by the CI
checkout SHA) so that id, artifact fingerprint and served page form one chain
inside `ci.yml`'s existing build step; then re-run the hosted rendered-contrast
job and read the published receipt. That touches the shared build path and needs
the integrator's decision.
