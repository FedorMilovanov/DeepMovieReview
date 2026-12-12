# PULSE — W13-g focus probe (historical exact candidate)

Target: main `3fe10a77` plus W29 patch extracted from LOGOS `642661942b816cd16c1e37599a8f04405441b7f5`, SHA-256 `eb7d73e800097be76fa68d7ab0c1687f5118f58a372fbd16d859d427422895b4`. Clean apply, indexing-enabled build, Chromium 158.0.8127.0, Linux, 390×844. Script uses Playwright mouse clicks or `locator.focus()` followed by actual keyboard Enter; it does **not** prove the complete Tab sequence to each control. No accessibility-tree / screen reader observation.

At 3s after activation (raw data in `chromium-3s.json`):

- Direct fragment, pointer CTA, Enter CTA all land at `SECTION#truman-article-machine`, computed visible `auto 1px` ring, no marker. Pointer CTA still produces the box on this cross-page navigation: the new document initializes pointer intent to false. Enter preserves the focus ring; does not prove actual perception or full AT acceptance.
- Outline pointer click lands at H2 with marker and no outline. Keyboard Enter lands at same H2 with `auto 1px`, no marker; same in Chromium emulated forced-colors. After Tab, all six paths reached a `SUMMARY` with visible `solid 2px`, marker count zero. Only this particular heading and CTA were tested.
- `chromium-700ms.json` records a timing concern: at 700ms the outline target H2 was still below the 844px viewport (y≈966–1022). At 3s it settled at y≈276. This is a time-sample, not proof of a permanent bad landing; smooth scrolling/motion and triggering conditions need separate investigation. No claim of physical Windows forced-colors or screen-reader coverage.

Run from a worktree with project dependencies and built server running: `LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts CHROME_BIN=/tmp/chromium BASE_URL=http://127.0.0.1:4200 node probe-focus.mjs`. The script waits 3s per path. The 700ms file came from the same script with that wait changed to 700ms. It does not assert gate outcomes.

Latest LOGOS tip inspected at the time was `e941a52`, patch `f842d01d…`: it is a **different tree**, so these measurements are not a current-head verdict. HashTarget and ReadingOutline source blobs match between these two branch heads, but other changes and runtime context may differ. Firefox/WebKit, physical forced-colors, AT, other fragments, repeated hash/blur, back/forward, current integrated tree and full CI remain NOT VERIFIED. No W13-f blanket suppression was applied.
