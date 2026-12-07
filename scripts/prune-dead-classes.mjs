#!/usr/bin/env node
/**
 * Remove class selectors that match no emitter, using a real CSS parser.
 *
 * The earlier attempt at this used a regex and corrupted shared selector lists:
 * it deleted whole rules when one name in a list matched, left dangling commas,
 * and glued tokens into `.articleSupport a a`. This walks the parsed tree
 * instead. For each rule it splits the selector list on top-level commas
 * (respecting parentheses, brackets and strings), drops the compounds that
 * consist solely of dead classes, and deletes the rule only when nothing is
 * left. A rule like `body:has(.x) :is(.skipLink, .siteHeader)` is untouched
 * because the compound does not consist only of dead classes — which is
 * exactly the case the regex destroyed.
 *
 * Usage:
 *   node scripts/prune-dead-classes.mjs --dry     # report only
 *   node scripts/prune-dead-classes.mjs --write   # rewrite the files
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";

const DRY = !process.argv.includes("--write");

const walk = (d, out = []) => {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};

const cssFiles = walk("src/styles").filter((f) => f.endsWith(".css"));
const srcText = walk("src")
  .filter((f) => /\.(tsx|ts|mjs)$/.test(f))
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

/** Split a selector list on commas that are not inside (), [] or quotes. */
function splitSelectors(selector) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      parts.push(selector.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selector.slice(start));
  return parts.map((s) => s.trim()).filter(Boolean);
}

/** Does every simple selector in this compound reference a class with no emitter? */
function isDeadCompound(compound) {
  const classes = [...compound.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
  if (classes.length === 0) return false;
  const mentionsSomethingElse =
    /(^|[\s>+~,])[a-zA-Z*#[]/.test(compound.replace(/\.[-\w]+/g, "")) ||
    /\[|:|::/.test(compound.replace(/\.[-\w]+/g, ""));
  // Only drop a compound that is *nothing but* dead class names. Anything with
  // a tag, attribute, pseudo or combinator alongside is left alone.
  const stripped = compound.replace(/\.[-_\w]+/g, "").trim();
  if (stripped !== "" || mentionsSomethingElse) return false;
  return classes.every((c) => !new RegExp(`(?<![\\w-])${c}(?![\\w-])`).test(srcText));
}

const report = { removals: 0, rulesDropped: 0, files: new Set(), keptBecauseMixed: [] };

const touched = new Map();
for (const file of cssFiles) {
  const css = readFileSync(file, "utf8");
  const root = postcss.parse(css, { from: file });
  let changed = false;

  root.walkRules((rule) => {
    if (!rule.selector || rule.selector.startsWith("@")) return;
    // Nested at-rules (`@keyframes` steps) use `from`/`to`/percentages that are
    // not compound selectors; skip them.
    if (rule.parent?.type === "atrule" && /keyframes/.test(rule.parent.name)) return;

    const selectors = splitSelectors(rule.selector);
    const kept = [];
    const dropped = [];
    for (const s of selectors) {
      if (isDeadCompound(s)) dropped.push(s);
      else kept.push(s);
    }
    if (dropped.length === 0) return;
    if (kept.length === 0) {
      rule.remove();
      report.rulesDropped++;
      report.files.add(file);
      changed = true;
      return;
    }
    // Partially dead: rewrite the list, keep the living siblings intact.
    rule.selector = kept.join(", ");
    report.removals += dropped.length;
    report.keptBecauseMixed.push(`${file}: ${dropped.join(" | ")}`);
    report.files.add(file);
    changed = true;
  });

  // An at-rule with no children left is itself dead weight.
  root.walkAtRules((at) => {
    if (at.nodes && at.nodes.length === 0) at.remove();
  });

  if (changed) touched.set(file, root.toString());
}

console.log(`dead class selectors: ${report.rulesDropped} rules dropped, ${report.removals} selectors removed from mixed lists`);
console.log(`files touched: ${report.files.size}`);
if (report.keptBecauseMixed.length) {
  console.log("\nMixed lists (living siblings kept):");
  for (const m of report.keptBecauseMixed.slice(0, 20)) console.log("  " + m);
}

if (!DRY) {
  for (const [file, css] of touched) writeFileSync(file, css);
  console.log(`\nrewrote ${touched.size} files`);
} else {
  console.log("\n(dry run — pass --write to apply)");
}
