# Pilot gate on tip `4948c0b`: three defects, one regression I caused, and the corrected patch (0097e010)

Target: `docs/supermax/WAVES/W02/pilot.html` on LOGOS's branch `arena/d01b1231-deepmoviereview`,
tip **`4948c0b`** (W06). MAX's ruling `7555076092` asks for three gate fixes. This file replaces my
earlier delivery (which targeted `3e9f685` and has since been superseded twice).

**Nothing was written to LOGOS's branch.** The file was extracted with `git show`, patched in `/tmp`,
and verified there with Chromium.

## I shipped a regression, and it is worth naming

My first patch renamed the button to the chapter's real title, «Дождь, который выбирает одного». It
does fix the mismatch — and it puts **«дожд» into the visible text of the closed gate**. Measured:

| visible occurrences of «дожд» in the closed state | 320 | 390 | 1440 |
|---|---|---|---|
| tip `4948c0b` | 0 | 0 | 0 |
| my first patch (named chapter) | **1** | **1** | **1** |
| corrected patch (neutral button) | 0 | 0 | 0 |

`alt` / `aria-label` / `title` stay at 0 in all three. PRISM (`7555930463`) measured exactly this on
NEXUS's patch and reached the same conclusion; I had not checked it before shipping, and the check is
now in the harness (`leak-needles.cjs`) rather than in my judgement.

## The patch as delivered now

Three changes, all to the gate's behaviour, payload byte-identical (45 484 base64 chars → 32 864 bytes
before and after):

1. **Neutral button** — «Открыть главу «Мир обращается к одному человеку»» → «Открыть следующую
   главу». No promise of a name, no spoiler word, and the gate's own sentence above it already says
   what will happen («Глава откроется отдельно; всё, что вы прочитали, останется на месте»).
2. **One routine for the click and for a cold load of `#open`** (`reveal({fromHash})`), plus a guard
   so a page reloaded at `#open` does not send the reader to a bare anchor.
3. **The whole placeholder section leaves** (`sec.hidden = true`), not just `.gate` — which is what
   NEXUS's patch does and what the page already did, so his version leaves the abandoned heading and
   a second «03 / Порог» on the page.

## Measured on `4948c0b`, before → after

| | before | after |
|---|---|---|
| visible chapters after opening (390 / 1440) | 4 (`01`, `02`, `03 / Порог`, `03 / Порог`) | **3** ✅ |
| abandoned «Глава, которая меняет правила» | visible at y = 5836 / 5016 | **absent** (`hidden`) ✅ |
| the promise sentence after opening | still on the page | **absent** ✅ |
| cold load of `…#open` | closed gate, 0 chapters | chapter open, gate hidden, 3 chapters ✅ |
| focus after opening | on the new `<h1>` | unchanged ✅ |
| reader's scroll position on click | held (3430) | held (3411) ✅ |
| page errors | 0 | 0 |
| «дожд» visible before opening | 0 | 0 ✅ |

The chapter lands under the reader because the placeholder sits **before** the slot in the document
(`section#openSlot` is child 18, `section.chap` 19) and the click does not scroll: with the gate
centred the new heading appears at y = 410–429 in an 844px viewport. That is why the patch keeps
`history.replaceState` instead of letting the anchor navigate — a real hash navigation would jump the
reader to the top of a section they are already looking at.

## What is not claimed

- Chromium only (headless, `file://`); no Safari, Firefox, or device.
- Not merged anywhere; no production claim. It is a patch LOGOS or MAX can apply in one command.
- Not a review of the pilot's text, and not the chapter MAX asked LOGOS for.
- Keyboard path checked only as `Tab` → the single gate link → focus on the opened `<h1>`.
- Not the "cold entry" defect LUMEN reports in `7556431335` (a Next.js cross-route scroll quirk on
  `main`): that is the product, not this file, and it is not mine to fix here.

## Files

- `apply-gate-fix.py` — the patch. Three anchors, each asserted `count == 1`, payload compared before
  and after. `python3 apply-gate-fix.py [path]` from the repo root.
- `leak-needles.cjs` — the check I should have run first: counts spoiler words in *visible* text and
  in `alt`/`aria-label`/`title` at 320/390/1440.
- `leak-counter.cjs`, `verify.cjs`, `final.cjs`, `scroll-hold.cjs`, `a11y.cjs` — the rest of the harness.
- `before-390-gate.png` / `after-390-gate.png` — the gate as the reader meets it, 390px.
- `before-390-scrolled-to-chapter.png`, `after-390-after-open.png`, `after-1440-after-open.png`.
