// The main gate must be re-runnable without changing a byte of code.
//
// Measured on 2026-12-09: head e17d7b7 received 4 CodeQL checks and NO CI run at
// all. A `pull_request` synchronize event is not emitted for every push when the
// previous run is still queued or running, so the commit that contained the most
// work of the session was never tested by CI.
//
// The only remaining way to test it would have been to push a commit that
// changes nothing - and because `cancel-in-progress` applies to this branch, that
// push would cancel the very run it was trying to create. Seven CI runs on the
// branch were cancelled exactly this way; the single run that reached the iOS
// lane only did so because the branch was left untouched for 33 minutes.
//
// secret-scan.yml, session-evidence.yml and study-evidence.yml already declare
// workflow_dispatch. The main gate was the one that could not be re-run, so this
// pins the trigger and the property that makes a manual run safe.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const CI = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

function triggers() {
  // The `on:` block is the first top-level key ending at the next top-level key.
  const start = CI.search(/^on:\s*$/m);
  assert.ok(start >= 0, "the workflow must declare its triggers");
  const rest = CI.slice(start + 3);
  const end = rest.search(/^\S/m);
  return rest.slice(0, end < 0 ? undefined : end);
}

test("the main CI gate can be dispatched by hand", () => {
  assert.match(triggers(), /^ {2}workflow_dispatch:/m,
    "CI must be re-runnable for an unchanged commit; without this, the only way " +
    "to test a pushed head is to push an empty commit, which cancels live work");
});

test("a manual dispatch cannot cancel work in flight", () => {
  // The guard must be present and must name workflow_dispatch. Without it a
  // re-run to gather evidence destroys the evidence already being produced.
  const line = CI.split("\n").find(entry => entry.includes("cancel-in-progress:")) ?? "";
  assert.ok(line.length > 0, "concurrency.cancel-in-progress must exist");
  assert.match(line, /workflow_dispatch/,
    "a manual dispatch must not cancel a running job: " + line.trim());
});

test("PR-only steps are guarded, so a manual run is not a red run", () => {
  // Every step that reads pull_request context must either fall back to
  // github.sha or gate on event_name. Otherwise dispatch would fail on a
  // perfectly good commit and the trigger would be worse than useless.
  // Strip comments first: prose that explains the guard must not be read as an
  // unguarded use of the context it describes.
  const code = CI.split("\n").filter(line => !/^\s*#/.test(line));
  const prContext = code.filter(line => line.includes("github.event.pull_request"));
  assert.ok(prContext.length > 0, "this repository does use pull_request context");
  const unguarded = prContext.filter(line =>
    // `|| github.sha` and `|| github.ref` are the two fallbacks this file uses.
    !/\|\|\s*github\.(sha|ref)/.test(line) && !line.includes("event_name"));
  assert.deepEqual(unguarded.map(line => line.trim()), [],
    "pull_request context must be guarded for non-PR events");
});

test("the existing triggers are untouched", () => {
  // Adding a trigger must not quietly drop the ones that gate real work.
  const block = triggers();
  for (const trigger of ["pull_request:", "push:"]) {
    assert.match(block, new RegExp(`^ {2}${trigger}`, "m"), `${trigger} must remain`);
  }
  assert.match(CI, /branches: \[main, arena\/b698036e-deepmoviereview\]/,
    "the integration-branch push trigger must remain");
});
