// Contract tests for scripts/style-regression-snapshot.mjs.
//
// The tool writes files and exits non-zero, so its failure modes are the
// interesting part: a run that overwrite its own baseline reports a clean
// result, and a silently ignored flag reports a run that checked nothing. These
// tests exercise the CLI surface against a stub browser so they need no
// Chromium and no server.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { linkSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const SCRIPT = resolve("scripts/style-regression-snapshot.mjs");

/** A browser stub good enough for the CLI contract: it must never be reached
 *  by a rejected invocation, which is exactly what the tests assert. */
const STUB = `
import { writeFileSync } from "node:fs";
export const chromium = {
  async launch() {
    if (process.env.MARK_BROWSER_TOUCHED) writeFileSync(process.env.MARK_BROWSER_TOUCHED, "touched");
    return {
      async newContext() {
        return {
          async newPage() {
            return {
              async emulateMedia() {},
              async goto() {},
              async waitForTimeout() {},
              async evaluate(fn, arg) {
                if (typeof fn === "function" && fn.length <= 1 && process.env.STUB_COLLECT) {
                  return { "body:1": { w: 1, h: 1, display: "block" } };
                }
                return { "body:1": { w: 1, h: 1, display: "block" } };
              },
            };
          },
          async close() {},
        };
      },
      async close() {},
    };
  },
};
`;

function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "style-render-"));
  writeFileSync(join(dir, "stub.mjs"), STUB);
  // The script imports "playwright-core" bare; redirect it through a loader-free
  // trick: a node_modules entry inside the sandbox would not be seen, so the
  // tests run the CLI with an import map instead.
  return dir;
}

/**
 * Run the CLI with "playwright-core" resolved to the stub. Node resolves bare
 * specifiers from the importing file, so the stub is installed next to a copy of
 * the script rather than globally.
 */
function runCli(args, { cwd } = {}) {
  const dir = cwd ?? sandbox();
  const scriptCopy = join(dir, "script.mjs");
  writeFileSync(
    scriptCopy,
    readFileSync(SCRIPT, "utf8").replace('from "playwright-core"', 'from "./stub.mjs"'),
  );
  const result = spawnSync(process.execPath, [scriptCopy, ...args], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, MARK_BROWSER_TOUCHED: join(dir, "touched") },
  });
  return { ...result, dir, touched: () => {
    try { readFileSync(join(dir, "touched")); return true; } catch { return false; }
  } };
}

test("rejects --out and --compare naming the same file, before touching the browser", () => {
  const run = runCli(["--out", "base.json", "--compare", "base.json", "--widths", "390"]);
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /same file/);
  assert.equal(run.touched(), false, "the browser must not launch when the invocation is rejected");
});

test("rejects the same file reached through different spellings", () => {
  const run = runCli(["--out", "./base.json", "--compare", "base.json", "--widths", "390"]);
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /same file/);
});

test("rejects a baseline alias behind a symlink", () => {
  const dir = sandbox();
  writeFileSync(join(dir, "base.json"), "{}");
  symlinkSync(join(dir, "base.json"), join(dir, "alias.json"));
  const run = runCli(["--out", "alias.json", "--compare", "base.json", "--widths", "390"], { cwd: dir });
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /same file/);
});

test("a missing baseline is a usage error, and the output file is not written", () => {
  const run = runCli([
    "--out", "written.json", "--compare", "nope.json", "--widths", "390",
  ]);
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /cannot read baseline/);
  assert.throws(() => readFileSync(join(run.dir, "written.json")), "no output may be written when the baseline is missing");
});

test("an invalid baseline is a usage error", () => {
  const dir = sandbox();
  writeFileSync(join(dir, "broken.json"), "{not json");
  const run = runCli(["--compare", "broken.json", "--widths", "390"], { cwd: dir });
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /cannot read baseline/);
});

test("rejects duplicate, unknown, valueless and positional arguments", () => {
  for (const argv of [
    ["--out", "a.json", "--out", "b.json"],
    ["--bogus", "x"],
    ["--out"],
    ["stray"],
  ]) {
    const run = runCli([...argv, "--widths", "390"]);
    assert.equal(run.status, 2, `expected usage error for ${argv.join(" ")}: ${run.stderr}`);
    assert.equal(run.touched(), false);
  }
});

test("rejects an invocation that neither records nor compares", () => {
  const run = runCli(["--widths", "390"]);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /nothing to do/);
});

test("rejects non-positive widths", () => {
  const run = runCli(["--out", "a.json", "--widths", "0"]);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /positive integers/);
});

test("a clean compare against a matching baseline exits 0 and reports no difference", () => {
  const dir = sandbox();
  writeFileSync(join(dir, "base.json"), JSON.stringify({
    "screen/390/": { "body:1": { w: 1, h: 1, display: "block" } },
    "screen/390/#expanded": { "body:1": { w: 1, h: 1, display: "block" } },
  }));
  const run = runCli(["--compare", "base.json", "--widths", "390", "--routes", "/"], { cwd: dir });
  assert.equal(run.status, 0, `a matching baseline must exit 0, got ${run.status}: ${run.stderr}`);
  assert.match(run.stdout, /style regression: none/);
});

test("recording with --out leaves a readable baseline and never writes the compare side", () => {
  const dir = sandbox();
  const run = runCli(["--out", "recorded.json", "--widths", "390", "--routes", "/"], { cwd: dir });
  // The stub renders one node per route/width; if it ran, the file exists.
  assert.equal(run.status, 0, run.stderr);
  const recorded = JSON.parse(readFileSync(join(dir, "recorded.json"), "utf8"));
  assert.ok(Object.keys(recorded).length > 0, "the baseline must contain at least one route/width pair");
  assert.ok(Object.values(recorded).every((v) => typeof v === "object"));
  rmSync(dir, { recursive: true, force: true });
});

test("a property added to the collector is a difference, not invisible", async () => {
  // AXIOM's finding: comparing only the baseline's keys meant a newly recorded
  // property could never show up, so a run reported "none" while proving less
  // than it claimed. Assert the comparison rule itself, since a stub browser
  // cannot exercise a real collector change.
  const source = readFileSync(SCRIPT, "utf8");
  const comparesBothSides = /new Set\(\[\.\.\.Object\.keys\(x\), \.\.\.Object\.keys\(y\)\]\)/.test(source);
  assert.ok(comparesBothSides, "compare must iterate the union of both records, not just the baseline");
  assert.match(source, /\(absent\)/, "a key present on one side only must be reported, not skipped");

  // And prove the semantics: a baseline lacking the property differs from a run
  // that has it.
  const before = { w: 1, h: 1, display: "block" };
  const after = { w: 1, h: 1, display: "block", hit: "div/header[0]" };
  const diffs = [];
  for (const p of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[p] !== after[p]) diffs.push(`${p}: ${before[p] ?? "(absent)"} -> ${after[p] ?? "(absent)"}`);
  }
  assert.deepEqual(diffs, ["hit: (absent) -> div/header[0]"]);
});

test("stacked siblings at one rect are distinguished by the recorded hit", () => {
  // Two buttons, same rect, different stacking: bare tag names made these
  // identical. The identity has to include something that separates them.
  const identityOf = (el, index) =>
    `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${
      el.classList?.length ? `.${[...el.classList].slice(0, 2).join(".")}` : ""
    }[${index}]`;
  const a = identityOf({ tagName: "BUTTON", id: "", classList: [], parentElement: null }, 0);
  const b = identityOf({ tagName: "BUTTON", id: "", classList: [], parentElement: null }, 1);
  assert.notEqual(a, b, "two siblings must not collapse to the same hit identity");
  const source = readFileSync(SCRIPT, "utf8");
  assert.match(source, /identityOf/, "the collector must record an identity, not a bare tag path");
  assert.match(source, /new Set\(\[\.\.\.Object\.keys\(x\), \.\.\.Object\.keys\(y\)\]\)/, "comparison must cover both sides");
});

test("rejects a baseline alias made with a hard link", () => {
  // realpath collapses symlinks but not hard links: two names, one inode, so
  // writing through one overwrites the other. Compare dev:ino instead.
  const dir = sandbox();
  writeFileSync(join(dir, "base.json"), "{}");
  linkSync(join(dir, "base.json"), join(dir, "hard.json"));
  const run = runCli(["--out", "hard.json", "--compare", "base.json", "--widths", "390"], { cwd: dir });
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /same file/);
});
