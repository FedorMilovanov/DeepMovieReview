/**
 * R56 / D71 — the reduced-motion audit could not see three quarters of the product.
 *
 * Measured blind spots in the R49 instrument, each proven with a planted control:
 *
 *  1. Coverage. `MOTION_ROUTES` defaulted to the same five addresses as the
 *     accessibility audit; the six `/labs/*` pages were measured by nobody.
 *  2. Trigger. Sampling `document.getAnimations()` after load and after a scroll
 *     only sees AMBIENT motion. Every lab animates on interaction. A transition
 *     planted but not yet triggered is invisible to that sampling (measured: 0
 *     animations on all six labs, before and after planting).
 *  3. Aggregation. `perceptibleMotion` judges ONE animation's keyframes. A slow
 *     rAF-driven movement writes a new transform every frame, so each registry
 *     entry carries a sub-threshold step: measured 40px of real travel under
 *     `reduce` produced 42 registry entries and ZERO perceptible verdicts.
 *
 * The remedy is a mechanism-independent authority: watch the GEOMETRY of every
 * element across the interaction window and report cumulative travel. It catches
 * CSS transitions, WAAPI animations and rAF loops alike, and it cannot be fooled
 * by a short duration or a small per-frame step.
 *
 * An instant reflow is not motion: it occupies two positions, not a path. A track
 * only counts as motion when it passes through at least three distinct positions.
 */

/** Interaction plans for the labs. A lab without a plan is an error, not a pass:
 * the family is discovered from the source tree, so a new lab must be given one. */
export const LAB_INTERACTIONS = Object.freeze({
  "/labs/living-frame": Object.freeze([
    Object.freeze({ kind: "click", selector: "[class*=variantControls] button:nth-child(2)", label: "rendering variant B" }),
    Object.freeze({ kind: "click", selector: "[data-run-living-frame-benchmark]", label: "frame benchmark" }),
  ]),
  "/labs/moral-lens": Object.freeze([
    Object.freeze({ kind: "click", selector: "button[class*=target]", nth: 1, label: "lens target" }),
    Object.freeze({ kind: "hover", selector: "[class*=stage]", label: "lens stage" }),
  ]),
  "/labs/narrative-permission": Object.freeze([
    Object.freeze({ kind: "click", selector: "[class*=subjectList] button", nth: 1, label: "permission subject" }),
  ]),
  "/labs/relationship-observatory": Object.freeze([
    Object.freeze({ kind: "click", selector: "button[class*=eventButton]", nth: 1, label: "timeline event" }),
  ]),
  "/labs/scene-autopsy": Object.freeze([
    Object.freeze({ kind: "click", selector: "[class*=evidenceList] button", nth: 1, label: "evidence anchor" }),
    Object.freeze({ kind: "hover", selector: "span[class*=anchor]", label: "scene marker" }),
  ]),
  "/labs/six-lenses": Object.freeze([
    Object.freeze({ kind: "click", selector: "button[role=tab]", nth: 1, label: "lens tab" }),
  ]),
});

export function interactionsFor(route) {
  const plan = LAB_INTERACTIONS[route];
  if (!plan) throw new Error(`No reduced-motion interaction plan for ${route}: an unmeasured route is not a still route`);
  return plan;
}

/** Cumulative geometry motion. `positions` are [x, y] samples of one element's
 * box, already compensated for page scroll. Pure and Node-side so it is gated. */
export const GEOMETRY_MOTION = Object.freeze({ travelPx: 1, minDistinctPositions: 3, quantisePx: 0.5 });

export function geometryMotion(positions, options = {}) {
  const { travelPx, minDistinctPositions, quantisePx } = { ...GEOMETRY_MOTION, ...options };
  if (!Array.isArray(positions)) throw new TypeError("Geometry positions must be an array");
  const valid = positions.filter(p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite));
  if (valid.length < 2) return { moves: false, travel: 0, distinct: valid.length, reasons: [] };
  const [x0, y0] = valid[0];
  let travel = 0;
  const seen = new Set();
  for (const [x, y] of valid) {
    travel = Math.max(travel, Math.hypot(x - x0, y - y0));
    seen.add(`${Math.round(x / quantisePx)},${Math.round(y / quantisePx)}`);
  }
  const distinct = seen.size;
  const reasons = [];
  // An instant reflow or a 0.01ms transition has a start and an end, not a path.
  if (travel > travelPx && distinct >= minDistinctPositions) {
    reasons.push(`travel ${travel.toFixed(3)}px across ${distinct} positions`);
  }
  return { moves: reasons.length > 0, travel, distinct, reasons };
}

/** Fail closed: a run whose planted motion went unseen is not evidence of stillness. */
export function verifyGeometryControls(planted, detected) {
  if (!Array.isArray(planted) || planted.length === 0) {
    throw new Error("reduced-motion audit planted no geometry control — its stillness result would be meaningless");
  }
  if (!Array.isArray(detected) || detected.length !== planted.length || !detected.every(d => d?.moves)) {
    throw new Error("the geometry sampler failed to detect planted motion — its stillness result would be meaningless");
  }
  return true;
}

/**
 * Page-side geometry recorder. Self-contained: it is serialised into the page and
 * must not reference module scope. Returns a track per element present in the
 * first and the last sample.
 *
 * The window must be scroll-stable. The first version compensated every track by
 * the page scroll delta, which is wrong for `position: fixed` elements: they do
 * not move with the page, so adding the delta invented motion. Measured on
 * /labs/scene-autopsy: a click that scrolled 1613px produced a phantom 1613px
 * "mover" on an unclassed fixed div. The recorder now reports the scroll delta
 * instead of guessing, and the caller re-runs (and then fails) on an unstable
 * window rather than publishing a compensated number.
 */
export function recordMotionGeometry(s) {
  const { samples, intervalMs, controlSelectors } = s;
  const elements = [...document.querySelectorAll("body *")];
  const describe = (element) => `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}.${(typeof element.className === "string" ? element.className : "").slice(0, 70)}`;
  const context = (element) => {
    const style = getComputedStyle(element);
    const parent = element.parentElement;
    return { position: style.position, display: style.display,
      parent: parent ? `${parent.tagName.toLowerCase()}.${(typeof parent.className === "string" ? parent.className : "").slice(0, 50)}` : null,
      scrollParents: (() => { const out = []; for (let n = parent; n; n = n.parentElement) { const s = getComputedStyle(n);
        if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) out.push(`${n.tagName.toLowerCase()}.${(typeof n.className === "string" ? n.className : "").slice(0, 40)}`); } return out.slice(0, 3); })() };
  };
  const isControl = (element) => controlSelectors.some(selector => element.matches(selector) || element.closest(selector));
  const controlKind = (element) => element.matches("[data-motion-trigger-control]") ? "trigger"
    : element.matches("[data-motion-slow-control]") ? "slow" : null;
  const scroll0 = { x: scrollX, y: scrollY };
  const tracks = elements.map(() => []);
  const started = performance.now();
  return new Promise(resolve => {
    let taken = 0;
    const tick = () => {
      for (let i = 0; i < elements.length; i++) {
        const element = elements[i];
        if (!element.isConnected) continue;
        const box = element.getBoundingClientRect();
        tracks[i].push([box.left, box.top]);
      }
      taken++;
      if (taken < samples && performance.now() - started < samples * intervalMs * 4) {
        setTimeout(() => requestAnimationFrame(tick), intervalMs);
        return;
      }
      const out = [];
      for (let i = 0; i < elements.length; i++) {
        if (tracks[i].length < 2 || !elements[i].isConnected) continue;
        out.push({ target: describe(elements[i]), context: context(elements[i]), control: isControl(elements[i]), controlKind: controlKind(elements[i]), positions: tracks[i] });
      }
      resolve({ samples: taken, scrolled: [scrollX - scroll0.x, scrollY - scroll0.y], tracks: out });
    };
    requestAnimationFrame(tick);
  });
}

/** Plant the two controls. C1 only moves when triggered (the trigger blind spot);
 * C2 moves in sub-threshold steps (the aggregation blind spot). Both are WAAPI/rAF
 * so the product's blanket `transition-duration: 0.01ms !important` cannot flatten
 * them into an instant jump — a control that cannot move proves nothing. */
export function plantMotionControls(s) {
  const { travelPx, slowDurationMs } = s;
  const made = [];
  const trigger = document.createElement("div");
  trigger.setAttribute("data-motion-trigger-control", "true");
  trigger.style.cssText = "position:fixed;left:0;top:200px;width:9px;height:9px;background:#8a8";
  document.body.append(trigger);
  made.push(trigger);
  window.__startTriggerControl = () => {
    trigger.animate([{ transform: "translateX(0px)" }, { transform: `translateX(${travelPx}px)` }],
      { duration: 600, iterations: 1, fill: "forwards" });
  };
  const slow = document.createElement("div");
  slow.setAttribute("data-motion-slow-control", "true");
  slow.style.cssText = "position:fixed;left:0;top:220px;width:9px;height:9px;background:#a88";
  document.body.append(slow);
  made.push(slow);
  window.__startSlowControl = () => new Promise(done => {
    let t0 = null;
    const step = now => {
      t0 ??= now;
      const elapsed = now - t0;
      slow.style.transform = `translateX(${Math.min(travelPx, elapsed * (travelPx / slowDurationMs))}px)`;
      if (elapsed < slowDurationMs) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  return made.map(element => element.getAttribute("data-motion-trigger-control") ? "trigger" : "slow");
}

export function removeMotionControls() {
  for (const element of document.querySelectorAll("[data-motion-trigger-control],[data-motion-slow-control]")) element.remove();
  delete window.__startTriggerControl;
  delete window.__startSlowControl;
}