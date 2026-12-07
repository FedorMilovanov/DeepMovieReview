#!/usr/bin/env node
import { inspectContrastCapture } from "./lib/contrast-capture-inspection.mjs";

const [manifestPath, ...extra] = process.argv.slice(2);
if (!manifestPath || extra.length) {
  console.error("Usage: node scripts/inspect-rendered-contrast-capture.mjs <capture-manifest.json>");
  process.exitCode = 2;
} else {
  try {
    const report = inspectContrastCapture(manifestPath);
    console.log(JSON.stringify(report, null, 2));
    // Capture-integrity output is intentionally separate from a contrast verdict.
    if (!report.captureIntegrityPassed) process.exitCode = 1;
  } catch (error) {
    console.error(error.stack ?? error);
    process.exitCode = 1;
  }
}
