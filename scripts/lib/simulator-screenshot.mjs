import assert from "node:assert/strict";

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DEVICE_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/**
 * Capture the real Simulator framebuffer. A single ETIMEDOUT may be a transient
 * simctl transport stall; retry that command once, but never accept a missing or
 * corrupt PNG, and never retry a different command failure.
 */
export function captureSimulatorScreenshot({ run, read, udid, file, timeout = 45000 }) {
  assert.equal(typeof run, "function");
  assert.equal(typeof read, "function");
  assert.match(udid ?? "", DEVICE_ID);
  assert.ok(typeof file === "string" && file.length > 0);
  assert.ok(Number.isInteger(timeout) && timeout > 0);

  let lastError;
  // A stalled simctl may still have written the frame, and a retry that succeeds
  // must still report that the first attempt timed out — the recovery is a fact
  // about the capture, not about the attempt that happened to return bytes.
  let timedOut = false;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let commandError;
    try {
      run("xcrun", ["simctl", "io", udid, "screenshot", file], { timeout });
    } catch (error) {
      commandError = error;
      lastError = error;
    }

    let bytes = null;
    try {
      bytes = read(file);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }

    if (commandError && commandError.code !== "ETIMEDOUT") throw commandError;
    if (commandError) timedOut = true;
    if (bytes && Buffer.isBuffer(bytes) && bytes.length > PNG_HEADER.length &&
      bytes.subarray(0, PNG_HEADER.length).equals(PNG_HEADER)) {
      return { bytes, attempts: attempt, recoveredFromTimeout: timedOut };
    }

    if (!commandError) {
      assert.ok(bytes && Buffer.isBuffer(bytes) && bytes.length > PNG_HEADER.length,
        "Native simulator display capture must be a real PNG");
      assert.ok(bytes.subarray(0, PNG_HEADER.length).equals(PNG_HEADER),
        "Native simulator display capture must be a real PNG");
    }
    if (attempt === 2) throw commandError ?? new Error("Native simulator display capture failed without a valid PNG");
  }
  throw lastError ?? new Error("Native simulator display capture failed without a valid PNG");
}
