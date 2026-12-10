import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

// The owner's canon: the publication is MOVIE (owner decision 2026-12-09). The
// retired name may survive in a comment that explains the rename, never in
// shipped source. The gate is BRAND's script; this test makes it run.
test("the retired publication name never returns to shipped source", () => {
  const run = spawnSync(process.execPath, ["scripts/brand/rename-legacy-name.mjs", "--check"], {
    encoding: "utf8",
  });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
});
