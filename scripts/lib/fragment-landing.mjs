/**
 * Landing geometry, shared by the browser gate and its unit test.
 *
 * The page-side numbers are read from computed style — the shell owns both the
 * header offset (`scroll-padding-top` on `html`) and the target's own margin
 * (`scroll-margin-block-start` on `main :is([id])`). Nothing here may hard-code
 * either, or a shell change would silently move the definition of "landed".
 */

/** The offset a fragment target is supposed to sit at, from computed style. */
export function expectedLandingOffset(element, view) {
  return (
    (Number.parseFloat(view.getComputedStyle(element.ownerDocument.documentElement).scrollPaddingTop) || 0) +
    (Number.parseFloat(view.getComputedStyle(element).scrollMarginBlockStart) || 0)
  );
}

/**
 * How far a landing missed, in pixels, and whether that counts as a miss.
 *
 * A positive `missBy` means the target ended up *below* where it belongs
 * (the reader is short of the row); a negative one means the landing overshot
 * and the row is above the viewport. Overshoot is the failure this gate was
 * written for, so the sign is reported rather than flattened to an absolute
 * value.
 */
export function landingVerdict(sample, tolerancePx = 4) {
  if (!sample || sample.missing) return { pass: false, missBy: null, reason: "target missing" };
  const missBy = sample.top - sample.expected;
  return { pass: Math.abs(missBy) <= tolerancePx, missBy, reason: Math.abs(missBy) <= tolerancePx ? null : `${missBy} px off` };
}
