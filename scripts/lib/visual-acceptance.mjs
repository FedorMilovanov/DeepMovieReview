/**
 * R58 / D77 — a screenshot is not an acceptance, and a DOM assertion is not a place.
 *
 * Measured on the integration candidate b5b9dae (PR #160), production build with
 * DMR_PREVIEW_CONTENT_ENABLED=true, chromium 153, route "/", the reel's first card:
 *
 *  - The owner's bottom-contour stripe REPRODUCES. On hover at 1440 / DPR 1.25 the
 *    bottom row carries 343–371 light-gold pixels (red >= 90) split into 13–18 runs
 *    with holes up to 90 device px, and it is still broken 1500 ms after the
 *    pointer settles. At DPR 1 and DPR 2 the same fragmentation appears in the
 *    first ~200 ms of the hover transition and then heals. A single settled
 *    capture at DPR 1 sees 3 warm pixels and calls it clean — that is the blind spot.
 *  - The owner's draft-status placement FAILS on the same head: the status sits
 *    inside `.coverReelMeta` on the left (right edge 937.84 at 1440) while the
 *    published card's CTA axis is 20px inside the card's right edge (1436.64).
 *    The only existing criterion (study-evidence РЕД.56) asserts the TEXT and
 *    data-state, so it passes on a card whose status is in the wrong place.
 *
 * This module is the missing criterion, not a product fix. Product edits stay with
 * GM-02 through IRIS. Two limits are stated on purpose: the ink model is calibrated
 * on this near-black surface and is not a general perceptual diff, and a crop that
 * contains no card edge is unmeasured, never a pass.
 */

/**
 * Calibration, with both sides of every threshold measured on the candidate:
 *   warmDelta / minRed  locate the contour row (the ring is rgba(232,203,161,…)).
 *   brightRed 90        resting rows at 1440 and 820 carry 0 pixels at this floor;
 *                       the artifact carries 117–371; the intended hover ring is
 *                       ~199 and the planted control ~221.
 *   brightCoverage .05  corner arcs measure 0.004–0.009; the artifact 0.148–0.431.
 *   gapPx 8             the intended continuous ring measures a single run, gap 0,
 *                       at every width and DPR; the artifact's holes are 16–119.
 *   minRuns 2           one unbroken bright line is the affordance, not a defect.
 */
export const EDGE_INK = Object.freeze({
  warmDelta: 8,
  minRed: 24,
  brightRed: 90,
  brightCoverage: 0.05,
  gapPx: 8,
  minRuns: 2,
});

const isWarm = (data, index, model, floor) => {
  const r = data[index];
  const g = data[index + 1];
  const b = data[index + 2];
  return r > g && g > b && r - b >= model.warmDelta && r >= floor;
};

const runsOf = (data, width, y, model, floor) => {
  const runs = [];
  let start = -1;
  let maxRed = 0;
  let sum = 0;
  let count = 0;
  for (let x = 0; x <= width; x += 1) {
    let ink = false;
    if (x < width) {
      const index = (width * y + x) << 2;
      ink = isWarm(data, index, model, floor);
      if (ink) { const red = data[index]; maxRed = Math.max(maxRed, red); sum += red; count += 1; }
    }
    if (ink && start < 0) start = x;
    if (!ink && start >= 0) { runs.push([start, x - 1]); start = -1; }
  }
  const ink = runs.reduce((total, [from, to]) => total + (to - from + 1), 0);
  const gaps = runs.slice(1).map((run, index) => run[0] - runs[index][1] - 1);
  return {
    ink, coverage: ink / width, maxRed, meanRed: count ? sum / count : 0,
    runs: runs.length, longestRun: runs.reduce((most, [from, to]) => Math.max(most, to - from + 1), 0),
    maxGap: gaps.length ? Math.max(...gaps) : 0, gaps,
    span: runs.length ? [runs[0][0], runs[runs.length - 1][1]] : null,
  };
};

/**
 * R61 / D86 — the artifact lives on the FIRST RASTER ROW OUTSIDE the card and is
 * exactly one raster row thick. `contourRow` below searches for the warmest row in
 * the crop, which is a row INSIDE the card, so it cannot see this artifact by
 * construction. Measured independently at 9bd677f, chromium 153, DPR 1.25, both
 * cards, rest and hover: the three rows inside the card carry 0 saturated pixels
 * in 8 of 8 measurements, while the first row outside carries 237–487 at 820.
 * GAUGE §BF reached the same conclusion on another browser build and withdrew its
 * own earlier non-reproduction for exactly this reason.
 *
 * Saturation, not warmth: the leaked pixels are poster pixels, so the discriminator
 * is the channel spread (> 24), not a red floor. The row index is pinned by geometry
 * and never searched for, and the row below it is a position control.
 */
export const EDGE_LEAK = Object.freeze({ saturationDelta: 24, maxSaturated: 0 });

/**
 * The first device row strictly below a CSS edge inside a crop. Pure, so the
 * rounding rule itself is testable: at DPR 1.25 an edge 10 CSS px into the crop
 * lands on device row 13, and row 12 is still inside.
 */
export function firstRasterRowOutside(edgeBottomCss, clipTopCss, deviceScaleFactor) {
  if (!Number.isFinite(edgeBottomCss) || !Number.isFinite(clipTopCss)) throw new TypeError("Finite CSS coordinates are required");
  if (!Number.isFinite(deviceScaleFactor) || deviceScaleFactor <= 0) throw new TypeError("A positive device scale factor is required");
  if (edgeBottomCss < clipTopCss) throw new RangeError("The crop starts below the edge: the edge is not captured");
  return Math.ceil((edgeBottomCss - clipTopCss) * deviceScaleFactor);
}

/** Channel-spread profile of one row. Pure. */
export function leakRowStats(image, y, model = EDGE_LEAK) {
  if (!image || !image.data || !Number.isInteger(image.width) || !Number.isInteger(image.height)) {
    throw new TypeError("A decoded RGBA image is required");
  }
  if (!Number.isInteger(y) || y < 0 || y >= image.height) throw new RangeError(`Row ${y} is outside the image`);
  const colours = new Set();
  let saturated = 0;
  let minRed = 255;
  let maxRed = 0;
  for (let x = 0; x < image.width; x += 1) {
    const index = (image.width * y + x) << 2;
    const r = image.data[index];
    const g = image.data[index + 1];
    const b = image.data[index + 2];
    colours.add((r << 16) | (g << 8) | b);
    if (Math.max(r, g, b) - Math.min(r, g, b) > model.saturationDelta) saturated += 1;
    if (r < minRed) minRed = r;
    if (r > maxRed) maxRed = r;
  }
  return { y, saturated, share: saturated / image.width, distinctRgb: colours.size, redRange: maxRed - minRed };
}

/**
 * The leak criterion. A crop that does not contain the first row outside the card
 * is UNMEASURED, never a pass — that is the mistake this replaces. The row below
 * must be clean too: it proves the crop is positioned where the artifact lives.
 */
export function leakVerdict(image, firstOutsideRow, model = EDGE_LEAK) {
  if (!Number.isInteger(firstOutsideRow) || firstOutsideRow < 0) throw new TypeError("A non-negative integer row index is required");
  if (!image || !Number.isInteger(image.height) || firstOutsideRow >= image.height) {
    return { measured: false, pass: false, reasons: ["the crop does not contain the first raster row outside the card: unmeasured, never a pass"], leak: null, positionControl: null };
  }
  const leak = leakRowStats(image, firstOutsideRow, model);
  const positionControl = firstOutsideRow + 1 < image.height ? leakRowStats(image, firstOutsideRow + 1, model) : null;
  const reasons = [];
  if (leak.saturated > model.maxSaturated) {
    reasons.push(`${leak.saturated} saturated pixels on the first row outside the card (share ${leak.share.toFixed(4)}, ${leak.distinctRgb} distinct RGB, red range ${leak.redRange})`);
  }
  if (positionControl && positionControl.saturated > model.maxSaturated) {
    reasons.push(`${positionControl.saturated} saturated pixels on the row below it: the leak is thicker than one row or the crop is misplaced`);
  }
  return { measured: true, pass: reasons.length === 0, reasons, leak, positionControl };
}

/** Warm-ink profile of one crop row at a given red floor. Pure. */
export function rowInk(data, width, y, model = EDGE_INK, floor = model.minRed) {
  if (!Number.isInteger(width) || width <= 0) throw new TypeError("A positive integer width is required");
  if (!Number.isInteger(y) || y < 0) throw new TypeError("A non-negative integer row is required");
  return { y, ...runsOf(data, width, y, model, floor) };
}

/**
 * The bottom contour is the row carrying the most warm ink; the judgement is then
 * made on the LIGHT-GOLD pixels of that row, because a dim dithered ring and a
 * bright broken hairline share the same row but not the same brightness.
 */
export function contourRow(image, model = EDGE_INK) {
  if (!image || !image.data || !Number.isInteger(image.width) || !Number.isInteger(image.height)) {
    throw new TypeError("A decoded RGBA image is required");
  }
  let best = null;
  for (let y = 0; y < image.height; y += 1) {
    const row = rowInk(image.data, image.width, y, model);
    if (!best || row.ink > best.ink) best = row;
  }
  const bright = rowInk(image.data, image.width, best.y, model, model.brightRed);
  return { ...best, bright };
}

/**
 * The owner's artifact is a LIGHT-GOLD bottom line that is INTERRUPTED. A
 * continuous bright ring is the intended hover affordance and passes; a dim
 * dithered ring passes; corner-only ink passes. The criterion accepts any
 * legitimate remedy (a real border, a snapped edge, a calmer ring) and forces none.
 */
export function edgeVerdict(image, model = EDGE_INK) {
  const row = contourRow(image, model);
  const bright = row.bright;
  const spanning = bright.coverage >= model.brightCoverage;
  const fragmented = bright.runs >= model.minRuns;
  const broken = bright.maxGap >= model.gapPx;
  // No warm contour at all means the crop missed the edge: unmeasured, not clean.
  const measured = row.ink > 0;
  return {
    measured,
    pass: measured && !(spanning && fragmented && broken),
    reasons: [
      measured ? null : "no warm contour pixel in the crop: the edge was not captured",
      spanning ? `light-gold coverage ${bright.coverage.toFixed(3)} >= ${model.brightCoverage}` : null,
      fragmented ? `${bright.runs} separate runs >= ${model.minRuns}` : null,
      broken ? `hole ${bright.maxGap}px >= ${model.gapPx}` : null,
    ].filter(Boolean),
    row,
    severity: spanning && fragmented ? bright.maxGap * bright.coverage : 0,
  };
}

/**
 * One frame is not a transition. Measured at 1440 / DPR 1.25 hover, the same
 * contour gave hole 14 in one sample and hole 7 in another: the artifact breathes
 * with the 0.8s video crossfade and the 0.35s lift, so a single settled frame lets
 * it escape by luck. The plan samples before, during and after each transition and
 * judges the WORST frame — stricter than one capture, never weaker.
 */
export const FRAME_PLAN = Object.freeze({
  crossfade: Object.freeze([0, 200, 450, 800]),
  normal: Object.freeze([0, 400]),
  hover: Object.freeze([0, 200, 450, 700, 1000, 1500]),
  leave: Object.freeze([0, 400, 900]),
});

/**
 * A cell passes only if every sampled frame passes. `persistent` distinguishes a
 * defect that survives the settled frame from one that only flickers mid-transition;
 * both fail, but they are not the same severity and the report must not conflate them.
 */
export function cellVerdict(frames, model = EDGE_INK) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return { verdict: "NOT REVIEWED", reasons: ["no frame was sampled"], worst: null, frames: [], failedFrames: 0, persistent: false };
  }
  const judged = frames.map((frame) => {
    const edge = edgeVerdict(frame.image, model);
    // R61 / D86: when the frame knows where the card edge is, the leak row is
    // judged too, and it can fail a cell the ring criterion passes.
    const leak = Number.isInteger(frame.firstOutsideRow) ? leakVerdict(frame.image, frame.firstOutsideRow) : null;
    const reasons = [...edge.reasons, ...(leak && !leak.pass ? leak.reasons : [])];
    const pass = edge.pass && (!leak || leak.pass);
    return { ...frame, ...edge, reasons, pass, leak, measured: edge.measured || Boolean(leak?.measured) };
  });
  const measured = judged.filter((frame) => frame.measured);
  if (measured.length === 0) {
    return { verdict: "NOT REVIEWED", reasons: ["no sampled frame contained the contour"], worst: null, frames: judged.map((frame) => ({ at: frame.at, file: frame.file, pass: false, measured: false })), failedFrames: 0, unmeasuredFrames: judged.length, persistent: false };
  }
  const failed = measured.filter((frame) => !frame.pass);
  const worst = measured.reduce((most, frame) => (frame.severity > most.severity ? frame : most), measured[0]);
  const last = measured[measured.length - 1];
  return {
    verdict: failed.length ? "FAIL" : "PASS",
    reasons: failed.map((frame) => `frame ${frame.at}ms: ${frame.reasons.join(", ")}`),
    worst: { at: worst.at, row: worst.row, severity: worst.severity },
    failedFrames: failed.length,
    unmeasuredFrames: judged.length - measured.length,
    persistent: !last.pass,
    frames: judged.map((frame) => ({ at: frame.at, file: frame.file, pass: frame.pass, measured: frame.measured, row: frame.row, leak: frame.leak ? { saturated: frame.leak.leak?.saturated ?? null, share: frame.leak.leak?.share ?? null, positionControl: frame.leak.positionControl?.saturated ?? null, measured: frame.leak.measured } : null })),
  };
}

/**
 * R60 / D83. The status element has two spellings in this product's history: the
 * left `small.coverReelAvailability[data-state]` and the right
 * `span.coverReelStatus` the owner asked for. An instrument that names only one of
 * them reports a verdict about a DOM that is not on screen: after the integration
 * moved the draft status, the old selector found nothing on the draft card and the
 * draft card itself was located by `[data-state="draft"]`, which no longer exists.
 * Both spellings are resolved, and an absent status stays a failure — never a pass.
 */
export const REEL_STATUS_SELECTOR = ".coverReelStatus, .coverReelAvailability";

/** Placement contract for the reel's caption zone, from the owner's requirement. */
export const CAPTION_SLOT = Object.freeze({ alignTolerancePx: 2, ctaInsetPx: 20, captionBand: 0.25 });

/**
 * The draft status belongs in the bottom-right caption zone, on the published
 * card's CTA axis, and must not stay in the left meta row. No fake CTA, arrow or
 * clickability is allowed for a draft.
 */
export function captionVerdict(facts, model = CAPTION_SLOT) {
  if (!facts || !Array.isArray(facts.cards) || facts.cards.length === 0) {
    throw new Error("No reel card was measured: an absent surface is not a pass");
  }
  const published = facts.cards.find((card) => card.state === "published" && card.cta);
  const draft = facts.cards.find((card) => card.state === "draft");
  const failures = [];
  if (!published) failures.push("no published card with a CTA was measured; the alignment axis is unknown");
  if (!draft) failures.push("no draft card was measured");
  if (draft && !draft.status) failures.push("the draft card carries no status at all");
  if (draft && draft.href) failures.push("the draft card must not be a link");
  if (draft && draft.cta) failures.push("the draft card must not carry a call to action");
  if (draft && draft.status) {
    const status = draft.status;
    if (/coverReelMeta/.test(status.parent || "")) failures.push(`the draft status is inside the left meta row (${status.parent})`);
    const axis = published?.cta ? published.cardRight - published.cta.right : model.ctaInsetPx;
    const expectedRight = draft.cardRight - axis;
    const offset = Math.abs(status.right - expectedRight);
    if (offset > model.alignTolerancePx) {
      failures.push(`the draft status right edge is ${status.right.toFixed(2)}, the CTA axis is ${expectedRight.toFixed(2)} (off by ${offset.toFixed(2)}px)`);
    }
    const centre = (status.top + status.bottom) / 2;
    const band = draft.cardBottom - (draft.cardBottom - draft.cardTop) * model.captionBand;
    if (centre < band) failures.push(`the draft status is above the bottom caption band (centre ${centre.toFixed(2)} < ${band.toFixed(2)})`);
    if (published?.cta) {
      // R60 / D83. The row is `align-items:flex-end`, so the shared baseline is the
      // BOTTOM edge, not the centre. The integrated status is a padded pill and the
      // CTA is plain text: their centres differ by half the height difference
      // (measured 3.53px) while their bottoms are identical to the sub-pixel
      // (582.265625 both at 390). Comparing centres rejected a correctly placed
      // status — the positive control failed too, which is how the criterion's own
      // defect was caught. The tolerance is unchanged; the measured property is
      // corrected, and a status lifted off the row still fails.
      const offsetBottom = Math.abs(status.bottom - published.cta.bottom);
      if (offsetBottom > model.alignTolerancePx) {
        failures.push(`the draft status bottom ${status.bottom.toFixed(2)} does not sit on the published CTA bottom ${published.cta.bottom.toFixed(2)} (off by ${offsetBottom.toFixed(2)}px)`);
      }
    }
  }
  return { pass: failures.length === 0, failures };
}

/**
 * Coverage is a contract, not a count. Every required cell must carry a capture AND
 * a verdict; "captured" without a verdict is NOT REVIEWED, and a missing cell fails.
 * This is the blind spot the owner named: 58 capture sites, no criterion.
 */
export const REQUIRED_CELLS = Object.freeze({
  states: Object.freeze(["crossfade", "normal", "hover", "leave"]),
  deviceScaleFactors: Object.freeze([1, 1.25, 2]),
  widths: Object.freeze([390, 820, 1440]),
});

export function coverageVerdict(captures, required = REQUIRED_CELLS) {
  if (!Array.isArray(captures)) throw new TypeError("The capture manifest must be an array");
  const seen = new Map();
  for (const capture of captures) {
    const key = `${capture.width}|${capture.deviceScaleFactor}|${capture.state}`;
    const previous = seen.get(key);
    if (!previous || previous.verdict === "PASS") seen.set(key, capture);
  }
  const missing = [];
  const unreviewed = [];
  const failed = [];
  for (const width of required.widths) {
    for (const deviceScaleFactor of required.deviceScaleFactors) {
      for (const state of required.states) {
        const key = `${width}|${deviceScaleFactor}|${state}`;
        const capture = seen.get(key);
        if (!capture) { missing.push(key); continue; }
        if (!capture.verdict || capture.verdict === "NOT REVIEWED") { unreviewed.push(key); continue; }
        if (capture.verdict === "FAIL") failed.push(key);
      }
    }
  }
  return {
    pass: missing.length === 0 && unreviewed.length === 0 && failed.length === 0,
    required: required.widths.length * required.deviceScaleFactors.length * required.states.length,
    reviewed: seen.size, missing, unreviewed, failed,
  };
}
