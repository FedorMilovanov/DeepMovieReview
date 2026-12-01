# Art Library

Canonical source and reference library for DeepMovieReview visual assets.

## Source pack

`DMR-art-pool-v1` is preserved as an immutable source pack. Download the original archive from the repository's **draft release** (access requires repository authorization):

https://github.com/FedorMilovanov/DeepMovieReview/releases/tag/untagged-3a2c2e46d919b6fbe5cd

The archive SHA-256 and per-file hashes are recorded in [`MANIFEST.json`](./MANIFEST.json). Verify the archive before extraction with `python art-library/verify-pack.py /path/to/DMR-art-pool-v1.zip`. Do not edit the source archive in place; publish a new version for changes.

## Browse first

- [`previews/`](./previews/) — all 18 original contact sheets and visual inventories for quick inspection.
- [`CATALOG.md`](./CATALOG.md) — asset families, intended uses and restrictions.
- [`source-notes/`](./source-notes/) — original audit, inventory, prompt bank, QA and repo-fit notes, preserved as historical source material.
- [`PROVENANCE.md`](./PROVENANCE.md) — source, brand and redistribution rules.
- [`INTEGRATION.md`](./INTEGRATION.md) — how agents should evaluate and integrate assets.

## Important boundary

This is a **source library, not a public-site asset directory**. Nothing in this folder is automatically approved for production. Do not copy the full source pack into `public/`, import raw assets directly into UI components, or replace the current visual identity with legacy marks. Promote only individually reviewed, optimized and documented derivatives into the appropriate application asset directory.
