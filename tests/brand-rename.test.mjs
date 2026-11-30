import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * The old name is caught however it is typed.
 *
 * The rename check is the gate the whole brand decision rests on (D1: the
 * publication is Caustics; «Глубокие воды» / Deep Waters is not a name), and it
 * was blind in one ordinary case: the Russian rules matched only the guillemet
 * form «Глубокие воды». A string literal with straight quotes — which is how a
 * name actually survives in code — passed, and the gate said "Чисто" while it
 * shipped. Found by mutating the tree on purpose (docs/111), not by reading the
 * script.
 *
 * The fixture lives in its own throwaway git repository, because the check
 * enumerates files with `git ls-files`: a scratch directory has to be a repo to
 * be scanned at all. Keeping it outside the project also means the real gate,
 * which runs over `src` and `public`, never sees the planted violation.
 */
const script = resolve("scripts/brand/rename-legacy-name.mjs");

function check(body) {
  const dir = mkdtempSync(join(tmpdir(), "rename-legacy-"));
  writeFileSync(join(dir, "sample.ts"), body);

  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "fixture@example.test"],
    ["config", "user.name", "fixture"],
    ["add", "."],
    ["commit", "-qm", "fixture"],
  ]) {
    const step = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(step.status, 0, `git ${args.join(" ")} failed: ${step.stderr}`);
  }

  const run = spawnSync(process.execPath, [script, "--check", "."], { cwd: dir, encoding: "utf8" });
  return { ...run, output: `${run.stdout}${run.stderr}` };
}

test("the Russian name in straight quotes is caught, not only in guillemets", () => {
  const run = check('const brand = "Глубокие воды";\n');

  assert.notEqual(run.status, 0, "a string literal with the old name must fail the check");
  assert.match(run.output, /старое имя без кавычек/);
});

test("the English name is caught", () => {
  const run = check('const brand = "Deep Waters";\n');

  assert.notEqual(run.status, 0, "the English form of the old name must fail the check");
});

test("a comment may explain the history without failing", () => {
  const run = check('// the header used to say Глубокие воды\nconst brand = "Caustics";\n');

  assert.equal(run.status, 0, `a comment is not a violation:\n${run.output}`);
});
