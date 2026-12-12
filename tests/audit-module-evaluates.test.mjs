// Prove the audit module actually EVALUATES before asserting anything about it.
//
// Measured on run 48223036606, `Rendered contrast (chromium)`: the audit step
// failed after one second and `a11y-report/` was never created, so the publish
// step then failed with `ENOENT ... a11y-report/summary.json` and the job read
// as an evidence-transport problem. The cause was a module-load ReferenceError:
// a refactor removed `const ROUTE_VISITS = ...` while `ROUTE_BUDGET_FACTS` still
// referenced it. The process died before it could write anything.
//
// Every existing guard on this file reads it as TEXT (`readFileSync` + regex),
// and `node --check` only parses - it does not resolve identifiers. So the whole
// suite was green while the script could not start. This test closes that gap by
// running the module and requiring a specific, named failure:
//
//   with an unknown engine, the audit must reach its own `Unknown browser: X`
//   assertion and still write its evidence;
//
// which is only reachable if the module's top level evaluated successfully. The
// negative control runs the same probe against a copy with a declaration removed
// and requires it to produce `ReferenceError` and no evidence - so this test is
// able to fail, which is the property the text guards did not have.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const AUDIT = new URL("../scripts/accessibility-audit.mjs", import.meta.url);

function probe(scriptPath, cwd) {
  const run = spawnSync(process.execPath, [scriptPath], {
    cwd,
    encoding: "utf8",
    timeout: 60000,
    env: { ...process.env, A11Y_BROWSERS: "__none__", BASE_URL: "http://127.0.0.1:3999" },
  });
  return { code: run.status, out: `${run.stdout ?? ""}${run.stderr ?? ""}` };
}

test("the audit module evaluates: its own named assertion is reachable", () => {
  // The module reads `git rev-parse HEAD` for its evidence revision at load time,
  // so it must run inside the repository - a temp directory fails on that first
  // and would prove the wrong thing. `a11y-report/` is git-ignored, and the probe
  // writes only that, so this is a clean run.
  const cwd = new URL("..", import.meta.url).pathname;
  const reportDir = join(cwd, "a11y-report");
  try {
    const { code, out } = probe(AUDIT.pathname, cwd);
    // A module-load failure would surface as `X is not defined` and would never
    // reach the engine assertion, which is what the 48223036606 run looked like.
    assert.doesNotMatch(out, /ReferenceError/,
      `the module must evaluate, not die at load: ${out.slice(0, 400)}`);
    assert.match(out, /Unknown browser: __none__/,
      `the engine assertion must be reachable: ${out.slice(0, 400)}`);
    // And it must still leave evidence behind, which is the guarantee the
    // publish step depends on.
    assert.ok(existsSync(join(cwd, "a11y-report", "summary.json")),
      "a failed audit must still write summary.json so publish cannot ENOENT");
    assert.equal(code, 1, "a failed audit is a non-zero exit");
  } finally { rmSync(reportDir, { recursive: true, force: true }); }
});

test("negative control: a missing declaration is caught as a load failure", () => {
  // Reproduce the exact 48223036606 shape on a copy: remove the matrix-size
  // declaration but keep the facts object that uses it. The copy lives inside
  // scripts/ so bare imports (`playwright-core`) and the relative `./lib/*`
  // imports resolve exactly as they do for the real file - a copy in /tmp fails
  // on module resolution instead and would prove the wrong thing.
  const source = readFileSync(AUDIT, "utf8");
  const broken = source.replace(/^const ROUTE_VISITS = .*$/m, "");
  assert.notEqual(broken, source, "the declaration must be present to be removable");
  const brokenPath = new URL("../scripts/.audit-negative-control.mjs", import.meta.url);
  try {
    writeFileSync(brokenPath, broken);
    const run = spawnSync(process.execPath, [brokenPath.pathname], {
      cwd: new URL("..", import.meta.url).pathname,
      encoding: "utf8",
      timeout: 60000,
      env: { ...process.env, A11Y_BROWSERS: "__none__", BASE_URL: "http://127.0.0.1:3999" },
    });
    const out = `${run.stdout ?? ""}${run.stderr ?? ""}`;
    assert.match(out, /ReferenceError: ROUTE_VISITS is not defined/,
      `the control must reproduce the load failure: ${out.slice(0, 400)}`);
    assert.doesNotMatch(out, /Unknown browser/,
      "a module that cannot evaluate never reaches its own assertions");
  } finally { rmSync(brokenPath, { force: true }); }
});
