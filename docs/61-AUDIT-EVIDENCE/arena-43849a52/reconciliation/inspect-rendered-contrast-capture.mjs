#!/usr/bin/env node
import { readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { inspectContrastCapture } from "./lib/contrast-capture-inspection.mjs";

function findCaptureManifests(directory) {
  const skipped = new Set([".git", ".next", "node_modules"]);
  const directories = [directory], manifests = [];
  while (directories.length) {
    const current = directories.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory() && !skipped.has(entry.name)) directories.push(path);
      else if (entry.isFile() && entry.name.endsWith("-capture.json")) manifests.push(path);
    }
  }
  return manifests.sort();
}

function inspectDirectory(directory) {
  const manifests = findCaptureManifests(directory);
  const errors = manifests.length ? [] : [{
    code: "no-capture-manifests",
    message: `No *-capture.json manifests found in ${directory}`,
  }];
  const captures = manifests.map(path => {
    const manifest = relative(directory, path);
    try {
      const report = inspectContrastCapture(path);
      const anomalousRanges = report.sampledRanges.filter(range => range.nonOpaquePixels > 0);
      return {
        manifest,
        scan: report.scan,
        browser: report.browser,
        browserVersion: report.browserVersion,
        tile: report.tile,
        phase: report.phase,
        status: report.status,
        captureUnavailable: report.captureUnavailable,
        captureError: report.captureError,
        leakedBoxIds: report.leakedBoxIds,
        backgroundNonOpaquePixels: report.background.alpha.nonOpaquePixels,
        sampledRanges: report.sampledRanges.length,
        checkedPixels: report.sampledRanges.reduce((sum, range) => sum + range.checkedPixels, 0),
        unmeasuredRanges: report.samplingIssues.length,
        samplingStatus: report.samplingStatus,
        samplingIssues: report.samplingIssues.slice(0, 20),
        sampledNonOpaquePixels: report.sampledNonOpaquePixels,
        sampledPixelsOpaque: report.sampledPixelsOpaque,
        isolationPassed: report.isolationPassed,
        captureIntegrityPassed: report.captureIntegrityPassed,
        anomalousRangeCount: anomalousRanges.length,
        anomalousRanges: anomalousRanges.slice(0, 20)
          .map(({ id, line, sample, nonOpaquePixels, minimumAlpha, firstNonOpaque }) =>
            ({ id, line, sample, nonOpaquePixels, minimumAlpha, firstNonOpaque })),
        captureAttemptsPassed: report.captureAttemptsPassed,
        captureAttemptCount: report.captureAttempts.length,
        attemptBackgroundNonOpaquePixels: report.attemptBackgroundNonOpaquePixels,
        attemptSampledNonOpaquePixels: report.attemptSampledNonOpaquePixels,
        captureAttempts: report.captureAttempts,
        verificationFramesPassed: report.verificationFramesPassed,
        verificationFrameCount: report.verificationFrames.length,
        verificationBackgroundNonOpaquePixels: report.verificationBackgroundNonOpaquePixels,
        verificationSampledNonOpaquePixels: report.verificationSampledNonOpaquePixels,
        verificationFrames: report.verificationFrames,
      };
    } catch (error) {
      return { manifest, captureIntegrityPassed: false, error: error.message };
    }
  });
  const passed = captures.filter(capture => capture.captureIntegrityPassed === true).length;
  const notApplicable = captures.filter(capture => capture.captureIntegrityPassed === null).length;
  const failed = captures.filter(capture => capture.captureIntegrityPassed !== true && capture.captureIntegrityPassed !== null).length;
  if (captures.length > 0 && passed === 0 && failed === 0) errors.push({
    code: "no-sampled-captures",
    message: `No capture in ${directory} contains a non-empty sampled range`,
  });
  return {
    schema: "dmr-rendered-contrast-batch-inspection/v3",
    directory,
    errors,
    captures,
    summary: {
      total: captures.length,
      inspected: captures.filter(capture => !capture.error).length,
      passed,
      notApplicable,
      failed,
      backgroundNonOpaquePixels: captures.reduce((sum, capture) => sum + (capture.backgroundNonOpaquePixels ?? 0), 0),
      sampledNonOpaquePixels: captures.reduce((sum, capture) => sum + (capture.sampledNonOpaquePixels ?? 0), 0),
      captureAttempts: captures.reduce((sum, capture) => sum + (capture.captureAttemptCount ?? 0), 0),
      attemptBackgroundNonOpaquePixels: captures.reduce((sum, capture) => sum + (capture.attemptBackgroundNonOpaquePixels ?? 0), 0),
      attemptSampledNonOpaquePixels: captures.reduce((sum, capture) => sum + (capture.attemptSampledNonOpaquePixels ?? 0), 0),
      verificationFrames: captures.reduce((sum, capture) => sum + (capture.verificationFrameCount ?? 0), 0),
      verificationBackgroundNonOpaquePixels: captures.reduce((sum, capture) => sum + (capture.verificationBackgroundNonOpaquePixels ?? 0), 0),
      verificationSampledNonOpaquePixels: captures.reduce((sum, capture) => sum + (capture.verificationSampledNonOpaquePixels ?? 0), 0),
    },
  };
}

const [inputPath, ...extra] = process.argv.slice(2);
if (!inputPath || extra.length) {
  console.error("Usage: node scripts/inspect-rendered-contrast-capture.mjs <capture-manifest.json | artifact-directory>");
  process.exitCode = 2;
} else {
  try {
    const path = resolve(inputPath);
    const report = statSync(path).isDirectory()
      ? inspectDirectory(path)
      : inspectContrastCapture(path);
    console.log(JSON.stringify(report, null, 2));
    // Capture-integrity output is intentionally separate from a contrast verdict.
    const passed = "summary" in report
      ? report.summary.failed === 0 && report.summary.passed > 0 && report.errors.length === 0
      : report.captureIntegrityPassed === true;
    if (!passed) process.exitCode = 1;
  } catch (error) {
    console.error(error.stack ?? error);
    process.exitCode = 1;
  }
}
