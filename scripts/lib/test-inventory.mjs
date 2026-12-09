// CONVERGENCE (bbad4e61) — causal test-execution inventory.
//
// Contract: a test module counts as EXECUTED only when an actual command names
// it as an argument in a place that runs — not when its name appears anywhere
// in a text blob. Text-level `includes()` is not causality: a mention in a
// comment, a disabled step, a commented-out run line or a substring of another
// file name must all count as NOT executed.
//
// Coverage sources, in order of trust:
//   1. npm test script: `node --test <file>...` argv (token-exact),
//   2. scripts/run-regression-tests.mjs registrations of compiled suites
//      (`buildDir + "/tests/<suite>.js"`), with JS comments stripped first,
//   3. workflow `run:` commands of enabled steps (`node --test <file>...`
//      or `node <file>`), with YAML/shell comments stripped first.
//
// All functions are pure over their string inputs so negative mutants can be
// unit-tested in tests/test-inventory.test.mjs.

/** Strip `//` line comments and `/* *\/` block comments (string-agnostic: the
 * inputs are scripts and configs where quotes are simple; good enough to make
 * "name only in a comment" non-executable). */
export function stripJsComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p1) => p1);
}

/** Strip YAML full-line and trailing `# ...` comments outside quotes. */
export function stripYamlComments(text) {
  return text
    .split("\n")
    .map((line) => {
      let inSingle = false;
      let inDouble = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === "'" && !inDouble) inSingle = !inSingle;
        else if (ch === '"' && !inSingle) inDouble = !inDouble;
        else if (ch === "#" && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join("\n");
}

function tokenize(command) {
  return command.split(/\s+/).filter((tok) => tok.length > 0 && !tok.startsWith("#"));
}

/** Files invoked by `node --test <files>` / `node <file>` commands in a shell
 * command string. Token-exact: `tests/support.test.mjs` never covers
 * `tests/port.test.mjs`. Commands short-circuited by a literal `false &&`
 * prefix are treated as unreachable. */
export function parseShellInvocations(commandText) {
  const invoked = new Set();
  for (const rawLine of commandText.split("\n")) {
    let line = rawLine.trim();
    if (line.startsWith("#")) continue;
    // strip trailing shell comment
    line = line.replace(/\s+#.*$/, "");
    if (/^false\s+&&/.test(line) || /&&\s+false\s*$/.test(line)) continue;
    const tokens = tokenize(line.replace(/^set [^;]*;\s*/, ""));
    for (let i = 0; i < tokens.length; i++) {
      if (/^(node|nodejs)$/.test(tokens[i])) {
        let j = i + 1;
        let sawTestFlag = false;
        const files = [];
        for (; j < tokens.length && !/[;&|)]$/.test(tokens[j]); j++) {
          const tok = tokens[j];
          if (tok === "--test") sawTestFlag = true;
          else if (/\.(mjs|cjs|js|ts)$/.test(tok) && !tok.startsWith("--")) files.push(tok);
        }
        if (sawTestFlag) {
          for (const f of files) if (/\.test\.(mjs|cjs|js|ts)$/.test(f)) invoked.add(f);
        } else if (files.length > 0 && /\.test\.(mjs|cjs|js|ts)$/.test(files[0])) {
          invoked.add(files[0]); // `node tests/foo.test.mjs`
        }
        i = j - 1;
      }
    }
  }
  return invoked;
}

/** Files directly executed by the npm `test` script, plus whether the
 * regression runner is invoked at all. Shell-chain semantics: a literal
 * `false` segment short-circuits the rest of its `&&` chain (`false && a && b`
 * executes neither a nor b). */
export function parseNpmTestScript(testScript) {
  const invoked = new Set();
  let invokesRunner = false;
  for (const chain of testScript.split("\n")) {
    let dead = false;
    for (const command of chain.split("&&")) {
      const trimmed = command.trim();
      if (dead) continue;
      if (trimmed === "false" || /^false\b/.test(trimmed)) {
        dead = true;
        continue;
      }
      const stripped = stripYamlComments(command); // strip trailing `#` comments
      if (tokenize(stripped).includes("scripts/run-regression-tests.mjs")) invokesRunner = true;
      for (const f of parseShellInvocations(command)) invoked.add(f);
    }
  }
  return { invoked, invokesRunner };
}

/** Suite base names the regression runner actually registers (comments don't
 * count; an empty runner registers nothing). */
export function parseRunnerSuites(runnerText) {
  const code = stripJsComments(runnerText);
  const suites = new Set();
  for (const m of code.matchAll(/buildDir\s*\+\s*["']\/tests\/([A-Za-z0-9._-]+)\.js["']/g)) {
    suites.add(m[1]);
  }
  return suites;
}

/** Files executed by enabled workflow steps. A step with `if: false` /
 * `if: ${{ false }}` is disabled; commented-out run lines don't count. */
export function parseWorkflowInvocations(workflowText) {
  const invoked = new Set();
  const clean = stripYamlComments(workflowText);
  // Split into steps on "- name:" / "- uses:" / "- run:" boundaries at 6 spaces.
  const stepChunks = clean.split(/\n      - (?=(?:name|uses|run|if|with|env|id):)/);
  for (const chunk of stepChunks) {
    const ifMatch = chunk.match(/^\s*if:\s*(?:\$\{\{\s*)?(false)(?:\s*\}\})?\s*$/m);
    if (ifMatch) continue;
    const runBlocks = [];
    const inline = chunk.match(/^\s*run:\s*(.+)$/m);
    if (inline && !inline[1].startsWith("|") && !inline[1].startsWith(">")) runBlocks.push(inline[1]);
    const block = chunk.match(/^\s*run:\s*[|>][-+]?\s*\n((?:\s{8,}.+\n?)+)/m);
    if (block) runBlocks.push(block[1].replace(/^\s{8}/gm, ""));
    for (const b of runBlocks) for (const f of parseShellInvocations(b)) invoked.add(f);
  }
  return invoked;
}

/** Coverage map for one tree: which source executes which test module. */
export function evaluateTestInventory({ testFiles, npmTestScript, runnerText, workflowTexts }) {
  const npm = parseNpmTestScript(npmTestScript);
  const runnerSuites = parseRunnerSuites(runnerText);
  const workflowInvoked = new Set();
  for (const text of workflowTexts) {
    for (const f of parseWorkflowInvocations(text)) workflowInvoked.add(f);
  }

  const coverage = new Map();
  const unexecuted = [];
  for (const file of testFiles) {
    const sources = [];
    if (npm.invoked.has(file)) sources.push("npm-test");
    // The runner registers compiled suites as `buildDir + "/tests/<suite>.js"`
    // where <suite> is the source base name without extension, e.g.
    // "regression.test" for tests/regression.test.ts.
    const suite = file.replace(/^tests\//, "").replace(/\.ts$/, "");
    if (file.endsWith(".test.ts") && npm.invokesRunner && runnerSuites.has(suite)) {
      sources.push("regression-runner");
    }
    if (workflowInvoked.has(file)) sources.push("workflow");
    coverage.set(file, sources);
    if (sources.length === 0) unexecuted.push(file);
  }
  return { coverage, unexecuted, runnerSuites, npmInvoked: npm.invoked, workflowInvoked };
}
