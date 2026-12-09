/**
 * Which outline entry is "where you are" — the one rule, testable without a DOM.
 *
 * SEXTANT 7535527874 reported `accessibility-audit.mjs:334` timing out on
 * `chromium-1440-3 /films/the-truman-show?spoilers=full`: after
 * `scrollIntoView({block:"start"})` on the LAST `.articleSection`, it waits for
 * `aria-current="location"` on the last link of the reading outline.
 *
 * Measured on the canonical article (273ead87, Chromium 153, real layout):
 *
 *   scrollY 46585, scrollHeight 48585, innerHeight 2000   → clamped at the end
 *   last section top = 560.9px, reading line = 560.0px    → 0.9px short
 *
 * The old rule picks the last section whose `top <= line`, with
 * `line = min(h - 1, max(0.28h, padding + margin + 1))`. Scrolling to the end
 * leaves the last section at `h - tail`, where `tail` is the distance from its
 * top to the end of the document, so it can only cross the line when
 * `tail >= 0.72h`. For this article `tail = 1439px`, i.e. any viewport taller
 * than ~1999px — a 1080p display zoomed out, a 4K panel, a tall rotated
 * tablet — leaves the outline permanently one section behind, with no scroll
 * left to fix it. The audit's 900px viewport does not hit that clamp; the
 * failure it reported therefore has a second, still-unnamed trigger (the job
 * also runs with rendered-contrast paint sampling, which the local run
 * reproduced in 10m17s with 10/10 PASS). What is proven here is the rule's
 * blind spot, not the cause of the red CI job.
 *
 * The fix is a rule, not a magic offset: at the true end of the document there
 * is nowhere further to read, so the last section is the current one. It is
 * exactly true — "the end" is a fact about scroll position, not a guess — and
 * it never fires while any scrolling remains.
 */

/** True when the document cannot scroll further. A non-scrollable page is not "ended". */
export function isAtDocumentEnd(scrollY: number, innerHeight: number, scrollHeight: number, tolerance = 2): boolean {
  if (scrollHeight <= innerHeight + tolerance) return false;
  return scrollY + innerHeight >= scrollHeight - tolerance;
}

/**
 * The line a section descending past becomes current. Native anchors combine
 * `scroll-padding` on the root with `scroll-margin` on the section; honour the
 * real landing line even in a short landscape viewport instead of a magic y.
 */
export function readingLine(innerHeight: number, scrollPaddingTop: number, scrollMarginStart: number): number {
  return Math.min(innerHeight - 1, Math.max(innerHeight * 0.28, scrollPaddingTop + scrollMarginStart + 1));
}

/**
 * The current outline entry, given section offsets measured from the viewport
 * top (the order is the outline's own order, so a section that is not rendered
 * simply never becomes current).
 */
export function currentSectionId(
  sections: ReadonlyArray<{ id: string; top: number }>,
  line: number,
  atEnd: boolean,
): string {
  const first = sections[0]?.id ?? "";
  if (atEnd) return sections.at(-1)?.id ?? first;
  let current = first;
  for (const section of sections) if (section.top <= line) current = section.id;
  return current;
}

/**
 * The browser's clocks, structurally, so the scheduler is testable without one.
 */
export type LatchClock = {
  requestFrame: (callback: () => void) => number;
  cancelFrame: (id: number) => void;
  setTimer: (callback: () => void, ms: number) => number;
  clearTimer: (id: number) => void;
};

/** How long a coalesced update may wait for a frame before the timer rescues it. */
export const FRAME_RESCUE_MS = 250;

/**
 * A coalescing scheduler that cannot wedge itself.
 *
 * The outline folds scroll/resize/ResizeObserver bursts into one frame. The
 * latch that does it was also its failure mode: it was cleared by the *work*, so
 * a frame callback that never arrived — an occluded or throttled tab defers them
 * indefinitely — left the latch set for good, and every later event scheduled
 * nothing. Measured on 273ead87: with callbacks staved off for a single scroll,
 * the outline stayed on "01" at the end of the 48 585px article, and a scroll to
 * the top, a resize and a scroll back never recovered it.
 *
 * Two clocks, one turn: the frame is the normal path, and a timer is the rescue
 * for a frame that does not come. Whichever arrives first runs the work once and
 * cancels the other, so the latch is always released by the same code that
 * acquired it.
 */
export function createFrameLatch(clock: LatchClock, work: () => void): () => void {
  let pending = false;
  let frame = 0;
  let timer = 0;
  const run = (): void => {
    if (!pending) return;
    pending = false;
    if (frame) { clock.cancelFrame(frame); frame = 0; }
    if (timer) { clock.clearTimer(timer); timer = 0; }
    work();
  };
  return () => {
    if (pending) return;
    pending = true;
    frame = clock.requestFrame(run);
    timer = clock.setTimer(run, FRAME_RESCUE_MS);
  };
}
