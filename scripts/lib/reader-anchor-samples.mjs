// Report independent observations, but keep acceptance as their conjunction.
// Neither a loaded font set nor correct geometry alone establishes a pass.
export function assessAnchorSamples(samples, tolerance = 3) {
  const present = Array.isArray(samples) && samples.length > 0;
  const geometryPass = Number.isFinite(tolerance) && tolerance >= 0 && present &&
    samples.every(sample => Number.isFinite(sample?.top) && Number.isFinite(sample?.expected) &&
      Math.abs(sample.top - sample.expected) <= tolerance);
  const fontsLoaded = present && samples.every(sample => sample?.fonts === "loaded");
  return { geometryPass, fontsLoaded, pass: geometryPass && fontsLoaded };
}

// A diagnostic series must not hide late movement behind a green first frame.
export function anchorSamplesWithinTolerance(samples, tolerance = 3) {
  return assessAnchorSamples(samples, tolerance).pass;
}

export function anchorComparisonSettings(env = process.env) {
  const rounds = Number(env.ANCHOR_ROUNDS ?? 3);
  const fontDelayMs = Number(env.ANCHOR_FONT_DELAY_MS ?? 700);
  const cpuRate = Number(env.ANCHOR_CPU_RATE ?? 1);
  const widths = (env.ANCHOR_WIDTHS ?? "320,390,430,768,1280,1440,1920").split(",").map(Number);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 10 ||
      !Number.isInteger(fontDelayMs) || fontDelayMs < 0 || fontDelayMs > 3000 ||
      !Number.isFinite(cpuRate) || cpuRate < 1 || cpuRate > 8 ||
      widths.length > 14 || new Set(widths).size !== widths.length ||
      widths.some(width => !Number.isInteger(width) || width < 240 || width > 3840)) {
    throw new Error("Invalid cold-anchor diagnostic settings");
  }
  return { rounds, fontDelayMs, cpuRate, widths };
}
