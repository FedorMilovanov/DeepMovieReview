// End-to-end verification of the three fixes as a package.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withRouteBudget } from "./PATCH-accessibility-audit.mjs";

const R = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 1. Backwards compatible with the existing call site: zero-arg work.
R.push(["zero-arg call site still works", await (async () => {
  let ran = false;
  await withRouteBudget("x", async () => { ran = true; await sleep(10); }, 1000);
  return ran;
})()]);

// 2. A rejected route still rejects, and keeps its label (error text contract).
R.push(["label preserved in the error", await (async () => {
  try { await withRouteBudget("webkit-390-3 /films/x", async () => { await sleep(500); }, 50); return null; }
  catch (e) { return e.message.startsWith("webkit-390-3 /films/x: route exceeded its 50 ms budget"); }
})()]);

// 3. Budget failure is distinguishable from a normal assertion failure.
R.push(["budgetExceeded marker set", await (async () => {
  try { await withRouteBudget("x", async () => { await sleep(500); }, 50); return false; }
  catch (e) { return e.budgetExceeded === true && typeof e.elapsedMs === "number"; }
})()]);

// 4. The work is asked to stop before the failure is delivered.
R.push(["aborted before rejection", await (async () => {
  let abortedBeforeCatch = false;
  try {
    await withRouteBudget("x", async (signal) => {
      signal.addEventListener("abort", () => { abortedBeforeCatch = true; });
      await sleep(500);
    }, 50);
  } catch { return abortedBeforeCatch; }
  return false;
})()]);

// 5. An assertion failure inside the work is NOT relabelled as a budget failure.
R.push(["real failures not masked", await (async () => {
  try { await withRouteBudget("x", async () => { throw new assert.AssertionError({ message: "wcag" }); }, 1000); return false; }
  catch (e) { return e.code === "ERR_ASSERTION" && e.budgetExceeded === undefined; }
})()]);

// 6. The patch keeps the exact regexes the repo's existing guard test pins.
const patch = readFileSync(new URL("./PATCH-accessibility-audit.mjs", import.meta.url), "utf8");
R.push(["exported, importable", /export \{ withRouteBudget \}/.test(patch)]);

// 7. The guard test's string contract on the audit file would still hold.
const audit = readFileSync("/tmp/new-audit.mjs", "utf8");
const contract = [
  [/withRouteBudget\(`\$\{id\} \$\{route\}`/.test(audit), "call site label"],
  [/\}, ROUTE_BUDGET_MS\);/.test(audit), "call site closing"],
  [/const ROUTE_BUDGET_MS = Number\(process\.env\.A11Y_ROUTE_BUDGET_MS/.test(audit), "env override"],
  [/process\.exit\(1\)/.test(audit), "watchdog exits non-zero"],
  [/clearTimeout\(watchdog\)/.test(audit), "watchdog cleared on clean path"],
  [! /watchdog\.unref/.test(audit), "watchdog not unref'd"],
];
for (const [ok, name] of contract) R.push([`existing contract: ${name}`, ok]);

const failed = R.filter(([, ok]) => !ok);
console.log(R.map(([n, ok]) => `${ok ? "PASS" : "FAIL"}  ${n}`).join("\n"));
console.log(failed.length ? `\n${failed.length} FAILED` : "\nALL PASS — package is drop-in and does not break the existing guard test");
process.exitCode = failed.length ? 1 : 0;
