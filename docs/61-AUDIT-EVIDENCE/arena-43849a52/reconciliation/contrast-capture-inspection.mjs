import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { PNG } from "pngjs";
import { rectangleContrast } from "./contrast-pixels.mjs";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");

function frameDescriptor(directory, label, descriptor, expected) {
  if (!descriptor || typeof descriptor.file !== "string" ||
    !descriptor.file || basename(descriptor.file) !== descriptor.file || [".", ".."].includes(descriptor.file)) {
    throw new TypeError(`${label} frame must name a plain file inside the manifest directory`);
  }
  if (typeof descriptor.sha256 !== "string" || !/^[a-f\d]{64}$/i.test(descriptor.sha256)) {
    throw new TypeError(`${label} frame must include a SHA-256 digest`);
  }
  const path = join(directory, descriptor.file);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new TypeError(`${label} frame is not a regular file`);
  const bytes = readFileSync(path);
  const sha256 = digest(bytes);
  if (sha256 !== descriptor.sha256) throw new Error(`${label} frame SHA-256 mismatch: expected ${descriptor.sha256}, got ${sha256}`);
  let image;
  try { image = PNG.sync.read(bytes); }
  catch (error) { throw new Error(`${label} frame is not a readable PNG: ${error.message}`, { cause: error }); }
  if (image.width !== expected.width || image.height !== expected.height) {
    throw new Error(`${label} frame dimensions ${image.width}x${image.height} do not match manifest viewport ${expected.width}x${expected.height}`);
  }
  return { file: descriptor.file, sha256, width: image.width, height: image.height, alpha: summarizeAlpha(image), image };
}

function summarizeAlpha(image) {
  let nonOpaquePixels = 0, minimumAlpha = 255, firstNonOpaque = null;
  for (let pixel = 0; pixel < image.width * image.height; pixel++) {
    const alpha = image.data[pixel * 4 + 3];
    if (alpha === 255) continue;
    nonOpaquePixels++;
    minimumAlpha = Math.min(minimumAlpha, alpha);
    if (!firstNonOpaque) firstNonOpaque = { x: pixel % image.width, y: Math.floor(pixel / image.width), alpha };
  }
  return { pixels: image.width * image.height, nonOpaquePixels, minimumAlpha: nonOpaquePixels ? minimumAlpha : null, firstNonOpaque };
}

function summarizeSample(image, box) {
  const sample = box.sample;
  if (!sample || ![sample.x, sample.y, sample.width, sample.height].every(Number.isFinite) ||
    sample.width < 0 || sample.height < 0) throw new TypeError(`Box ${box.id}:${box.line} has no valid sample rectangle`);
  const left = Math.max(0, Math.floor(sample.x)), top = Math.max(0, Math.floor(sample.y));
  const right = Math.min(image.width, Math.ceil(sample.x + sample.width));
  const bottom = Math.min(image.height, Math.ceil(sample.y + sample.height));
  const samplingIssue = sample.width === 0 || sample.height === 0
    ? "zero-area"
    : right <= left || bottom <= top ? "outside-frame" : null;
  let checkedPixels = 0, nonOpaquePixels = 0, minimumAlpha = 255, firstNonOpaque = null;
  if (!samplingIssue) {
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const alpha = image.data[(y * image.width + x) * 4 + 3];
      checkedPixels++;
      if (alpha === 255) continue;
      nonOpaquePixels++;
      minimumAlpha = Math.min(minimumAlpha, alpha);
      if (!firstNonOpaque) firstNonOpaque = { x, y, alpha };
    }
  }
  return {
    id: box.id,
    line: box.line,
    sample,
    checkedPixels,
    ...(samplingIssue ? { samplingIssue } : {}),
    nonOpaquePixels,
    minimumAlpha: nonOpaquePixels ? minimumAlpha : null,
    firstNonOpaque,
  };
}

function summarizeSampling(sampledRanges) {
  const sampledNonOpaquePixels = sampledRanges.reduce((sum, range) => sum + range.nonOpaquePixels, 0);
  const samplingStatus = sampledRanges.length === 0
    ? "not-applicable"
    : sampledRanges.some(range => range.samplingIssue) ? "invalid" : "measured";
  const sampledPixelsOpaque = sampledRanges.length === 0
    ? null
    : sampledRanges.every(range => range.checkedPixels > 0 && range.nonOpaquePixels === 0);
  const samplingIssues = sampledRanges.filter(range => range.samplingIssue)
    .map(({ id, line, sample, samplingIssue }) => ({ id, line, sample, reason: samplingIssue }));
  return { sampledNonOpaquePixels, samplingStatus, sampledPixelsOpaque, samplingIssues,
    checkedPixels: sampledRanges.reduce((sum, range) => sum + range.checkedPixels, 0) };
}

function inspectCaptureAttempt(directory, attempt, index, viewport, boxes) {
  if (!attempt || typeof attempt !== "object" || typeof attempt.phase !== "string" || !attempt.phase) {
    throw new TypeError(`Capture attempt ${index} must include a phase`);
  }
  const frame = frameDescriptor(directory, `Capture attempt ${index}`, attempt, viewport);
  const sampledRanges = boxes.map(box => summarizeSample(frame.image, box));
  const sampling = summarizeSampling(sampledRanges);
  const leakedBoxIds = Array.isArray(attempt.leakedBoxIds) ? attempt.leakedBoxIds : null;
  const captureError = attempt.error ?? null;
  // Reconciliation delta (SPECTRUM review finding 7507104368): validate the
  // retry justification/attribution of a superseded attempt, not just the
  // presence of a list. Three tampering controls: the list must be non-empty
  // (every captureAttempts entry was replaced BECAUSE it leaked), every id
  // must be a known box, and every listed box must show leak-level evidence
  // (sample ratio < 1.05) in THIS attempt's own frame. Without these, a
  // tampered manifest ([] / [0] / [999]) passed inspection.
  const knownBoxIds = new Set(boxes.map(box => box.id));
  const unknownLeakedBoxIds = leakedBoxIds === null ? [] : leakedBoxIds.filter(idValue => !knownBoxIds.has(idValue));
  const unsupportedLeakedBoxIds = leakedBoxIds === null ? [] : leakedBoxIds.filter(idValue => {
    const box = boxes.find(candidate => candidate.id === idValue);
    if (!box || box.issue || box.backgroundExplainable) return true;
    return rectangleContrast(frame.image, box.sample, box.foreground).minimum >= 1.05;
  });
  const supersededJustified = leakedBoxIds !== null && leakedBoxIds.length > 0 &&
    unknownLeakedBoxIds.length === 0 && unsupportedLeakedBoxIds.length === 0;
  // Reconciliation delta (PRISM policy branch): a superseded attempt frame is
  // EVIDENCE - its non-opaque pixels stay fully reported (sampledNonOpaquePixels,
  // anomalousRanges, the aggregate attemptSampledNonOpaquePixels) but do not
  // fail capture integrity, which the strictly-opaque FINAL capture decides.
  // Under SPECTRUM's fail-closed-immediate policy no defective attempt frame
  // can exist, so the strict clause is unreachable there; restoring it is part
  // of the named POLICY SWITCH.
  const integrityValidated = attempt.status === "foreground-leak-check-complete" && leakedBoxIds !== null && captureError === null && supersededJustified;
  return {
    file: frame.file,
    sha256: frame.sha256,
    phase: attempt.phase,
    status: attempt.status,
    captureError,
    leakedBoxIds,
    backgroundAlpha: frame.alpha,
    sampledRangeCount: sampledRanges.length,
    checkedPixels: sampling.checkedPixels,
    sampledNonOpaquePixels: sampling.sampledNonOpaquePixels,
    sampledPixelsOpaque: sampling.sampledPixelsOpaque,
    samplingStatus: sampling.samplingStatus,
    samplingIssues: sampling.samplingIssues,
    anomalousRanges: sampledRanges.filter(range => range.samplingIssue || range.nonOpaquePixels > 0),
    unknownLeakedBoxIds,
    unsupportedLeakedBoxIds,
    supersededJustified,
    integrityValidated,
  };
}

function inspectVerificationFrame(directory, descriptor, index, viewport, boxes) {
  if (!descriptor || typeof descriptor !== "object" || typeof descriptor.phase !== "string" || !descriptor.phase) {
    throw new TypeError(`Verification frame ${index} must include a phase`);
  }
  const frame = frameDescriptor(directory, `Verification frame ${index}`, descriptor, viewport);
  const sampledRanges = boxes.map(box => summarizeSample(frame.image, box));
  const sampling = summarizeSampling(sampledRanges);
  const integrityValidated = sampling.samplingStatus === "not-applicable" ||
    (sampling.samplingStatus === "measured" && sampling.sampledPixelsOpaque);
  return {
    file: frame.file,
    sha256: frame.sha256,
    phase: descriptor.phase,
    backgroundAlpha: frame.alpha,
    sampledRangeCount: sampledRanges.length,
    checkedPixels: sampling.checkedPixels,
    sampledNonOpaquePixels: sampling.sampledNonOpaquePixels,
    sampledPixelsOpaque: sampling.sampledPixelsOpaque,
    samplingStatus: sampling.samplingStatus,
    samplingIssues: sampling.samplingIssues,
    anomalousRanges: sampledRanges.filter(range => range.samplingIssue || range.nonOpaquePixels > 0),
    integrityValidated,
  };
}

// Verify artifact provenance and identify alpha anomalies in the exact text
// ranges. This reports capture integrity only; it never issues a WCAG verdict.
export function inspectContrastCapture(manifestPath) {
  const path = resolve(manifestPath);
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  if (manifest?.schema !== "dmr-rendered-contrast-capture/v1") throw new TypeError("Unsupported rendered-contrast capture manifest");
  const viewport = manifest.viewport;
  if (!viewport || !Number.isSafeInteger(viewport.width) || viewport.width < 1 ||
    !Number.isSafeInteger(viewport.height) || viewport.height < 1) throw new TypeError("Manifest viewport must contain positive integer dimensions");
  if (!Array.isArray(manifest.boxes)) throw new TypeError("Manifest boxes must be an array");
  const directory = dirname(path);
  const original = frameDescriptor(directory, "Original", manifest.original, viewport);
  const background = frameDescriptor(directory, "Background", manifest.background, viewport);
  const sampledRanges = manifest.boxes.map(box => summarizeSample(background.image, box));
  const sampling = summarizeSampling(sampledRanges);
  const rawCaptureAttempts = manifest.captureAttempts ?? [];
  if (!Array.isArray(rawCaptureAttempts)) throw new TypeError("Manifest captureAttempts must be an array");
  const captureAttempts = rawCaptureAttempts.map((attempt, index) =>
    inspectCaptureAttempt(directory, attempt, index, viewport, manifest.boxes));
  const rawVerificationFrames = manifest.verificationFrames ?? [];
  if (!Array.isArray(rawVerificationFrames)) throw new TypeError("Manifest verificationFrames must be an array");
  const verificationFrames = rawVerificationFrames.map((frame, index) =>
    inspectVerificationFrame(directory, frame, index, viewport, manifest.boxes));
  const leakedBoxIds = Array.isArray(manifest.leakedBoxIds) ? manifest.leakedBoxIds : null;
  const captureError = manifest.error ?? null;
  const isolationPassed = manifest.status === "foreground-leak-check-complete" && leakedBoxIds?.length === 0 && captureError === null;
  const attemptsPassed = captureAttempts.every(attempt => attempt.integrityValidated);
  const verificationFramesPassed = verificationFrames.every(frame => frame.integrityValidated);
  const captureIntegrityPassed = sampling.samplingStatus === "not-applicable"
    ? (isolationPassed && attemptsPassed && verificationFramesPassed ? null : false)
    : sampling.samplingStatus === "measured" && sampling.sampledPixelsOpaque && isolationPassed && attemptsPassed && verificationFramesPassed;
  const summarizeFrame = ({ file, sha256, width, height, alpha }) => ({ file, sha256, width, height, alpha });
  return {
    schema: "dmr-rendered-contrast-inspection/v3",
    manifest: basename(path),
    scan: manifest.scan,
    browser: manifest.browser,
    browserVersion: manifest.browserVersion,
    tile: manifest.tile,
    phase: manifest.phase,
    status: manifest.status,
    captureUnavailable: manifest.captureUnavailable === true,
    captureError,
    leakedBoxIds,
    original: summarizeFrame(original),
    background: summarizeFrame(background),
    sampledRanges,
    samplingStatus: sampling.samplingStatus,
    samplingIssues: sampling.samplingIssues,
    sampledNonOpaquePixels: sampling.sampledNonOpaquePixels,
    sampledPixelsOpaque: sampling.sampledPixelsOpaque,
    isolationPassed,
    captureAttempts,
    captureAttemptsPassed: attemptsPassed,
    attemptBackgroundNonOpaquePixels: captureAttempts.reduce((sum, attempt) => sum + attempt.backgroundAlpha.nonOpaquePixels, 0),
    attemptSampledNonOpaquePixels: captureAttempts.reduce((sum, attempt) => sum + attempt.sampledNonOpaquePixels, 0),
    verificationFrames,
    verificationFramesPassed,
    verificationBackgroundNonOpaquePixels: verificationFrames.reduce((sum, frame) => sum + frame.backgroundAlpha.nonOpaquePixels, 0),
    verificationSampledNonOpaquePixels: verificationFrames.reduce((sum, frame) => sum + frame.sampledNonOpaquePixels, 0),
    captureIntegrityPassed,
  };
}
