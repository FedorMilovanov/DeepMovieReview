import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import pngjs from "pngjs";

const { PNG } = pngjs;
const DEVICE_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function decodeScreenshot(bytes) {
  assert.ok(Buffer.isBuffer(bytes), "Simulator screenshot must be a Buffer");
  const decoded = PNG.sync.read(bytes, { checkCRC: true });
  assert.ok(Number.isSafeInteger(decoded.width) && decoded.width > 0,
    "Simulator screenshot PNG must have a positive integer width");
  assert.ok(Number.isSafeInteger(decoded.height) && decoded.height > 0,
    "Simulator screenshot PNG must have a positive integer height");
  const expectedBytes = decoded.width * decoded.height * 4;
  assert.ok(Number.isSafeInteger(expectedBytes), "Simulator screenshot dimensions exceed the safe pixel range");
  assert.ok(Buffer.isBuffer(decoded.data) && decoded.data.length === expectedBytes,
    "Simulator screenshot must decode to a complete RGBA pixel buffer");
  return { width: decoded.width, height: decoded.height };
}

/**
 * Capture the real Simulator framebuffer. Each retry gets a distinct output
 * path, and that path is removed before simctl runs. A stale or late write from
 * an earlier attempt therefore cannot become evidence for the current attempt.
 * Only ETIMEDOUT is retryable; every accepted file must fully decode as PNG.
 */
export function captureSimulatorScreenshot({ run, read, udid, file, timeout = 45000 }) {
  assert.equal(typeof run, "function");
  assert.equal(typeof read, "function");
  assert.match(udid ?? "", DEVICE_ID);
  assert.ok(typeof file === "string" && file.length > 0);
  assert.ok(Number.isInteger(timeout) && timeout > 0);

  const made = [];
  let timedOut = false;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const outputFile = file + ".attempt-" + attempt + ".png";
    rmSync(outputFile, { force: true });

    const started = Date.now();
    let commandError;
    try {
      run("xcrun", ["simctl", "io", udid, "screenshot", outputFile], { timeout });
    } catch (error) {
      commandError = error;
    }
    const elapsedMs = Date.now() - started;
    const didTimeout = commandError?.code === "ETIMEDOUT";
    if (didTimeout) timedOut = true;
    made.push({ attempt, file: outputFile, elapsedMs, timedOut: didTimeout, code: commandError?.code ?? null });

    if (commandError && !didTimeout) {
      const attemptLabel = made.length === 1 ? "1 attempt of 2" : made.length + " attempt(s) of 2";
      const detail = "native simulator screenshot for " + udid + " -> " + outputFile +
        ": " + attemptLabel + "; #" + attempt + " " +
        (commandError.code ?? "error") + " after " + elapsedMs +
        " ms; not retried because only ETIMEDOUT is transient";
      commandError.message = commandError.message + " (" + detail + ")";
      throw commandError;
    }

    let bytes = null;
    try {
      bytes = read(outputFile);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }

    let dimensions = null;
    let decodeError = null;
    if (bytes !== null && bytes !== undefined) {
      try {
        dimensions = decodeScreenshot(bytes);
      } catch (error) {
        decodeError = error;
      }
    }

    if (dimensions) {
      return {
        bytes,
        width: dimensions.width,
        height: dimensions.height,
        file: outputFile,
        attempts: attempt,
        recoveredFromTimeout: timedOut,
      };
    }

    if (!commandError) {
      const reason = decodeError
        ? "PNG decode failed: " + decodeError.message
        : "simctl completed without producing a screenshot file";
      throw new Error("Native simulator display capture is not valid PNG evidence (" +
        "device " + udid + ", file " + outputFile + ", attempt " + attempt + "): " + reason);
    }

    if (attempt === 2) {
      const spent = made.map(entry =>
        "#" + entry.attempt + " " + (entry.timedOut ? "timeout" : entry.code ?? "error") +
        " after " + entry.elapsedMs + " ms at " + entry.file
      ).join(", ");
      const lastOutput = decodeError
        ? "PNG decode failed: " + decodeError.message
        : "no screenshot file was produced";
      const detail = "native simulator screenshot for " + udid + ": " +
        made.length + " attempt(s) of 2, " + spent + "; last output: " + lastOutput;
      commandError.message = commandError.message + " (" + detail + ")";
      throw commandError;
    }
  }

  throw new Error("Native simulator display capture failed without a valid PNG");
}
