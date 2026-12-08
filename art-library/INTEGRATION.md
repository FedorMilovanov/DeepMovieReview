# Integration contract

## Before using any asset

1. Read [`../docs/01-VISUAL-CONSTITUTION.md`](../docs/01-VISUAL-CONSTITUTION.md) and this library's [`PROVENANCE.md`](./PROVENANCE.md).
2. Inspect the relevant contact sheet in `previews/`, then inspect the original asset at full resolution.
3. Search the application for an existing equivalent and check its current manifest/registry before creating or importing anything.
4. Confirm semantic fit: the asset must reinforce the page's narrative function, not merely add decoration.
5. Check focal point, text-safe zones, crop at desktop/mobile, contrast, reduced-data/quality tiers, print behavior and loading cost.
6. Record a decision: `candidate`, `approved`, `integrated`, `rejected` or `deferred`, with evidence and rationale.

## Production promotion

- Keep masters in the source pack; never overwrite them.
- Generate derivatives reproducibly with an explicit command and pinned tool version.
- Prefer the smallest format that preserves the required visual quality. Do not assume AVIF is always smaller or visually superior; compare measured outputs.
- Use SVG only after validating XML, viewBox, strokes, `currentColor`, accessibility and safe rendering. Avoid injecting untrusted SVG markup.
- Register every production asset in the project's canonical visual asset manifest/registry. No unregistered files in `public/`.
- Keep semantic content and controls in the DOM. Decorative assets must not carry essential information.
- Respect `prefers-reduced-motion`, data-saving/quality tiers, forced-colors, print and mobile behavior.
- Run the relevant image, visual, accessibility, performance and build gates on the exact commit SHA.

## Prohibited shortcuts

- No bulk-copy of the archive into `public/`.
- No silent logo/brand replacement.
- No use of poster/OG/cover artwork as film stills or evidence.
- No cropping or compositing that changes a source's meaning without recording the transformation.
- No weakening budgets, tests, contrast or accessibility requirements to accommodate an asset.
- No claiming an asset is approved merely because it exists in the pack or was used in an earlier branch.
