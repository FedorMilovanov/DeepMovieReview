// A route budget must cancel the work it times out. Merely racing a timer
// against a Playwright promise is not enough: the abandoned route could keep
// writing evidence after the caller has moved on. The route context owns every
// pending Playwright operation, so the abort signal closes that context.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const AUDIT = "scripts/accessibility-audit.mjs";

function code() {
  return readFileSync(AUDIT, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function routeBudgetCallSignatures(source) {
  const found = [];
  const marker = "withRouteBudget(";
  const declaration = /function\s+withRouteBudget\s*\(/;
  let from = 0;
  for (;;) {
    const at = source.indexOf(marker, from);
    if (at === -1) break;
    from = at + marker.length;
    if (declaration.test(source.slice(Math.max(0, at - 20), at + marker.length))) continue;
    const window = source.slice(from, from + 260);
    const signature = /async\s*\(\s*(\w*)\s*\)\s*=>/.exec(window) ??
      /async\s+(\w+)\s*=>/.exec(window) ?? /\(\s*(\w*)\s*\)\s*=>/.exec(window);
    if (signature) found.push(signature[1]);
  }
  return found;
}

test("every withRouteBudget caller accepts the signal it is given", () => {
  const signatures = routeBudgetCallSignatures(code());
  assert.ok(signatures.length > 0, "expected at least one withRouteBudget call");
  assert.deepEqual(signatures.filter(parameter => parameter === ""), [],
    "every route callback must receive the budget abort signal");
});

test("route-budget abort closes the context owning pending Playwright work", () => {
  const source = code();
  const start = source.indexOf("async budgetSignal =>");
  assert.notEqual(start, -1, "expected the route callback to receive budgetSignal");
  const end = source.indexOf("}, routeBudgetMs());", start);
  assert.ok(end > start, "expected the route callback to close");
  const routeBody = source.slice(start, end);
  assert.match(routeBody, /budgetSignal\.addEventListener\(\s*["']abort["']/,
    "the route callback must subscribe to the abort event");
  assert.match(routeBody, /void closeContext\(\)/,
    "aborting the route budget must close its BrowserContext");
  assert.match(source, /const closeContext\s*=\s*\(\)\s*=>/,
    "context closure must be shared and idempotent");
});

test("failure screenshot is bounded and final cleanup awaits context closure", () => {
  const source = code();
  assert.match(source, /page\.screenshot\(\{\s*path:\s*\x60[^\x60]*-failure\.png\x60,\s*timeout:\s*5000\s*\}\)\.catch/,
    "failure screenshot must not delay cleanup indefinitely");
  assert.match(source, /await closeContext\(\)/,
    "the caller must await the same context-close promise after timeout or failure");
});
