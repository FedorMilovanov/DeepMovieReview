# arena/43849a52 · block delivery 2 — probe races, flavor coupling, full battery

Date: 2026-12-06/07 · same session and baseline as DELIVERY.md (block 1).
All runs against the delivered tree (HEAD after block 2), Node v24.23.0,
Chromium 153 (@sparticuz), prod `next start` builds on :3219 (public) and
:3220 (preview, same sources with DMR_PREVIEW_CONTENT_ENABLED=true).

## Own findings and fixes in this block

1. **reading-quality probe race (own finding, FIXED).** "outline: modified
   click opens the projected fragment in a new tab" flaked with two failure
   modes (popup url() read while still about:blank → empty hash; ctrl+click
   swallowed while the panel settled → no page event). Bisect proved NOT a
   product regression: baseline 34daf42a 33/0, styles commit 33/0, media
   commit 33/0 on re-run after a 32/1 — same build flips. Fix is probe-side
   determinism only: wait for the panel link to be visible, then
   `waitForURL(url => url.hash === hash && spoilers === "NONE")` on the popup
   before the SAME strict assertions. Verified 33/0 twice in a row.
2. **study-evidence РЕД.56 flavor coupling (own finding, FIXED).** The check
   required the signed pair «Опубликовано» + «В разработке» unconditionally,
   but `src/data/cover-reel.ts` deliberately drops draft cards from public
   builds (in-code contract; ci.yml runs this tool with
   DMR_PREVIEW_CONTENT_ENABLED=true). Against a public build the check failed
   every time (29/30). Root cause layers discovered:
   - build flavor (preview vs public) decides which cards exist;
   - the signed markup contract (domain test "cover reel states the draft
     status once, in the right slot", MAX SOLO W9) pins the draft badge to
     ONE right-slot `.coverReelStatus` element WITHOUT data-state, while the
     probe collected only `.coverReelAvailability[data-state]` — so РЕД.56
     could never observe a draft badge on ANY build.
   Fix: the check is now flavor-aware (REEL_FLAVOR env or DOM derivation)
   with per-flavor negative controls (public: no draft card and no «В
   разработке» marker on the page; preview: exactly the signed pair), and the
   probe collects both badge slots per the W9 markup contract. The W9 domain
   contract is untouched and green. Verified: public 30/0 AND preview 30/0
   (pair `[{published, Опубликовано}, {draft, В разработке}]` observed).
   `study-evidence.yml` now declares `REEL_FLAVOR: "preview"` beside its
   existing DMR_PREVIEW_CONTENT_ENABLED (declaration only).
   Residual design debt for the owner: two badge mechanisms (left
   `.coverReelAvailability[data-state]`, right `.coverReelStatus` without
   state) — machine-readability vs W9's signed visual. Not merged unilaterally.
3. Full browser battery on the delivered tree (public build): canonical
   reader 91/91 · axe chromium 31/0 · rendered contrast chromium 23/0
   (through the ported R73 measure-first predicate) · mobile 16/16 ·
   outline handover 8/8 · homepage 42/42 · reading-quality 33/0 ×2 ·
   study-evidence 30/0 (both flavors) · session-evidence all-pass ·
   evidence-confidence exit 0 · npm test 265/265 + 173/173 contracts ·
   tsc 0 · next lint 0/0 · next build 0.

## Method notes (reproducible)

- `next build` REUSES cached static pages: rebuild with `rm -rf .next` when
  the preview-content flavor changes (ci.yml does this; reproduced here).
- Gate scripts default to http://127.0.0.1:3212 — always pass BASE_URL.
- study-evidence honors CHROMIUM_PATH (not CHROME_BIN); reader scripts honor
  CHROME_BIN; ios-observer honors DMR_CHROMIUM_BIN (env naming debt, block 3).
