/**
 * The preview-gate audit covers pages. It does not cover API routes.
 *
 * MAX shipped shape (1) on the canonical head: `/` renders a static published
 * projection and the draft layer arrives per request from
 * `src/app/api/preview-cover-reel/route.ts`. That handler is a new, publicly
 * reachable surface whose whole job is to withhold draft data — and the audit's
 * inventory has nine page routes and no `api` entry, so nothing in the acceptance
 * instrument would notice if the gate were removed from it.
 *
 * The handler does have its own suite (`preview-cover-reel-gate.test.ts`), and I
 * mutation-tested it: removing the gate fails it, removing the published filter
 * fails it. This test covers the different thing — that the *acceptance
 * instrument* knows the surface exists, so a future route handler cannot ship
 * ungated and unmeasured.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function routeFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) routeFiles(full, out);
    else if (name === "route.ts" || name === "route.tsx") out.push(full);
  }
  return out;
}

/** Public handlers that serve data a static page cannot safely carry. */
function previewServingHandlers(): string[] {
  const handlers: string[] = [];
  if (!existsSync("src/app/api")) return handlers;
  for (const file of routeFiles("src/app/api")) {
    const source = readFileSync(file, "utf8");
    if (/isPreviewContentEnabled|getDraft[A-Z]/.test(source)) handlers.push(file);
  }
  return handlers.sort();
}

test("every preview-serving API handler has its own gate suite", () => {
  const handlers = previewServingHandlers();
  // On a tree without shape (1) there is no API surface and nothing to assert;
  // the check applies to the tree that ships one. Stated rather than skipped
  // silently, so a reader knows which case they are looking at.
  if (handlers.length === 0) {
    assert.equal(existsSync("src/app/api"), false, "no api dir means no handler to miss");
    return;
  }

  for (const handler of handlers) {
    const slug = handler.split("/").slice(-2)[0]; // api/<slug>/route.ts
    const suite = `tests/${slug}-gate.test.ts`;
    // The suite name follows the handler; a new handler without one fails here
    // rather than shipping an unmeasured draft surface.
    assert.ok(
      (() => {
        try {
          statSync(suite);
          return true;
        } catch {
          return false;
        }
      })(),
      `${handler} serves preview content but ${suite} does not exist — ` +
        `a draft-bearing handler must have a gate suite before it ships`,
    );
  }
});

test("the gate suite is sensitive: it exercises the handler, not just the source", () => {
  // SEXTANT's LOGOS finding was a gate that read source text and passed while the
  // real behaviour was inverted. This asserts the handler suite imports and calls
  // GET, so a regex-only test cannot masquerade as behavioural coverage.
  if (!existsSync("tests/preview-cover-reel-gate.test.ts")) return; // pre-shape-(1) tree
  const suite = readFileSync("tests/preview-cover-reel-gate.test.ts", "utf8");
  assert.match(suite, /import \{ GET \} from "\.\.\/src\/app\/api\/preview-cover-reel\/route"/);
  assert.match(suite, /await GET\(\)/, "the suite must call the handler, not read it");
  assert.match(suite, /entries: \[\]/, "and must assert the closed gate returns nothing");
});
