import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The browser gate (scripts/spoiler-leak-matrix.mjs) proves that nothing hidden
// reaches a lower spoiler level. This test covers the property that decides
// whether a green run means anything: a probe the page never prints would pass
// every check by measuring nothing. Two guards, one on each half of the pair.

const matrix = readFileSync("scripts/spoiler-leak-matrix.mjs", "utf8");
const probes = readFileSync("scripts/spoiler-leak-probes.mjs", "utf8");

test("spoiler matrix: a probe absent at FULL fails the run instead of passing quietly", () => {
  // The control and the exit condition must both exist and both be wired to the
  // same field, otherwise the control can be recorded and then ignored.
  assert.match(matrix, /report\.unreachable\s*=/, "the control records unreachable probes");
  // Must bind the control to the verdict, not merely mention the field: the JSON
  // report prints `unreachable: report.unreachable.length` on every run, so a
  // loose match passes even after the exit condition stops reading it.
  assert.match(
    matrix,
    /report\.unreachable\.length\s*\)\s*\{?\s*process\.exitCode\s*=\s*1/,
    "the exit condition reads the control",
  );
  assert.match(matrix, /process\.exitCode\s*=\s*1/, "a violation fails the gate");
  assert.match(matrix, /!report\.completed/, "a partial run fails the gate");

  // And the control has to measure the page, not a copy of the input.
  assert.match(matrix, /fullText\.includes/, "reachability is checked against rendered text");
  assert.match(matrix, /fullPayload\.includes/, "reachability is checked against the streamed payload");
});

test("spoiler matrix: both the rendered page and the streamed payload are searched for leaks", () => {
  // The defect this closes: a paragraph hidden with CSS still ships in the flight
  // data, so innerText alone reports a clean page while the network response
  // discloses the ending.
  const leakSearch = matrix.slice(matrix.indexOf("if (rendered.includes(needle)"));
  assert.ok(leakSearch.includes("payload.includes(needle)"), "the payload is searched too");
  assert.match(matrix, /page\.content\(\)/, "the payload is read from the document");
});

test("spoiler matrix: probes are derived from the registry, not from the rendered page", () => {
  // A probe built from what is printed can only find what is printed.
  assert.match(probes, /src\/data\/film-registry\.js/, "probes read the real registry");
  assert.match(probes, /spoilerLevel/, "each probe carries its own level");
  assert.doesNotMatch(probes, /launch|chromium|playwright-core/, "probe building does not need a browser");
  // Pinned compiler, not a downloader: `npx tsx` pulled a runner that is in no
  // lockfile, from the network, in the middle of CI.
  // Check code, not prose: the file's own comment explains why `npx tsx` was
  // rejected, and matching that comment made this assertion fail on the fix.
  const probeCode = probes.split("\n").filter((line) => !line.trimStart().startsWith("*") && !line.trimStart().startsWith("//") && !line.trimStart().startsWith("/*")).join("\n");
  assert.doesNotMatch(probeCode, /npx\s|\btsx\b/, "no unpinned runner is fetched at runtime");
  assert.match(probeCode, /"@typescript",\s*"native",\s*"bin",\s*"tsc"/, "uses the pinned compiler");
});
