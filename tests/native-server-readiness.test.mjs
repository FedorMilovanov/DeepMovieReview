// The native iOS audit must not fetch from a server it has not seen serve.
//
// Measured on run 48256521856, job `Native iOS Safari`: the job failed with
//
//   Error: Native HTML baseline failed: http://127.0.0.1:3213/films
//     at nativeBaselineHtml (scripts/lib/ios-xctest-gesture.mjs:35:11)
//
// `next start` is spawned at the top of `scripts/ios-safari-audit.mjs`, but
// nothing awaited the port before the first SSR baseline was fetched. That is a
// harness race, and because every native failure arrives as "the job is red" it
// was being read as the known XCTest timeout instead of what it was.
//
// The repo already polls for readiness in the scripts that own a server
// (`run-contrast-audit.mjs` fetches `/` up to 80 times; the workflow's preview
// step curls `/films` up to 30 times). This test keeps the native audit in that
// set, and proves the guard can fail rather than only existing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const AUDIT = new URL("../scripts/ios-safari-audit.mjs", import.meta.url);

test("the preview server readiness is awaited before the first fetch", () => {
  const source = readFileSync(AUDIT, "utf8");
  // The readiness helper must exist and must be awaited.
  assert.match(source, /async function waitForHostServer\(/, "the audit must own a readiness gate");
  assert.match(source, /await waitForHostServer\("http:\/\/127\.0\.0\.1:3213\/films"\)/,
    "the gate must be awaited on the port the audit then fetches from");
  // And it must sit before the first route navigation, not after it.
  const gate = source.indexOf('await waitForHostServer("http://127.0.0.1:3213/films")');
  const firstRoute = source.indexOf('for (const route of ["/", "/films"');
  assert.ok(gate !== -1 && firstRoute !== -1, "both anchors must exist");
  assert.ok(gate < firstRoute, "readiness must be proven before the first native navigation");
  // A dead server must be a named error, not a mystery baseline failure later.
  assert.match(source, /exited \(code \$\{Number\(server\.exitCode\)\}\) before it served/,
    "a dead preview server must be reported as itself");
});

test("no network-derived text reaches the written evidence", () => {
  // CodeQL flagged js/http-to-file-access on the first version of this gate:
  // `catch (error) { last = error.message }` put a fetch error's text into a
  // value that ends up in summary.json. The finding was right in shape - it is
  // an untrusted-data-to-file path even though the file is a CI artifact - so
  // the gate now carries only an integer status and its own booleans.
  const source = readFileSync(AUDIT, "utf8");
  const gate = source.slice(source.indexOf("async function waitForHostServer"),
    source.indexOf("const systemEnv"));
  assert.ok(gate.length > 0, "the gate must be findable");
  assert.doesNotMatch(gate, /error\.message/,
    "a fetch error's text must not be carried out of the gate");
  assert.doesNotMatch(gate, /last = /,
    "the gate must not accumulate network-derived strings");
  assert.match(gate, /catch \{ sawRefusal = true; \}/,
    "a refusal is recorded as a boolean, not as text");
  assert.match(gate, /lastStatus = Number\(response\.status\)/,
    "an HTTP status is carried as a number");
});

test("negative control: the gate is not satisfied by an unawaited call", () => {
  const source = readFileSync(AUDIT, "utf8");
  // Dropping the await must break the contract this test asserts. This is the
  // check that makes the test above meaningful: it would otherwise pass on a
  // promise nobody awaits.
  const broken = source.replace('await waitForHostServer("http://127.0.0.1:3213/films")',
    'waitForHostServer("http://127.0.0.1:3213/films")');
  assert.notEqual(broken, source, "the awaited call must be present to remove");
  assert.doesNotMatch(broken, /await waitForHostServer\("http:\/\/127\.0\.0\.1:3213\/films"\)/,
    "without await the gate is a floating promise and proves nothing");
});
