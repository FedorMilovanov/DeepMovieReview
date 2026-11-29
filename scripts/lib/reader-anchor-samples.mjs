// A diagnostic series must not hide late movement behind a green first frame.
export function anchorSamplesWithinTolerance(samples, tolerance = 3) {
  return Number.isFinite(tolerance) && tolerance >= 0 &&
    Array.isArray(samples) && samples.length > 0 && samples.every(sample =>
      Number.isFinite(sample?.top) && Number.isFinite(sample?.expected) &&
      sample.fonts === "loaded" && Math.abs(sample.top - sample.expected) <= tolerance);
}
