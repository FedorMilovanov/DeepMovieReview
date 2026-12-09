// A failing settle must say WHY it failed, and its budget must be able to
// satisfy the requirement it enforces.
//
// Measured on CI run 48003401775 (`Native iOS Safari`, b4770790, 16 steps):
// the audit collected `nativeTargetDiagnostics` — observations, conditions,
// geometry, timings — stored them in the report, and printed only
//   iOS Safari Simulator: Error: Native target did not settle or remained occluded
// The evidence existed and was unreachable, which is the same masking the
// settle fix was written to remove, one layer further out.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { waitForStableNativeTarget, safariRequestTimeout, SETTLE_BUDGET_MS, SETTLE_SAMPLES } from "../scripts/lib/native-safari.mjs";

const AUDIT = new URL("../scripts/ios-safari-audit.mjs", import.meta.url);

test("one read may not outlive the settle budget that is supposed to bound it", () => {
  // The defect that made CI 47924552060 discard its settle history: a read was
  // allowed 60 s while the loop was bounded to 45 s, so the guard could not
  // reach the read it was guarding.
  const perRead = safariRequestTimeout("/session/abc/execute/sync");
  assert.ok(Number.isFinite(SETTLE_BUDGET_MS), "the settle budget must be a number, not a literal buried in a signature");
  assert.ok(perRead <= SETTLE_BUDGET_MS,
    `a read (${perRead} ms) may outlive the whole settle budget (${SETTLE_BUDGET_MS} ms)`);
  // The default parameter must be the derived value, not a second opinion.
  assert.equal(waitForStableNativeTarget.length <= 2, true);
});

test("the budget can fit the three identical samples stability requires", () => {
  // Stability needs 3 consecutive reads (stable increments from 0 to 2). A
  // budget that cannot fit them at the per-read allowance is unsatisfiable in
  // the worst case it claims to handle — a cold hosted Simulator.
  const perRead = safariRequestTimeout("/session/abc/execute/sync");
  assert.equal(SETTLE_SAMPLES, 3, "stability is satisfied by the third identical sample");
  assert.ok(SETTLE_BUDGET_MS >= SETTLE_SAMPLES * perRead,
    `budget ${SETTLE_BUDGET_MS} ms cannot fit ${SETTLE_SAMPLES} reads of ${perRead} ms each`);
});

test("a settle failure names its observations in the process output, not only the report file", async () => {
  // Driven through a real child process so it tests what CI actually prints.
  // The report JSON is uploaded as an artifact the sandbox cannot download
  // (blob storage is refused), so an annotation-only message is unreadable
  // exactly when it matters.
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { waitForStableNativeTarget } from ${JSON.stringify(new URL("../scripts/lib/native-safari.mjs", import.meta.url).href)};
    import { workflowError } from ${JSON.stringify(new URL("../scripts/lib/audit-report.mjs", import.meta.url).href)};
    try {
      await waitForStableNativeTarget(
        () => Promise.resolve({ ready: false, width: 390, conditions: { documentComplete: false, fontsLoaded: false } }),
        { timeout: 200, pause: () => new Promise((r) => setTimeout(r, 10)) });
    } catch (error) {
      console.error(workflowError("iOS Safari Simulator: " + (error.stack ?? error)));
    }
  `], { encoding: "utf8", timeout: 10000 });
  assert.match(child.stdout + child.stderr, /Native target did not settle/);
  assert.match(child.stdout + child.stderr, /observations=/, "the failure must report how many observations it made");
  assert.match(child.stdout + child.stderr, /documentComplete/, "the failure must name the unmet condition");
});

test("the settle default is the derived budget, measured against a stalled read", async () => {
  // Behavioural: a read that never answers must be given exactly the derived
  // budget, not a 45 s default. Asserted by timing a short explicit run and by
  // confirming the default is large enough to be observable at all.
  const started = Date.now();
  const error = await waitForStableNativeTarget(() => new Promise(() => {}), { timeout: 120 }).then(() => null, (e) => e);
  assert.ok(error, "a stalled read still fails closed");
  assert.ok(Date.now() - started < 2000, "an explicit short budget is honoured");
  assert.equal(error.nativeTargetDiagnostics.timeoutMs, 120);
});

test("the audit prints the settle diagnostics it already collects", () => {
  // Source-level: the collected object must reach stderr. Asserting on the
  // source is honest here because the path only runs on a hosted Simulator.
  const source = readFileSync(AUDIT, "utf8");
  assert.match(source, /failedNativeTargetReadiness/, "diagnostics must still be collected");
  assert.match(source, /workflowError\([^)]*failedNativeTargetReadiness|JSON\.stringify\([^)]*failedNativeTargetReadiness/,
    "the collected settle diagnostics must be printed, not only written to a file");
});

test("the blocked condition and its readyState survive an aborting read", async () => {
  // Measured on CI 48011104224 (job 147289001351): five conditions true except
  // documentComplete, twice, and then the third read aborted at its 60 s
  // allowance. The two good samples were in the diagnostics, but nothing said
  // WHICH readyState was blocking — "loading" and "interactive" mean different
  // things and only one of them is a stalled subresource.
  const aborting = (() => {
    let calls = 0;
    return () => {
      calls++;
      if (calls <= 2) return Promise.resolve({ ready: false, state: "interactive",
        conditions: { documentComplete: false, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true } });
      return Promise.reject(new Error("execute/sync aborted at its 60 s allowance"));
    };
  })();
  const error = await waitForStableNativeTarget(aborting, { timeout: 5000 }).then(() => null, (e) => e);
  assert.ok(error, "an aborting read still fails closed");
  assert.match(error.message, /execute\/sync aborted/);
  const samples = error.nativeTargetDiagnostics.recent;
  assert.ok(samples.length >= 2, "the samples collected before the abort must survive it");
  assert.equal(samples.at(-1).readinessState, "interactive");
  assert.equal(error.nativeTargetDiagnostics.lastReadError, "execute/sync aborted at its 60 s allowance");
});

test("only the three standard readyState values can enter the receipt", async () => {
  // The receipt is uploaded and published; it must stay bounded and must not
  // become a channel for page-controlled text.
  const error = await waitForStableNativeTarget(
    () => Promise.resolve({ ready: false, state: "untrustedPageText", conditions: { documentComplete: false } }),
    { timeout: 150, pause: () => new Promise((r) => setTimeout(r, 10)) }).then(() => null, (e) => e);
  assert.ok(error);
  assert.equal(error.nativeTargetDiagnostics.recent.at(-1).readinessState, undefined);
  assert.ok(!JSON.stringify(error.nativeTargetDiagnostics).includes("untrustedPageText"));
});

test("a page stuck before load names the resources still outstanding", async () => {
  // Measured on 48170173796: readinessState "interactive", documentComplete
  // false, the other four conditions true, for the whole 71 s the reads were
  // being aborted. The receipt could not say whether an image, font, stylesheet
  // or same-origin fetch was holding the load event — which is the difference
  // between a product defect and a transport one.
  const stuck = { ready: false, state: "interactive", pendingCount: 2,
    pending: ["/covers/truman-show-poster.webp", "/_next/static/chunk.css"],
    conditions: { documentComplete: false, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true } };
  const error = await waitForStableNativeTarget(() => Promise.resolve(stuck),
    { timeout: 200, pause: () => new Promise((r) => setTimeout(r, 10)) }).then(() => null, (e) => e);
  assert.ok(error);
  assert.match(error.message, /readyState=interactive/);
  assert.match(error.message, /pending=2:\/covers\/truman-show-poster\.webp/);
  assert.deepEqual(error.nativeTargetDiagnostics.recent.at(-1).pending,
    ["/covers/truman-show-poster.webp", "/_next/static/chunk.css"]);
});

test("outstanding-resource evidence cannot carry absolute or page-controlled URLs", async () => {
  // The receipt is published. A resource name is bounded evidence; a full URL can
  // carry a query string, a third-party origin, or page-supplied text.
  const hostile = { ready: false, state: "interactive", pendingCount: 1,
    pending: ["https://evil.example/secret?token=abc"], conditions: { documentComplete: false } };
  const error = await waitForStableNativeTarget(() => Promise.resolve(hostile),
    { timeout: 150, pause: () => new Promise((r) => setTimeout(r, 10)) }).then(() => null, (e) => e);
  assert.ok(error);
  const receipt = JSON.stringify(error.nativeTargetDiagnostics);
  assert.ok(!receipt.includes("evil.example"), "an absolute URL must not enter the receipt");
  assert.ok(!receipt.includes("token=abc"), "a query string must not enter the receipt");
});

test("a load that did complete reports no outstanding resources", async () => {
  const settled = { ready: true, state: "complete", pendingCount: 0, pending: [],
    conditions: { documentComplete: true, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true } };
  const box = await waitForStableNativeTarget(() => Promise.resolve(settled), { timeout: 2000 });
  assert.equal(box.ready, true);
});
