# SEXTANT · exact 890 reel keyboard navigation independent screen

Candidate `8900dfce1250ebed00f0887e1920b7616a1a77c4`; scratch source clean/exact, rebuilt production preview ON, runtime ON (actual API returns the draft), Chromium 153.0.8010.0 reduced motion, widths 390 and 1440 ×3. Probe `../harness/probes/max-890-reel-keyboard-independent.cjs`, raw trace `../baseline/890-reel-keyboard/result.json`. Not Safari, native, screen reader, physical keyboard or accessibility conformance determination.

## Findings

At each width and run, the real track contains two cards and overflows; next button is enabled. Both visible nav buttons and the track have `tabIndex=-1`, inherited from 976 — **not introduced by the arrow fix**. Starting at the document and pressing Tab through the entire page until focus cycles to body, no enabled next/previous nav button receives focus. The published card link is reached, then focus moves to the following content. The draft card is a non-focusable group, not an actionable link. Thus the actual labelled next button cannot be directly reached or activated by sequential keyboard navigation in this measured setup.

Important mitigating control: after naturally Tab-focusing the published card, the browser's **ArrowRight does horizontally scroll** the track in all 6 runs (after 400 ms 201–258 px at 390; 90–97 px at 1440); ArrowLeft returns it to 0. Therefore do **not** claim the reel cannot be keyboard-scrolled or that all content is unreachable by keyboard. Whether users discover this implicit browser behavior, how focus/AT behave and whether the current design meets accessibility requirements need their own review.

Mutation control only: on a fresh real page, set both existing nav buttons' `tabIndex` to 0 in the DOM. Tab then reaches the enabled real next button, Space activates its actual click handler and scrolls 293 px at 390 / 97 px at 1440; previous becomes enabled, 6/6. This establishes the experimental tab-order distinction and handler works; **it is not a proposed ready-to-ship fix**. Disabled-state transitions, preserving focus at either edge, accessibility semantics, AT/native and other browser behavior need design and tests before changing the product. No source or canonical ref was changed.

The earlier conclusion that the disabled-after-hydration regression is fixed remains valid for its scope; that mouse/click check did not exercise sequential focus. Browser audit's new predicate checks enabled state, not keyboard focus or activation.
