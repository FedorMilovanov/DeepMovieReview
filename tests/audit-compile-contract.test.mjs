import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";

// `scripts/homepage-audit.mjs` compiles the data layer with `tsconfig.audit.json`
// and then loads the output with `import()`. That config emits CommonJS, because
// Node cannot resolve the extensionless relative imports in ESM output, and CJS
// output makes `import.meta` a compile error (TS1470). The app itself is ESM, so
// a module written for the bundler — `new URL(…, import.meta.url)` is how a font
// preload gets the same hashed URL the stylesheet requests — compiles in the app
// and fails only in the audit. The audit then exits 2 with "audit compile
// failed", i.e. every check in it stops running, silently, until someone runs it.
const AUDIT_CONFIG = "tsconfig.audit.json";

test("the audit's CommonJS compile never swallows a bundler-only module", () => {
  const config = JSON.parse(readFileSync(AUDIT_CONFIG, "utf8"));
  const moduleSetting = config.compilerOptions?.module ?? "Node16";
  const excludes = config.exclude ?? [];
  const bundlerOnly = globSync("src/lib/**/*.ts").filter((path) => /import\.meta/.test(readFileSync(path, "utf8")));

  for (const path of bundlerOnly) {
    if (/^(ES|ESNext|NodeNext)/.test(moduleSetting)) continue;
    assert.ok(
      excludes.includes(path),
      `${path} uses import.meta, which ${AUDIT_CONFIG} (module: ${moduleSetting}) cannot compile. ` +
        `Exclude it there, or the whole homepage audit exits 2 and stops checking anything.`,
    );
  }
});
