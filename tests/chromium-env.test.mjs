// The gate toolchain used three env names for one thing — CHROME_BIN,
// CHROMIUM_PATH and DMR_CHROMIUM_BIN — so a run that exported only one of
// them made the scripts reading the other names silently fall back to
// Playwright's managed shell. Every launcher now resolves through
// scripts/lib/chromium-exe.mjs; these tests pin both the resolver and the
// absence of direct env reads in live code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromiumExecutable } from "../scripts/lib/chromium-exe.mjs";

const ENV_NAMES = ["CHROME_BIN", "CHROMIUM_PATH", "DMR_CHROMIUM_BIN"];

function withEnv(values, run) {
  const saved = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]));
  for (const name of ENV_NAMES) delete process.env[name];
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  try {
    return run();
  } finally {
    for (const name of ENV_NAMES) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  }
}

function sourceFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sourceFiles(path, out);
    else if (entry.endsWith(".mjs")) out.push(path);
  }
  return out;
}

test("browser env resolver: documented precedence, any one name configures all", () => {
  assert.equal(withEnv({}, () => chromiumExecutable()), undefined, "unset means Playwright-managed default");
  assert.equal(withEnv({ CHROME_BIN: "/x/a" }, () => chromiumExecutable()), "/x/a");
  assert.equal(withEnv({ CHROMIUM_PATH: "/x/b" }, () => chromiumExecutable()), "/x/b");
  assert.equal(withEnv({ DMR_CHROMIUM_BIN: "/x/c" }, () => chromiumExecutable()), "/x/c");
  assert.equal(withEnv({ CHROME_BIN: "/x/a", CHROMIUM_PATH: "/x/b", DMR_CHROMIUM_BIN: "/x/c" }, () => chromiumExecutable()),
    "/x/a", "CHROME_BIN wins over the others by default");
  assert.equal(withEnv({ CHROME_BIN: "/x/a", CHROMIUM_PATH: "/x/b" }, () => chromiumExecutable({ preferred: "CHROMIUM_PATH" })),
    "/x/b", "a script may keep its historical name first");
  assert.equal(withEnv({ CHROME_BIN: "  /x/spaced  " }, () => chromiumExecutable()), "/x/spaced", "values are trimmed");
  assert.equal(withEnv({}, () => chromiumExecutable({ fallback: "/x/f" })), "/x/f", "a caller-owned default survives");
});

test("browser env resolver: no script reads the raw env names outside the resolver", () => {
  const offenders = [];
  for (const path of sourceFiles("scripts")) {
    if (path.endsWith("chromium-exe.mjs")) continue;
    const text = readFileSync(path, "utf8");
    for (const name of ENV_NAMES) {
      const needle = `process.env.${name}`;
      let from = 0;
      for (;;) {
        const at = text.indexOf(needle, from);
        if (at < 0) break;
        const lineStart = text.lastIndexOf("\n", at) + 1;
        const lineEnd = text.indexOf("\n", at);
        const line = text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
        // docs and comments may name the variables; live reads are forbidden
        if (!/^\s*(\/\/|\*|\/\*)/.test(line)) offenders.push(`${path}: ${line.trim()}`);
        from = at + needle.length;
      }
    }
  }
  assert.deepEqual(offenders, [], "live code must resolve the executable through chromiumExecutable()");
});

test("browser env resolver: every chromium launcher imports the shared resolver", () => {
  // A launcher that was missed would read nothing and fall back silently —
  // exactly the defect being repaired. Non-chromium launchers (webkti/native
  // Safari paths) are out of scope: they do not resolve a chromium binary.
  const missing = [];
  for (const path of sourceFiles("scripts")) {
    if (path.endsWith("chromium-exe.mjs")) continue;
    const text = readFileSync(path, "utf8");
    const launches = /\.launch\(/.test(text);
    const resolvesChromium = /chromium\.launch\(/.test(text) || /executablePath/.test(text);
    if (launches && resolvesChromium && !text.includes("chromium-exe.mjs")) missing.push(path);
  }
  assert.deepEqual(missing, [], "every chromium launcher must import scripts/lib/chromium-exe.mjs");
});
