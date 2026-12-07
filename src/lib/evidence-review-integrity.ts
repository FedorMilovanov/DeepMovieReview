import type { EvidenceReviewBasis } from "./film-package";

const EPSILON = 0.000001;
const validTime = (value: number) => Number.isFinite(value) && value >= 0;

/**
 * Validate the recorded scope of a check, not whether its film claim is true.
 * Missing bases remain explicitly unrecorded; an existing basis must not turn
 * an invalid count, a subtitle, or an unobserved second into a visual success.
 */
export function validateEvidenceReviewBasis(
  basis: EvidenceReviewBasis | undefined,
  anchorSeconds?: number,
  runtimeSeconds?: number,
): string[] {
  if (!basis) return [];
  const errors: string[] = [];
  if (!["frames", "clip-frames", "subtitle-track"].includes(basis.material)) {
    errors.push("material must name a recorded review medium (frames, clip-frames or subtitle-track).");
  }
  if (!Number.isSafeInteger(basis.observations) || basis.observations < 1) {
    errors.push("observations must be a positive safe integer.");
  }
  if (!["seen", "subtitle", "refused", "pending"].includes(basis.outcome)) {
    errors.push("outcome must name a recorded review result.");
  }
  if (basis.material === "subtitle-track" && basis.outcome === "seen") {
    errors.push("subtitle-track cannot establish a visually seen outcome.");
  }
  const visual = basis.material === "frames" || basis.material === "clip-frames";
  if (visual && basis.outcome === "subtitle") {
    errors.push("frame material cannot establish a subtitle outcome.");
  }
  const window = basis.window;
  if (window) {
    if (!validTime(window.from) || !validTime(window.to) || window.to < window.from) {
      errors.push("window must have finite, nonnegative, nondecreasing bounds.");
    }
    if (visual && basis.outcome === "seen" && anchorSeconds !== undefined &&
        (anchorSeconds < window.from || anchorSeconds > window.to)) {
      errors.push("seen outcome cannot cite a second outside the recorded window.");
    }
    if (runtimeSeconds !== undefined && window.to > runtimeSeconds) {
      errors.push("window exceeds the measured edition runtime.");
    }
  }
  const times = basis.observationTimes;
  if (times) {
    if (!visual) errors.push("observationTimes describe frames, not nonvisual material.");
    if (times.length !== basis.observations) errors.push("observationTimes must match observations count.");
    if (times.length === 0 || times.some((time) => !validTime(time)) ||
        times.some((time, index) => index > 0 && time <= times[index - 1]!)) {
      errors.push("observationTimes must be nonempty, finite, nonnegative and strictly increasing.");
    }
    if (window && (Math.abs(times[0]! - window.from) > EPSILON ||
        Math.abs(times[times.length - 1]! - window.to) > EPSILON)) {
      errors.push("window must span the first and last observationTimes.");
    }
    if (runtimeSeconds !== undefined && times.some((time) => time > runtimeSeconds)) {
      errors.push("observationTimes exceed the measured edition runtime.");
    }
    if (anchorSeconds !== undefined && validTime(anchorSeconds) && times.length > 0) {
      const relation = times.some((time) => Math.abs(time - anchorSeconds) < EPSILON)
        ? "listed"
        : anchorSeconds > times[0]! && anchorSeconds < times[times.length - 1]! ? "between" : "outside";
      if (basis.anchorRelation !== undefined && basis.anchorRelation !== relation) {
        errors.push("anchorRelation disagrees with observationTimes and the evidence timestamp.");
      }
      if (visual && basis.outcome === "seen" && relation !== "listed") {
        errors.push("seen outcome requires the cited second in observationTimes, not merely between them.");
      }
    }
  } else if (basis.anchorRelation !== undefined) {
    errors.push("anchorRelation requires observationTimes.");
  }
  return errors;
}
