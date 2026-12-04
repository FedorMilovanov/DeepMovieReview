/** Perceptible-motion contract for prefers-reduced-motion (R49 / D58).
 *
 * The product honours reduced motion in two layers, and R56 measured both:
 * a blanket floor in src/styles/experience.css (`*` under the media query and
 * under html[data-reduced-motion="true"]: transition-duration 0.01ms !important,
 * animation-duration 0.01ms !important, animation-iteration-count 1) plus an
 * explicit selector allowlist (src/styles/optics/accessibility.css and
 * per-module blocks). The earlier claim here that there was "no blanket kill"
 * was wrong: measured on a live control under reduce, transitionDuration is
 * 1e-05s. The floor flattens CSS transitions and animations, but it does NOT
 * reach WAAPI timings set in JavaScript or rAF-driven style writes — which is
 * why the keyframe rule below still matters, and why R56 added a cumulative
 * geometry sampler next to it. A gate that merely counts
 * running animations would be wrong in the other direction: on
 * /films/the-truman-show/article?spoilers=full the verdict-core optics element
 * keeps two 12 s WAAPI animations under `reduce`, but their keyframes measure
 * opacity 0.680034 -> 0.68 and rotate 0.000387deg -> 0deg — a settle with no
 * perceptible change. "Running" is not "moving".
 *
 * This module decides perceptibility from measured keyframes. Unknown transform
 * syntax is reported, never silently ignored.
 */

// Below these deltas a change cannot be seen; they are settle residue, not motion.
export const MOTION_THRESHOLDS = Object.freeze({ translatePx: 1, rotateDeg: 0.5, scale: 0.01, opacity: 0.02 });
// Binary floating point makes an exact bound noisy: 0.70 - 0.68 measures
// 0.020000000000000018, which would report a value sitting exactly on the
// threshold as motion. The epsilon is nine orders below perceptibility.
const EPSILON = 1e-9;
const exceeds = (delta, limit) => delta > limit + EPSILON;

const TRANSFORM_KIND = {
  translate: "translatePx", translateX: "translatePx", translateY: "translatePx", translateZ: "translatePx",
  rotate: "rotateDeg", rotateZ: "rotateDeg", rotateX: "rotateDeg", rotateY: "rotateDeg",
  scale: "scale", scaleX: "scale", scaleY: "scale", scaleZ: "scale",
  matrix: "matrix", matrix3d: "matrix",
};

/** Parse `fn(args)` pairs. Units are part of the argument, never a leftover
 * token: the first version of this parser stripped only the function name and
 * then read the remaining "deg" as unknown syntax, reporting a 0.0005deg settle
 * as motion. That false positive is now a permanent control in the gate. */
function functions(value) {
  const out = [];
  for (const m of String(value).matchAll(/([a-zA-Z][a-zA-Z0-9]*)\(([^)]*)\)/g)) {
    out.push({ fn: m[1], args: m[2].split(",").map(s => Number.parseFloat(s)).filter(Number.isFinite), raw: m[0] });
  }
  return out;
}

function transformDeltas(from, to) {
  const reasons = [];
  const a = functions(from), b = functions(to);
  const names = [...new Set([...a, ...b].map(f => f.fn))];
  for (const fn of names) {
    const kind = TRANSFORM_KIND[fn];
    const left = a.filter(f => f.fn === fn).flatMap(f => f.args);
    const right = b.filter(f => f.fn === fn).flatMap(f => f.args);
    if (!kind) {
      // Fail closed on genuinely unknown syntax, never on a unit suffix.
      if (a.filter(f => f.fn === fn).map(f => f.raw).join() !== b.filter(f => f.fn === fn).map(f => f.raw).join()) {
        reasons.push(`unparsed transform change: ${fn}`);
      }
      continue;
    }
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const delta = Math.abs((right[i] ?? 0) - (left[i] ?? 0));
      if (kind === "matrix") {
        // 2D matrix(a b c d e f): a..d carry rotation/scale, e/f carry translation.
        const limit = i >= 4 ? MOTION_THRESHOLDS.translatePx : MOTION_THRESHOLDS.scale;
        if (exceeds(delta, limit)) reasons.push(`${fn}[${i}] delta ${delta}`);
      } else if (exceeds(delta, MOTION_THRESHOLDS[kind])) {
        reasons.push(`${fn} delta ${delta}`);
      }
    }
  }
  return reasons;
}

/** Decide whether one measured animation violates reduced motion. */
export function perceptibleMotion({ keyframes = [], iterations = 1, duration = 0 } = {}) {
  const reasons = [];
  if (iterations === null || iterations === Infinity || iterations === "Infinity") {
    reasons.push("infinite repeat under reduced motion");
  }
  const values = keyframes.filter(k => k && typeof k === "object");
  for (let i = 1; i < values.length; i++) {
    const prev = values[i - 1], next = values[i];
    for (const prop of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      const a = prev[prop], b = next[prop];
      if (a === undefined || b === undefined || a === b) continue;
      if (prop === "opacity") {
        const delta = Math.abs(Number.parseFloat(b) - Number.parseFloat(a));
        if (Number.isFinite(delta) && exceeds(delta, MOTION_THRESHOLDS.opacity)) reasons.push(`opacity delta ${delta}`);
      } else if (prop === "transform") {
        reasons.push(...transformDeltas(a, b));
      } else if (["top", "left", "right", "bottom", "width", "height", "margin", "padding"].includes(prop)) {
        const delta = Math.abs(Number.parseFloat(b) - Number.parseFloat(a));
        if (Number.isFinite(delta) && exceeds(delta, MOTION_THRESHOLDS.translatePx)) reasons.push(`${prop} delta ${delta}`);
      }
    }
  }
  // A duration with no measurable keyframe change is a settle, not motion.
  return { perceptible: reasons.length > 0, reasons, duration };
}

/** The browser audit's positive control must actually fail the run when planted
 * motion goes undetected. This lives here, as a gated function, because a
 * string-presence assertion on the audit source was defeated by wrapping the
 * call in `if (false)` — the message survived while the check did not. */
export function verifyMotionControl(planted, detected) {
  if (!Array.isArray(planted) || planted.length === 0) {
    throw new Error("reduced-motion audit planted no control animation — its stillness result would be meaningless");
  }
  if (!Array.isArray(detected) || detected.length !== planted.length || !detected.every(d => d?.perceptible)) {
    throw new Error("the audit failed to detect planted motion — its stillness result would be meaningless");
  }
  return true;
}
