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
  const made = [];
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const started = Date.now();
    let commandError;
    try {
      run("xcrun", ["simctl", "io", udid, "screenshot", file], { timeout });
    } catch (error) {
      commandError = error;
      lastError = error;
    }
    made.push({ attempt, elapsedMs: Date.now() - started, timedOut: commandError?.code === "ETIMEDOUT", code: commandError?.code ?? null });

    let bytes = null;
    try {
      bytes = read(file);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }

    if (commandError && commandError.code !== "ETIMEDOUT") {
      // A non-timeout failure is thrown on the first attempt, so it never
      // reached the labelled throw below and stayed a bare `simctl exploded`
      // with no device and no file. It needs the same context as a timeout,
      // including the fact that it was deliberately not retried.
      const detail = `native simulator screenshot for ${udid} -> ${file}: 1 attempt of 2, ` +
        `#${attempt} ${commandError.code ?? "error"} after ${made.at(-1).elapsedMs} ms; not retried because only ETIMEDOUT is transient`;
      commandError.message = `${commandError.message} (${detail})`;
      throw commandError;
    }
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
    if (attempt === 2) {
      // Measured on run 48877990241: the annotation read only
      //   spawnSync xcrun ETIMEDOUT  at captureSimulatorScreenshot
      // which names neither the device, nor the file, nor how long the two
      // attempts took. Every other diagnostic in this audit names its subject;
      // this one named its stack frame.
      const spent = made.map(entry => `#${entry.attempt} ${entry.timedOut ? "timeout" : entry.code ?? "error"} after ${entry.elapsedMs} ms`).join(", ");
      const detail = `native simulator screenshot for ${udid} -> ${file}: ${made.length} attempt(s) of 2, ${spent}`;
      if (commandError) {
        commandError.message = `${commandError.message} (${detail})`;
        throw commandError;
      }
      throw new Error(`Native simulator display capture failed without a valid PNG (${detail})`);
    }
  }
  throw lastError ?? new Error("Native simulator display capture failed without a valid PNG");
}
