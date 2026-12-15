import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import pngjs from "pngjs";
import { captureSimulatorScreenshot } from "../scripts/lib/simulator-screenshot.mjs";

// Measured on run 48877990241 (head c4765c3), job Native iOS Safari:
//
//   iOS Safari Simulator: Error: spawnSync xcrun ETIMEDOUT
//     at captureSimulatorScreenshot (simulator-screenshot.mjs:26)
//
// Neither the device, nor the file, nor how long the two attempts took. The
// phase summary showed the route had already cost 131 s - 45 s of settle plus
// two 45 s captures - so the numbers existed and were thrown away with a bare
// `throw commandError`.
//
// The PNG requirement is NOT relaxed here: a missing or corrupt frame still
// fails, and the retry is still exactly one. What changes is that a failure now
// says which capture failed, on which device, and what both attempts cost.

const { PNG: PNGDecoder } = pngjs;
const UDID = "9A9C9643-FA80-442B-B138-3937AC781313";
const FILE = "/tmp/native-simulator-screen-02.png";
const PNG = PNGDecoder.sync.write({ width: 2, height: 2, data: Buffer.alloc(2 * 2 * 4, 0x7f) });

function timeoutError() {
  const error = new Error("spawnSync xcrun ETIMEDOUT");
  error.code = "ETIMEDOUT";
  return error;
}

function enoent() {
  const error = new Error("ENOENT: no such file");
  error.code = "ENOENT";
  return error;
}

function capture({ run, read }) {
  return captureSimulatorScreenshot({ run, read, udid: UDID, file: FILE, timeout: 45000 });
}

test("an exhausted capture names the device and the file", () => {
  const error = (() => {
    try { capture({ run: () => { throw timeoutError(); }, read: () => { throw enoent(); } }); return null; }
    catch (e) { return e; }
  })();
  assert.ok(error, "the capture must fail");
  // Assert with includes(), never `new RegExp(<dynamic string>)`: CodeQL's
  // js/regex-injection query reports a RegExp built from a variable as a finding,
  // and this repository's Full CodeQL gate fails closed on any finding
  // (scripts/check-full-codeql.mjs, `results.length === 0`). Run 48918858881
  // failed exactly there on the first version of this line.
  assert.ok(error.message.includes(UDID), "the device must be named");
  assert.ok(error.message.includes(FILE), "the file must be named");
});

test("both attempts and their cost appear", () => {
  let calls = 0;
  const error = (() => {
    try { capture({ run: () => { calls += 1; throw timeoutError(); }, read: () => { throw enoent(); } }); return null; }
    catch (e) { return e; }
  })();
  assert.equal(calls, 2, "the retry must still be exactly one");
  assert.match(error.message, /2 attempt\(s\) of 2/);
  assert.match(error.message, /#1 timeout after \d+ ms/);
  assert.match(error.message, /#2 timeout after \d+ ms/);
  assert.match(error.message, /spawnSync xcrun ETIMEDOUT/, "the original error message must survive as the prefix");
});

test("a corrupt frame is still an unconditional failure", () => {
  const error = (() => {
    try { capture({ run: () => {}, read: () => Buffer.from("not a png") }); return null; }
    catch (e) { return e; }
  })();
  assert.ok(error, "a non-PNG must not be accepted");
  assert.match(error.message, /PNG decode failed/);
});

test("a frame that arrives on the retry is still accepted and still reported", () => {
  let calls = 0;
  const result = capture({
    run: () => { calls += 1; if (calls === 1) throw timeoutError(); },
    read: () => (calls === 1 ? enoent() : PNG),
  });
  assert.equal(result.attempts, 2, "the stub throws on the first attempt only");
  assert.equal(result.recoveredFromTimeout, true, "a run that only worked on retry is a fact about the device");
  assert.ok(Buffer.isBuffer(result.bytes));
});

test("a non-timeout command failure is not retried and is labelled", () => {
  let calls = 0;
  const error = (() => {
    try {
      capture({ run: () => { calls += 1; const e = new Error("simctl exploded"); e.code = "ENOENT"; throw e; },
        read: () => { throw enoent(); } });
      return null;
    } catch (e) { return e; }
  })();
  assert.equal(calls, 1, "only ETIMEDOUT is worth a retry");
  // The single-attempt path says "1 attempt of 2", not "1 attempt(s)": the
  // pluralised form belongs to the exhausted path, which really did both.
  assert.match(error.message, /1 attempt of 2/);
  assert.match(error.message, /only ETIMEDOUT is transient/, "the reason it was not retried must be stated");
  assert.match(error.message, /ENOENT/);
});

test("the assertions themselves avoid the CodeQL regex-injection finding", () => {
  // scripts/check-full-codeql.mjs fails closed on any SARIF result, and
  // js/regex-injection fires on `new RegExp(x)` where x is not a literal. This
  // test is a guard against reintroducing the pattern that broke run 48918858881,
  // which is a cheaper check than a 12-minute CI round trip to rediscover it.
  const source = readFileSync(new URL(import.meta.url), "utf8");
  const code = source
    .split("\n")
    .filter(line => !line.trimStart().startsWith("//"))
    .join("\n");
  assert.ok(!/new RegExp\(/.test(code),
    "assert with includes(): a RegExp built from a variable is a CodeQL finding here");
});
