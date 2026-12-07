# Public surface access smoke — run locally, exit 0

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Tree `0b1c953c` (product =
`a804aa9d`, unchanged since the behavioral block). Date 2026-12-07.

## What ran

The CI step "Public surface access smoke test" (`.github/workflows/ci.yml:458+`,
179 script lines) extracted verbatim from the YAML and executed locally with the
exact CI recipe:

```bash
export DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test
export DMR_PREVIEW_CONTENT_ENABLED=false
rm -rf .next && npm run build           # "Build public surface without preview content"
bash /tmp/public-smoke.sh               # the unmodified CI step body
```

The first extraction attempt bled into the next job's YAML (`accessibility-axe:`
key became a shell line, exit 127 at line 181) — re-cut at the job boundary
(179 lines, ends at the final `fi`); the artifact did not affect any check.

## Verdict

**exit 0** — `Verified public homepage state: published`.

## What this closes

This is the last AGENTS.md quality-gate item my line had not executed locally:
"…a clean public production rebuild and public access/security smoke checks".
The smoke covers: security headers; the published homepage state and its
`noindex` contract; robots.txt/sitemap.xml under the launch flag; draft and
fixture film protection (`/films/pilot-film` soft-404, preview-route
fixture-leak guard); `/article` 308 redirect; semantic soft-404; spoiler
projection; absence of internal tokens in public HTML.

## Recovery context

The sandbox reset earlier the same day (NOTE-SANDBOX-RESET.md) was recovered
losslessly (remote `a804aa9d` readback + stash archive). The environment was
rebuilt from the registry-only recipes: node v24.23.0 (`node@24` npm package),
`npm ci` 0 vulnerabilities, ffmpeg n9.0.2 (`imageio-ffmpeg` venv),
ffprobe N-66595 (`@ffprobe-installer/ffprobe`), Chromium 158.0.8127.0
(`@sparticuz/chromium` + `al2023.tar.br` → `LD_LIBRARY_PATH=/tmp/al2023libs/lib`).
Full gates on the rebuilt environment: tsc 0 · lint 0/0 · `npm test` 176/176 +
267/267 · this smoke exit 0.
