#!/usr/bin/env node
/**
 * Build-time assertion: a statically prerendered route may not read the preview
 * flag.
 *
 * Why this exists
 * ---------------
 * The preview flag is a *runtime* flag (PR #173 made /films honour it at request
 * time). A static route is rendered once, at build time, so whatever the flag
 * said during the build is frozen into the served bytes — and the runtime value
 * can then never take effect. That is the whole `/`-leak class: the homepage was
 * prerendered with `DMR_PREVIEW_CONTENT_ENABLED=true` and served publicly with
 * it `false`, and the draft card stayed in the HTML and the RSC payload.
 *
 * `export const dynamic = "force-dynamic"` fixes the one route it is written on.
 * This assertion is what makes that a fix of the class rather than of a route:
 * the next page that is static and reads the flag fails the build instead of
 * leaking quietly.
 *
 * What counts as "reads the preview flag"
 * ---------------------------------------
 * - `isPreviewContentEnabled()` (src/data/site-config.ts), or
 * - `process.env.DMR_PREVIEW_CONTENT_ENABLED`, or
 * - a re-exported alias resolved one import hop.
 *
 * What counts as "static"
 * -----------------------
 * A `page.tsx` under `src/app` with neither `export const dynamic` nor
 * `export const revalidate = 0`, and not inside a dynamic segment (`[slug]`).
 * Dynamic segments are excluded because their params make them request-rendered
 * in this tree; forcing them dynamic on the flag would be the wrong fix.
 *
 * Exit 0 when nothing violates; exit 1 lists every violation.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const APP_DIR = "src/app";
const PREVIEW_CALL = "isPreviewContentEnabled(";
const PREVIEW_ENV = "DMR_PREVIEW_CONTENT_ENABLED";

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name === "page.tsx") out.push(full);
  }
  return out;
}

/**
 * Import graph, one direction: which modules reach the preview flag, directly or
 * through a chain. This is the part that matters — `/` does not mention the flag
 * itself; it calls `getCoverReel()`, which does. A check that only greps the page
 * would have passed the exact leak it exists to catch.
 */
function resolveLocalImport(specifier, fromFile, root = process.cwd()) {
  const clean = specifier.replace(/\.tsx?$/, "");
  const bases = [];
  if (clean.startsWith("@/")) bases.push(join(root, "src", clean.slice(2)));
  else if (clean.startsWith(".")) bases.push(join(fromFile, "..", clean));
  // Try the file shapes; a bare `src/data/x` is a module specifier, not a path.
  for (const base of bases) {
    for (const candidate of [base + ".ts", base + ".tsx", join(base, "index.ts"), base]) {
      try {
        if (statSync(candidate).isFile()) return candidate;
      } catch {
        // try the next shape
      }
    }
  }
  return undefined;
}

/** Every local module reachable from `entry`, with whether it reads the flag. */
function reachesPreviewFlag(entry, root = process.cwd(), cache = new Map(), stack = new Set()) {
  if (cache.has(entry)) return cache.get(entry);
  if (stack.has(entry)) return false; // cycles contribute nothing new
  stack.add(entry);
  let source;
  try {
    source = readFileSync(entry, "utf8");
  } catch {
    stack.delete(entry);
    return false;
  }
  let reach =
    source.includes(PREVIEW_CALL) || source.includes(PREVIEW_ENV);
  if (!reach) {
    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const specifier = match[1];
      if (specifier === "node:fs" || specifier.startsWith("node:")) continue;
      const resolved = resolveLocalImport(specifier, entry, root);
      if (!resolved) continue;
      if (reachesPreviewFlag(resolved, root, cache, stack)) {
        reach = true;
        break;
      }
    }
  }
  stack.delete(entry);
  cache.set(entry, reach);
  return reach;
}

export function findStaticPreviewReads(pages, root = process.cwd()) {
  const violations = [];
  const cache = new Map();
  const appDir = join(root, "src", "app");
  for (const page of pages) {
    const source = readFileSync(page, "utf8");
    let route = "/" + relative(appDir, page).replace(/\/page\.tsx$/, "").replace(/^page\.tsx$/, "");
    if (/\[[^\]]+\]/.test(route)) continue; // dynamic segment: request-rendered here
    const forced = /export\s+const\s+dynamic\s*=/.test(source);
    const noCache = /export\s+const\s+revalidate\s*=\s*0\b/.test(source);
    if (forced || noCache) continue;
    if (route.includes("..")) route = "/"; // page outside src/app (tests build their own trees)
    if (reachesPreviewFlag(page, root, cache)) violations.push({ route: route || "/", page });
  }
  return violations;
}

const invokedDirectly = process.argv[1]?.endsWith("assert-static-preview-routes.mjs");
if (invokedDirectly) {
  const violations = findStaticPreviewReads(walk(APP_DIR));
  if (violations.length === 0) {
    console.log("static preview-flag assertion: PASS — no static route reads the preview flag");
  } else {
    for (const { route, page } of violations) {
      console.error(
        `static preview-flag assertion: ${route} is statically prerendered and reads the preview flag (${page}).\n` +
          `  A runtime flag read at build time freezes the build value into the served bytes.\n` +
          `  Either mark the route \`export const dynamic = "force-dynamic"\`, or render the\n` +
          `  published projection statically and hydrate gated content at runtime.`,
      );
    }
    process.exitCode = 1;
  }
}
