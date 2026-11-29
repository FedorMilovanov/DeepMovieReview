// A diagnostic series must not hide late movement behind a green first frame.
export function anchorSamplesWithinTolerance(samples, tolerance = 3) {
  return Number.isFinite(tolerance) && tolerance >= 0 &&
    Array.isArray(samples) && samples.length > 0 && samples.every(sample =>
      Number.isFinite(sample?.top) && Number.isFinite(sample?.expected) &&
      sample.fonts === "loaded" && Math.abs(sample.top - sample.expected) <= tolerance);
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
