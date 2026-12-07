import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { PNG } from "pngjs";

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
  let checkedPixels = 0, nonOpaquePixels = 0, minimumAlpha = 255, firstNonOpaque = null;
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const alpha = image.data[(y * image.width + x) * 4 + 3];
    checkedPixels++;
    if (alpha === 255) continue;
    nonOpaquePixels++;
    minimumAlpha = Math.min(minimumAlpha, alpha);
    if (!firstNonOpaque) firstNonOpaque = { x, y, alpha };
  }
  return {
    id: box.id,
    line: box.line,
    sample,
    checkedPixels,
    nonOpaquePixels,
    minimumAlpha: nonOpaquePixels ? minimumAlpha : null,
    firstNonOpaque,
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
  const sampledNonOpaquePixels = sampledRanges.reduce((sum, range) => sum + range.nonOpaquePixels, 0);
  const leakedBoxIds = Array.isArray(manifest.leakedBoxIds) ? manifest.leakedBoxIds : null;
  const captureError = manifest.error ?? null;
  const isolationPassed = manifest.status === "foreground-leak-check-complete" && leakedBoxIds?.length === 0 && captureError === null;
  const sampledPixelsOpaque = sampledRanges.every(range => range.nonOpaquePixels === 0);
  const summarizeFrame = ({ file, sha256, width, height, alpha }) => ({ file, sha256, width, height, alpha });
  return {
    schema: "dmr-rendered-contrast-inspection/v1",
    manifest: basename(path),
    scan: manifest.scan,
    browser: manifest.browser,
    browserVersion: manifest.browserVersion,
    tile: manifest.tile,
    phase: manifest.phase,
    status: manifest.status,
    captureError,
    leakedBoxIds,
    original: summarizeFrame(original),
    background: summarizeFrame(background),
    sampledRanges,
    sampledNonOpaquePixels,
    sampledPixelsOpaque,
    isolationPassed,
    captureIntegrityPassed: sampledPixelsOpaque && isolationPassed,
  };
}
