import assert from "node:assert/strict";
import { boundedExecFileSync } from "./bounded-child.mjs";

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DEVICE_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/**
 * Capture the real Simulator framebuffer. A single ETIMEDOUT may be a transient
 * simctl transport stall; retry that command once, but never accept a missing or
 * corrupt PNG, and never retry a different command failure.
 */
export function captureSimulatorScreenshot({ run, read, udid, file, timeout = 45000, now = Date.now }) {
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
  // Measured on 48193475661: the whole SafariDriver phase passed, then the job
  // died with a bare `spawnSync xcrun ETIMEDOUT` here. Everything that would
  // tell a stalled framebuffer from a wrong device from a corrupt write — did a
  // file appear, how big, did it carry a PNG header, which attempt — was known
  // at this point and then discarded by rethrowing the raw command error.
  const perAttempt = [];
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let commandError;
    const startedAt = now();
    try {
      // The 45 s allowance is unchanged; what changes is that it now bounds the
      // process. Measured on CI 48205202712: a command reported ETIMEDOUT while
      // the clock said it had run well past the value it was given.
      boundedExecFileSync(run, "xcrun", ["simctl", "io", udid, "screenshot", file], { timeout });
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

    const isPng = Boolean(bytes && Buffer.isBuffer(bytes) && bytes.length > PNG_HEADER.length &&
      bytes.subarray(0, PNG_HEADER.length).equals(PNG_HEADER));
    perAttempt.push({
      attempt,
      outcome: commandError
        ? `timeout, ${bytes ? "file present" : "no file"}`
        : bytes ? "ok" : "no file",
      commandError: commandError?.code ?? null,
      // A declared timeout that the child outlived is a different fact from a
      // timeout that fired on time; say which one this was.
      ...(commandError ? { overranAllowanceMs: Math.max(0, (now() - startedAt) - timeout) } : {}),
      producedFile: Boolean(bytes),
      bytes: Buffer.isBuffer(bytes) ? bytes.length : 0,
      pngHeader: isPng,
      elapsedMs: now() - startedAt,
    });

    if (commandError && commandError.code !== "ETIMEDOUT") throw commandError;
    if (commandError) timedOut = true;
    if (bytes && Buffer.isBuffer(bytes) && bytes.length > PNG_HEADER.length &&
      bytes.subarray(0, PNG_HEADER.length).equals(PNG_HEADER)) {
      // The per-attempt timing is only useful as a measurement of a working
      // capture if it survives the success path too: 45 s is the allowance here,
      // but nothing recorded how close a healthy cold Simulator comes to it, so
      // the budget could be argued in either direction. Hand it back.
      return { bytes, attempts: attempt, recoveredFromTimeout: timedOut, elapsedMs: perAttempt.map((entry) => entry.elapsedMs) };
    }

    if (!commandError) {
      // A file that exists but is not a PNG is the most informative failure this
      // helper has: the device answered, the write happened, and the content is
      // wrong. Assert as before, but attach the same state so the annotation can
      // say "producedFile: true, bytes: 20, pngHeader: false".
      try {
        assert.ok(bytes && Buffer.isBuffer(bytes) && bytes.length > PNG_HEADER.length,
          "Native simulator display capture must be a real PNG");
        assert.ok(bytes.subarray(0, PNG_HEADER.length).equals(PNG_HEADER),
          "Native simulator display capture must be a real PNG");
      } catch (assertion) {
        assertion.captureDiagnostics = {
          command: "simctl io screenshot",
          timeoutMs: timeout,
          attempts: perAttempt.length,
          producedFile: perAttempt.some((entry) => entry.producedFile),
          bytes: perAttempt.at(-1).bytes,
          pngHeader: perAttempt.at(-1).pngHeader,
          perAttempt,
        };
        throw assertion;
      }
    }
    if (attempt === 2) {
      // Keep the original error as the message and the cause — callers and tests
      // match on it — and attach the state that explains it.
      const closed = commandError ?? new Error("Native simulator display capture failed without a valid PNG");
      const last = perAttempt.at(-1);
      closed.captureDiagnostics = {
        command: "simctl io screenshot",
        timeoutMs: timeout,
        attempts: perAttempt.length,
        producedFile: perAttempt.some((entry) => entry.producedFile),
        bytes: last.bytes,
        pngHeader: last.pngHeader,
        perAttempt,
      };
      throw closed;
    }
  }
  throw lastError ?? new Error("Native simulator display capture failed without a valid PNG");
}
