# Brand rename CAUSTICS → MOVIE (#152, owner decision 09.12) — gate and asset survey, 0097e010

Scope of this file, per the assignment for `0097e010` in #152: known cross-layer defects and the
sensitivity of existing gates. The naming decision is the owner's; the artwork for the mark is
PRISM's. What follows is only what breaks, what stops protecting anything, and what still shows the
retired wordmark when a rename is attempted.

Measured on main `8abd5639` in a scratch `git archive` copy; nothing was written to main.
Reproduce with `scripts/integration-witness/brand-rename-gates-0097e010.sh`.

## 1. Where the outgoing identity lives

43 occurrences of `CAUSTICS` / `Caustics` / `Beyond the frame` / «За гранью увиденного» in 27 files;
31 of them on public surfaces, the rest on internal `/labs/*` prototypes (they print «← Caustics»
in their own back links). A rename is therefore not a header edit: the identity module, header,
footer, six-lenses block, methodology page, `films` metadata description, global error page,
research-quest surface, DIVE eyebrow, illustration captions and two article bylines («Редакция
Caustics») all carry it.

## 2. The assets do not follow the text, and nothing checks them

`public/og-home.png`, `src/app/icon.svg` and `src/app/apple-icon.png` were last written on
2026-09-13, months before the identity module was introduced on 2026-12-09. Rendered and inspected:

- **`og-home.png` (1200×630) still says «DEEP WATERS / ГЛУБОКИЕ ВОДЫ» with the `DW` monogram** — it
  is the card every shared link uses, including the film pages' fallback. The retired name in a
  picture survives a text rename and would ship.
- `icon.svg` and `apple-icon.png` render the same `DW` monogram, at 256, 40, 32 and 16 px it stays
  legible — but it is the *previous* initials.
- `public/art/caustics-emblem.png` was updated with the identity change and is the current mark.

None of the brand gates read binary or SVG assets: `scripts/brand/rename-legacy-name.mjs` walks
`.ts|tsx|js|jsx|mjs|cjs|json|css|md` only. A rename that greps clean can still ship `DW` as the
favicon and as the social card.

## 3. Three gates react in three different wrong ways

**Gate A — `tests/brand-name.test.mjs`** (runs the legacy-name script with `--check`):

| case | result |
|---|---|
| identity renamed to `MOVIE` | **PASS** — the gate only bans the *retired* name |
| `Deep Waters` put back into the footer | **FAIL** — the case it is for |
| header renamed, identity left as is | **PASS** |

So it is a good gate for a *return of the old name* and no gate at all for *completing the new one*.
It will not tell anyone that the wordmark and `SITE_NAME` disagree.

**Gate B — the two browser audits that spell the outgoing name as a literal:**

- `scripts/study-evidence.mjs:220` asserts the header text **matches** `/CAUSTICS/i`. After a correct
  rename this fails — and it is a branch-bound workflow (`on.push` for
  `arena/dcd061ab-deepmoviereview`), so nobody would see the red until that branch moves.
- `scripts/session-evidence.mjs:360` asserts the session surface carries **no** name matching
  `/DEEP WATERS|Глубокие воды|CAUSTICS/i`. After the rename the check still passes, but it no longer
  protects anything: `MOVIE` is not in the pattern and would be allowed where the old name was
  banned. Vacuous green is worse than red here.

**Gate C — the accessible-name rule is implemented twice and the two disagree:**

- `scripts/homepage-audit.mjs` V07 reads only `<strong>` + `<small>` inside `brandText` and returns
  a failure string when they are not found.
- `tests/regression.test.ts` strips tags from the whole wordmark and requires the `aria-label` to
  contain the visible text.

Measured on a scratch copy: adding a visible `<span>` inside `brandText` (a plausible thing for a
film-camera mark and a subtitle) leaves **V07 green, 42/42**, while the broader check computes
`false`. The stricter rule exists and is not the one that runs as a named check.

## 4. What a rename looks like in the browser (scratch build, Chromium)

Applied the minimal rename on a scratch copy of main — `SITE_NAME`, `SITE_TAGLINE`, `SITE_SUBTITLE`,
header wordmark + `aria-label`, footer, six-lenses — built it, and measured:

| | main | minimal rename |
|---|---|---|
| `/` title | CAUSTICS — За гранью увиденного — Анализ кино (46) | MOVIE — Кино. Человек. Истина. — Анализ кино (44) |
| `/films` title | Фильмы · CAUSTICS | Фильмы · MOVIE |
| film title | … · CAUSTICS (52) | … · MOVIE (52) |
| header text 390 px | `CAUSTICS Beyond the frame`, 99 px wide, 1 line | `MOVIE Кино. Человек. Истина.`, 130 px wide, 1 line |
| header height | 62 px | 62 px (no wrap, no overflow: `scrollWidth` 390) |
| `og:image` | `/og-home.png` (says DEEP WATERS) | unchanged — the rename does not regenerate it |

Interesting detail for whoever writes the implementation: the wordmark is typographically
uppercased by CSS, so «Кино. Человек. Истина.» renders as «КИНО. ЧЕЛОВЕК. ИСТИНА.» — acceptable, but
it must be a conscious choice, because the same rule applied to a longer subtitle at 320 px is what
would force a second line.

One real finding from the same run: with the first version of the `aria-label`
(«MOVIE — Кино. Человек. Истина. — на главную») the **stricter** rule rejected the header while V07
read it as a missing brand: the em dash inside the label breaks verbatim containment of the visible
phrase. Aligning the label to «MOVIE Кино. Человек. Истина. — на главную» makes both pass. Whoever
implements the rename should expect that, not discover it in CI.

## 5. Not claimed

- No trademark, domain or name-availability check; the owner explicitly did not ask for one to be
  asserted.
- No visual judgement on the mark itself (PRISM's task) and no new SVG drawn here; the only images
  are renderings of what main already ships.
- No Firefox/WebKit/Safari; Chromium only, no real device.
- No claim that the minimal rename above is the right implementation — it exists to measure the
  gates, not to propose a patch.
