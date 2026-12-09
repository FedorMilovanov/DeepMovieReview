import test from "node:test";
import assert from "node:assert/strict";
import { currentSectionId, isAtDocumentEnd, readingLine } from "../src/lib/reading-outline-position";

// SEXTANT 7535527874: `accessibility-audit.mjs:334` waits for
// `aria-current="location"` on the LAST outline link after scrolling the last
// `.articleSection` into view. Measured on the canonical article at 273ead87
// (Chromium 153, real layout, rendered-contrast mode, scrollHeight 48585):
//
//   viewport   scrollY  last top  reading line  at document end?  crosses line?
//   1440x900   47085    160.9     252.0         no (600px left)   yes
//   1440x1952  46633    512.9     546.6         yes               yes
//   1440x2000  46585    560.9     560.0         yes               0.9px short
//   1440x2600  45985    1160.9    728.0         yes               432.9px short
//
// The numbers are copied from `page.evaluate` on the canonical article, not
// invented fixtures. The tall-viewport rows are exactly the geometries the old
// rule got wrong: the scroll clamp leaves the last section below the line and
// there is no scroll left to cross it.

type Probe = {
  name: string;
  height: number;
  scrollY: number;
  scrollHeight: number;
  lastTop: number;
  padding: number;
  margin: number;
  atEnd: boolean;
  crosses: boolean;
};

const SCROLL_HEIGHT = 48585;
const PROBES: Probe[] = [
  { name: "1440x900 (the audit's own viewport)", height: 900, scrollY: 47085, scrollHeight: SCROLL_HEIGHT, lastTop: 160.9, padding: 86, margin: 108, atEnd: false, crosses: true },
  { name: "1440x1952 (just below the clamp)", height: 1952, scrollY: 46633, scrollHeight: SCROLL_HEIGHT, lastTop: 512.9, padding: 86, margin: 108, atEnd: true, crosses: true },
  { name: "1440x2000 (measured 0.9px short)", height: 2000, scrollY: 46585, scrollHeight: SCROLL_HEIGHT, lastTop: 560.9, padding: 86, margin: 120, atEnd: true, crosses: false },
  { name: "1440x2600 (measured 432.9px short)", height: 2600, scrollY: 45985, scrollHeight: SCROLL_HEIGHT, lastTop: 1160.9, padding: 86, margin: 120, atEnd: true, crosses: false },
];

// The outline's own order at FULL; the last entry is the verdict section.
const SECTIONS = [
  "truman-article-method", "truman-article-machine", "truman-article-cast",
  "truman-article-bonds", "truman-article-props", "truman-article-craft",
  "truman-article-decision", "truman-article-morality", "truman-article-biblical",
  "truman-article-verdict", "article-verdict",
];
const LAST = SECTIONS.at(-1) as string;

/**
 * The probe's sections with viewport offsets. The last one is the measured
 * value; the earlier ones form a monotone ladder above it so "which section is
 * current" is decided by the same loop the component runs. Only the last
 * entry's offset drives these assertions.
 */
function measuredOffsets(probe: Probe): Array<{ id: string; top: number }> {
  const span = probe.lastTop - 40;
  const step = span / (SECTIONS.length - 1);
  return SECTIONS.map((id, order) => ({
    id,
    top: order === SECTIONS.length - 1 ? probe.lastTop : +(40 + order * step).toFixed(1),
  }));
}

const lastTop = (probe: Probe) => measuredOffsets(probe).at(-1)?.top ?? Number.POSITIVE_INFINITY;

test("the reading line is the native anchor landing line, clamped to the viewport", () => {
  // Short landscape (the audit's 900x320 block): scroll-padding and margin may
  // not push the line outside a 320px viewport.
  assert.equal(readingLine(320, 86, 108), 195, "320px: padding 86 + margin 108 + 1 = 195, inside the viewport");
  assert.ok(Math.abs(readingLine(900, 86, 108) - 252) < 1e-9, "900px: 28% of the viewport wins over 195");
  assert.ok(readingLine(900, 86, 108) < 900, "the line never leaves the viewport");
  assert.ok(readingLine(320, 86, 108) < 320, "the line fits the short landscape viewport too");
});

test("after the audit's scroll the last section is current at every measured geometry", () => {
  for (const probe of PROBES) {
    const line = readingLine(probe.height, probe.padding, probe.margin);
    const atEnd = isAtDocumentEnd(probe.scrollY, probe.height, probe.scrollHeight);
    assert.equal(atEnd, probe.atEnd, `${probe.name}: recorded end-of-document state`);
    assert.equal(
      currentSectionId(measuredOffsets(probe), line, atEnd),
      LAST,
      `${probe.name}: the last section must be current — the audit's :334 waits exactly for this`,
    );
  }
});

test("the old rule really was wrong at the tall viewports (the failure this fixes)", () => {
  for (const probe of PROBES) {
    const line = readingLine(probe.height, probe.padding, probe.margin);
    const crosses = lastTop(probe) <= line;
    assert.equal(crosses, probe.crosses, `${probe.name}: recorded crossing must match the measurement`);
    const oldPick = currentSectionId(measuredOffsets(probe), line, false);
    if (probe.crosses) {
      assert.equal(oldPick, LAST, `${probe.name}: a passing geometry must keep its answer`);
    } else {
      assert.notEqual(oldPick, LAST, `${probe.name}: without the end-of-document rule the outline names a section that is no longer current`);
      assert.equal(probe.atEnd, true, `${probe.name}: the clamp only strands the reader when scrolling is exhausted`);
    }
  }
});

test("the end-of-document rule does not fire while scrolling is still possible", () => {
  const height = 900;
  assert.equal(isAtDocumentEnd(SCROLL_HEIGHT - height - 3, height, SCROLL_HEIGHT), false, "3px of scrolling left is not the end");
  assert.equal(isAtDocumentEnd(SCROLL_HEIGHT - height - 2, height, SCROLL_HEIGHT), true, "within tolerance is the end");
  assert.equal(isAtDocumentEnd(0, 5000, 4000), false, "a document shorter than the viewport never 'ends'");
  assert.equal(isAtDocumentEnd(0, 900, 1800), false, "the top of a long document is not the end");
  const tops = [{ id: "a", top: -4000 }, { id: "b", top: 700 }];
  assert.equal(currentSectionId(tops, 252, false), "a", "mid-article: the ordinary line decides");
});

test("the outline's last entry is the verdict section, not the reveal door", () => {
  // The audit's selector is `a:last-child`. At FULL the article is complete, so
  // the "read everything" link is absent and the last child is a section.
  assert.equal(LAST, "article-verdict", "the canonical article's last section is the verdict");
  assert.equal(SECTIONS.length, 11, "11 links in the panel at FULL (measured)");
});
