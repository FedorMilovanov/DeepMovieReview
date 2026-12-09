# PULSE · re-verification on merged `main` = `c54249a5` (2026-12-09 ~03:00Z)

Exact `main` worktree, fresh policy install, preview production build, `next start`, Chromium 158.

- browser-audit (all profiles): **570 PASS / 0 FAIL, exit 0** (`browser-audit-main.txt`).
- Save-Data sweep, 7 routes @390 with scroll to bottom (`save-data-routes-and-revocation.json`):
  `/`, `/films`, `/films/the-truman-show{,/making,/article,/dive}`, `/methodology` — with `saveData=true`:
  `data-data-saver=true`, **0 `.mp4`/`.webm` requests, 0 bytes, no `<video>` with a source**, 0 console/page errors.
  Control (`saveData=false`): `/` requests 2 mp4 (1 757 847 B) as before; all other routes 0 mp4 (emblem is hover-only) — unchanged.
- Revocation on `/` @1280: 2 videos with src → flip `navigator.connection.saveData=true` + `change` → **0 with src, 0 mp4 requests after flip**.

Nothing new found in the runtime/Save-Data lane on `main`. Known open item from the earlier measurement: film-page font-swap CLS
0.0283 @390 (see `patches/pulse-fonts/README.md`), fixed by the pending fonts portable.
