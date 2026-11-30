#!/usr/bin/env node
/**
 * The cheapest accessibility gate there is: read the built HTML, not the source.
 *
 * Everything else in this repository that checks accessibility needs a browser —
 * axe, contrast, the three reader engines, the iOS probe. That is why those
 * checks live on pull requests only (docs/109 §4), and why a branch without a PR
 * has no accessibility evidence at all. But six of the rules that matter most
 * are visible in the prerendered HTML: one main landmark, one h1, every nav
 * named, every link carrying a name, no duplicate ids, no positive tabindex.
 *
 * This script checks those six and nothing else. It runs after `next build` and
 * reads `.next/server/app/**\/*.html`, so it is a gate on what was actually
 * produced, not on what the JSX intended.
 *
 * Usage: node scripts/static-a11y-check.mjs [buildDir]
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const buildDir = process.argv[2] ?? ".next/server/app";

if (!existsSync(buildDir)) {
  console.error(`static-a11y-check: ${buildDir} not found. Run \`npm run build\` first.`);
  process.exit(2);
}

function pages(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...pages(path));
    else if (name.endsWith(".html")) found.push(path);
  }
  return found;
}

/** Text and labels a link can carry, without parsing the whole document. */
function linkName(attributes, inner) {
  if (/\baria-label="/.test(attributes) || /\baria-labelledby="/.test(attributes)) return true;
  if (/\btitle="/.test(attributes)) return true;
  const text = inner.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (text) return true;
  return /<img\b[^>]*\balt="[^"]+"/.test(inner);
}

const problems = [];
let checked = 0;
let skipped = 0;

for (const file of pages(buildDir)) {
  const page = relative(buildDir, file).replace(/\.html$/, "") || "index";

  // Next's own error shell is not a route a reader lands on and ships without
  // landmarks by design; every other page, including 404, is checked normally.
  if (page.startsWith("_global-error")) {
    skipped += 1;
    continue;
  }

  const html = readFileSync(file, "utf8");
  checked += 1;

  const main = (html.match(/<main\b/g) ?? []).length;
  const h1 = (html.match(/<h1\b/g) ?? []).length;
  if (main !== 1) problems.push(`${page}: ${main} main landmarks, expected exactly one`);
  if (h1 !== 1) problems.push(`${page}: ${h1} h1 headings, expected exactly one`);

  for (const match of html.matchAll(/<nav\b([^>]*)>/g)) {
    if (!/\baria-label="/.test(match[1]) && !/\baria-labelledby="/.test(match[1])) {
      problems.push(`${page}: a nav landmark has no accessible name`);
    }
  }

  for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    if (!linkName(match[1], match[2])) problems.push(`${page}: a link has no accessible name`);
  }

  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  if (duplicates.length > 0) problems.push(`${page}: duplicate ids ${duplicates.slice(0, 5).join(", ")}`);

  for (const match of html.matchAll(/\stabindex="(\d+)"/g)) {
    if (Number(match[1]) > 0) problems.push(`${page}: positive tabindex ${match[1]}`);
  }
}

if (problems.length > 0) {
  console.error(`static-a11y-check: ${problems.length} problem(s) on ${checked} page(s)`);
  for (const problem of problems.slice(0, 40)) console.error("  " + problem);
  process.exit(1);
}

console.log(
  `static-a11y-check passed: ${checked} pages — one main, one h1, named navs and links, unique ids, no positive tabindex`
    + (skipped ? ` (${skipped} framework page skipped).` : "."),
);
