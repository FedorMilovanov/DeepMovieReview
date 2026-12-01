# Asset catalog

This catalog describes the source families in `DMR-art-pool-v1`. Exact paths, byte sizes and SHA-256 hashes are in [`MANIFEST.json`](./MANIFEST.json). The original audit, inventory, prompt bank, QA report, bug list, reserve and repo-fit notes are preserved in [`source-notes/`](./source-notes/); treat them as historical inputs, not current authority.

| Family | Contents | Initial handling |
|---|---|---|
| `backgrounds/` | 12 cinematic section/background masters | Evaluate individually; compare with existing `public/art` plates before promoting |
| `cores/` | CORE/FIELD conceptual compositions | Candidate visual language; do not force into unrelated 2.39:1 slots or crop without review |
| `textures/` | Grain/halation, fracture, fog, film dirt, emulsion and divider assets | Evaluate as restrained overlays; check tiling, opacity, contrast and mobile cost |
| `splits/` | SVG split/divider compositions | Validate geometry, responsive behavior and semantics before use |
| `depth/` | Grayscale depth maps | Treat as data textures, not ordinary visible images; verify bit depth, channel mode and renderer expectations |
| `corner/` | SVG corner ornaments and CSS | Optional signature decoration; verify overlap, hit testing, forced-colors and responsive scale |
| `icons/` | SVG icon set, sprite, TSX wrapper and PNG scale exports | Prefer accessible inline SVG/component integration; validate `currentColor`, viewBox and security |
| `empty/` | Empty/search/notes/locked/error/atlas illustrations | Candidate interface states; verify meaning and accessibility; keep text/actions in DOM |
| `covers/` | Cover/hero imagery and JPEG alternative | Evaluate crop, focal point, compression and current hero direction |
| `og/`, `posters/` | Social preview and poster compositions | Legacy-brand review required; do not publish automatically |
| `brand/` | Marks and header lockups | Legacy-brand review required; not approved as current identity |

The counts above describe the source archive, not the number of assets approved for production. Consult the per-file manifest for exact inventory.
